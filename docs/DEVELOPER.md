# CineAI Camera Pro — Developer Documentation

Milestone 6 established the enterprise platform layer. This document is the
canonical entry point for engineers extending the app.

## Architecture

```text
src/features/
  camera/          UI shell, hooks, panels
  camera/engine/
    pipeline/      Modular capture pipeline (stages)
    filters/       GPU/WebGL filter engine
    lut/           .cube / .3dl LUT engine
    color/         Color spaces + tone mapping
    computational/ Burst / HDR / Night / Super-res / Motion-freeze
    ai/            AI module registry (plugin surface)
    video/         Video pipeline, audio DSP, timeline, exports, projects
    studio/        AI Creative Studio orchestrator + modules
    export/        Capture queue + encoders
    metadata/      Sidecar metadata store
    diagnostics/   Performance monitor
  platform/        Milestone 6 platform layer:
                   logger, featureFlags, errors, settingsRegistry,
                   telemetry, i18n, AppErrorBoundary, DeveloperDashboard
```

## Platform APIs

### Logging (`@/features/platform`)

```ts
import { logger } from "@/features/platform";
logger.info("camera", "stream acquired", { deviceId });
const log = logger.scoped("video");
log.warn("dropped frame", { pts });
```

Levels: `debug` `info` `warn` `error` `silent`. Production default: `warn`.

### Feature Flags

```ts
import { featureFlags, isFlagEnabled } from "@/features/platform";
if (isFlagEnabled("ai.experimental")) { /* … */ }
featureFlags.set("devtools.dashboard", true);
```

Persisted to localStorage. Override at runtime via `?ff=key1,key2`.

### Errors & Retry

```ts
import { AppError, withRetry, friendlyMessage } from "@/features/platform";
await withRetry(() => enqueueExport(req), { attempts: 3, channel: "export" });
throw new AppError("camera_permission", "getUserMedia denied");
```

`AppErrorBoundary` wraps the router; friendly messages via `friendlyMessage`.

### Settings

Export / import / reset via `settingsRegistry`. Import format:
```json
{ "version": 1, "app": "cineai-camera-pro", "exportedAt": "...", "data": {...} }
```

### i18n

`initI18n()`, `setLocale('ar')`, `t('errors', 'generic')`. RTL/LTR direction
is applied to `<html dir>` automatically.

### Telemetry

`incr('capture.count')`, `observe('pipeline.ms', ms)`. Consumed by the
Developer Dashboard (Ctrl+Shift+K).

## Plugin SDK (AI Registry)

An AI module implements `AIModule`:

```ts
{ id, label, description, ready, cost: "cheap" | "medium" | "heavy", run }
```

Register via `aiRegistry.register(mod)`. Modules are gated by
`ai.modules` / `ai.experimental` feature flags.

## Extension Points

- Pipeline stage: implement `Stage` in `engine/pipeline/types.ts`, insert
  via `PipelineManager`.
- Filter: add a `FilterPreset` in `engine/filters/presets.ts`.
- LUT: drop `.cube` / `.3dl` into `LutStore` at runtime.
- Studio op: implement `StudioModule` + register in `engine/studio/registry.ts`.

## Release Channels

`import.meta.env.MODE`: `development`, `staging`, `production`.
Feature-flag defaults gate dev-only surfaces (dashboard, diagnostics).

## Testing

- Unit: colocate `*.test.ts` next to the module.
- Pipeline benchmarks: use `PerfMonitor` snapshots in tests.
- PWA: install and offline via the dev tools dashboard.

## Security

- Camera / mic access requested only inside user-gesture handlers.
- Plugins run in the main thread today but MUST be feature-flagged
  (`plugins.enabled`) and must not have access to secrets.
- Storage is scoped to `localStorage` and IndexedDB under `cineai:*` keys.


## Image export lifecycle

Photo export decodes the local Blob with `decodeExportImage`, with a 15-second
bound and cancellation through the queue's AbortSignal. Object URLs, callbacks
and timers are released on success, failure, timeout and cancellation. Invalid or
empty images fail before publication.

