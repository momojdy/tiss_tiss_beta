#!/usr/bin/env bash
set -euo pipefail

handover=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
consumer=${HOME_CONSUMER_ROOT:?Set HOME_CONSUMER_ROOT to a clean detached Consumer checkout}
admin=${TISS_ADMIN_ROOT:?Set TISS_ADMIN_ROOT to the current Admin checkout}
mode=${1:---check}
case "$mode" in --check|--apply) ;; *) echo 'Use --check or --apply' >&2; exit 2 ;; esac
with_booking=false
defer_availability=false
for option in "${@:2}"; do
  case "$option" in
    --with-0067-integrated) with_booking=true ;;
    --defer-0066) defer_availability=true ;;
    *) echo 'Supported options: --with-0067-integrated, --defer-0066' >&2; exit 2 ;;
  esac
done
git -C "$consumer" diff --quiet HEAD --
git -C "$consumer" diff --cached --quiet
if $with_booking; then
  booking=("$handover"/patches/0067-*.patch)
  test "${#booking[@]}" -eq 1
  git -C "$consumer" apply --reverse --check "${booking[0]}"
  printf '0067 exact reverse check passed on the supplied Consumer revision\n'
fi
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
registry=src/content/accountSurfaceCopy.json
editor=src/features/admin/screens/content/accountSurfaceCopy.json
voucher_key=dictionary.account.vendor.generalvoucherdrafts

printf 'Consumer '; git -C "$consumer" rev-parse HEAD
printf 'Admin '; git -C "$admin" rev-parse HEAD

# Both 0047 and 0059 append at the same original EOF. Recover the original
# authored voucher row from 0059, verify it against the integrated editor, and
# retain the Glowz rows already staged by 0047.
voucher=("$handover"/patches/0059-*.patch)
test "${#voucher[@]}" -eq 1
export GIT_INDEX_FILE="$scratch/voucher.index"
git -C "$consumer" read-tree HEAD
git -C "$consumer" apply --cached --whitespace=error --include="$registry" "${voucher[0]}"
git -C "$consumer" show ":$registry" > "$scratch/original-voucher.json"
git -C "$admin" show "HEAD:$editor" > "$scratch/current-admin.json"

export GIT_INDEX_FILE="$scratch/consumer.index"
git -C "$consumer" read-tree HEAD
for id in 0036 0042 0046 0047 0049 0051 0052 0054 0055 0058 0059 0061 0062 0065 0066 0067; do
  if [[ $id == 0067 && $with_booking == true ]]; then continue; fi
  if [[ $id == 0066 && $defer_availability == true ]]; then
    printf '0066 deferred while its workspace adapters are pending\n'
    continue
  fi
  patch=("$handover"/patches/"$id"-*.patch)
  test "${#patch[@]}" -eq 1
  if [[ $id == 0059 ]]; then
    git -C "$consumer" apply --cached --whitespace=error --exclude="$registry" "${patch[0]}"
    git -C "$consumer" show ":$registry" > "$scratch/current-consumer.json"
    node - "$scratch" "$voucher_key" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [dir, key] = process.argv.slice(2);
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const exact = JSON.parse(read('original-voucher.json')).filter(row => row.key === key);
const admin = JSON.parse(read('current-admin.json')).filter(row => row.key === key);
assert.equal(exact.length, 1);
assert.deepEqual(admin, exact);
const source = read('current-consumer.json');
assert.equal(JSON.parse(source).some(row => row.key === key), false);
const row = JSON.stringify(exact[0], null, 2).split('\n').map(line => '  ' + line).join('\n');
const result = source.trimEnd().replace(/\n\]$/, ',\n' + row + '\n]\n');
assert.deepEqual(JSON.parse(result).at(-1), exact[0]);
fs.writeFileSync(path.join(dir, 'merged-consumer.json'), result);
NODE
    blob=$(git -C "$consumer" hash-object -w "$scratch/merged-consumer.json")
    git -C "$consumer" update-index --cacheinfo "100644,$blob,$registry"
    printf '0059 existing authored row merged and verified against Admin\n'
  elif [[ $id == 0062 ]]; then
    translation=src/lib/profileExtraText.ts
    git -C "$consumer" apply --cached --whitespace=error --exclude="$translation" "${patch[0]}"
    # The earlier Published Works fallback adds a row in the old context.
    git -C "$consumer" apply --cached -C1 --whitespace=error --include="$translation" "${patch[0]}"
    printf '0062 applies with the existing Published Works fallback retained\n'
  else
    git -C "$consumer" apply --cached --whitespace=error "${patch[0]}"
    printf '%s applies\n' "$id"
  fi
done
git -C "$consumer" diff --cached --check
git -C "$consumer" diff --cached --binary > "$scratch/series.patch"
unset GIT_INDEX_FILE
git -C "$consumer" apply --check --whitespace=error "$scratch/series.patch"
if [[ $mode == --apply ]]; then
  git -C "$consumer" apply --whitespace=error "$scratch/series.patch"
  git -C "$consumer" diff --check
fi
