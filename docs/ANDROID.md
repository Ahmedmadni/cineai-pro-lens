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

Never commit `keystore.properties` or the keystore itself. Release packaging now fails if the signing fields are missing, placeholders, or the referenced keystore is absent. The local properties example resolves `storeFile` relative to `android/app` (so `../release.keystore` is `android/release.keystore`). Keep the same private signing key and a secure backup for future updates. With real signing credentials configured, build with `bun run android:build:apk` or `bun run android:build:release`. Check the APK before distribution using `apksigner verify --verbose --print-certs android/app/build/outputs/apk/release/app-release.apk` from the Android SDK build-tools directory (or on PATH). The CI-only explicit `-PallowUnsignedRelease=true` path verifies optimized APK/AAB assembly without credentials; unsigned outputs are not uploaded for installation. Release builds enable R8 shrinking with rules in `android/app/proguard-rules.pro`. The property does not generate a signing key or replace signature verification.

### CI

`.github/workflows/android-apk.yml` builds a debug APK on demand
(`workflow_dispatch`), branch pushes or on a `v*` tag and uploads it as a build artifact.

Targets: `minSdk 24`, `compileSdk`/`targetSdk 36`, Java/Kotlin 21, AAB with
language/density/ABI splits. CI additionally validates the optimized Release APK/AAB build without distributing unsigned outputs. A successful smoke build is not a signed release or device test.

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

### Native camera diagnostics

The CameraX photo activity can display the active camera's reported ID, facing, focal lengths, sensor size/resolution, minimum focus distance, hardware level, flash, manual ISO/shutter ranges and any logical multi-camera physical IDs exposed by Android. Physical IDs are diagnostic only in this step; no physical-lens switching is claimed. Values are queried from the currently selected CameraX camera and may be absent on some devices.

### Selectable camera IDs

The native picker lists only camera IDs returned by CameraManager and accepted by CameraX hasCamera with an ID filter. Physical IDs belonging to a logical camera remain diagnostics only. The user can select an independently exposed device; no specific physical lens or optical zoom is guaranteed. Controls are locked during switches and there is an attempted rollback if preview does not become ready. The control panel scrolls to preserve preview space in landscape. Android unit tests now run after Capacitor sync in the same Gradle invocation as assembleDebug.

### Experimental native video path

From the Pro panel in photo mode, open the independent CameraX video activity (the WebView stream is suspended first). It uses VideoCapture<Recorder> and MediaStoreOutputOptions for direct MP4 output; audio is opt-in with its own permission, and pause/resume/stop are supported. Camera switching is locked during recording; backgrounding stops it and normal close waits for finalization. Failed nonempty clips are not silently deleted. Video quality uses the Recorder default; no 4K, native filters, physical lens selection or manual sensor video controls are claimed. Device testing for rotation, audio denial, storage, and interruption remains required.

### Native video quality selection

The video activity queries the active camera's SDR video capabilities via Recorder.getVideoCapabilities, exposes only the supported Quality values plus Auto, and rebinds Preview and VideoCapture with the selected QualitySelector. Quality changes are disabled during recording, and binding failure attempts to restore the previous quality. The selected profile is a request, not proof of the final encoded dimensions or frame rate. Pause/resume buttons wait for Recorder events before accepting another command. FPS and stabilization controls remain separate.

### Native video FPS, stabilization and recorded metadata

FPS targets come from CameraInfo supported frame-rate ranges (up to 60 fps); CameraX 1.4.x may negotiate a different rate for the chosen quality and use-case combination. EIS is offered only when the recorder advertises support, an explicit SD/HD/FHD profile is selected, and the explicit FPS upper bound is at most 30. This is a request, not a measured stabilization result. Settings are locked during capture and previous options are restored on bind failure. After successful finalization, metadata is read off the UI thread for encoded dimensions, orientation, duration, audio track presence, and approximate average FPS based on frame count and duration when available on API 28+. Missing fields are omitted. Device validation is still required.

