# Remaining development

- [x] Coordinate Android camera top controls and one-handed shutter sizing; verified phone sizes and landscape with a browser test camera, including capture and settings.

- [x] Configure Android APK workflow to run automatically on branch updates.
- [ ] Connect GitHub and execute the workflow; requires the project owner's Git connection.
- [ ] Download and install the generated APK, then verify camera capture and day/night recommendations; requires a successful GitHub run and a physical Android device.

- [x] Avoid duplicate GPU preview frames and background rendering; browser check confirmed zero draws after video pause.
- [x] Prevent overlapping face detections and stale results with an in-flight guard and teardown check.
- [x] Harden photo coach image preparation and verify its upload flow with a real AI Gateway assessment.
- [x] Verify camera opening and settings on desktop and phone layouts with a browser test-camera stream; no runtime errors or horizontal overflow.

Physical Android camera, battery and thermal measurements remain device-only checks, not verified by the browser test stream.