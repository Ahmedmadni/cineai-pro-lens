# CineAI — device validation before signed release

The automated build proves compilation and packaging, not camera hardware compatibility. Use the latest verified Debug APK. Debug package `com.cineai.camerapro.debug` is distinct from release `com.cineai.camerapro`; their private data is not shared.

## Installed-package checks

CI compiles and executes the instrumentation checks on an Android 15 (API 35) Pixel 2 emulator. This validates package metadata, activity visibility/orientation flags and FileProvider configuration; it does not emulate real camera sensor behavior. To repeat the same checks on an attached device with USB debugging:
```sh
bun run android:sync
cd android
bash ./gradlew :app:connectedDebugAndroidTest
```
These checks confirm package identity, private native activities, orientation flags and the private FileProvider. They do not exercise the sensor or verify image quality.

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