### Native HDR video

SDR remains the default. HLG 10-bit and HDR10 10-bit are selectable only when Recorder reports the explicit dynamic range and a supported quality. Changing range resets FPS and quality to automatic and disables EIS; the selected range is passed to VideoCapture.Builder and prior options restored if binding fails. File inspection uses MediaExtractor to report HLG/PQ/SDR transfer metadata if present, without inferring bit depth or HDR10 certification from the transfer alone. Preview/display HDR fidelity, combinations with FPS, and actual encoded output require device tests.

### Experimental RAW/DNG capture (CameraX 1.5.3)

Separate RAW-only activity; requires both Camera2 RAW capability and CameraX OUTPUT_FORMAT_RAW support. It binds the independently exposed camera ID and uses the genuine ImageCapture RAW output. Staging is app-private; on API 29+ the DNG is copied via a pending MediaStore row, published only after a complete copy; older Android uses Pictures and media scanning. Failed export retains the staged file and offers retry in the current activity. Process-death recovery of retained files is not implemented yet. JPEG, video and RAW are distinct entry points. This upgrades all CameraX modules together; full regression build and device validation are required before promotion.

### Recovering completed DNG exports

New RAW captures use a `.capture.dng` staging name; only the successful CameraX callback promotes the file by atomic same-directory rename to its completed name. At activity startup, completed staged files are discovered and can be exported again without a working camera. The source remains until publication succeeds. A same-owner published MediaStore entry with matching UUID filename, relative path and size is reused on retry; legacy export reuses a same-size destination. Unfinished files are not automatically published or deleted. This is completion-marker recovery, not a promise to recover a capture interrupted before completion or verify DNG decoding. Tests cover completion, empty/outside files and cleanup.

### Native JPEG focus and white balance

Manual focus is offered only when AF_OFF and a positive minimum-focus-distance (diopters) are advertised; choices run from infinity (0 D) through the sensor range. Tap AF is disabled while manual focus is selected. White balance offers only advertised Android AWB presets plus camera automatic mode, not arbitrary Kelvin values. AE, AF and AWB overrides are submitted together, cleared before switching, and UI selection updates after the interop future succeeds. Sensor readback/EXIF confirmation and device validation remain required. These controls are currently JPEG-only, not RAW or video.

### RAW + JPEG capture

The native RAW screen offers CameraX OUTPUT_FORMAT_RAW_JPEG only when the selected camera advertises it. Both files use the same UUID stem. CameraX invokes onImageSaved separately; imageFormat identifies the file, not callback order. Each confirmed file is promoted independently and exported with the correct MIME type, preserving a completed partner if the other output fails. The 60-second UI timeout leaves unconfirmed files staged, never labels them complete. This is not an atomic pair export and does not recover unconfirmed captures. Tests cover shared names and either callback order. Full Android build and device validation remain outstanding.

### Native JPEG LUT derivative

The Pro panel offers an explicit LUT capture entry when a LUT is selected. The bridge transfers a validated RGB8 cube (2–33 edge, normal/multiply/screen/overlay/soft-light, intensity), matching the existing WebGL LUT texture ordering. On Android 10+, the native JPEG activity first saves the unchanged original, then creates a separate sRGB JPEG via software trilinear interpolation on a worker, capped at 8 megapixels for the derivative. This does not preserve original EXIF or apply the parametric web filter stack; no live native LUT preview, RAW mutation, HDR grading, or video LUT is claimed. Publication uses a pending MediaStore row and the original survives derivative failure. Larger cubes are rejected explicitly. Added JVM and TypeScript tests; Android CI/device validation remain required.

### Native camera responsive layout and handoff

JPEG, video and RAW use the same adaptive preview/tools/actions layout. Tools collapse to maximize the preview; landscape moves scrollable settings beside the viewfinder without replacing the preview view. Photo activity handles orientation configuration changes rather than recreating during capture; device rotation and capture orientation still require testing. Web camera acquisition promises now settle only after late tracks are rejected or the accepted stream is adopted; native handoff waits for those promises and stops again, and does not restart the web preview after unmount.

