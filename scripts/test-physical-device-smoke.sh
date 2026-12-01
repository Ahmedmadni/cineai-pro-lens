#!/usr/bin/env bash
# Regression tests use a fake adb; they never contact a real device.
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cat > "$tmp/adb" <<'MOCK'
#!/usr/bin/env bash
set -eu
case "$1" in
  -d) shift ;;
  -s) [[ "$2" == test-device ]] || exit 99; shift 2 ;;
  *) exit 99 ;;
esac
case "$*" in
  get-state) [[ "$CASE" != disconnected ]] || exit 1; echo device ;;
  'shell getprop ro.kernel.qemu') [[ "$CASE" != emulator ]] || { echo 1; exit 0; }; echo 0 ;;
  'shell getprop ro.boot.qemu') [[ "$CASE" != boot-emulator ]] || { echo 1; exit 0; }; echo 0 ;;
  'shell getprop ro.build.version.sdk')
    case "$CASE" in old) echo 23;; malformed) echo unknown;; *) echo 35;; esac ;;
  'shell pm path com.cineai.camerapro.debug') [[ "$CASE" != missing ]] || exit 1; echo package:/data/app/base.apk ;;
  'shell am start -W -n com.cineai.camerapro.debug/com.cineai.camerapro.MainActivity')
    case "$CASE" in timeout) echo 'Status: timeout';; launch-error) printf 'Status: ok\nError: launch failed\n';; command-failed) exit 1;; *) printf 'Status: ok\r\n';; esac ;;
  *) exit 99 ;;
esac
MOCK
chmod +x "$tmp/adb"
export PATH="$tmp:$PATH"
count=0
check() {
  local scenario=$1 expected=$2 marker=$3 output status=0
  shift 3
  output=$(CASE="$scenario" bash "$root/physical-device-smoke.sh" "$@" 2>&1) || status=$?
  if [[ "$status" != "$expected" || "$output" != *"$marker"* ]]; then
    printf 'FAIL %s: expected %s / %s; got %s / %s\n' "$scenario" "$expected" "$marker" "$status" "$output" >&2
    exit 1
  fi
  count=$((count + 1))
  printf 'PASS %s\n' "$scenario"
}
check ok 0 'NOT TESTED:'
check serial 0 'PASS:' test-device
check disconnected 1 'Connect and authorize'
check emulator 1 'An emulator'
check boot-emulator 1 'An emulator'
check old 1 'API 24'
check malformed 1 'API 24'
check missing 1 'not installed'
check timeout 1 'successful launch'
check launch-error 1 'launch error'
check command-failed 1 'launch command failed'
check bad-args 2 'Usage:' a b
printf '%s regression cases passed (mocked ADB).\n' "$count"
