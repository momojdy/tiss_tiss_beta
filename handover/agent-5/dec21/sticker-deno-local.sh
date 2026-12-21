#!/usr/bin/env bash
set -euo pipefail

mode="$1"
shift
exec "${WANTISS_STICKER_DENO:-deno}" "$mode" --import-map "$(dirname "$0")/sticker-edge-import-map.json" "$@"