Both export canvases share `exportDimensions`: preserve aspect ratio without
upscaling, round to whole pixels and keep each axis at least one pixel. The
encoder has a 30-second callback bound, accepts the same cancellation signal and
releases its canvas even if drawing or encoding throws. It rejects a browser's
fallback container rather than exporting it under the requested extension.

Cancellation is available before `beginCommit`; final platform publication retains
its existing protection against cancellation and automatic duplicate retries.
These bounds cover the asynchronous waits; synchronous canvas drawing still runs
on the main thread. Real WebView performance requires device validation.

Regression tests are colocated in `engine/export`, including a queue integration
case that cancels stalled decoding and allows the next job to finish.

## Gallery albums and metadata

Capture details can assign a photo/video to one named album, reuse a saved name,
or clear the album without deleting the capture. Gallery album filters combine
with text search, media type and favorites. Album choices include only names
attached to existing captures; the unfiled view includes captures without saved
library metadata. Dates use the device's calendar day, including DST transitions.

Organization remains local metadata in the existing `cineai:gallery:v1` key; it
does not move, duplicate or upload media. Reads validate entries before display.
Mutations refuse to overwrite malformed stored data, and subscribers update only
after successful persistence. Failed edits show an error and retain tag/album
drafts for retry. Same-origin storage events refresh other windows. Browser/app
data clearing can still remove metadata; simultaneous cross-window edits are
not transactional. No new backend or database schema is introduced.

The React library binding hydrates after mount to keep the server and initial
client render consistent. Regression coverage includes failed writes, corrupt
data preservation, subscriber isolation, storage events, album/search combinations,
local date boundaries and rendering without browser storage reads.

### Multi-select organization

Gallery selection mode supports assigning/removing an album and explicitly adding
or removing favorites for multiple captures. Select-all names its scope and count:
all matching results, including those beyond the current incremental render limit.
Changing search/type/album clears selection; metadata changes and capture removal
prune nonmatching IDs. Action targets are intersected with current matches before
each write, so hidden selections cannot be changed accidentally.

`GalleryStore.setMany` deduplicates and validates the complete batch, preserves
other per-capture fields, then writes the existing metadata key once. Failed
validation or persistence leaves the batch unchanged and sends no update event.
The UI retains selected items and the album draft on failure, with an error and
retry path. Cross-window edits still have the existing non-transactional limit.
This phase organizes metadata only; it does not bulk-delete or export media.

### Batch export

Selection mode opens the shared export center with a fixed list of current
matching captures. One start registers the entire batch before execution and
disables repeat submission in that panel session. Jobs run serially through the
existing queue. Photo settings are copied at enqueue time; videos retain their
original bytes/container. Sanitized filenames receive a per-batch sequence suffix
after truncation to avoid collisions within a batch, even with fixed templates.

The queue's paused state is shared across mounted/reopened panels. Batch cancel
affects only that batch and preserves any job already in final publication.
Individual errors do not stop later files. Preparation can retry before commit;
uncertain platform publication is never automatically retried. Successful jobs
release their source-processing closures while retaining lightweight history.

Progress/status describes export requests. Web download requests do not prove
that the browser accepted multiple downloads or completed disk writes; the UI
explains this. The in-memory queue survives panel closure while the app remains
open, not app restarts. This is individual-file export, not an archive or video
transcode. Android MediaStore acceptance and hardware testing remain separate.

### Export task monitor

The gallery has an independent export-task launcher with live active/error counts;
it does not require selecting a capture. Empty galleries remain openable from the
camera shutter row. The shared queue panel appears in both the export center and
the standalone monitor, with current, failed and completed/cancelled filters.

History clearing removes only explicitly scoped completed/cancelled jobs after
their controller cleanup has finished. It preserves active publication, other
scopes and failed jobs awaiting manual retry; it never deletes exported media.
Cancelled owners still cleaning up display a cancelling state and cannot be
cleared or retried early. `publicationStarted` tracks whether the failed attempt
reached final save so the UI can explain uncertainty before a manual retry; the
marker resets for a new attempt. No automatic publication retry was added.

The monitor shares pause/resume state and keeps the existing in-memory lifetime.
It does not reconstruct download confirmations or restore jobs across app restarts.

