// Wave C2 — React binding for the capture queue.
import { useEffect, useState } from "react";
import { getCaptureQueue, type Job } from "./CaptureQueue";

export function useCaptureQueue() {
  const q = getCaptureQueue();
  const [jobs, setJobs] = useState<Job[]>(() => q.list());
  useEffect(() => {
    const unsub = q.subscribe(setJobs);
    return () => { unsub(); };
  }, [q]);
  return {
    jobs,
    enqueue: q.enqueue.bind(q),
    cancel: q.cancel.bind(q),
    retry: q.retry.bind(q),
    remove: q.remove.bind(q),
    pause: q.pause.bind(q),
    resume: q.resume.bind(q),
  };
}
