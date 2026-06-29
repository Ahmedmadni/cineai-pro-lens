## Phase 2: Native Polish — Execution Plan

The scope you listed (18 sections) is roughly 3–5 weeks of focused work. To ship real quality instead of shallow touches everywhere, I'll execute it in **4 focused waves**, each independently shippable. Please confirm the order or reshuffle.

---

### Wave A — Foundation: Motion + Glass + Haptics (the "feel")
Touches every component, so it goes first.

1. **Install `framer-motion`** and create `src/features/camera/motion/` with shared spring presets (`panel`, `chip`, `capture`, `focus`) — one source of truth for durations/easings.
2. **Glass tokens** in `styles.css`: `--glass-bg`, `--glass-border`, `--glass-shadow`, `--glass-blur` (with `@supports` fallback). Replace flat `bg-black/40` across `FloatingPanel`, `ProTopBar`, `ToolDock`, `CaptureRow`, `ModeSegmented`.
3. **Gesture-driven panels**: rebuild `FloatingPanel` on framer-motion `drag="y"` (portrait) / `drag="x"` (landscape) with velocity-based dismiss, rubber-band resistance, and `AnimatePresence` enter/exit springs.
4. **Haptics hook** `useHaptics.ts` wrapping `navigator.vibrate` with semantic events (`tap`, `capture`, `lock`, `modeChange`, `warning`). Wire into capture button, mode switch, focus tap, AE/AF lock.
5. **Unify radius/spacing/typography tokens** — single pass to remove inconsistencies (`rounded-2xl` vs `rounded-3xl` vs `rounded-full` chaos).

### Wave B — Contextual HUD + Focus System
6. **Mode-aware HUD**: new `<ContextualHUD mode={...}/>` component that renders only the chips relevant to the active mode (Video → Res/FPS/Timer/Audio; Photo → ISO/Shutter/EV; Portrait → face guides; Night → exposure timer; Document → edges). Drops the always-on chip soup.
7. **Premium focus ring**: rebuild tap-to-focus as animated SVG square (gold), with breathing loop, success pulse (scale + fade), failure shake. Add subject-tracking variant that follows face box.
8. **Recording experience**: animated REC dot, pulsing red border ring on viewfinder, blinking tabular timer, live waveform from `useAudioMeter`, storage/battery warnings via `navigator.storage.estimate` + `getBattery()`.

### Wave C — Gestures + Filter UX + Gallery
9. **Gesture layer** on viewfinder: single-tap focus, double-tap reset, long-press AE/AF lock (with lock badge), pinch zoom (already partial — make smooth with momentum), horizontal swipe = gallery / last capture, vertical swipe = manual / quick settings, two-finger swipe = exposure lock. Built on `@use-gesture/react` (lighter than rolling our own).
10. **Filter strip upgrade**: live thumbnail previews (sample one frame, apply each filter's CSS to mini canvas), favorites + recents (persisted in `useSettingsStore`), before/after split drag.
11. **Gallery v2**: timeline grouping by day, fast preview on long-press, video duration badge, favorites toggle, virtualized grid (`@tanstack/react-virtual`).

### Wave D — Assistant + PWA + Final Audit
12. **AI scene assistant**: non-blocking toast pipeline driven by existing `useSceneAnalysis` + `useFaceDetection` + `useDeviceTilt`. Rate-limited (one suggestion / 4s, dismissable).
13. **PWA hardening**: Wake Lock during recording, Share Target + File Handling in manifest, splash screen, app shortcuts. (Skipping push notifications — needs backend + user opt-in flow that isn't requested.)
14. **Accessibility pass**: `aria-label` on every icon button, focus-visible rings, keyboard shortcuts (Space=capture, V=video, F=filters, 1-6=tools), high-contrast toggle in settings, min 44×44 tap targets.
15. **Performance pass**: `React.memo` on overlays, `useMemo` histogram polygons, lazy-load all panels via `lazy()`, throttle requestAnimationFrame loops to 30fps when idle, remove unused console.logs.
16. **Final consistency audit**: single spacing scale, single icon size (20px chrome / 24px primary), single radius scale, single transition duration set. Remove all placeholders/debug elements.

---

### What I'm NOT doing (and why)
- **Sound feedback** — listed as optional; adds asset weight, defer unless requested.
- **AI tagging in gallery** — requires backend/AI Gateway calls; out of scope for "polish" phase.
- **Voice guidance, screen reader full pass** — will add ARIA + keyboard but full TTS narration is its own feature.
- **Folders/search in gallery** — needs persistent storage model; current gallery is in-memory. Flag for Phase 3.
- **Push notifications** — no use case yet in a camera app.

### Technical notes
- New deps: `framer-motion`, `@use-gesture/react`, `@tanstack/react-virtual` (~45kb gzipped total).
- No backend / Supabase changes. No new routes.
- Each wave ships independently; you can stop after any wave.

---

**Confirm to proceed with Wave A**, or tell me which wave to start with / reorder / drop.