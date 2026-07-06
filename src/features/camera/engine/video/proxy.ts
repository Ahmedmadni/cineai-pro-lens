// Milestone 4 — Proxy workflow.
// Generates a low-bitrate copy of a video blob for fast previewing / cloud
// editing, and maps clipId <-> proxyUrl so consumers can toggle sources.

export type ProxySpec = { maxWidth: number; bitrate: number; fps: number };
export const DEFAULT_PROXY: ProxySpec = { maxWidth: 720, bitrate: 2_500_000, fps: 30 };

const proxies = new Map<string, string>();
const originals = new Map<string, string>();

export function registerOriginal(clipId: string, url: string) { originals.set(clipId, url); }
export function getOriginal(clipId: string): string | null { return originals.get(clipId) ?? null; }
export function getProxy(clipId: string): string | null { return proxies.get(clipId) ?? null; }
export function hasProxy(clipId: string): boolean { return proxies.has(clipId); }

/**
 * Best-effort proxy generation. Where MediaRecorder can consume a
 * <video>.captureStream() we re-encode at proxy bitrate. Elsewhere we
 * simply alias to the original — the surface is stable so cloud editing
 * plug-ins can replace this implementation later.
 */
export async function generateProxy(clipId: string, sourceUrl: string, spec: ProxySpec = DEFAULT_PROXY): Promise<string> {
  if (proxies.has(clipId)) return proxies.get(clipId)!;
  try {
    const v = document.createElement("video");
    v.src = sourceUrl; v.muted = true; v.playsInline = true;
    await new Promise<void>((res, rej) => {
      v.addEventListener("loadedmetadata", () => res(), { once: true });
      v.addEventListener("error", () => rej(new Error("meta")), { once: true });
    });
    const capture = (v as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
    if (!capture) throw new Error("captureStream unsupported");
    const stream = capture.call(v);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: spec.bitrate });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<Blob>((r) => { rec.onstop = () => r(new Blob(chunks, { type: mime })); });
    rec.start();
    await v.play();
    await new Promise<void>((r) => { v.addEventListener("ended", () => r(), { once: true }); });
    rec.stop();
    const blob = await done;
    const url = URL.createObjectURL(blob);
    proxies.set(clipId, url);
    return url;
  } catch {
    // Fallback: use original as proxy so callers can uniformly resolve.
    proxies.set(clipId, sourceUrl);
    return sourceUrl;
  }
}
