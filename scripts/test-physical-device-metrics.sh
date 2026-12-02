#!/usr/bin/env bash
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
  'shell getprop ro.boot.qemu') echo 0 ;;
  'shell pm path com.cineai.camerapro.debug') [[ "$CASE" != missing ]] || exit 1; echo package:/data/app/base.apk ;;
  'shell dumpsys meminfo com.cineai.camerapro.debug')
    case "$CASE" in
      stopped) echo 'No process found';;
      wrong-process) printf '** MEMINFO in pid 123 [com.cineai.camerapro.debug:other] **\nTOTAL PSS: 999\n';;
      legacy) printf '** MEMINFO in pid 123 [com.cineai.camerapro.debug] **\nTOTAL 4321 11 12\n';;
      *) printf '** MEMINFO in pid 12 [com.cineai.camerapro.debug:other] **\nTOTAL PSS: 999\n** MEMINFO in pid 123 [com.cineai.camerapro.debug] **\nTOTAL PSS: 4321 TOTAL RSS: 9999\n';;
    esac ;;
  'shell dumpsys battery') [[ "$CASE" != unavailable ]] || exit 1; printf 'temperature: 367\r\n' ;;
  'shell dumpsys thermalservice') [[ "$CASE" != unavailable ]] || exit 1; echo 'Thermal Status: 2' ;;
  *) exit 99 ;;
esac
MOCK
chmod +x "$tmp/adb"
export PATH="$tmp:$PATH"
count=0
check() {
  local scenario=$1 expected=$2 marker=$3 output status=0
  shift 3
  output=$(CASE="$scenario" bash "$root/physical-device-metrics.sh" "$@" 2>&1) || status=$?
  if [[ "$status" != "$expected" || "$output" != *"$marker"* ]]; then
    printf 'FAIL %s: expected %s / %s; got %s / %s\n' "$scenario" "$expected" "$marker" "$status" "$output" >&2
    exit 1
  fi
  count=$((count+1))
  printf 'PASS %s\n' "$scenario"
}
check modern 0 ',1,4321,36.7,2' 1 1
check serial 0 ',1,4321,36.7,2' 1 1 test-device
check legacy 0 ',1,4321,36.7,2' 1 1
check unavailable 0 ',1,4321,NA,NA' 1 1
check stopped 1 'PSS unavailable' 1 1
check wrong-process 1 'PSS unavailable' 1 1
check disconnected 1 'Connect and authorize' 1 1
check emulator 1 'Emulator is not accepted' 1 1
check missing 1 'not installed' 1 1
check bad-count 2 'Usage:' 121 1
check bad-interval 2 'Usage:' 1 61
check leading-zero 2 'Usage:' 01 1
printf '%s regression cases passed (mocked ADB).\n' "$count"