### November 30 validation and release gate

Reviewed public CameraX APIs: HDR capability checks use VideoCapabilities.getSupportedDynamicRanges and getSupportedQualities; Camera2 interop opt-in uses the AndroidX annotation. JPEG camera waits for matching facing/ID and resets manual overrides when resumed after backgrounding. APK CI runs on pull requests, main, release tags and manual dispatch rather than every branch creation; test results are uploaded when available. At the previous tip dfd0730, the Android-free sources ManualExposureMath.kt, NativeLut.kt and RawPendingStore.kt were copied to a local JVM and verified by their exact Git blob hashes. Nine local checks passed (including identity LUT over 4096 RGB colors, exposure endpoints and monotonicity, and RAW/JPEG staging and recovery). These are standalone JVM checks, not a full Gradle or Android device build. GitHub run 46257689292 failed with no recorded steps or job logs; root cause remains unconfirmed. Do not merge the stack or advertise a new APK until CI validates it.

### LUT import validation

CUBE imports require an exact RGB grid, finite numbers, a single size declaration and edge 2–65. This renderer supports only the normalized input domain; non-default domains are explicitly rejected instead of incorrectly normalizing output values. The 1D subset expands a bounded grid. 3DL retains its prior bit-depth inference and now validates range/grid bounds. Files larger than 24 MiB are rejected before reading; localStorage failures are surfaced rather than silently accepting an unsaved LUT. Native JPEG LUT still has a separate 33-edge limit. Five Vitest cases were added; full CI remains blocked. The last APK check 46352495649 ended after two seconds, recorded no steps/logs, and its annotation endpoint was not accessible through the connector. Root cause remains unverified.

### LUT library feedback and true color samples

The LUT store notifies every mounted consumer after successful import/delete. Import batches continue after individual failures and report actual successes and errors; file selection resets so a failed file can be retried. Deleting the selected LUT clears selection only after durable deletion. Tile swatches are eight actual RGB8 trilinear samples at full strength, not arbitrary hash-based hue gradients; they are not photographic or live previews. Three sampling tests added. Android build remains blocked (run 46353131295 ended without recorded steps or logs).

### GPU capture correctness

WebGL validates texture allocations, device texture limits, LUT dimensions/finite samples, and draw errors before marking a frame valid. Preview restores its renderer on a WebGL context-restored event; failure falls back to the ordinary preview. Normal, burst and interval JPEG snapshots now use the selected GPU renderer rather than silently dropping LUT effects, and exclude the comparison split from saved output. Failed GPU snapshots report an error instead of publishing ungraded frames; simultaneous snapshots are rejected. LUT is explicitly unavailable in HDR/night/long-exposure modes pending integration. Frame-time and device compatibility must be measured, including the cost of GL error checks. Native CameraX live preview grading is not part of this change.

### SDR frame-stack grading

WebView night/long-exposure modes now use a bounded 8 MP running mean of distinct decoded frames (up to approximately 15 samples/sec), rather than repeated fixed-alpha blending from a dark initial image. The source and dimensions must remain stable; backgrounding or unmount aborts the stack. HDR mode is explicitly a single-frame SDR tone adjustment, not sensor bracketing. The chosen grade is applied once after the stack using an isolated WebGL renderer (or CSS when no GPU/LUT is requested); no comparison divider or duplicate mirror. Night mode retains its own capture label. Four math regression cases added. Separate computational-capture panel and native HDR video remain unchanged. Device validation, alignment/deghosting, true bracketed HDR and physical long shutter are outstanding. Previous CI run 46355628911 failed; no new APK is authorized yet.

### Computational burst hardening

