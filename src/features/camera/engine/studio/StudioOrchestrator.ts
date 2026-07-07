// Milestone 5 — Studio orchestrator.
// Bridges Studio modules with the existing CaptureQueue so every AI edit
// is asynchronous, cancellable, retryable and progress-tracked using the
// same infrastructure as capture/export jobs.
import { getCaptureQueue } from "../export/CaptureQueue";
import { studioRegistry } from "./registry";
import type { StudioResult, StudioTaskInput } from "./types";

export type StudioJobHandle = {
  jobId: string;
  taskId: string;
  opId: StudioTaskInput["id"];
  promise: Promise<StudioResult>;
};

/** Enqueue a single studio task through the capture queue. */
export function enqueueStudioTask(task: StudioTaskInput, priority = 5): StudioJobHandle {
  const module = studioRegistry.get(task.id);
  if (!module) throw new Error(`Unknown studio op: ${task.id}`);

  let resolve!: (r: StudioResult) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<StudioResult>((res, rej) => { resolve = res; reject = rej; });

  const queue = getCaptureQueue();
  const job = queue.enqueue({
    kind: "export",
    priority,
    label: `${module.label}`,
    maxAttempts: 2,
    meta: { op: task.id, domain: task.domain } as never,
    run: async (report, signal) => {
      try {
        const result = await module.run(task, (p, note) => report(Math.min(0.99, p)), signal);
        resolve(result);
      } catch (err) {
        reject(err); throw err;
      }
    },
  });

  return { jobId: job.id, taskId: task.id + "-" + job.id, opId: task.id, promise };
}

/** Enqueue a batch of tasks; returns handles in submission order. */
export function enqueueStudioBatch(tasks: StudioTaskInput[], priority = 4): StudioJobHandle[] {
  return tasks.map((t) => enqueueStudioTask(t, priority));
}
