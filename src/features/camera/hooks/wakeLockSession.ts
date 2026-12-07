export type WakeLockSentinel = {
  release: () => Promise<void>;
  addEventListener: (type: string, cb: () => void) => void;
};
export type WakeLockApi = { request: (type: "screen") => Promise<WakeLockSentinel> };

/** Owns only this effect's sentinel. A late grant is released, not adopted
 * after cleanup or while hidden. Never overlap pending acquisitions. */
export function manageWakeLock(
  visibility: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">,
  api: WakeLockApi,
) {
  let disposed = false;
  let pending = false;
  let held: WakeLockSentinel | null = null;
  const release = async (sentinel: WakeLockSentinel) => {
    try { await sentinel.release(); } catch { /* platform may already have released it */ }
  };
  const releaseHeld = () => {
    const sentinel = held;
    held = null;
    if (sentinel) void release(sentinel);
  };
  const acquire = async () => {
    if (disposed || visibility.hidden || pending || held) return;
    pending = true;
    try {
      const sentinel = await api.request("screen");
      if (disposed || visibility.hidden) { await release(sentinel); return; }
      held = sentinel;
      sentinel.addEventListener("release", () => {
        if (held === sentinel) held = null;
      });
    } catch { /* denied or unsupported; do not retry in a tight loop */ }
    finally { pending = false; }
  };
  const update = () => {
    if (visibility.hidden) releaseHeld();
    else void acquire();
  };
  visibility.addEventListener("visibilitychange", update);
  update();
  return () => {
    disposed = true;
    visibility.removeEventListener("visibilitychange", update);
    releaseHeld();
  };
}
