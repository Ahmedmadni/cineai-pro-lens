import { expect, it } from "vitest";
import { writeBlobInChunks } from "./mediaChunks";
it("writes ordered bounded slices with one initial write", async () => {
  const out: string[] = [];
  const first: boolean[] = [];
  await writeBlobInChunks(new Blob(["abcdefgh"]), async (chunk, initial) => {
    out.push(await chunk.text()); first.push(initial);
  }, 3);
  expect(out).toEqual(["abc", "def", "gh"]);
  expect(first).toEqual([true, false, false]);
});
it("stops immediately on write failure", async () => {
  let writes = 0;
  await expect(writeBlobInChunks(new Blob(["abcdef"]), async () => {
    if (++writes === 2) throw new Error("disk full");
  }, 2)).rejects.toThrow("disk full");
  expect(writes).toBe(2);
});
it("rejects empty blobs and invalid chunk sizes", async () => {
  await expect(writeBlobInChunks(new Blob(), async () => {})).rejects.toThrow("EMPTY_MEDIA");
  await expect(writeBlobInChunks(new Blob(["x"]), async () => {}, 0)).rejects.toThrow("INVALID_CHUNK_SIZE");
});