Fixed translation sign: the estimated feature shift is inverted for drawing. Projection matching uses normalized correlation and a small displacement penalty; flat/low-confidence axes stay at zero. Fusion skips transparent shifted borders and falls back to the first frame when weights are absent. Night fusion no longer forces excessive-motion frames into the blend. Capture uses distinct decoded frames and checks source continuity, visibility and cancellation; retains at most 12 frames, with 2 MP per frame and a 48 MiB raw RGBA-equivalent burst budget (not total peak memory). Partial captures and completed bursts release bitmaps in failure/finally paths. Four regression cases added. This is SDR processing and translational alignment, not optical flow, physical exposure bracketing or a guarantee of real-time performance. CI run 46355910373 failed; device tests remain required.

### Bounded computational detail recovery

The former Super Resolution path used fixed-alpha blending on an enlarged canvas. It now selects adequately aligned frames, fuses valid pixels with deghosting at source resolution, denoises and performs image-science processing before a bounded interpolation to at most 4 MP. Metadata records accepted displacement and rejected count. This is aligned SDR fusion + upscaling, not sub-pixel sensor reconstruction. Sharpening uses a luma-only adjustment with a noise threshold, local overshoot and channel-clipping protection. Smart HDR/detail recovery no longer inject synthetic exposure curves into their captured frames; both remain SDR enhancement. Four math tests added. No full Android build or device measurements completed; prior CI run 46356210595 failed.

### Export integrity

Export uses actual MIME and extension, sanitizes filenames and rejects unsupported image encoders instead of silent fallback. Video export copies unchanged original bytes and rejects unsupported container conversion or explicit resize/FPS/HDR/watermark requests; codec/bitrate settings are not applied in copy mode. Export queue cancellation no longer auto-retries aborted work, active publication cannot be cancelled, and publication errors require manual retry to reduce duplicate files. Photo jobs use their own blob URL, independent of gallery preview lifecycle. Five tests added; CI remains blocked, no APK/device validation.

### Recording recovery integration

Integrated the recovery approach from separate PR #13 into the #19 stack. Before closing an OPFS recording, persist expected size, container MIME and capture metadata in a local journal when available. In-process finalization holds the recovery ID to avoid concurrent restoration. After a close attempt, uncertain files are preserved rather than deleted; recovery restores only matching byte count and recorded container label, not proof of decodability. IndexedDB records retain expected file size. Local journal failure does not prevent normal saving. Three regression cases added. This does not recover data that the browser never committed, or survive storage eviction. PR #13 is not independently merged. Last CI run 46361214484 failed without recorded steps/logs.

### Honest video measurement

The recording HUD uses stream-track dimensions and reported source FPS, and labels MediaRecorder videoBitsPerSecond as an encoder target, not an encoded-file measurement. Active duration uses a monotonic clock excluding pauses. The gallery probes local video playback metadata on demand, reports actual readable dimensions/duration and average total file bitrate (including audio/container), and leaves unavailable values unknown. Probe is bounded to five seconds and cleans up its object URL. Encoded FPS and actual EIS cannot be inferred from these browser APIs; stabilization is labeled as a setting. Three regression tests added. Android CI run 46361450890 failed before steps; device validation remains outstanding.

### Decoded frame scheduling and stabilization availability

Filtered recording schedules from requestVideoFrameCallback media timestamps where available, with RAF fallback. A timestamp cadence selects new frames without replaying missed intervals. A three-second decoded-frame watchdog stops a stalled recording instead of indefinitely recording a frozen image; source replacement, track termination and backgrounding still stop it. Actual encoded FPS remains unmeasured. Video Studio exposes the native CameraX path in video mode and labels WebView stabilization/color/audio presets as descriptive rather than confirmed processing. CameraX's VideoCapabilities.isStabilizationSupported is the official capability query; native EIS remains constrained to supported SDR configurations and requires hardware validation. Three cadence tests added. CI run 46361772997 failed; no verified APK.

### Raw audio monitoring and track lifecycle

