import { expect, it } from "vitest";
import { analyzeScene } from "./sceneClassifier";

function frame(value: number, lamp = false) {
  const data = new Uint8ClampedArray(40 * 40 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const v = lamp && i < data.length / 10 ? 255 : value;
    data.set([v, v, v, 255], i);
  }
  return { width: 40, height: 40, data } as ImageData;
}
it("detects a dark scene despite a small bright lamp", () => expect(analyzeScene(frame(30, true)).lowLight).toBe(true));
it("does not classify a normally exposed frame as dark", () => expect(analyzeScene(frame(120)).lowLight).toBe(false));
it("uses detected faces for portrait recommendations", () => expect(analyzeScene(frame(120), 1).tags.portrait).toBeCloseTo(0.7));