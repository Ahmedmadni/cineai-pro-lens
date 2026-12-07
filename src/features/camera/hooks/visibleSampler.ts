/** Optional analysis only: no background timers, one in-flight sample per
 * subscription. Does not pause the camera, encoder or recording pipeline.
 * In-flight native work cannot necessarily be cancelled; callers must guard
 * publishing asynchronous results after cleanup or while hidden.
 */
export function startVisibleSampler(
  visibility: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">,
  sample: () => void | Promise<void>,
  intervalMs: number,
) {
  let disposed = false;
  let busy = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = async () => {
    if (disposed || visibility.hidden || busy) return;
    busy = true;
    try { await sample(); }
    catch { /* a failed optional analysis frame must not break capture */ }
    finally { busy = false; }
  };
  const update = () => {
    if (timer !== undefined) { clearInterval(timer); timer = undefined; }
    if (disposed || visibility.hidden) return;
    timer = setInterval(() => void tick(), intervalMs);
  };
  visibility.addEventListener("visibilitychange", update);
  update();
  return () => {
    disposed = true;
    if (timer !== undefined) clearInterval(timer);
    visibility.removeEventListener("visibilitychange", update);
  };
}