### Gallery organization backup and restore

Gallery backup exports the strict metadata snapshot as a versioned JSON envelope
(`app`, `kind`, `version`, `exportedAt`, `entries`). It contains albums, tags and
favorites only, not media Blobs or export jobs. Input is limited to 2 MiB UTF-8 and
10,000 entries; the UI checks file size before reading. The old smart-archive raw
metadata export remains importable after the same complete record validation.

Restore previews matched, missing and changed record counts. Only IDs belonging
to captures currently present in the gallery can change; there is no filename
matching or media recreation. Merge unions tags/favorites and retains an existing
nonempty album. Explicit replace mode uses imported fields only for matching IDs.
The commit re-reads current metadata and recomputes the plan, writes once, and
notifies only after success. Corrupt current storage is not silently overwritten;
unmatched records, unrelated metadata and original media remain untouched. No-op
plans perform no write. File reads ignore stale results after reselection/close.

Browser delivery requests a JSON download. Native delivery stages a UTF-8 document
in the app cache and opens the OS share sheet, bypassing MediaStore's image/video
path. The existing FileProvider permits this cache path. Staged files remain for
recipients to finish reading and eventual OS cache eviction; the cache itself is
not a durable backup. Users must save/share a copy outside the app. Native share
recipient/device validation remains separate from mocked SDK and browser tests.

### Album management

The gallery album manager renames an album, explicitly merges it into an existing
album, or removes its classification. Preview counts cover all stored members,
including metadata for captures not currently available, independently of search,
type and favorites filters. Live and unavailable member counts are shown separately.
Renaming into an existing name is refused; merge must be selected explicitly.

Commit re-reads current metadata, checks source/destination existence again,
preserves tags/favorites, and writes the entire change once before notification.
Quota/corrupt-data failures leave the store and draft intact. Same-name plans are
no-ops; blank rename targets cannot unfile captures. No media is moved or deleted.
The active gallery album filter follows the new destination or unfiled view after
success, and selection is cleared. Cross-window writes retain the existing
non-transactional limitation; album membership is recomputed at commit time.

### Tag management and exact-tag browsing

The gallery tag manager lists live/unavailable member counts and supports previewed
rename, explicit merge into an existing tag, and removal of an exact tag. It covers
all stored members independently of gallery filters. Rename collisions require
merge; overlapping source/destination tags are deduplicated without changing
unrelated tag order, albums, favorites or media. Commit re-reads current membership
and destination existence, writes/notifies once, and retains failed drafts/data.

View-tag adds an exact, case-sensitive tag condition to the existing search/type/
album/favorite filters. A removable chip identifies that condition. Selection and
render limits reset on tag changes; actions still intersect with current matches.
The filter follows rename/merge and clears when its tag is removed. Operations
change saved metadata only; future automatic plugin tagging rules are unchanged.
Cross-window metadata writes retain the existing non-transactional limitation.

### Tags on selected captures

Selection actions open a tag editor to add or remove one exact tag on the current
selection. The preview separates changed and unchanged captures; repeated adds
and absent-tag removals perform no write. Existing per-capture tags are preserved,
as are albums/favorites. The text is a single trimmed tag, including punctuation;
removal is case-sensitive and never matches substrings. Suggestions use saved tags.

The grid intersects selection with current matches before passing IDs to the
editor, including selected results beyond the render window. Changing filters
clears selection; removing an active tag prunes captures that cease to match.
Unavailable and unselected records are not targeted. Each commit re-reads current
metadata, validates the full batch, deduplicates IDs and writes/notifies once only
if something changed. Missing metadata is created only for an actual addition.
Storage errors retain the draft and saved data. The preview is not a transaction;
late metadata edits are recomputed and the existing cross-window limitation applies.

### Shooting periods and chronological order

Gallery date options apply an inclusive local calendar-day range, with either end
optional. Today and last-seven-days presets use device-local calendar arithmetic
(today plus six previous days), including DST transitions. Invalid or inverted
ranges are rejected; the query fails closed for invalid bounds. Date filtering
combines with the existing album, tag, text, media and favorites conditions.

