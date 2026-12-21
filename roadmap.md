# Remaining development

- [x] Wire plugin capture hooks and commands into the app; add a third plugin (أرشيف ذكي) that auto-tags every shot in the gallery. Five registry tests pass; phone preview shows three plugin cards, the command button, and tags filed on capture.

- [x] Verify wider camera controls at 320×740, 393×772, 600×960, 1160×772 and 844×390; shutter remains 88px, controls fit, and browser test-camera capture succeeds without runtime errors.

- [x] Improve raw-camera light analysis, face-aware recommendations and longitude-based solar phase; nine tests pass and phone preview verifies day/night selection and capture. Real Android face accuracy remains device-only.

- [x] Verify day/night labels and filter suggestions at 10:00 and 22:00 in phone browser preview; physical Android checks still require a device.
- [x] Restore plugin preferences after hydration to avoid camera-opening storage errors.

- [x] Coordinate Android camera top controls and one-handed shutter sizing; verified phone sizes and landscape with a browser test camera, including capture and settings.

- [x] Configure Android APK workflow to run automatically on branch updates.
- [ ] Connect GitHub and execute the workflow; requires the project owner's Git connection.
- [ ] Download and install the generated APK, then verify full-screen top controls, shutter spacing, camera capture and day/night recommendations; requires a successful GitHub run and a physical Android device.

- [x] Avoid duplicate GPU preview frames and background rendering; browser check confirmed zero draws after video pause.
- [x] Prevent overlapping face detections and stale results with an in-flight guard and teardown check.
- [x] Harden photo coach image preparation and verify its upload flow with a real AI Gateway assessment.
- [x] Verify camera opening and settings on desktop and phone layouts with a browser test-camera stream; no runtime errors or horizontal overflow.
- [x] Add clear loading and empty-gallery states to the main camera screen; six state tests pass and phone preview confirms the startup hint, the empty message, its back button, and the grid returning after the first capture.

Physical Android camera, battery and thermal measurements remain device-only checks, not verified by the browser test stream.