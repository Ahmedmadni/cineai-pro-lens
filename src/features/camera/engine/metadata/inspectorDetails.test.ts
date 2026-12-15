import { afterEach, describe, expect, it, vi } from "vitest";
import type { Capture } from "../../types";
import { buildInspectorDetails, captureDimensions, formatRecordedShutter, readInspectorSidecar } from "./inspectorDetails";

const capture: Capture = { id: "one", type: "photo", blob: new Blob(["photo"], { type: "image/png" }), url: "blob:one", mode: "photo", filter: "Golden", createdAt: 1234, width: 16, height: 16 };
afterEach(() => vi.unstubAllGlobals());

describe("truthful capture details", () => {
  it("does not invent camera settings or processing versions when sidecar data is absent", () => {
    const details = buildInspectorDetails(capture, null);
    expect(details).toMatchObject({ captureId: "one", createdAt: 1234, mode: "photo", metadataSource: "capture-record", dimensionsSource: "capture-record",
      resolution: "16×16", ratio: "1:1", fps: null, declaredFps: null, facing: null, iso: null, shutter: null, wb: null, exposureComp: null, zoom: null, version: null,
      filterName: "Golden", filterIntensity: null, colorSpace: null, declaredColorSpace: null, aiModules: [], mime: "image/png" });
  });
  it("reduces dimensions to actual landscape and portrait aspect ratios", () => {
    expect(captureDimensions(1920, 1080)).toEqual({ resolution: "1920×1080", ratio: "16:9" });
    expect(captureDimensions(3024, 4032)).toEqual({ resolution: "3024×4032", ratio: "3:4" });
    expect(captureDimensions(10000, 1000)?.ratio).toBe("10:1");
  });
  it("rejects partial, non-integer and invalid dimensions without substituting preferences", () => {
    for (const width of [undefined, 0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) expect(captureDimensions(width, 1080)).toBeNull();
    const details = buildInspectorDetails({ ...capture, width: undefined }, { captureId: "one", resolution: "8k", ratio: "9:16" });
    expect(details.resolution).toBeNull(); expect(details.ratio).toBeNull(); expect(details.dimensionsSource).toBeNull();
  });
  it("does not use requested or capture-record video dimensions while file observation is unavailable", () => {
    const details = buildInspectorDetails({ ...capture, type: "video", width: 7680, height: 4320 }, { captureId: "one", resolution: "8k", ratio: "16:9", fps: 240 });
    expect(details).toMatchObject({ resolution: null, ratio: null, dimensionsSource: null, fps: null, declaredFps: 240, observedFile: null });
  });
  it("keeps observed video output separate from saved FPS and color preferences", () => {
    const details = buildInspectorDetails({ ...capture, type: "video" }, { captureId: "one", fps: 240, colorSpace: "DisplayP3" }, { width: 320, height: 180, durationSeconds: 12, averageBitrate: 2000 });
    expect(details).toMatchObject({ resolution: "320×180", ratio: "16:9", dimensionsSource: "video-file", fps: null, declaredFps: 240, colorSpace: null, declaredColorSpace: "DisplayP3",
      observedFile: { width: 320, height: 180, durationSeconds: 12, averageBitrate: 2000 } });
  });
  it("ignores foreign, primitive, array and inherited sidecar identities", () => {
    for (const stored of [null, 42, "bad", [], { captureId: "other", iso: 800 }, Object.create({ captureId: "one", iso: 800 })]) {
      const details = buildInspectorDetails(capture, stored); expect(details.metadataSource).toBe("capture-record"); expect(details.iso).toBeNull();
    }
  });
  it("sanitizes malformed saved fields without crashing or discarding valid zero settings", () => {
    const details = buildInspectorDetails(capture, { captureId: "one", iso: "100", shutter: 0, wb: -20, zoom: NaN, exposureComp: 0, filterIntensity: 5, lutIntensity: 0,
      aiModules: [null, " focus ", 3, "focus", ""], extras: [] });
    expect(details).toMatchObject({ iso: null, shutter: null, wb: null, zoom: null, exposureComp: 0, filterIntensity: null, lutIntensity: 0, aiModules: ["focus"], extras: {} });
  });
  it("preserves explicit valid saved values and identifies their source", () => {
    const details = buildInspectorDetails(capture, { captureId: "one", version: "v2", facing: "user", iso: 100, shutter: 4, wb: 5000, zoom: .5, exposureComp: -1, filterIntensity: 0 });
    expect(details).toMatchObject({ metadataSource: "stored-sidecar", version: "v2", facing: "user", iso: 100, shutter: 4, wb: 5000, zoom: .5, exposureComp: -1, filterIntensity: 0 });
  });
  it("uses the capture timestamp and represents invalid dates as unknown", () => {
    expect(buildInspectorDetails(capture, { captureId: "one", createdAt: 99999 }).createdAt).toBe(1234);
    expect(buildInspectorDetails({ ...capture, createdAt: 0 }, null).createdAt).toBe(0);
    for (const createdAt of [NaN, Infinity, 9e15]) expect(buildInspectorDetails({ ...capture, createdAt }, null).createdAt).toBeNull();
  });
  it("reads missing/corrupt storage and reserved IDs safely without writing", () => {
    for (const raw of ["null", "[]", "42", "bad json", "{}", '{"one":42}']) {
      vi.stubGlobal("localStorage", { getItem: () => raw }); expect(readInspectorSidecar("one")).toBeNull(); expect(readInspectorSidecar("constructor")).toBeNull();
    }
    vi.stubGlobal("localStorage", { getItem: () => '{"__proto__":{"captureId":"__proto__","iso":200}}' });
    expect(buildInspectorDetails({ ...capture, id: "__proto__" }, readInspectorSidecar("__proto__")).iso).toBe(200);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("denied"); } }); expect(readInspectorSidecar("one")).toBeNull();
  });
  it("formats long and fractional shutter times without displaying 1/0", () => {
    expect(formatRecordedShutter(4)).toBe("4 ث"); expect(formatRecordedShutter(.8)).toBe("0.8 ث"); expect(formatRecordedShutter(1 / 125)).toBe("1/125 ث");
    for (const value of [null, 0, -1, NaN, Infinity]) expect(formatRecordedShutter(value)).toBeNull();
  });
  it("does not mutate capture records or sidecar data and rejects malformed observations", () => {
    const stored = { captureId: "one", aiModules: ["A", "A"], extras: { kept: true } }, before = JSON.stringify(stored);
    const details = buildInspectorDetails({ ...capture, type: "video" }, stored, { width: 0, height: 180, durationSeconds: Infinity, averageBitrate: -1 });
    expect(details.observedFile).toBeNull(); expect(details.resolution).toBeNull(); expect(JSON.stringify(stored)).toBe(before); expect(capture.url).toBe("blob:one");
  });
});
