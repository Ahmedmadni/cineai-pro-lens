import { useCallback, useEffect, useRef, useState } from "react";

/** Hides UI chrome after `delay` ms of inactivity. Any pointer/touch shows it again. */
export function useAutoHide(delay = 3500, enabled = true) {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const ping = useCallback(() => {
    setVisible(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (!enabled) return;
    timerRef.current = window.setTimeout(() => setVisible(false), delay);
  }, [delay, enabled]);

  useEffect(() => {
    if (!enabled) { setVisible(true); return; }
    ping();
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [enabled, ping]);

  return { visible, ping, force: setVisible };
}