CameraScreen now shares one raw audio analyser between its recording HUDs instead of monitoring a separate DSP graph that is not connected to the recorder. Linear RMS/peak are computed from reusable float samples at 10 Hz; missing microphone information remains unknown and stale detections are ignored. The recorder observes ended events on its owned source tracks and finalizes on a source interruption; listeners are removed on disposal and callbacks are bound to their own recorder. No DSP recording, audio route detection guarantee, or measured A/V synchronization is claimed. Four math regression tests added. Previous CI run 46363700433 failed; Android build and microphone/device tests are still required.

### Optional recording audio processing

WebView recordings default to the unchanged raw microphone track. Explicit speech/wind options use an owned Web Audio destination, high-pass filtering at 80/120 Hz and moderate compression; they do not implement spectral noise cancellation or a noise gate. Processed capture refuses startup if the audio context cannot run; generated tracks are disposed without stopping the camera tracks. Source track loss/context suspension finalizes recording. HUD remains a raw input meter. Native CameraX audio is unchanged. DSP latency and A/V sync require actual device measurement; no synchronization guarantee. Three preset tests added. CI run 46364071945 failed, so no APK or full runtime verification yet.

### Independent verification of recording primitives

On 2026-11-30, independently compiled exact copies of four files from c9c490b86a42936c2e23e8dbe6dd32a142ab0f91 using TypeScript 5.8.3 (strict, ES2022, DOM, DOM.Iterable). Git blob hashes matched frameCadence.ts (26ec7edb9e176f1a931cf72eaf90da54a29053f3), levelMath.ts (169d8ed31f5fecca5a35cacb20f82979bf00bca0), recordingMetrics.ts (7ab3548efd071298d91b1b43d48bf7fee64ecb8c), and recordingAudio.ts (4bbabda907f65d4d5591eb81d472ed15d72a47ef). Node 22.16 standalone assertion harness: 16/16 passed (cadence, invalid FPS, audio RMS/peak, clock/bitrate, preset normalization, raw track ownership, rejection of multi-track DSP). Three additional regression tests record the ownership and invalid-rate cases. This is not a full project typecheck, Vitest run, DSP runtime verification or APK build. Also guard against a filtered source ending while asynchronous audio setup is in progress. Prior Android Actions run 46364433931 failed with null job steps and logs URL; underlying cause unavailable. Do not merge or publish an APK based on these isolated checks alone.

### Independent export and image math verification

2026-11-30: copied detailMath.ts, frameStackMath.ts, videoFormat.ts and exportFile.ts from 538c1fd13236e04859ed5679db2c874a99dd48bb, confirmed their Git blob hashes (05fb113ae3988b4bb82bf03c666aceacd1cb871f, 9a191b8cbee8b1dc422a16fe88b413921c2fa15a, 363a051c623e7f99898a84dcc5570160927dc51a, b1fa0805d3af8de2f3f051f322b09e54050472d4). Reproduced invalid MIME accepting inherited object properties and extreme-aspect pixel-budget violation (1,000,000×1 with cap 100 produced 10,000×1). Fixed both and normalized negative zero in detailDelta. Strict tsc 5.8.3 ES2022/DOM/DOM.Iterable compiled the four corrected modules; Node 22.16 standalone assertions passed 16/16, plus 320/320 dimension combinations. Corrected expected blob hashes: detailMath e7d41de762d95beaee53eb16ca5456100d90bd06, frameStackMath 258c1a7cd365719098662c366e02562950143487, exportFile 23a476ee9dc25c6f0b32018cb7a0647d4334128f; videoFormat unchanged. Regression tests updated. Not a full project build or Vitest run. Actions run 46365523019 again failed with no recorded steps or log URL; no verified new APK.

### Verified decoded burst capture