Newest remains the default; oldest reverses timestamps and day-group order.
Equal timestamps retain input order. Unknown dates appear last with no range and
are excluded when either bound is active. Query sorting does not mutate captures.
Draft options apply together; closing cancels them. A removable chip resets the
period and ordering. Changed dates/order clear selection, reset scrolling and
restore the initial render window. Select-all and batch actions use the complete
matching set. These are session view options and do not write metadata or media.

### Viewer navigation and small screens

The viewer separates its title/close controls from capture actions so narrow
screens retain every action. It uses camera tokens and the shared camera Button
variant. First/previous/next/last controls and a live position counter follow the
caller's capture order without wrapping. Only 21 nearby thumbnails are mounted;
the window follows the current capture, including first/last jumps. Photo thumbs
are lazy and video thumbs use preload=none. Short screens use smaller thumbnails.

The focused viewer handles RTL Left=next, Right=previous, Home/End and Escape.
Modified/composing keys, editable fields, video controls and open details/export
drawers do not trigger navigation. Focus returns to the opener when it still
exists. Current capture changes dismiss stale drawers and remount media by ID,
so video controls/playback belong to the selected file. Missing current IDs have
no navigation targets and show an unavailable-list state.

### Grid-to-viewer sessions

The camera's grid entry opens GalleryBrowser, which keeps the grid mounted while
the viewer is open. The grid wrapper is invisible, inert and aria-hidden during
viewing, retaining its filters, sort, scroll offset and expanded render window.
Closing the viewer, Escape or its grid button returns to that same grid session.
Closing the grid ends the session; direct camera previews retain full-gallery scope.

Opening a thumbnail passes the complete query. Viewer neighbors, counter and
thumbnail window use all live matching captures in the query's order, including
results beyond the grid's render window. Metadata edits and capture deletion are
re-evaluated; if the current capture no longer matches, the viewer returns to the
grid and clears its ID so later edits cannot reopen it. Capture objects resolve
from the live collection, avoiding stale media references. Hidden grid controls
cannot receive keyboard focus. The viewer's native back handler closes details
or export first, then returns to its caller, ahead of the camera's outer handler.
Session state does not write metadata or media. Native hardware validation remains
separate from browser component tests.

The details drawer keeps an album edit bound to its capture ID until successful
save. Storage hydration or external album updates cannot overwrite a dirty draft;
failed saves retain it, and an untouched field follows current saved metadata.

### Photo inspection zoom

PhotoPreview adds fit-relative 1–4× inspection without modifying media or metadata.
The fitted base preserves aspect ratio and does not upscale small originals; zoom
values are relative to this fitted display, not a claim of native-pixel 1:1 output.
Buttons, double-click and plus/minus/zero keys control zoom. While its stage is
focused and zoomed, arrow keys pan instead of changing captures. Outside the stage
the viewer keeps its normal navigation shortcuts. Pointer capture supports one-
pointer dragging and two-pointer pinch with a moving midpoint. Each axis clamps
to image bounds; letterboxed axes remain centered. Cancel/lost capture rebase the
remaining gesture; extra pointers are ignored. Viewport changes reset to fit.

The preview keys on capture ID plus URL, so navigation/replacement clears transforms.
Open details/export panels disable stage interaction. Load errors disable zoom.
No new decoding canvas, image re-encoding, storage writes or dependency is added;
the existing image element supplies natural dimensions. Browser gesture checks
do not replace physical multi-touch/device validation.

### Confirmed single-capture deletion

The viewer stages an immutable capture target in a confirmation dialog before
calling the existing local-deletion handler. Cancel/Escape/backdrop make no delete
request; cancel receives initial focus. Pending requests disable both buttons,
trap focus and consume Escape/native back. A synchronous in-flight guard prevents
duplicate requests before React commits the disabled state. Background viewer
controls are inert/aria-hidden, and photo gestures are suspended.

Deletion callbacks now return boolean or Promise<boolean>. CameraScreen forwards
the actual local repository result. Only strict true closes the dialog; false or
rejection presents retry feedback. Failed attempts retain the same staged target.
Unmounted dialogs ignore late UI results; the persistence operation itself is not
cancelled. Capture changes dismiss obsolete targets. The current local capture
collection determines whether the viewer remains available after success, while
GalleryBrowser retains its grid session. Exported device copies and organization
metadata are outside this delete path. No bulk deletion or recovery bin is added.

