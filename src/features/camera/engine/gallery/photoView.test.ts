import { describe, expect, it } from "vitest";
import { clampPhotoView, fitPhoto, fittedPhotoView, zoomPhotoAt } from "./photoView";

describe("photo preview geometry", () => {
  it("fits landscape and portrait photos without stretching or upscaling small originals", () => {
    expect(fitPhoto({ width: 1600, height: 1000 }, { width: 320, height: 240 })).toEqual({ width: 320, height: 200 });
    expect(fitPhoto({ width: 1000, height: 2000 }, { width: 320, height: 240 })).toEqual({ width: 120, height: 240 });
    expect(fitPhoto({ width: 16, height: 10 }, { width: 320, height: 240 })).toEqual({ width: 16, height: 10 });
  });
  it("handles unloaded or invalid dimensions without NaN or Infinity", () => {
    for (const bad of [0, -1, NaN, Infinity]) {
      expect(fitPhoto({ width: bad, height: 100 }, { width: 320, height: 240 })).toEqual({ width: 0, height: 0 });
      expect(clampPhotoView({ scale: 3, x: 100, y: 100 }, { width: 320, height: 240 }, { width: 320, height: bad })).toEqual(fittedPhotoView());
    }
  });
  it("bounds both zoom and panning at every image edge", () => {
    const fitted = { width: 320, height: 160 }, viewport = { width: 320, height: 240 };
    expect(clampPhotoView({ scale: 10, x: 9999, y: -9999 }, fitted, viewport)).toEqual({ scale: 4, x: 480, y: -200 });
    expect(clampPhotoView({ scale: 4, x: -9999, y: 9999 }, fitted, viewport)).toEqual({ scale: 4, x: -480, y: 200 });
  });
  it("prevents panning on letterboxed axes while allowing the overflowing axis", () => {
    expect(clampPhotoView({ scale: 1.5, x: 500, y: -300 }, { width: 320, height: 80 }, { width: 320, height: 240 })).toEqual({ scale: 1.5, x: 80, y: 0 });
  });
  it("recenters the image at fit and refuses zoom below fit", () => {
    expect(clampPhotoView({ scale: 0.5, x: -200, y: 500 }, { width: 320, height: 200 }, { width: 320, height: 240 })).toEqual(fittedPhotoView());
  });
  it("preserves the zoom anchor when no boundary clamps it", () => {
    const fitted = { width: 320, height: 240 }, anchor = { x: 40, y: 30 };
    const next = zoomPhotoAt(fittedPhotoView(), 2, anchor, fitted, fitted);
    expect(next).toEqual({ scale: 2, x: -40, y: -30 });
    expect((anchor.x - next.x) / next.scale).toBe(anchor.x);
    expect((anchor.y - next.y) / next.scale).toBe(anchor.y);
  });
  it("supports translating a pinch midpoint while scaling", () => {
    const fitted = { width: 320, height: 240 };
    expect(zoomPhotoAt(fittedPhotoView(), 2, { x: -50, y: -20 }, fitted, fitted, { x: 0, y: 20 })).toEqual({ scale: 2, x: 100, y: 60 });
  });
  it("keeps offsets coherent through repeated zoom and a return to fit", () => {
    const fitted = { width: 320, height: 240 }, anchor = { x: 0, y: 0 };
    const state = { scale: 2, x: 50, y: 20 };
    expect(zoomPhotoAt(state, 4, anchor, fitted, fitted)).toEqual({ scale: 4, x: 100, y: 40 });
    expect(zoomPhotoAt(state, 1, { x: -100, y: 90 }, fitted, fitted)).toEqual(fittedPhotoView());
  });
  it("clamps off-center zooms without exposing an edge beyond the viewport", () => {
    const fitted = { width: 320, height: 240 };
    expect(zoomPhotoAt(fittedPhotoView(), 4, { x: 1000, y: -1000 }, fitted, fitted)).toEqual({ scale: 4, x: -480, y: 360 });
  });
  it("sanitizes malformed transforms and non-finite gesture coordinates", () => {
    const fitted = { width: 320, height: 240 };
    expect(clampPhotoView({ scale: NaN, x: Infinity, y: NaN }, fitted, fitted)).toEqual(fittedPhotoView());
    expect(zoomPhotoAt({ scale: 2, x: 0, y: 0 }, Infinity, { x: NaN, y: Infinity }, fitted, fitted)).toEqual(fittedPhotoView());
  });
});
