#!/usr/bin/env bash
# Read-only, host-side sampling. Start the recording manually before running.
set -euo pipefail
export LC_ALL=C
usage() { echo 'Usage: bash scripts/physical-device-metrics.sh [samples:1-120] [interval-seconds:1-60] [adb-serial]' >&2; exit 2; }
fail() { echo "FAIL: $*" >&2; exit 1; }
(( $# <= 3 )) || usage
samples=${1:-12}
interval=${2:-5}
[[ "$samples" =~ ^[1-9][0-9]{0,2}$ && "$interval" =~ ^[1-9][0-9]?$ ]] || usage
(( samples <= 120 && interval <= 60 )) || usage
command -v adb >/dev/null || fail 'adb is required.'
command -v timeout >/dev/null || fail 'GNU timeout is required (Linux/WSL).'
device=(adb -d)
if (( $# == 3 )); then
  [[ -n "$3" ]] || usage
  device=(adb -s "$3")
fi
query() { timeout 15s "${device[@]}" "$@" | tr -d '\r'; }
[[ "$(query get-state)" == device ]] || fail 'Connect and authorize one physical device.'
for prop in ro.kernel.qemu ro.boot.qemu; do
  value=$(query shell getprop "$prop") || fail 'Cannot read device type.'
  [[ "$value" != 1 ]] || fail 'Emulator is not accepted for physical metrics.'
done
pkg=com.cineai.camerapro.debug
paths=$(query shell pm path "$pkg") || fail 'Debug APK is not installed.'
[[ "$paths" == package:* ]] || fail 'Debug APK is not installed.'
# Only numeric samples, never serial, paths, media or logcat.
printf 'utc,sample,main_process_pss_kib,battery_temp_c,thermal_status\n'
for (( i=1; i<=samples; i++ )); do
  mem=$(query shell dumpsys meminfo "$pkg") || fail 'Cannot read memory metrics.'
  # The first process summary is not sufficient if several processes match.
  # Require the named main process, and extract its total PSS only.
  pss=$(awk -v pkg="$pkg" '
    /\*\* MEMINFO in pid / { active = (index($0, "[" pkg "]") > 0); next }
    active && $1 == "TOTAL" && $2 == "PSS:" && $3 ~ /^[0-9]+$/ { print $3; exit }
    active && $1 == "TOTAL" && $2 ~ /^[0-9]+$/ { print $2; exit }
  ' <<< "$mem")
  [[ "$pss" =~ ^[0-9]+$ ]] || fail 'Main app process PSS unavailable; keep the app running.'
  battery=$(query shell dumpsys battery 2>/dev/null) || battery=""
  temp=$(awk '$1 == "temperature:" && $2 ~ /^-?[0-9]+$/ { printf "%.1f", $2 / 10; exit }' <<< "$battery")
  thermal=$(query shell dumpsys thermalservice 2>/dev/null) || thermal=""
  status=$(awk 'tolower($1) == "thermal" && tolower($2) == "status:" && $3 ~ /^[0-6]$/ { print $3; exit }' <<< "$thermal")
  printf '%s,%s,%s,%s,%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$i" "$pss" "${temp:-NA}" "${status:-NA}"
  if (( i < samples )); then sleep "$interval"; fi
done
echo 'Sampling complete; this is measurement only, not a performance or sensor-quality pass.' >&2
