#!/usr/bin/env bash
# Run only on the disposable API 28 CI emulator.
set -euo pipefail
[[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" == 1 ]]
[[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" == 28 ]]
cd android
package=com.cineai.camerapro.debug
run_case() {
  local selector="$1" label="$2" status=0
  # Never reset a physical device or a production package. Gradle may already
  # have uninstalled the debug app following the previous instrumentation run.
  if adb shell pm path "$package" | grep -q '^package:'; then
    adb shell pm clear "$package" | grep -q Success
  fi
  bash ./gradlew :app:connectedDebugAndroidTest "-Pandroid.testInstrumentationRunnerArguments.class=$selector" --no-daemon || status=$?
  mkdir -p "legacy-storage-results/$label"
  for dir in app/build/outputs/androidTest-results app/build/reports/androidTests; do
    if [[ -d "$dir" ]]; then cp -R "$dir" "legacy-storage-results/$label/"; fi
  done
  return "$status"
}
run_case 'com.cineai.camerapro.LegacyStoragePermissionTest#stagedDenialThenCompatibilityGrant' staged-denial
run_case 'com.cineai.camerapro.LegacyStoragePermissionTest#compatibilityDenialThenStagedGrant' compatibility-denial
run_case 'com.cineai.camerapro.LegacyMediaPublicationTest' publication