### Video review playback

VideoPreview keeps native play/pause/seek controls and adds five-second jumps,
0.25/0.5/1/1.5/2× preview rates and looping. Clock/duration come from the media
element, with unknown duration shown explicitly and bounded jumps/loop disabled
until a finite positive duration is available. Native rate changes are reflected
in the selector, including an engine-provided rate outside the preset list.
Control assignment errors show retry feedback. No frame-accurate stepping or
recorded-FPS inference is claimed.

Details, export and delete panels disable custom/native controls and pause the
clip. Hidden documents and unmount also pause; returning does not force resume.
Initial autoplay remains subject to the browser's policy. Capture ID/URL changes
remount the player and reset per-clip choices. These controls affect playback only,
with no transcode, metadata write or change to export settings. Browser WebM tests
remain separate from physical Android/WebView codec and lifecycle validation.

### Metadata copy and JSON delivery

The details drawer snapshots its current JSON when Copy/Export is invoked, with
one in-flight action per mounted drawer. Clipboard absence/denial and delivery
failures produce feedback and permit retry; pending actions disable both JSON
buttons. Feedback is scoped to the capture ID and ignored after unmount. Closing
the drawer does not cancel an already requested clipboard/share operation.

Capture metadata and organization backups share JSON document delivery. Browser
requests retain UTF-8 JSON and revoke their object URL even after click failure.
Native requests stage UTF-8 under a unique cache directory and share the returned
file URI, bypassing MediaStore. Filenames/folders are restricted to safe document
paths. The existing Android FileProvider cache path covers these subdirectories.
Metadata keeps its existing JSON schema and a distinct filename/title/folder.
UI feedback describes a download/share request, not guaranteed durable storage.
Recipients need the cache file after the sheet closes, so OS eviction owns cleanup.
No media or organization record is modified by either action.

### Details data accuracy

The inspector uses a read-only projection instead of emptyMetadata defaults.
Absent/malformed camera fields remain unknown; they are not presented as auto
ISO/WB, 1× zoom, 100% filter intensity, a processing version or 30 FPS. Saved
camera values are identified as stored information rather than independent EXIF
measurements. Foreign IDs, inherited identities and corrupt storage are ignored;
valid individual fields are normalized without rewriting stored records.

Photo dimensions come from the capture record and are labeled accordingly; ratios
reduce those dimensions rather than using the default 9:16 preference. Video
dimensions/duration/bitrate use the observed file only. Probe results are scoped to
capture ID and Blob identity so a replacement cannot reuse stale measurements.
Long shutter times display seconds, avoiding 1/0. Unknown dates render explicitly.

JSON retains existing field names but uses null for unverified/unknown values.
metadataSource/dimensionsSource identify provenance; declaredFps and
declaredColorSpace retain valid saved preferences separately while fps/colorSpace
remain unverified. This changes fabricated photo fallback values to unknowns;
external JSON consumers should accept nulls. No camera capture, EXIF extraction,
media mutation, sidecar persistence or export encoding is added.

### Saving original captures

The viewer's download action forwards the original Blob to saveMedia once. Image
extensions/MIME now follow Blob.type (PNG/WebP/etc.) rather than relabeling every
photo JPEG; video containers keep videoFormat mapping. Missing/unknown types use
a generic .bin extension. This uses declared Blob MIME, not header sniffing or a
codec detector. Filenames sanitize and bound capture IDs. No image conversion,
preview crop/zoom, file bytes or organization record is changed.

The camera returns the actual save result to the viewer. One in-flight viewer
action disables duplicate clicks, reports pending/success/failure and allows manual
retry. Browser feedback says a download was requested; native feedback identifies
MediaStore versus filesystem. Navigation remains available while a prior save is
pending; old results do not appear on a new capture/Blob or after unmount. This
does not cancel an already submitted persistence request. Empty media is rejected.
There is no additional fallback publication after a failed/uncertain save result.
The shared browser bridge now revokes its URL even when the download click throws.

### Sharing original captures

