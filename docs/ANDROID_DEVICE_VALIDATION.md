# CineAI — device validation before signed release

The automated build proves compilation and packaging, not camera hardware compatibility. Use the latest verified Debug APK. Debug package `com.cineai.camerapro.debug` is distinct from release `com.cineai.camerapro`; their private data is not shared.

## Installed-package checks

CI compiles and executes the instrumentation checks on an Android 15 (API 35) Pixel 2 emulator. This validates package metadata, activity visibility/orientation flags and FileProvider configuration; it does not emulate real camera sensor behavior. To repeat the same checks on an attached device with USB debugging:
```sh
bun run android:sync
cd android
bash ./gradlew :app:connectedDebugAndroidTest
```
The original seven checks cover package identity, native activity visibility and orientation, private FileProvider configuration, the bundled HTML entry and absence of a configured remote server URL, MainActivity startup and WebView restrictions, exact byte round trips through the cache FileProvider, and rejection of sharing private internal files. They do not demonstrate offline interaction with every screen, camera sensor behavior, or image quality.

### Verified automated evidence (2026-12-02)

- [PR #30 build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46822488030): 115 web regression tests and seven emulator instrumentation tests passed; debug signature verification and unsigned release assembly passed.
- [PR #31 build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46822758365): 121 web regression tests and three emulator instrumentation tests passed; debug signature verification and unsigned release assembly passed.
- [PR #32 combined build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46833084451): 121 web regression tests and seven emulator instrumentation tests passed in one build; unsigned release assembly and debug signature verification passed. [Verified debug APK ZIP](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/46833084451/artifacts/15581722946). Physical-device acceptance and production signing remain outstanding.

### Verified automated evidence (2026-12-06)

- [PR #44 combined build](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/47611543374): 129 web regression tests in 34 files and 20 Android 15 instrumentation tests passed, with no skipped or failed instrumentation tests. Debug APK signature v2 verified; optimized unsigned release APK/AAB built successfully.
- [Latest verified debug APK ZIP](https://github.com/Ahmedmadni/cineai-pro-lens/actions/runs/47611543374/artifacts/15972255769).
- Additional instrumentation covers verified MediaStore image/video publication and rollback, H.264 synthetic-frame decoding after export, AAC/AVC presentation timestamp preservation, JPEG and opaque DNG byte transport, RAW export retry recovery after name conflicts and deletion, and concurrent same-process export deduplication.
- Synthetic fixtures do not establish sensor RAW decoding, microphone recording, lip sync during capture, physical-device performance, or cross-process export safety. The production signing and physical-device acceptance gates remain open.

### Installed camera UI interaction gate

The Android 15 emulator test suite also opens the installed app, queries the bundled WebView for the camera's actual accessible gallery button, and checks that clicking it opens and closes the gallery. It accepts either the empty-library overlay or the gallery browser when the camera stream is unavailable. This requires React hydration (a static HTML shell alone cannot pass). It does not simulate a physical touch, capture a sensor image, or prove all screens work offline.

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

## Read-only physical-device performance sampling

From Linux/WSL with ADB and GNU timeout installed, connect and authorize a physical Android device, install the verified debug APK, and open CineAI. Capture an idle baseline and then start a representative recording manually; run the same sampling command during recording and after stopping:

```sh
bash scripts/physical-device-metrics.sh 12 5 > cineai-recording-metrics.csv
```

Use distinct output filenames for each phase. Optional third argument selects an ADB serial; the script does not write it into the CSV. Each row records UTC, sample index, main-process PSS in KiB, battery temperature in Celsius, and Android thermal status (0–6). The sampling interval excludes command latency. Missing temperature/status is NA, not zero; missing main-process PSS aborts sampling, and a partial CSV must not be treated as a complete run. WebView renderer and GPU memory may be separate from main-process PSS; battery temperature is not CPU/sensor temperature. Compare sustained trends and actual recording behavior, not one universal pass threshold. The script performs no capture, permission changes, app data removal, or thermal overrides. Do not continue recording if the device becomes excessively hot or displays a thermal warning.
