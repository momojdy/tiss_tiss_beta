#!/usr/bin/env bash
set -euo pipefail

handover=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
consumer=${HOME_CONSUMER_ROOT:?Set HOME_CONSUMER_ROOT to a detached Consumer checkout}
admin=${TISS_ADMIN_ROOT:?Set TISS_ADMIN_ROOT to a detached Tiss Admin checkout}
mode=${1:---check}
case "$mode" in --check|--apply) ;; *) printf 'Use --check or --apply\n' >&2; exit 2 ;; esac

check_series() {
  local repo=$1
  shift
  git -C "$repo" rev-parse HEAD
  local number patch
  for number in "$@"; do
    local matches=("$handover"/patches/"$number"-*.patch)
    test "${#matches[@]}" -eq 1
    patch=${matches[0]}
    git -C "$repo" apply --check --whitespace=error "$patch"
    if git -C "$repo" apply --reverse --check "$patch" 2>/dev/null; then
      printf '%s also matches in reverse. Inspect the target\n' "$number" >&2
      exit 1
    fi
    printf '%s forward applies, reverse absent\n' "$number"
  done
}

apply_series() {
  local repo=$1
  shift
  local number
  for number in "$@"; do
    git -C "$repo" apply --whitespace=error "$handover"/patches/"$number"-*.patch
  done
  git -C "$repo" diff --check
}

consumer_series=(0036 0042 0046 0047 0049 0051 0052 0054)
admin_series=(0048 0050 0053)
check_series "$consumer" "${consumer_series[@]}"
check_series "$admin" "${admin_series[@]}"
if [[ $mode == --apply ]]; then
  apply_series "$consumer" "${consumer_series[@]}"
  apply_series "$admin" "${admin_series[@]}"
fi