The viewer adds explicit file sharing alongside saving; both actions share one
in-flight guard. Web sharing requires navigator.canShare({files}) support and
invokes navigator.share before any await to retain click activation. The File
wraps original bytes with the original MIME/extension mapping. Unsupported share,
cancellation and failure never fall back to downloads or other publication.

Native sharing does not call saveMedia/MediaStore. It stages the Blob sequentially
in bounded base64 chunks under a unique private cache path and shares its completed
file URI. Failed/aborted staging removes only that partial cache file; once the
share sheet is invoked, the file remains for recipient reads and OS cache eviction.
Closing the viewer aborts staging before handoff; an already open OS share sheet
cannot be withdrawn by that signal. No native gallery copy is created.

Feedback distinguishes requested, cancelled, unsupported and failed outcomes and
stays scoped to capture ID/Blob. Sharing pauses the video/disables photo gestures
until completion. There is no claim that a recipient received or retained a file.
Physical native recipients/FileProvider lifecycle remain separate device checks.

### Cancellable share preparation

Native original sharing reports prepared bytes only after each cache write has
resolved. The viewer displays a bounded progress bar with an explicit cancel
action during preparation, including capability checks. Cancelling waits for an
outstanding native write and best-effort partial-file cleanup before releasing the shared
save/share guard. It cannot interrupt an already submitted filesystem call.

Progress transitions to handoff immediately before invoking Share; the cancel
control disappears then. Web sharing has no staged preparation or cancel control
and retains synchronous invocation under the click's activation. Progress is not
upload/recipient delivery progress. Observer exceptions cannot affect writes or
cleanup. Pending progress follows the original operation across navigation;
terminal results remain scoped to its ID/Blob and are ignored after unmount.

### Gallery storage details

The grid's storage launcher opens a read-only summary of every loaded capture,
with separate photo/video counts and original Blob byte lengths. The matching
summary follows the current query across the full result set, including captures
beyond the incremental grid render limit. These sums describe loaded media file
lengths, not physical allocation, unique disk blocks or confirmed persistence.
No media reads/decodes, deletion, organization writes or uploads are needed.

StorageManager estimates are shown separately as origin-wide usage and quota.
Missing, invalid and nonfinite readings remain unknown instead of becoming zero;
zero or inconsistent quota does not produce a fabricated percentage. Unsupported
APIs and failed reads keep the loaded-media summary available. Refresh is explicit
and single-flight, hydrates after mount and ignores results from an unmounted grid
session. It neither scans the capture repository again nor guarantees writable
space. The dialog traps focus, handles Escape/native back and restores its opener
without resetting filters, selection or the grid scroll position.

### Retrying failed local capture writes

Failed autosaves retain their exact in-memory Capture/Blob and expose a count
with an explicit local-save retry action. A retry snapshots only failed, current
captures, serializes writes through the existing save/delete queue and continues
after individual failures. Successful writes remove only that capture's failure;
partial failures remain available for another manual retry. The retry neither
exports media nor clears independent restore/delete errors.

Before a queued retry writes, it rechecks the current Capture identity, failure
membership and deletion marker. A deleted target is skipped, and an older Blob
cannot overwrite a newer capture. Deletion after an active retry waits for the
write and then removes the record. Failed deletion restores retry eligibility.
Closing the screen stops remaining retries and ignores old UI results; already
queued original autosaves still finish. Nothing here recovers an in-memory Blob
after app/browser termination, or guarantees space when storage writes fail.

### Retrying gallery restoration

Failed database reads expose an explicit restore retry without reloading the
camera. Restore reads are single-flight and use a session token; responses from
an unmounted session cannot allocate object URLs or update a later session.
Restore failure and pending state are separate from failed saves and deletion
errors, so successfully retrying one operation does not hide another failure.

Restoration merges only missing, nondeleted IDs and retains current Capture/Blob
identities, including unsaved captures made while the read was pending. Duplicate
records and unavailable/empty media do not allocate URLs. A partial allocation
failure releases every newly created URL and leaves the current collection intact
for another retry. Live pending deletions remain until deletion is confirmed;
their markers exclude old database records rather than dropping live captures.

