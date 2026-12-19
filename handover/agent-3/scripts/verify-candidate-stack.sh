#!/usr/bin/env bash
set -euo pipefail

if (( $# != 4 )); then
  printf 'Usage: bash %s REPO REVISION NODE_MODULES OUTPUT\n' "$0" >&2
  exit 2
fi
source_repo=$(realpath "$1")
revision=$(git -C "$source_repo" rev-parse --verify "$2^{commit}")
dependencies=$(realpath -e "$3")
output=$(realpath -m "$4")
agent_home=$(cd "$(dirname "$0")/.." && pwd -P)
mkdir -p "$output"
mkdir "$output/baseline" "$output/candidates"

suites=(
  tests/home-following-preview.test.cjs tests/main-home-refactor.test.cjs tests/home-design-preview.test.cjs
  tests/goodies-settlement.test.cjs tests/goodies-home-copy.test.cjs tests/goodies-vendor-localization.test.cjs
  tests/stayz-buyer-discovery.test.cjs tests/habita-homepage.test.cjs tests/rideza-homepage.test.cjs
  tests/bidz-homepage.test.cjs tests/konsoliss-homepage.test.cjs tests/konsoliss-language-hook.test.cjs
  tests/member-connections-rollout.test.cjs tests/member-profile-activity.test.cjs tests/creator-analytics-date-range.test.cjs
  tests/general-import-phase{2,3,4-8}.test.cjs
)

printf 'Consumer base %s\n' "$revision"
for tree in baseline candidates; do
  git -C "$source_repo" archive "$revision" | tar -x -C "$output/$tree"
  ln -s "$dependencies" "$output/$tree/node_modules"
done

cd "$output/baseline"
base_result=0
node --test --test-concurrency=4 "${suites[@]}" > "$output/baseline.log" 2>&1 || base_result=$?

cd "$output/candidates"
for patch in "$agent_home"/patches/00{06,10,11,12,13,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37}-*.patch; do
  git apply --check "$patch"
  git apply "$patch"
done
node handover/agent-3/scripts/check-membership-source-guard.cjs
candidate_result=0
node --test --test-concurrency=4 "${suites[@]}" > "$output/candidates.log" 2>&1 || candidate_result=$?
node --test --test-name-pattern='WTX-TB-001' tests/home-design-preview.test.cjs > "$output/purchase.log"
node --test --test-name-pattern='Pinduoduo-inspired|Home card photo and text|preview implementation has no network|seller comparison preserves' \
  tests/home-design-preview.test.cjs > "$output/reconciled.log"

printf 'Baseline exit %s\nCandidate exit %s\n' "$base_result" "$candidate_result"
for log in baseline candidates purchase reconciled; do
  printf '%s\n' "$log"
  awk '/^ℹ (tests|pass|fail) / || /^✖ failing tests:/{if ($0 ~ /failing tests:/) exit; print}' "$output/$log.log"
done
exit "$candidate_result"
