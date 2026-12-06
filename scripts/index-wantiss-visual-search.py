#!/usr/bin/env python3
"""Operator-only visual backfill from verified, versioned listing images.

Uses the configured psql connection. Without --write it only verifies work.
Requires Pillow. Customer query images are never read or stored here.
"""
import argparse
import io
import json
import subprocess
import urllib.parse
import urllib.request
from PIL import Image

HOST = "ycbirmgppwavorwudlrv.supabase.co"
BYTE_LIMIT = 8 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 20_000_000

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = urllib.request.build_opener(NoRedirect())

def sql(statement):
    return subprocess.run(
        ["psql", "-XqAt", "-v", "ON_ERROR_STOP=1"], input=statement,
        capture_output=True, text=True, check=True,
    ).stdout.strip()

def quote(value):
    return "'" + value.replace("'", "''") + "'"

def fingerprint(row):
    url = urllib.parse.urlsplit(row["thumbnailUrl"])
    if (url.scheme, url.netloc, url.query, url.fragment) != ("https", HOST, "", ""):
        raise ValueError("unverified origin")
    if not url.path.startswith("/storage/v1/object/public/listing-photos/"):
        raise ValueError("unverified asset path")
    with opener.open(row["thumbnailUrl"], timeout=10) as response:
        if response.headers.get("ETag", "").strip('"') != row["etag"].strip('"'):
            raise ValueError("asset changed since verification")
        source = response.read(BYTE_LIMIT + 1)
    if len(source) > BYTE_LIMIT:
        raise ValueError("asset exceeds byte budget")
    with Image.open(io.BytesIO(source)) as image:
        image = image.convert("RGB").resize((9, 8), Image.Resampling.BILINEAR)
        pixels = [299*r + 587*g + 114*b for r, g, b in image.getdata()]
    return "".join("1" if pixels[y*9+x] > pixels[y*9+x+1] else "0"
                   for y in range(8) for x in range(8))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if not 1 <= args.limit <= 1000:
        parser.error("limit must be between 1 and 1,000")
    rows = json.loads(sql(f"""
      select coalesce(jsonb_agg(j),'[]') from (
        select jsonb_build_object('kind',c.kind,'source',c.source_id,'id',o.id,
          'version',o.version,'etag',o.metadata->>'eTag','thumbnailUrl',media->>'thumbnailUrl') j
        from wantiss_discovery_private.candidates c
        cross join lateral jsonb_array_elements(wantiss_discovery_private.goodies_measured_media(
          c.kind,c.source_id::uuid,c.merchant_source_id::uuid)) media
        join storage.objects o on o.id=(media->>'id')::uuid and o.version=media->>'version'
        where c.feature='goodies' and not exists(
          select from wantiss_discovery_private.search_visual_signatures v
          where (v.feature,v.kind,v.source_id,v.object_id,v.object_version)=
             (c.feature,c.kind,c.source_id::uuid,o.id,o.version))
        order by c.kind,c.source_id limit {args.limit}
      ) batch;
    """))
    checked = written = failed = 0
    for row in rows:
        try:
            signature = fingerprint(row)
            if signature in ("0"*64, "1"*64):
                raise ValueError("insufficient image detail")
            checked += 1
            if not args.write:
                continue
            kind, source, object_id, version, digest = map(quote, (
                row["kind"], row["source"], str(row["id"]), row["version"], signature,
            ))
            count = sql(f"""
              with saved as (
               insert into wantiss_discovery_private.search_visual_signatures
                 (feature,kind,source_id,object_id,object_version,signature)
               select c.feature,c.kind,c.source_id::uuid,(media->>'id')::uuid,media->>'version',{digest}::bit(64)
               from wantiss_discovery_private.candidates c
               cross join lateral jsonb_array_elements(wantiss_discovery_private.goodies_measured_media(
                 c.kind,c.source_id::uuid,c.merchant_source_id::uuid)) media
               where c.feature='goodies' and c.kind={kind} and c.source_id={source}
               and media->>'id'={object_id} and media->>'version'={version}
               on conflict(feature,kind,source_id) do update set
                 object_id=excluded.object_id,object_version=excluded.object_version,signature=excluded.signature
               returning 1
              ) select count(*) from saved;
            """)
            written += int(count)
        except (OSError, ValueError, subprocess.CalledProcessError):
            failed += 1
    print(json.dumps({"checked": checked, "written": written, "failed": failed}))
    return int(failed > 0)

if __name__ == "__main__":
    raise SystemExit(main())