2026-11-30: reproduced TS2540 in frameBuffer.ts using exact Git blobs a30ff2e29f92227f9daf913fbe7c398abdd58e74, 6296f44aa46c4d545da6197cfd30021cbc1922f3 and 258c1a7cd365719098662c366e02562950143487 (frameBuffer, types, frameStackMath). The ImageBitmap union was not correctly narrowed before assigning canvas dimensions. Corrected narrowing, switched to decoded media timestamps via requestVideoFrameCallback when supported (monotonic currentTime fallback), bounded waits to 1.5 seconds, cancelled pending callbacks on abort, rejected timestamp regression and source track replacement. Corrected frameBuffer blob d79642ab9bfee136a4c0ced46e81ca95068b341e compiled with TypeScript 5.8.3 strict ES2022 DOM/DOM.Iterable; Node 22.16 mock-based harness passed 7/7: memory cap, invalid count, duplicate timestamps, regression, abort callback cleanup, bitmap release, source replacement. Three Vitest cases added but not run. These are isolated mocked browser tests, not device tests. Prior APK run 46373378321 failed; no full Android build verified.

### RAW file integrity hardening

New callback-confirmed RAW/JPEG files receive an explicit `.ready.` marker, stripped from the exported filename. Legacy unmarked files remain untouched and are excluded from automatic recovery; they require manual assessment. Minimal TIFF byte order/magic/IFD bounds and JPEG SOI/EOI checks reject obviously invalid files, but do not prove full DNG validity or decodability. Publication and retry compare exact bytes with bounded 64 KiB buffers before removing an internal source; cleanup failure is reported. Unconfirmed capture after timeout/error blocks new captures until the native camera is reopened. Independent JVM test harness compiled the corrected RawPendingStore.kt and passed 8 tests (Git blob 79b3a0594ca17de3ff7a6880ac31aba5aa70a0e6). Five JUnit regression tests supplied but not run through Gradle. Android activity changes and MediaStore pending read access require device validation. Prior APK run 46392900166 failed.

### Manual sensor request safety

Validate complete AE/AF/AWB override snapshots against the selected camera's reported bounds, including paired ISO/exposure and finite focus. Failed or timed-out Camera2 override requests now disable capture/controls until the native camera is reopened, rather than claiming the prior request was restored. Resume reset is retried after an in-progress save completes; focus/WB dialogs reject stale camera generations. A successful request is not proof of sensor readback. ManualControlPolicy.kt independently compiled with kotlinc and 13/13 JVM assertions passed, exact blob fe89f4f5086f3c0a3076859f526e5710b488f537. Three JUnit tests added (not run through Gradle). Activity and hardware behavior remain unverified. Previous APK run 46395700944 failed with no recorded job steps or logs URL.

### LUT library persistence and export cleanup

LUT library mutations now fail closed if stored JSON is unreadable, structurally invalid, contains invalid metadata or duplicate IDs. Display hydration can still salvage valid entries without rewriting storage. Listener failures no longer misreport an already committed import. Native JPEG derivative export enforces its 8 MP target budget and attempts pending MediaStore row cleanup in finally even when an Error escapes compression. Original image URI is never modified. Independent tsc 5.8.3 strict ES2022 and Node 22.16 assertion harness passed 10/10 on persistedLut.ts (blob e10415461997ced2270790e84e4269655b453df0); three Vitest cases added, not run through full suite. This does not guarantee cross-tab transactional writes, full LUT color accuracy, device MediaStore behavior or a verified APK. Prior Android run 46400542028 failed.

### RGB8 LUT parity verification (2026-12-01)

Unified RGB8 sample/grid quantization for WebGL texture upload, native payload packing and CPU swatches. Non-finite samples and invalid dimensions are rejected consistently. Independent strict TypeScript 5.8.3 compilation of rgb8.ts, swatch.ts and types.ts succeeded. Blob IDs: d3cb82bfc609e6ea39bd02c2bf1f646117cff3ab, a1147fffc9e2ba50326a0a716c96a3de6670c20d, 455ab1145606be5c0e419ba8134bb65e324fda3d. The unchanged NativeLut.kt (9289574054557f7e24ff3bb2e60be3fb3be00b28) compiled with kotlinc. JVM/Node comparison of 256 deterministic RGB input samples each at cube sizes 2, 3, 17 and 33 (1024 total), normal blend at full intensity, gave maximum RGB8 channel difference zero; alpha preserved. Ten additional standalone validation assertions passed. Three Vitest cases added, full suite not run. This validates sampled CPU/native LUT arithmetic, not GPU output, other blend modes, color-space conversion, camera JPEG processing or display parity. No change to ambiguous .3dl bit-depth inference in this commit. Android Actions run 46401245024 failed without steps/log URL; APK remains unverified.

