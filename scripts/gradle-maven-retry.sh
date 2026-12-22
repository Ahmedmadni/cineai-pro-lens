#!/usr/bin/env bash
# Retry only the transient Maven Central throttling observed in hosted builds.
# Always expose Gradle's output and exit status; test/compiler failures stay red.
set -euo pipefail

if (( $# == 0 )); then
  echo "Usage: $0 COMMAND [ARGS...]" >&2
  exit 2
fi

log="$(mktemp)"
trap 'rm -f -- "$log"' EXIT
delays=(60 120 240)
for ((attempt=0; attempt<=${#delays[@]}; attempt++)); do
  if "$@" 2>&1 | tee "$log"; then
    exit 0
  else
    statuses=("${PIPESTATUS[@]}")
  fi
  # A logging failure must not mask the command result or trigger a retry.
  status=${statuses[0]}
  if (( statuses[1] != 0 )); then
    exit "${statuses[1]}"
  fi

  if (( attempt == ${#delays[@]} )); then
    exit "$status"
  fi
  if ! grep -Eiq 'https://repo\.maven\.apache\.org/maven2/[^[:space:]]+.*Received status code 429' "$log"; then
    exit "$status"
  fi
  # Do not retry compilation/test failures even if a separate dependency also
  # happened to be throttled in the same invocation.
  if grep -Eiq '(^|[[:space:]])(error:|e: file:)|Compilation (error|failed)|There were failing tests|tests completed, [1-9][0-9]* failed' "$log"; then
    exit "$status"
  fi

  delay=${delays[attempt]}
  echo "::warning::Maven Central returned HTTP 429; retrying in ${delay}s ($((attempt + 2))/$((${#delays[@]} + 1)))"
  sleep "$delay"
done
