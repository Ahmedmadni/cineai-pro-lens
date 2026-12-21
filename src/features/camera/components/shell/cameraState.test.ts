import { describe, expect, it } from "vitest";
import { resolveCameraScreenState } from "./cameraState";

const base = {
  ready: true,
  error: null,
  surfaceOpen: false,
  galleryOpen: false,
  captureCount: 3,
};

describe("resolveCameraScreenState", () => {
  it("shows the startup hint while the stream is not live yet", () => {
    expect(resolveCameraScreenState({ ...base, ready: false })).toBe("loading");
  });

  it("stays out of the way once the preview is live", () => {
    expect(resolveCameraScreenState(base)).toBeNull();
  });

  it("leaves the failure case to the stream-error overlay", () => {
    expect(resolveCameraScreenState({ ...base, ready: false, error: "تعذر الوصول إلى الكاميرا" })).toBeNull();
  });

  it("announces an empty gallery instead of a blank grid", () => {
    expect(resolveCameraScreenState({ ...base, galleryOpen: true, captureCount: 0 })).toBe("empty-gallery");
  });

  it("opens the real gallery as soon as a capture exists", () => {
    expect(resolveCameraScreenState({ ...base, galleryOpen: true, captureCount: 1 })).toBeNull();
  });

  it("does not stack the startup hint under an open surface", () => {
    expect(resolveCameraScreenState({ ...base, ready: false, surfaceOpen: true })).toBeNull();
  });
});
