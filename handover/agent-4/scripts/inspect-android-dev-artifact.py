#!/usr/bin/env python3
"""Read a GitHub development artifact and its bundled checksum."""
import hashlib
import json
import re
import sys
from pathlib import Path
from zipfile import ZipFile

from androguard.core.apk import APK
from loguru import logger

logger.disable("androguard")
archive, expected_sha, revision, run = sys.argv[1:]
artifact_hash = hashlib.file_digest(Path(archive).open("rb"), "sha256").hexdigest()
if artifact_hash != expected_sha:
    raise ValueError("GitHub artifact ZIP checksum differs")
with ZipFile(archive) as package:
    apk_name, = (name for name in package.namelist() if name.endswith(".apk"))
    checksum_name, = (name for name in package.namelist()
                      if name.endswith((".sha256", "SHA256SUMS")))
    apk_bytes = package.read(apk_name)
    expected_apk, = re.findall(r"\b[0-9a-f]{64}\b", package.read(checksum_name).decode("ascii"))
apk_hash = hashlib.sha256(apk_bytes).hexdigest()
if apk_hash != expected_apk:
    raise ValueError("APK checksum differs from its bundled manifest")
apk = APK(apk_bytes, raw=True)
ns = "{http://schemas.android.com/apk/res/android}"
application = apk.get_android_manifest_xml().find("application")
files = apk.get_files()
print(json.dumps({
    "consumerRevision": revision,
    "githubRun": int(run),
    "artifactSha256": artifact_hash,
    "apkSha256": apk_hash,
    "applicationId": apk.get_package(),
    "versionName": apk.get_androidversion_name(),
    "versionCode": apk.get_androidversion_code(),
    "minAndroidApi": apk.get_min_sdk_version(),
    "targetAndroidApi": apk.get_target_sdk_version(),
    "nativeAbis": sorted({name.split("/")[1] for name in files if name.startswith("lib/") and name.endswith(".so")}),
    "debuggable": application.get(ns + "debuggable"),
    "containsBundledAppJs": any(name.endswith((".bundle", ".hbc")) for name in files),
    "expoUpdatesManifest": {
        node.get(ns + "name"): node.get(ns + "value")
        for node in application.findall("meta-data")
        if node.get(ns + "name", "").startswith("expo.modules.updates.")
    },
    "signatureV2": apk.is_signed_v2(),
}, indent=2))
