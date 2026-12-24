#!/bin/sh
set -eu
tmp=$(mktemp -d)
trap 'rm -f "$tmp/index" "$tmp/index.lock"; rmdir "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
git read-tree HEAD
for patch in handover/agent-5/patches/006[67]-*.patch handover/agent-1/dec21/glowz-account.patch; do
 git apply --cached "$patch"
 echo "PASS isolated index $patch"
done
git diff --cached --check
