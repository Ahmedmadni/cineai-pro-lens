import { describe, expect, it } from "vitest";
import { decodePersistedLuts } from "./persistedLut";
const entry = {id:"a",name:"look",format:"cube",source:"data",createdAt:1};
describe("LUT library integrity", () => {
  it("accepts empty and valid storage", () => {
    expect(decodePersistedLuts(null,true)).toEqual([]);
    expect(decodePersistedLuts(JSON.stringify([entry]),true)).toEqual([entry]);
  });
  it("rejects malformed JSON, invalid structure and invalid entries on mutation", () => {
    for (const raw of ["{","{}",JSON.stringify([entry,null]),JSON.stringify([{...entry,createdAt:null}]),JSON.stringify([{...entry,category:3}])])
      expect(()=>decodePersistedLuts(raw,true)).toThrow();
  });
  it("rejects duplicate IDs on mutation but salvages valid entries for display", () => {
    expect(()=>decodePersistedLuts(JSON.stringify([entry,entry]),true)).toThrow();
    expect(decodePersistedLuts(JSON.stringify([entry,null,entry]),false)).toEqual([entry]);
    expect(decodePersistedLuts("{",false)).toEqual([]);
  });
});
