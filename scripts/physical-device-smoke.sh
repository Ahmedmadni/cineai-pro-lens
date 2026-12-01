#!/usr/bin/env bash
# Non-destructive Android physical-device smoke check. Does not test sensor quality.
set -euo pipefail
export LC_ALL=C

if (( $# > 1 )); then
  echo 'Usage: bash scripts/physical-device-smoke.sh [adb-serial]' >&2
  exit 2
fi
command -v adb >/dev/null || { echo 'adb is required (Android platform-tools).' >&2; exit 2; }
if (( $# == 1 )); then
  device=(adb -s "$1")
else
  device=(adb -d)
fi
pkg=com.cineai.camerapro.debug
activity=com.cineai.camerapro.MainActivity
fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }
state=$("${device[@]}" get-state) || fail 'Connect and authorize one physical Android device.'
[[ "$state" == device ]] || fail 'Device is not ready.'
for prop in ro.kernel.qemu ro.boot.qemu; do
  value=$("${device[@]}" shell getprop "$prop" | tr -d '\r')
  [[ "$value" != 1 ]] || fail 'An emulator cannot satisfy the physical-device smoke check.'
done
sdk=$("${device[@]}" shell getprop ro.build.version.sdk | tr -d '\r')
[[ "$sdk" =~ ^[0-9]+$ ]] && (( sdk >= 24 )) || fail 'Android API 24 or newer is required.'
paths=$("${device[@]}" shell pm path "$pkg" | tr -d '\r') || fail 'Debug APK is not installed.'
[[ "$paths" == package:* ]] || fail 'Debug APK is not installed.'
output=$("${device[@]}" shell am start -W -n "$pkg/$activity" | tr -d '\r') || fail 'Activity launch command failed.'
printf '%s\n' "$output"
grep -Eq '^Status: ok[[:space:]]*$' <<< "$output" || fail 'Activity did not report a successful launch.'
if grep -Eq '^(Error:|Exception|Status: (timeout|error))' <<< "$output"; then
  fail 'Android reported an activity launch error.'
fi
printf 'PASS: debug package present and activity launch accepted (API %s).\n' "$sdk"
printf 'NOT TESTED: sensor, preview, JPEG/DNG, video, audio, HDR, stabilization, or UI behavior.\n'
