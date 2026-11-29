# CineAI Camera Pro — Android Native Build

The product ships as a real Android application. The React/TypeScript camera app
is the entire experience; Android provides the shell, permissions, and hardware
bridges. Core capture, processing and gallery stay on-device without accounts or a database. Android photo coaching uses local exposure and sharpness heuristics; the optional online web coach uses a server.

## Architecture

```text
React app (src/features/camera)
        │  talks only to interfaces
        ▼
src/features/platform/native/
  types.ts        capability + provider contracts
  capabilities.ts runtime detection (web / android)
  bridge.ts       haptics, MediaStore save, share, system bars, orientation
  permissions.ts  camera / mic runtime permissions
  hooks.ts        hardware back, app lifecycle, immersive chrome
  camera/CameraProvider.ts   swappable camera implementation
        ▼
Capacitor bridge  ──►  android/  (Kotlin shell + MediaStorePlugin)
```

Every bridge call has a browser fallback, so `bun run dev` and the deployed web
build keep working unchanged.

### Camera2 hardware inventory

The Pro panel can query Camera2 characteristics through the read-only CameraHardware bridge. Hardware support for RAW, manual sensor and physical cameras does not imply support in the active WebView capture path. The bridge never opens a camera session.

### Swapping in CameraX later

`CameraProvider` is the only camera contract the app knows. To move to native
CameraX, implement the interface against a Capacitor plugin and call
`registerCameraProvider(myCameraXProvider)` once at boot. No UI/component code
changes.

## Native surfaces wired today

| Feature | Native path | Web fallback |
| --- | --- | --- |
| Haptics | Capacitor Haptics → Vibrator | `navigator.vibrate` |
| Save photo/video | `MediaStoreBridge.saveMedia` (gallery) | Blob download |
| Share | Native share sheet | Web Share API |
| Hardware back | `App.backButton` → closes panels, stops REC, minimises | history/popstate |
| Lifecycle | `App.appStateChange` → releases camera in background | `visibilitychange` |
| Keep awake | `FLAG_KEEP_SCREEN_ON` | Screen Wake Lock API |
| Orientation | ScreenOrientation lock | `screen.orientation.lock` |
| Immersive chrome | Edge-to-edge + cutout `shortEdges` | CSS safe-area insets |

Runtime status is visible in the developer dashboard (`Ctrl+Shift+K` → `native`).

## Permissions

Declared in `android/app/src/main/AndroidManifest.xml`: CAMERA, RECORD_AUDIO,
MODIFY_AUDIO_SETTINGS, VIBRATE, WAKE_LOCK, READ_MEDIA_IMAGES/VIDEO (API 33+),
legacy storage capped by `maxSdkVersion`. Runtime prompts are triggered from JS
through `getUserMedia()` and Capacitor's original BridgeWebChromeClient, which handles the OS permission prompt and file chooser.

## Build (APK / AAB)

Requirements on the build machine: JDK 21, Android SDK (API 36) + build tools,
Bun. Android Studio installs both automatically.

```bash
bun install
bun run android:sync            # vite build + static shell + capacitor sync
bun run android:open            # open in Android Studio
bun run android:build:debug     # debug APK   → android/app/build/outputs/apk/debug/app-debug.apk
bun run android:build:apk       # release APK → android/app/build/outputs/apk/release/app-release.apk
bun run android:build:release   # release AAB → android/app/build/outputs/bundle/release
bun run android:clean           # gradle clean
```

`android:sync` runs `scripts/build-android-web.mjs` (a separate Nitro build using the node-server preset), then prerenders `/`, `/camera` and `/plugins` and verifies the referenced local assets in `dist/client`. Finally, `cap sync android` copies that directory into `android/app/src/main/assets/public`. The temporary server is used only during the build; no server is required for core Android camera features.

### Release signing

```bash
keytool -genkey -v -keystore android/release.keystore -alias cineai \
        -keyalg RSA -keysize 2048 -validity 10000
cp android/keystore.properties.example android/keystore.properties  # fill in values
```

Never commit `keystore.properties` or the keystore itself. Without them Gradle
still builds, but the release artifact is unsigned and cannot be installed or
uploaded. Release builds enable R8 shrinking with rules in
`android/app/proguard-rules.pro`.

### CI

`.github/workflows/android-apk.yml` builds a debug APK on demand
(`workflow_dispatch`), branch pushes or on a `v*` tag and uploads it as a build artifact.

