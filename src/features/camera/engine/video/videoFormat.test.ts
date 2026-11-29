import { expect, it } from "vitest";
import { videoFormat } from "./videoFormat";
it("uses MP4 for MP4 output even with codec parameters", () => {
  expect(videoFormat("video/mp4;codecs=avc1")).toEqual({ extension: "mp4", mime: "video/mp4" });
});
it("preserves WebM and does not guess unknown containers", () => {
  expect(videoFormat("video/webm;codecs=vp8").extension).toBe("webm");
  expect(videoFormat("").extension).toBe("bin");
});
