<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Schedule GPU preview work on decoded video frames when supported; suspend it in hidden documents to avoid duplicate rendering and background battery use.
- Keep face detection single-flight and discard completed detections after teardown to prevent contention and stale updates.
- Prepare photo-coach uploads in the browser, close decoded bitmaps after conversion, and send only the resized image to the server function to release image memory promptly.
- Build the debug Android APK through GitHub Actions on branch pushes and expose it as a required artifact so synced updates produce an installable test package.
- Use semantic camera tokens and the shared camera Button variant for camera chrome; keep portrait quick controls in a four-column grid and the shutter in a centered fixed grid track to prevent crowding and recording-state shifts.
- Restore plugin preferences from the root hydration effect, never during registry module evaluation, so SSR does not access browser storage.
- Analyze the tagged raw camera video at its native aspect ratio and pass actual face detections into recommendations; filtered previews and gallery videos must not drive scene classification.
