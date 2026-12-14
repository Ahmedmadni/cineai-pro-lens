// Wave C2 — Asynchronous capture / export queue.
// - Priority scheduling (high runs first)
// - Pause / resume / cancel / retry
// - Error isolation per job
// - Progress reporting via subscription
import type { CaptureMetadata } from "../metadata/schema";

export type JobKind = "encode" | "save" | "export";
export type JobStatus = "pending" | "running" | "done" | "error" | "cancelled" | "paused";

export type Job = {
  id: string;
  kind: JobKind;
  priority: number;           // higher = sooner
  status: JobStatus;
  progress: number;           // 0..1
  createdAt: number;
  updatedAt: number;
  attempts: number;
  maxAttempts: number;
  error?: string;
  label: string;
  batchId?: string;
  meta?: Partial<CaptureMetadata>;
  committing?: boolean;
  publicationStarted?: boolean;
  run: (report: (p: number) => void, signal: AbortSignal, beginCommit: () => void) => Promise<void>;
};

type Listener = (jobs: Job[]) => void;
export type JobInput = Omit<Job, "id" | "status" | "progress" | "createdAt" | "updatedAt" | "attempts">;
const completedRun: Job["run"] = async () => {};

export class CaptureQueue {
  private jobs = new Map<string, Job>();
  private listeners = new Set<Listener>();
  private controllers = new Map<string, AbortController>();
  private paused = false;
  private draining = false;

  enqueue(input: JobInput): Job { return this.enqueueMany([input])[0]; }

  enqueueMany(inputs: JobInput[]): Job[] {
    if (!inputs.length) return [];
    const jobs = inputs.map(input => ({
      id: crypto.randomUUID(),
      status: "pending", progress: 0,
      createdAt: Date.now(), updatedAt: Date.now(),
      attempts: 0,
      ...input,
    } as Job));
    for (const job of jobs) this.jobs.set(job.id, job);
    this.emit();
    void this.drain();
    return jobs;
  }

  cancel(id: string) {
    const j = this.jobs.get(id); if (!j) return;
    if (j.committing || !["pending", "running", "paused"].includes(j.status)) return;
    this.controllers.get(id)?.abort();
    j.status = "cancelled"; j.updatedAt = Date.now();
    this.emit();
  }
  retry(id: string) {
    const j = this.jobs.get(id); if (!j) return;
    if (this.controllers.has(id) || !["error", "cancelled"].includes(j.status)) return;
    j.status = "pending"; j.error = undefined; j.progress = 0; j.attempts = 0; j.committing = false;
    j.updatedAt = Date.now();
    this.emit(); void this.drain();
  }
  remove(id: string) {
    if (this.controllers.has(id)) return;
    this.jobs.delete(id); this.emit();
  }
  isBusy(id: string) { return this.controllers.has(id); }
  clearFinished(ids: readonly string[]): number {
    let removed = 0;
    for (const id of new Set(ids)) {
      const job = this.jobs.get(id);
      if (!job || this.controllers.has(id) || job.committing || !["done", "cancelled"].includes(job.status)) continue;
      this.jobs.delete(id);
      removed++;
    }
    if (removed) this.emit();
    return removed;
  }
  pause() { this.paused = true; this.emit(); }
  resume() { this.paused = false; this.emit(); void this.drain(); }
  isPaused() { return this.paused; }
  cancelBatch(batchId: string) {
    for (const job of this.list()) if (job.batchId === batchId) this.cancel(job.id);
  }

  list(): Job[] {
    return [...this.jobs.values()].sort((a, b) => (b.priority - a.priority) || (a.createdAt - b.createdAt));
  }

  subscribe(fn: Listener) { this.listeners.add(fn); fn(this.list()); return () => this.listeners.delete(fn); }
  private emit() { const l = this.list(); for (const fn of this.listeners) { try { fn(l); } catch { /*ignore*/ } } }

  private async drain() {
    if (this.draining || this.paused) return;
    this.draining = true;
    try {
      while (!this.paused) {
        const next = this.list().find((j) => j.status === "pending");
        if (!next) break;
        next.status = "running"; next.attempts++; next.updatedAt = Date.now(); next.error = undefined;
        next.committing = false; next.publicationStarted = false;
        const ctrl = new AbortController();
        this.controllers.set(next.id, ctrl);
        this.emit();
        try {
          if (ctrl.signal.aborted) throw new Error("cancelled");
          await next.run((p) => {
            if (!ctrl.signal.aborted) { next.progress = Math.max(0, Math.min(1,p)); next.updatedAt = Date.now(); this.emit(); }
          }, ctrl.signal, () => {
            if (ctrl.signal.aborted) throw new Error("cancelled");
            next.committing = true; next.publicationStarted = true; this.emit();
          });
          if (ctrl.signal.aborted) next.status = "cancelled";
          else { next.status = "done"; next.progress = 1; next.run = completedRun; }
        } catch (err) {
          next.error = err instanceof Error ? err.message : String(err);
          if (ctrl.signal.aborted) next.status = "cancelled";
          else if (!next.committing && next.attempts < next.maxAttempts) next.status = "pending";
          else next.status = "error";
        } finally {
          next.committing = false;
          this.controllers.delete(next.id);
          next.updatedAt = Date.now();
          this.emit();
        }
      }
    } finally {
      this.draining = false;
    }
  }
}

let singleton: CaptureQueue | null = null;
export function getCaptureQueue(): CaptureQueue {
  if (!singleton) singleton = new CaptureQueue();
  return singleton;
}

