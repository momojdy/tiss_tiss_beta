#!/usr/bin/env bash
set -euo pipefail
export WANTISS_CONSUMER_ROOT=$PWD
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
mkdir -p "$temp/agent-4/scripts" "$temp/agent-1"
cp -r handover/agent-4/{fixtures,manifests} "$temp/agent-4/"
cp -r handover/agent-1/{delivery3,dec17} "$temp/agent-1/"
python3 handover/agent-1/dec21/merchant-upgrade.py stayz > "$temp/upgrade.sql"
cp handover/agent-1/dec21/manager-lock.unversioned.sql "$temp/manager.sql"
testfile=stayz-publication.native.test.cjs
sed '/^    const \[business, foreignBusiness/i\    await db.query(fixture("../../manager.sql")); await db.query(fixture("../../upgrade.sql"));' "handover/agent-4/scripts/$testfile" > "$temp/agent-4/scripts/$testfile"
test "$(grep -c 'manager.sql' "$temp/agent-4/scripts/$testfile")" = 1
node "$temp/agent-4/scripts/$testfile"
