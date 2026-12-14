import { describe, it, expect, vi } from "vitest";
import { CaptureQueue } from "./CaptureQueue";
describe("export queue ownership", () => {
  it("clears a transient error after a successful preparation retry", async () => {
    const q = new CaptureQueue();
    const run = vi.fn().mockRejectedValueOnce(new Error("transient")).mockResolvedValueOnce(undefined);
    const job = q.enqueue({ kind: "export", priority: 1, label: "retry", maxAttempts: 2, run });
    await vi.waitFor(() => expect(job.status).toBe("done"));
    expect(job.attempts).toBe(2);
    expect(job.error).toBeUndefined();
  });

  it("registers a complete batch before starting it and runs jobs serially", async () => {
    const q = new CaptureQueue();
    const counts: number[] = [];
    q.subscribe(jobs => counts.push(jobs.length));
    let finish!: () => void;
    const first = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const second = vi.fn(async () => {});
    const jobs = q.enqueueMany([
      { kind: "export", priority: 1, label: "one", batchId: "batch", maxAttempts: 1, run: first },
      { kind: "export", priority: 1, label: "two", batchId: "batch", maxAttempts: 1, run: second },
    ]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(counts.filter(count => count !== 0).every(count => count === 2)).toBe(true);
    finish();
    await vi.waitFor(() => expect(jobs.every(job => job.status === "done")).toBe(true));
    expect(second).toHaveBeenCalledTimes(1);
    // Completed history should not retain source Blob closures or permit re-export by retry.
    expect(jobs[0].run).not.toBe(first);
    q.retry(jobs[0].id);
    expect(first).toHaveBeenCalledTimes(1);
  });

  it("cancels only the selected batch's remaining jobs while final publication continues", async () => {
    const q = new CaptureQueue();
    let finish!: () => void;
    const pending = vi.fn(async () => {});
    const unrelated = vi.fn(async () => {});
    const jobs = q.enqueueMany([
      { kind: "export", priority: 1, label: "committing", batchId: "a", maxAttempts: 2,
        run: async (_report, _signal, beginCommit) => { beginCommit(); await new Promise<void>(resolve => { finish = resolve; }); } },
      { kind: "export", priority: 1, label: "pending", batchId: "a", maxAttempts: 2, run: pending },
      { kind: "export", priority: 1, label: "other batch", batchId: "b", maxAttempts: 1, run: unrelated },
    ]);
    q.cancelBatch("a");
    expect(jobs[0].status).toBe("running");
    expect(jobs[0].committing).toBe(true);
    expect(jobs[1].status).toBe("cancelled");
    finish();
    await vi.waitFor(() => expect(jobs[2].status).toBe("done"));
    expect(jobs[0].status).toBe("done");
    expect(pending).not.toHaveBeenCalled();
    expect(unrelated).toHaveBeenCalledTimes(1);
  });

  it("shares paused state with subscribers and resumes a waiting batch", async () => {
    const q = new CaptureQueue();
    const states: boolean[] = [];
    q.subscribe(() => states.push(q.isPaused()));
    q.pause();
    const run = vi.fn(async () => {});
    const jobs = q.enqueueMany([{ kind: "export", priority: 1, label: "paused", maxAttempts: 1, run }]);
    expect(q.isPaused()).toBe(true);
    expect(run).not.toHaveBeenCalled();
    q.resume();
    await vi.waitFor(() => expect(jobs[0].status).toBe("done"));
    expect(states).toContain(true);
    expect(states.at(-1)).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("does nothing for an empty batch", () => {
    const q = new CaptureQueue();
    const listener = vi.fn();
    q.subscribe(listener);
    listener.mockClear();
    expect(q.enqueueMany([])).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
  });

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

