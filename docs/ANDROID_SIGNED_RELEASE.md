# Signed Android release

Debug and unsigned optimized builds are not production releases. This workflow is manually dispatched on main only, with read-only repository permissions and a separate android-release environment. It does not publish a GitHub Release or upload to Play.

## One-time setup by the signing-key owner

In repository Settings > Environments, create android-release, restrict deployment branches to main and configure approval protection if available. Set the following environment secrets privately:

- ANDROID_KEYSTORE_BASE64: base64 of the existing production/upload keystore.
- ANDROID_STORE_PASSWORD
- ANDROID_KEY_ALIAS
- ANDROID_KEY_PASSWORD

Set environment variable ANDROID_SIGNER_SHA256 to the expected signing certificate SHA-256 fingerprint (with or without colons). Obtain it independently using keytool -list -v -keystore <your-keystore>. Do not paste passwords or keystores into chat, source control, workflow logs or issue descriptions. Keep a secure backup and retain the same key for APK upgrades. If Play App Signing is used, upload-key and Play distribution-key identities may differ.

After physical device acceptance and version-code review, manually run Build signed Android release from main. The workflow builds both APK and AAB, verifies the APK signature and expected certificate, verifies the certificate of every signed AAB payload entry, checks the production package identity, removes temporary signing files, and uploads only the verified artifacts. Missing configuration or verification failure blocks artifact upload. The current versionCode is 1; increment it before subsequent store releases.

This configuration cannot be treated as a signed release until a workflow actually runs successfully with the owner's credentials. No signing key is created by this workflow. Test the signed APK separately because it uses a different application ID from the debug build.

## Signing verifier regression tests

The exact Java helper at blob 9a28d92cec11598f83169d8fe1aec7d440a9d5d4 was compiled with OpenJDK 21 and passed ten independent local fixture checks: byte-identical temporary keystore reconstruction; existing-path, missing-alias and invalid-Base64 rejection; correct certificate acceptance; rejection of unsigned, wrong-signer, modified, appended-unsigned and missing-config bundle fixtures. The fixtures are synthetic signed JARs with an AAB-like payload, not Android bundles produced by Gradle. No real signing credential is needed or used. CI runs these checks via bash scripts/test-android-release-signing.sh; actual release signing and physical device acceptance remain separate gates.
