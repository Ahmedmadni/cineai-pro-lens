# Wave C — Professional Imaging Engine

Your spec covers 14 phases. Shipping all of them in one turn would produce thousands of lines of untested code, blow the bundle budget, and destabilize the working Wave A/B foundation. I'll split Wave C into **4 sub-waves**, each independently shippable and reviewable. This plan covers **C1** in detail and outlines C2–C4 so you can approve or reorder.

---

## Wave C1 — Interaction + Live Filter Engine (this turn)

Foundation for everything else. No new backend, no new heavy deps beyond `@use-gesture/react`.

### 1. Gesture Engine (`hooks/useCameraGestures.ts`)
Single hook wrapping `@use-gesture/react` on the viewfinder surface:
- **Tap** → focus at point (existing `pulse` API)
- **Double-tap** → reset AE/AF, clear manual overrides
- **Long-press (500ms)** → AE/AF lock toggle + `haptic("lock")`
- **Pinch** → zoom (mapped to `capabilities.zoom` via `applyConstraints`)
- **Swipe L/R/U/D** → gallery / last capture peek / manual sheet / quick settings
- **2-finger swipe vertical** → exposure lock
- **Double-pinch** (rapid) → cycle facing / lens
Each maps to a semantic haptic event. Existing tap-to-focus logic in `CameraScreen` is replaced by this hook.

### 2. Live Filter Engine (`engine/filters/`)
GPU-accelerated pipeline behind the existing CSS filter fallback.
- `WebGLFilterRenderer.ts` — WebGL2 context on an offscreen `<canvas>` overlaying the `<video>`; single fragment shader with uniform block driven by filter params.
- `FilterProgram.ts` — shader builder combining: temperature, tint, contrast, highlights, shadows, saturation, vibrance, fade, grain, bloom, halation, split-tone, color shift.
- `useFilterEngine.ts` — RAF loop, auto-fallback to CSS when WebGL missing or perf < 45fps (moving avg).
- Public API: `engine.setFilter(id, params)` + `engine.capture(): ImageBitmap` used by `useCapture` so photos bake in the shader result.

### 3. Filter UX
- Extend `FilterDef` with `params: FilterParams` defaults (typed).
- `FiltersPanel` gets a param sub-sheet (sliders for the 13 params) with reset-per-param.
- **Before/After split**: drag handle over viewfinder (new `BeforeAfterSplit.tsx`).
- **Favorites / Recents** persisted in `useSettingsStore`.
- **Search** input + fuzzy match on name/category.

### What C1 does NOT include
LUTs, gallery v2, metadata inspector, export center, plugins, AI modules, worker pipeline. Those are C2–C4.

---

## Wave C2 — LUT Engine + Capture Pipeline
- `.cube` / `.3dl` parser → 3D texture uploaded to WebGL as sampler3D.
- LUT library UI (import/export/intensity/blend), bundled starter LUTs.
- Modular capture pipeline: `Capture → Buffer → GPU → (AI stub) → Preview → Save`.
- Metadata sidecar written at capture time (ISO/shutter/wb/lens/filter/LUT/geo-opt-in).

## Wave C3 — Gallery V2 + Metadata Inspector + Export Center
- Virtualized gallery (`@tanstack/react-virtual`), timeline groups, albums, favorites, tags, search, RAW/video badges, storage indicator.
- Metadata inspector drawer with full EXIF-style readout + JSON export.
- Export center: format/resolution/bitrate/codec/quality/watermark/filename template. Background queue (pause/resume/cancel/retry/progress) via a small in-memory store; Web Worker for image encoding.

## Wave C4 — Smart Recommendations + Plugin Arch + Perf/Prod Audit
- Scene → filter recommendation (extends existing `useSceneAnalysis`), non-blocking toast reusing `SceneAssistant` pipeline.
- Plugin registry (`engine/plugins/`): typed contribution points for filters, LUTs, exporters, overlays, AI modules. In-repo modules become the first "plugins".
- AI module stubs (noise-reduce, upscale, sharpen…) as lazy-loaded plugins with a common interface — real models later.
- Perf audit: `React.memo` sweep, OffscreenCanvas for histogram/waveform/vectorscope where supported, idle-scheduling, 30fps clamp when no motion, bundle-size review, a11y sweep, PWA hardening (Wake Lock, splash, Share Target).
- Optional folder reshape (`camera-core / -engine / -ui / -export / -gallery / -plugins / -utils`) as a pure move commit at the end.

---

## Technical notes
- No new backend. Everything client-side.
- Deps added in C1: `@use-gesture/react` only. C2 adds a tiny LUT parser (in-repo, no dep). C3 adds `@tanstack/react-virtual`. C4 no new deps.
- WebGL renderer degrades to today's CSS filters on unsupported devices; behavior parity guaranteed.
- All new modules live under `src/features/camera/engine/` to keep the eventual package split trivial.

---

**Approve C1 to start, or tell me to reorder / drop phases.**