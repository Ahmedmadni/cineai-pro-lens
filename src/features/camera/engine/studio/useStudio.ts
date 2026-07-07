// Milestone 5 — React binding for the Studio orchestrator.
// Consumers dispatch tasks; the hook mirrors the capture queue so UIs
// render progress consistently with the rest of the app.
import { useCallback, useEffect, useState } from "react";
import { getCaptureQueue, type Job } from "../export/CaptureQueue";
import { enqueueStudioBatch, enqueueStudioTask, type StudioJobHandle } from "./StudioOrchestrator";
import type { StudioResult, StudioTaskInput } from "./types";

export function useStudio() {
  const [jobs, setJobs] = useState<Job[]>([]);
  useEffect(() => { const un = getCaptureQueue().subscribe(setJobs); return () => { un(); }; }, []);

  const dispatch = useCallback((task: StudioTaskInput, priority?: number): StudioJobHandle => {
    return enqueueStudioTask(task, priority);
  }, []);
  const dispatchBatch = useCallback((tasks: StudioTaskInput[], priority?: number) => {
    return enqueueStudioBatch(tasks, priority);
  }, []);

  const cancel = useCallback((jobId: string) => getCaptureQueue().cancel(jobId), []);
  const retry = useCallback((jobId: string) => getCaptureQueue().retry(jobId), []);
  const remove = useCallback((jobId: string) => getCaptureQueue().remove(jobId), []);
  const pauseAll = useCallback(() => getCaptureQueue().pause(), []);
  const resumeAll = useCallback(() => getCaptureQueue().resume(), []);

  const await_ = useCallback(async (handle: StudioJobHandle): Promise<StudioResult> => handle.promise, []);

  return { jobs, dispatch, dispatchBatch, cancel, retry, remove, pauseAll, resumeAll, await: await_ };
}
