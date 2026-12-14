// Wave C2 — React binding for the capture queue.
import { useEffect, useState } from "react";
import { getCaptureQueue } from "./CaptureQueue";

export function useCaptureQueue() {
  const q = getCaptureQueue();
  const [snapshot, setSnapshot] = useState(() => ({ jobs: q.list(), paused: q.isPaused() }));
  useEffect(() => {
    const unsub = q.subscribe(jobs => setSnapshot({ jobs, paused: q.isPaused() }));
    return () => { unsub(); };
  }, [q]);
  return {
    ...snapshot,
    enqueue: q.enqueue.bind(q),
    enqueueMany: q.enqueueMany.bind(q),
    cancelBatch: q.cancelBatch.bind(q),
    cancel: q.cancel.bind(q),
    retry: q.retry.bind(q),
    remove: q.remove.bind(q),
    isBusy: q.isBusy.bind(q),
    clearFinished: q.clearFinished.bind(q),
    pause: q.pause.bind(q),
    resume: q.resume.bind(q),
  };
}

