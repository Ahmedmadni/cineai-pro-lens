#!/usr/bin/env bash
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/bin"
cat > "$tmp/bin/sleep" <<'SLEEP'
#!/usr/bin/env bash
printf '%s\n' "$1" >> "$SLEEP_LOG"
SLEEP
cat > "$tmp/bin/fake-gradle" <<'GRADLE'
#!/usr/bin/env bash
set -euo pipefail
count=0
[[ ! -e "$COUNT_LOG" ]] || read -r count < "$COUNT_LOG"
count=$((count + 1))
echo "$count" > "$COUNT_LOG"
printf '%s\n' "$@" > "$ARG_LOG"
throttle() {
  echo "Could not GET 'https://repo.maven.apache.org/maven2/org/example/lib/1/lib-1.pom'. Received status code 429 from server: Too Many Requests"
}
case "$SCENARIO" in
  pass) exit 0 ;;
  transient) if (( count < 3 )); then throttle; exit 42; fi ;;
  persistent) throttle; exit 42 ;;
  compiler) echo "e: file:///src/Example.kt:1:1 Unresolved reference"; exit 3 ;;
  mixed) throttle; echo "Compilation error. See log for more details"; exit 3 ;;
  mixed-test) throttle; echo "14 tests completed, 1 failed"; exit 4 ;;
  unrelated) echo "Could not GET 'https://example.invalid/pkg'. Received status code 429 from server: Too Many Requests"; exit 5 ;;
esac
GRADLE
chmod +x "$tmp/bin/"*
export PATH="$tmp/bin:$PATH" SLEEP_LOG="$tmp/sleep" COUNT_LOG="$tmp/count" ARG_LOG="$tmp/args"
run_case() {
  local scenario="$1" expected_status="$2" expected_count="$3" expected_delays="$4" status=0
  rm -f -- "$COUNT_LOG" "$ARG_LOG" "$SLEEP_LOG"
  SCENARIO="$scenario" bash "$repo/scripts/gradle-maven-retry.sh" fake-gradle testDebugUnitTest assembleDebug --no-daemon > "$tmp/output" 2>&1 || status=$?
  [[ "$status" == "$expected_status" ]] || { cat "$tmp/output"; echo "wrong exit status for $scenario: $status"; exit 1; }
  [[ "$(cat "$COUNT_LOG")" == "$expected_count" ]]
  [[ "$(cat "$ARG_LOG")" == $'testDebugUnitTest\nassembleDebug\n--no-daemon' ]]
  actual_delays=""
  [[ ! -f "$SLEEP_LOG" ]] || actual_delays="$(paste -sd, "$SLEEP_LOG")"
  [[ "$actual_delays" == "$expected_delays" ]]
  printf 'PASS %s (exit=%s, calls=%s, delays=%s)\n' "$scenario" "$status" "$(cat "$COUNT_LOG")" "$actual_delays"
}
run_case pass 0 1 ''
run_case transient 0 3 '60,120'
run_case persistent 42 4 '60,120,240'
run_case compiler 3 1 ''
run_case mixed 3 1 ''
run_case mixed-test 4 1 ''
run_case unrelated 5 1 ''
