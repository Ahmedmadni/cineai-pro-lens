import { describe, expect, it, vi } from "vitest";
import { burstDimensions, captureBurst, releaseBurst } from "./frameBuffer";

function fakeVideo(times: number[]) {
  let i = 0, id = 0;
  const callbacks = new Map<number, ReturnType<typeof setTimeout>>();
  const video = {
    videoWidth: 1920, videoHeight: 1080, readyState: 2, srcObject: null,
    currentTime: 0,
    requestVideoFrameCallback(cb: (now: number, metadata: {mediaTime:number}) => void) {
      const n = ++id;
      if (i < times.length) {
        const time = times[i++];
        callbacks.set(n,setTimeout(() => { callbacks.delete(n); cb(0,{mediaTime:time}); },1));
      }
      return n;
    },
    cancelVideoFrameCallback(n: number) { clearTimeout(callbacks.get(n)); callbacks.delete(n); },
  };
  return { video: video as unknown as HTMLVideoElement, callbacks };
}

describe("burst lifecycle", () => {
  it("bounds every supported burst count", () => {
    for(let count=1;count<=12;count++) {
      const [w,h] = burstDimensions(7680,4320,count);
      expect(w*h).toBeLessThanOrEqual(2_000_000);
      expect(w*h*4*count).toBeLessThanOrEqual(48*1024*1024);
    }
    expect(() => burstDimensions(100,100,13)).toThrow();
  });
  it("skips duplicate timestamps and frees fallback canvases", async () => {
    const canvases: Array<{width:number;height:number}> = [];
    vi.stubGlobal("document",{hidden:false,createElement:() => {
      const canvas = {width:0,height:0,getContext:()=>({drawImage(){}})};
      canvases.push(canvas); return canvas;
    }});
    vi.stubGlobal("createImageBitmap",undefined);
    try {
      const {video} = fakeVideo([0,0,0.033,0.066]);
      const burst = await captureBurst(video,{count:3,intervalMs:0});
      expect(burst.frames).toHaveLength(3);
      releaseBurst(burst);
      expect(canvases.every(c=>c.width===1&&c.height===1)).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  });
  it("cancels pending decoded-frame callback on abort", async () => {
    vi.stubGlobal("document",{hidden:false});
    try {
      const {video,callbacks} = fakeVideo([0]);
      const ctrl = new AbortController();
      const promise = captureBurst(video,{count:2,signal:ctrl.signal});
      ctrl.abort();
      await expect(promise).rejects.toMatchObject({name:"AbortError"});
      expect(callbacks.size).toBe(0);
    } finally { vi.unstubAllGlobals(); }
  });
});
