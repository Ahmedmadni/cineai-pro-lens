#!/usr/bin/env bash
# Test fixtures only. Never use a production keystore or real signing credentials.
set -euo pipefail
umask 077
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
cd "$work"
javac -d . "$root/scripts/AndroidReleaseSigning.java"
keytool -genkeypair -alias fixture -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Temporary Test Only' -storetype PKCS12 -keystore fixture.p12 -storepass fixturepass -keypass fixturepass >/dev/null 2>&1
keytool -exportcert -alias fixture -keystore fixture.p12 -storepass fixturepass -file cert.der >/dev/null 2>&1
cert="$(sha256sum cert.der | cut -d' ' -f1)"
export CINEAI_STORE_PASSWORD=fixturepass CINEAI_KEY_PASSWORD=fixturepass CINEAI_KEY_ALIAS=fixture CINEAI_KEYSTORE_BASE64="$(base64 -w0 fixture.p12)"
count=0
pass() { count=$((count+1)); printf 'PASS: %s\n' "$1"; }
reject() {
  local label="$1"; shift
  if "$@" >reject.log 2>&1; then echo "Unexpected success: $label"; exit 1; fi
  pass "$label"
}
java AndroidReleaseSigning prepare copy.p12 keystore.properties
cmp fixture.p12 copy.p12
pass "exact keystore reconstruction"
reject "existing signing path" java AndroidReleaseSigning prepare copy.p12 keystore.properties
reject "missing alias" env -u CINEAI_KEY_ALIAS java AndroidReleaseSigning prepare missing.p12 missing.properties
reject "invalid Base64" env CINEAI_KEYSTORE_BASE64='!' java AndroidReleaseSigning prepare bad.p12 bad.properties
printf fixture >BundleConfig.pb
printf payload >payload.txt
jar cf unsigned.aab BundleConfig.pb payload.txt
cp unsigned.aab signed.aab
jarsigner -keystore fixture.p12 -storepass fixturepass signed.aab fixture >/dev/null 2>&1
java AndroidReleaseSigning verify-bundle signed.aab "$cert"
pass "valid fixture signature"
reject "unsigned bundle" java AndroidReleaseSigning verify-bundle unsigned.aab "$cert"
reject "unexpected signer" java AndroidReleaseSigning verify-bundle signed.aab "$(printf '%064d' 0)"
cp signed.aab tampered.aab
printf modified >payload.txt
jar uf tampered.aab payload.txt
reject "modified signed payload" java AndroidReleaseSigning verify-bundle tampered.aab "$cert"
cp signed.aab extra.aab
printf unsigned >extra.txt
jar uf extra.aab extra.txt
reject "unsigned added payload" java AndroidReleaseSigning verify-bundle extra.aab "$cert"
jar cf missing-config.aab payload.txt
jarsigner -keystore fixture.p12 -storepass fixturepass missing-config.aab fixture >/dev/null 2>&1
reject "missing bundle configuration" java AndroidReleaseSigning verify-bundle missing-config.aab "$cert"
echo "$count signing fixture checks passed"
