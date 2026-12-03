import { afterEach, expect, it, vi } from "vitest";
import { readBlobAsBase64 } from "./mediaChunks";

function setup(action: "load" | "abort" | "error" | "throw", result: unknown = "data:application/octet-stream;base64,YWJj") {
  const reader = {
    result,
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    onabort: null as (() => void) | null,
    readAsDataURL() {
      if (action === "throw") throw new Error("reader unavailable");
      if (action === "load") this.onload?.();
      if (action === "abort") this.onabort?.();
      if (action === "error") this.onerror?.();
    },
  };
  vi.stubGlobal("FileReader", class { constructor() { return reader; } });
  return reader;
}

afterEach(() => vi.unstubAllGlobals());

it("encodes binary chunks and detaches terminal event handlers", async () => {
  const reader = setup("load");
  expect(await readBlobAsBase64(new Blob(["abc"]))).toBe("YWJj");
  expect([reader.onload, reader.onerror, reader.onabort]).toEqual([null, null, null]);
});

it("rejects aborted reads rather than leaving export pending", async () => {
  const reader = setup("abort");
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("read_aborted");
  expect([reader.onload, reader.onerror, reader.onabort]).toEqual([null, null, null]);
});

it("rejects reader errors", async () => {
  setup("error");
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("read_failed");
});

it("rejects synchronous read failures", async () => {
  setup("throw");
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("read_failed");
});

it("rejects malformed data URLs", async () => {
  setup("load", "data:text/plain,abc");
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("invalid_base64_result");
});

it("rejects non-string read results", async () => {
  setup("load", null);
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("invalid_base64_result");
});

it("rejects truncated encoded data", async () => {
  setup("load", "data:application/octet-stream;base64,");
  await expect(readBlobAsBase64(new Blob(["abc"]))).rejects.toThrow("incomplete_base64_result");
});

it("accepts valid padded data", async () => {
  setup("load", "data:application/octet-stream;base64,YQ==");
  expect(await readBlobAsBase64(new Blob(["a"]))).toBe("YQ==");
});