Targets: `minSdk 24`, `compileSdk`/`targetSdk 36`, Java/Kotlin 21, AAB with
language/density/ABI splits.

## Orientation

The activity is `fullSensor` and handles orientation changes itself
(`configChanges`), so the camera stream is never torn down on rotation. The UI
re-lays out through `useOrientation()`; `lockOrientation()` is available for
modes that need a fixed frame.

## Recording memory guard

The WebView MediaRecorder retains chunks in a temporary session. A soft 128 MiB limit (256 MiB when deviceMemory reports at least 6 GB) stops the recorder and retains its final chunk rather than cutting the container. It is not a hard heap limit; the final chunk and existing gallery items add memory pressure. Long uninterrupted recording requires a separate native file-backed capture path. Browser storage quota and the thermal heuristic are estimates, not free disk space or sensor temperature.

## Bounded media export

Android export stages blobs in private cache in sequential 512 KiB chunks, checks the exact byte length and streams the staged file into MediaStore with a 64 KiB copy buffer. Failed publication deletes its partial gallery row; the client removes the staged file in a finally block. Android API 24–28 asks for legacy write permission. This reduces export duplication but does not yet replace the temporary recording buffer or make the in-app gallery durable.

## Local gallery persistence

The in-app gallery saves media blobs and capture metadata to IndexedDB on the local device. Object URLs are reconstructed on launch and released on removal or unmount. Writes and deletes are serialized, with visible storage failures. Gallery deletion removes the local record, not a separately exported MediaStore file. Browser/Android app-data clearing or storage eviction can remove these records; important media should still be exported. The current gallery restores blob references on startup, and long video capture is still memory-buffered.

## File-backed recording (OPFS)

When the runtime supports OPFS writable files, MediaRecorder chunks are written sequentially to a private origin file and the gallery stores only its reference and metadata. A 16 MiB pending-write soft limit finalizes the recording if storage falls behind. Unsupported runtimes retain the conservative in-memory path. Disk errors surface to the user; interrupted/abandoned OPFS files may require later cleanup. This is still MediaRecorder/WebView, not CameraX; long-session and restart tests on real Android hardware remain necessary.

Finalization persists gallery metadata before publishing a capture to React, including normal camera-route teardown. Storage failures stop the active owner and are surfaced; arbitrary process death during recording can still leave abandoned files, which are not silently deleted or presented as playable recordings.

## Experimental native CameraX photo path

The Pro panel on Android exposes an opt-in native activity using CameraX 1.4.2, LifecycleCameraController and PreviewView. It suspends WebView capture and waits for pending stream requests to settle before launching. JPEG photos go to the system gallery; pinch zoom and tap focus are handled by CameraX. Closing the activity resumes WebView capture. Native video, RAW, manual ISO/shutter, physical lens selection, in-app import and filter integration remain separate tasks. Real-device permission, handoff, rotation and capture tests are required.

Native CameraX photo controls now include a linear zoom slider using live ZoomState, exposure compensation using the current camera's supported index range and step, and a torch toggle only for cameras with a flash unit. Controls are disabled while switching cameras or capturing. This is exposure compensation, not sensor ISO/shutter control; zoom ratio does not identify a physical lens.

CameraX waits for asynchronous initialization, checks available front/back cameras before binding, selects an available camera if the preferred facing is missing and disables switching on single-camera devices. The APK workflow cancels superseded runs on the same ref to avoid redundant builds. This does not resolve account-level Actions restrictions, if any. Verify runner availability and billing separately when jobs fail before setup with no logs.

### Manual sensor controls

The native CameraX photo activity queries the selected camera's advertised manual-sensor capability and ISO/exposure-time ranges. When supported, it exposes logarithmic ISO and shutter sliders and applies AE_OFF + SENSOR_SENSITIVITY + SENSOR_EXPOSURE_TIME through Camera2 interop; otherwise the controls remain disabled. Switching cameras first restores AE_ON. This is per-camera and device-dependent; it does not promise identical values on every sensor. The Android CI workflow now runs Gradle unit tests for the range mapping before assembling the APK.

Manual slider defaults are positioned from the selected device's reported ranges (ISO 200 and approximately 1/60s, clamped to the sensor range) instead of always starting at the minimum value. Unsupported cameras display an explicit disabled state.

Shutter labels support both sub-second fractions and multi-second exposures; values are formatted from the exposure duration itself, not its reciprocal when the exposure exceeds one second.
