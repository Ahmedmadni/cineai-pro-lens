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