### Explicit 3DL input interpretation (2026-12-01)

New 3DL imports require a selected output bit depth (8/10/12/16), preserve it in persistence, and transpose Autodesk blue-fastest rows into the internal red-fastest grid. Only complete uniform grids with supported mesh headers or headerless RGB tables are accepted. Unsupported shapers and malformed rows fail instead of being ignored. Existing stored 3DL entries retain legacy interpretation to avoid silent appearance changes; reimport them with the correct depth to obtain corrected interpretation. CUBE is unaffected. Three new Vitest cases cover axis order, dark LUT normalization, and malformed files; full CI required before merge. The baseline main commit 0319f2a1705040a2d73f96a7aa0d57651deb691f passed Android run 46583397589. No claim of full 3DL variant support or device color calibration.

### SDR color output contract (2026-12-01)

Removed the WebGL shader's misleading P3/Rec.709 power curves (they were not gamut/transfer conversions and could evaluate pow on negative channel values). Existing color preferences normalize to the sRGB SDR working assumption; historical sidecars are preserved, but gallery JSON marks encoded color space unknown and separately exposes the declared historical setting. Settings explain the distinction. Native CameraX HDR settings remain unchanged. Two policy regression tests added; actual encoded color metadata, device display calibration, ICC/gamut conversion and native HDR require separate validation. PR #20 passed full Android CI run 46584312617 and was merged with an identical source tree. This correction requires its own CI before merge.

### Installed-package validation (2026-12-01)

PR #22 passed debug tests and optimized unsigned APK/AAB assembly in run 46589069016; merged tree 0fb1b225c37caba50f300ccb00f80ab9584ea44f matched the tested tree. The old sample instrumentation test incorrectly expected com.getcapacitor.app. Replaced it with Debug package, launcher, private native camera activities, rotation and FileProvider assertions. CI now compiles the instrumentation APK and verifies debug APK signature/manifest identity, minimum/target SDK and debuggable flag before uploading. See [device validation](ANDROID_DEVICE_VALIDATION.md). Compilation is not execution on a device; neither instrumentation execution nor sensor tests nor production signing is asserted here.

### Instrumentation build scope correction (2026-12-01)

Run 46593128072 failed specifically at `:capacitor-cordova-android-plugins:checkDebugAndroidTestDuplicateClasses`: Kotlin stdlib 1.8.22 collided with legacy jdk7/jdk8 1.6.21. The same job log confirms `:app:compileDebugAndroidTestJavaWithJavac`, `:app:packageDebugAndroidTest`, and `:app:assembleDebugAndroidTest` completed before that unrelated generated-library test failure. Restore the original debug build command; compile instrumentation in a separate `:app:assembleDebugAndroidTest` step and require its APK to exist. The manual connected-test command also targets `:app`. This deliberately leaves generated Cordova dependencies unchanged; it does not claim to repair Cordova's standalone instrumentation tests. Full CI, APK signature and package checks must pass before merge. Main run 46592928671 remains successful.

### Execute Android instrumentation tests in CI (2026-12-01)

Added an API 35 Google APIs x86_64 Pixel 2 emulator job running `:app:connectedDebugAndroidTest` after compiling the app's instrumentation APK. This executes the package identity, private native activity, orientation and FileProvider assertions rather than merely compiling the test APK. It does not validate physical camera sensor, RAW/HDR support, microphone, optical stabilization, thermal behavior or vendor-specific Camera2 quirks. Physical-device acceptance remains required.
