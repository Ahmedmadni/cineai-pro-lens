import { describe, expect, it } from "vitest";
import { quantizeLutGrid, quantizeLutSample } from "./rgb8";
import { sampleLutRgb } from "./swatch";
import type { Lut } from "./types";
describe("shared RGB8 LUT quantization", () => {
  it("clamps and rounds valid values", () => {
    expect([-1,0,0.5,1,2].map(quantizeLutSample)).toEqual([0,0,128,255,255]);
  });
  it("rejects non-finite values and incompatible grids", () => {
    for (const value of [NaN,Infinity,-Infinity]) expect(()=>quantizeLutSample(value)).toThrow();
    expect(()=>quantizeLutGrid(2,new Float32Array(23))).toThrow();
    expect(()=>quantizeLutGrid(34,new Float32Array(34**3*3),33)).toThrow();
    expect(()=>quantizeLutGrid(2,Float32Array.from({length:24},()=>NaN))).toThrow();
  });
  it("samples the exact shared RGB8 endpoints and rejects invalid input", () => {
    const data=Float32Array.from({length:24},(_,i)=>((i*73+19)%256)/255);
    const lut: Lut={id:"test",name:"test",format:"cube",size:2,data,createdAt:0};
    const bytes=quantizeLutGrid(2,data);
    expect(sampleLutRgb(lut,[0,0,0])).toEqual(Array.from(bytes.slice(0,3)));
    expect(sampleLutRgb(lut,[1,1,1])).toEqual(Array.from(bytes.slice(-3)));
    expect(()=>sampleLutRgb(lut,[NaN,0,0])).toThrow();
  });
});
