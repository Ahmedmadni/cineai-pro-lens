import { describe, it, expect, vi } from "vitest";
import { CaptureQueue } from "./CaptureQueue";
describe("export queue ownership", () => {
  it("does not restart cancelled work", async () => {
    const q = new CaptureQueue();
    const run = vi.fn(async (_report: (p:number)=>void, signal: AbortSignal) => {
      await new Promise<void>(resolve => signal.addEventListener("abort", () => resolve(), {once:true}));
      throw new Error("cancelled");
    });
    const job = q.enqueue({kind:"export",priority:1,label:"test",maxAttempts:2,run});
    q.cancel(job.id);
    await vi.waitFor(() => expect(q.list()[0].status).toBe("cancelled"));
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("does not cancel or automatically retry publication", async () => {
    const q = new CaptureQueue();
    let finish!: () => void;
    const run = vi.fn(async (_report: (p:number)=>void, _signal: AbortSignal, beginCommit: ()=>void) => {
      beginCommit();
      await new Promise<void>(resolve => {finish=resolve;});
      throw new Error("publish uncertain");
    });
    const job = q.enqueue({kind:"export",priority:1,label:"test",maxAttempts:2,run});
    q.cancel(job.id);
    expect(q.list()[0].status).toBe("running");
    finish();
    await vi.waitFor(() => expect(q.list()[0].status).toBe("error"));
    expect(run).toHaveBeenCalledTimes(1);
  });
});
