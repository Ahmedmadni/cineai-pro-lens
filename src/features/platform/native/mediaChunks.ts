export const MEDIA_CHUNK_BYTES = 512 * 1024;

/** Sequential bounded reads: no whole-file base64 copy or parallel buffer spike. */
export async function writeBlobInChunks(
  blob: Blob, write: (chunk: Blob, first: boolean) => Promise<void>,
  chunkBytes = MEDIA_CHUNK_BYTES,
): Promise<void> {
  if (!blob.size) throw new Error("EMPTY_MEDIA");
  if (!Number.isSafeInteger(chunkBytes) || chunkBytes < 1) throw new Error("INVALID_CHUNK_SIZE");
  for (let offset = 0; offset < blob.size; offset += chunkBytes) {
    await write(blob.slice(offset, Math.min(blob.size, offset + chunkBytes)), offset === 0);
  }
}

/** Encode one slice. Abort/error must settle the promise so staging can clean up. */
export function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
    };
    const fail = (code: string) => { cleanup(); reject(new Error(code)); };
    reader.onerror = () => fail("read_failed");
    reader.onabort = () => fail("read_aborted");
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.startsWith("data:")) {
        fail("invalid_base64_result"); return;
      }
      const separator = result.indexOf(";base64,");
      if (separator < 0) { fail("invalid_base64_result"); return; }
      const data = result.slice(separator + ";base64,".length);
      if (data.length !== 4 * Math.ceil(blob.size / 3)) {
        fail("incomplete_base64_result"); return;
      }
      cleanup();
      resolve(data);
    };
    try { reader.readAsDataURL(blob); } catch { fail("read_failed"); }
  });
}
