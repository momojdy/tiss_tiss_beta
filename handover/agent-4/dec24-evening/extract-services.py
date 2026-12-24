import hashlib
import io
import json
import os
from pathlib import Path
import sys
import tarfile
import urllib.parse
import urllib.request

PINNED = {
    "supabase/gotrue": "1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b",
    "postgrest/postgrest": "c7cd7e265a85b05248abf53f4473fcec7e327c282d0bd0cf60f1551996d09fcf",
}
output = Path(sys.argv[1]).resolve()
output.mkdir(exist_ok=True, parents=True)
for image, digest in PINNED.items():
    params = urllib.parse.urlencode({"service":"registry.docker.io", "scope":f"repository:{image}:pull"})
    with urllib.request.urlopen(f"https://auth.docker.io/token?{params}", timeout=15) as response:
        token = json.load(response)["token"]
    def get(kind, expected):
        headers = {"Authorization": "Bearer " + token, "Accept": ", ".join([
            "application/vnd.oci.image.index.v1+json", "application/vnd.oci.image.manifest.v1+json",
            "application/vnd.docker.distribution.manifest.list.v2+json", "application/vnd.docker.distribution.manifest.v2+json"])}
        request = urllib.request.Request(f"https://registry-1.docker.io/v2/{image}/{kind}/sha256:{expected}", headers=headers)
        with urllib.request.urlopen(request, timeout=30) as response:
            content = response.read()
        if hashlib.sha256(content).hexdigest() != expected:
            raise RuntimeError("OCI digest mismatch")
        return content
    manifest=json.loads(get("manifests",digest))
    if "manifests" in manifest:
        match, = [item for item in manifest["manifests"] if item.get("platform", {}).get("os")=="linux" and item["platform"]["architecture"]=="amd64"]
        manifest=json.loads(get("manifests",match["digest"].split(":")[1]))
    target = "auth" if image.endswith("gotrue") else "postgrest"
    for layer in reversed(manifest["layers"]):
        layer_bytes=get("blobs", layer["digest"].split(":")[1])
        with tarfile.open(fileobj=io.BytesIO(layer_bytes), mode="r:*") as archive:
            for item in archive:
                if item.isfile() and Path(item.name).name==target:
                    contents=archive.extractfile(item).read()
                    (output/target).write_bytes(contents)
                    os.chmod(output/target, 0o700)
                    print(f"{target} {hashlib.sha256(contents).hexdigest()}", flush=True)
                    break
        if (output/target).is_file():
            break
    if not (output/target).is_file():
        raise RuntimeError("Executable absent from verified image")
