#!/usr/bin/env bash
set -euo pipefail

adb_bin=${ADB_BIN:-adb}
printf 'Host: %s %s\n' "$(uname -s)" "$(uname -m)"
if [[ -c /dev/kvm && -r /dev/kvm && -w /dev/kvm ]]; then
  printf 'KVM is accessible.\n'
else
  printf 'KVM is unavailable.\n'
fi
if command -v maestro >/dev/null; then maestro --version; fi
if command -v agent-device >/dev/null; then agent-device --version; fi

if command -v "$adb_bin" >/dev/null; then
  "$adb_bin" version | sed -n '1,2p'
  devices=$("$adb_bin" devices)
  count=$(awk '$2=="device"{n++} END{print n+0}' <<< "$devices")
  printf 'Authorized Android devices: %s\n' "$count"
else
  printf 'ADB is unavailable.\n'
fi
if command -v xcrun >/dev/null; then
  xcrun simctl list devices booted -j | python3 -c '
import json,sys
devices=json.load(sys.stdin)["devices"]
print("Booted iOS simulators:",sum(item["state"]=="Booted" for group in devices.values() for item in group))
'
else
  printf 'Xcode simulator tooling is unavailable.\n'
fi
printf 'Preflight only. App installation and acceptance require a separate isolated test run.\n'
