import { describe, expect, it } from "vitest";
import { parse3dlExplicit } from "./parse3dl";
const identity=(max:number)=>Array.from({length:8},(_,i)=>[Math.floor(i/4)*max,Math.floor(i/2)%2*max,i%2*max].join(" ")).join("\n");
describe("explicit 3DL interpretation",()=>{
  it("transposes blue-fastest rows to the engine's red-fastest order",()=>{
    for(const depth of [8,10,12,16] as const) {
      const lut=parse3dlExplicit(identity(2**depth-1),"identity",depth);
      expect(Array.from(lut.data)).toEqual([0,0,0,1,0,0,0,1,0,1,1,0,0,0,1,1,0,1,0,1,1,1,1,1]);
    }
  });
  it("does not brighten a dark 12-bit LUT by inferring 8-bit from its maximum",()=>{
    const lut=parse3dlExplicit(Array(8).fill("128 128 128").join("\n"),"dark",12);
    expect(lut.data[0]).toBeCloseTo(128/4095,7);
  });
  it("accepts uniform mesh and comments, rejects inconsistent headers and malformed rows",()=>{
    expect(parse3dlExplicit("3DMESH\nMesh 1 12\n0 1023\n"+identity(4095),"mesh",12).size).toBe(2);
    expect(()=>parse3dlExplicit("3DMESH\nMesh 1 10\n0 1023\n"+identity(1023),"mesh",12)).toThrow();
    expect(()=>parse3dlExplicit(identity(4095).replace("0 0 0","0 nope 0"),"bad",12)).toThrow();
    expect(()=>parse3dlExplicit(identity(4095),"bad",8)).toThrow();
    expect(()=>parse3dlExplicit("0 900\n"+identity(4095),"bad",12)).toThrow();
  });
});
