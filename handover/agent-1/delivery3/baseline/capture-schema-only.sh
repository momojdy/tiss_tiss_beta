#!/usr/bin/env bash
set -euo pipefail
umask 077
script_root=$(cd "$(dirname "$0")" && pwd -P)
exec python3 "$script_root/capture-schema-only.py" "$@"
