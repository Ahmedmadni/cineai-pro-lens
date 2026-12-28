#!/usr/bin/env bash
# Run only on the disposable API 28 CI emulator.
set -euo pipefail
[[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" == 1 ]]
[[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" == 28 ]]
cd android
package=com.cineai.camerapro.debug
# Record the actual WebView provider and boot state before instrumentation.
mkdir -p legacy-storage-results
adb shell dumpsys webviewupdate > legacy-storage-results/webview-provider.txt
adb shell getprop > legacy-storage-results/device-properties.txt
run_case() {
  local selector="$1" label="$2" status=0
  # Never reset a physical device or a production package. Gradle may already
  # have uninstalled the debug app following the previous instrumentation run.
  if adb shell pm path "$package" | grep -q '^package:'; then
    if ! adb shell pm clear "$package" | grep -q Success; then
      echo "::error::Could not reset the debug app for $label"
      return 1
    fi
  fi
  mkdir -p "legacy-storage-results/$label" || return
  # Keep per-case renderer/ANR diagnostics even if the test fails.
  adb logcat -c || return
  bash ./gradlew :app:connectedDebugAndroidTest "-Pandroid.testInstrumentationRunnerArguments.class=$selector" --no-daemon || status=$?
  adb logcat -d -v threadtime > "legacy-storage-results/$label/logcat.txt" || true
  adb shell dumpsys activity activities > "legacy-storage-results/$label/activities.txt" || true
  for dir in app/build/outputs/androidTest-results app/build/reports/androidTests; do
    if [[ -d "$dir" ]]; then cp -R "$dir" "legacy-storage-results/$label/" || true; fi
  done
  return "$status"
}
failures=()
run_case 'com.cineai.camerapro.LegacyStoragePermissionTest#stagedDenialThenCompatibilityGrant' staged-denial || failures+=(staged-denial)
run_case 'com.cineai.camerapro.LegacyStoragePermissionTest#compatibilityDenialThenStagedGrant' compatibility-denial || failures+=(compatibility-denial)
run_case 'com.cineai.camerapro.LegacyMediaPublicationTest' publication || failures+=(publication)

if (( ${#failures[@]} > 0 )); then
  echo "::error::Android 9 legacy storage failures: ${failures[*]}"
  exit 1
fi
