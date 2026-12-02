# CineAI — device validation before signed release

The automated build proves compilation and packaging, not camera hardware compatibility. Use the latest verified Debug APK. Debug package `com.cineai.camerapro.debug` is distinct from release `com.cineai.camerapro`; their private data is not shared.

## Installed-package checks

CI compiles and executes the instrumentation checks on an Android 15 (API 35) Pixel 2 emulator. This validates package metadata, activity visibility/orientation flags and FileProvider configuration; it does not emulate real camera sensor behavior. To repeat the same checks on an attached device with USB debugging:
```sh
bun run android:sync
cd android
bash ./gradlew :app:connectedDebugAndroidTest
```
The seven checks cover package identity, native activity visibility and orientation, private FileProvider configuration, the bundled HTML entry and absence of a configured remote server URL, MainActivity startup and WebView restrictions, exact byte round trips through the cache FileProvider, and rejection of sharing private internal files. They do not demonstrate offline interaction with every screen, camera sensor behavior, or image quality.

### Verified automated evidence (2026-12-02)

- [PR #30 build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46822488030): 115 web regression tests and seven emulator instrumentation tests passed; debug signature verification and unsigned release assembly passed.
- [PR #31 build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46822758365): 121 web regression tests and three emulator instrumentation tests passed; debug signature verification and unsigned release assembly passed.
- Both changes were merged. The two runs above exercised separate PR snapshots, not a single combined release candidate. Require a successful combined build before treating the combined artifact as verified. Physical-device acceptance and production signing remain outstanding.

## Physical device acceptance

Record Android version, model, camera ID, supported formats and result. Mark unsupported capabilities separately from failures.

| Test | Acceptance |
| --- | --- |
| Offline first launch | Camera and gallery open without account or network. |
| Permissions | Deny and grant camera/microphone; no crash, clear recovery path. |
| Native JPEG | Open camera, focus, zoom, capture; original visible and readable in gallery. |
| Manual exposure / WB / focus | Supported settings accepted, unsupported controls disabled; return to auto and reopen after error. |
| Native RAW | Supported cameras produce readable DNG; unsupported devices explain limitation. Dual RAW+JPEG preserves each confirmed output independently. |
| LUT | Identity and asymmetric test grids; original retained, derivative independently readable; validate 3DL depth and order. |
| Native video | MP4 starts, pauses, resumes, stops, plays; audio on/off and actual duration verified. |
| HDR / stabilization | Only supported modes selectable; inspect saved file metadata and actual behavior, not just UI label. |
| Web recording | Filtered recording plays, audio synchronization checked, no unexpected source switching. |
| Recovery | Background/return, rotate portrait/landscape, stop recording, retry export after low storage. |
| Local data | Restart app, verify captures and imported LUTs remain accessible. |
| Gallery / export | Open, share and export media; preserve original on failure. |
| Release candidate | Install a separately signed APK, repeat core flows and verify upgrade using same signing key. |

Do not mark a physical-device check passed without running it. Back up any existing app data before reinstalling; avoid uninstalling solely to bypass a signature mismatch.
