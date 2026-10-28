# Remaining development

- [x] Avoid duplicate GPU preview frames and background rendering; browser check confirmed zero draws after video pause.
- [x] Prevent overlapping face detections and stale results with an in-flight guard and teardown check.
- [x] Harden photo coach image preparation and verify its upload flow with a real AI Gateway assessment.
- [x] Verify camera opening and settings on desktop and phone layouts with a browser test-camera stream; no runtime errors or horizontal overflow.

Physical Android camera, battery and thermal measurements remain device-only checks, not verified by the browser test stream.