import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Capture } from "../../types";

export type DeleteCaptureHandler = (id: string) => boolean | Promise<boolean>;
type Props = { capture: Capture; onDelete: DeleteCaptureHandler; onCancel: () => void; onDeleted: () => void; onPendingChange: (pending: boolean) => void };

export function CaptureDeleteDialog({ capture, onDelete, onCancel, onDeleted, onPendingChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);
  const alive = useRef(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId(), descriptionId = useId();
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (busy) rootRef.current?.focus({ preventScroll: true }); else cancelRef.current?.focus({ preventScroll: true }); }, [busy]);

  const confirm = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(false); onPendingChange(true);
    try {
      const deleted = await onDelete(capture.id);
      if (!alive.current) return;
      if (deleted === true) onDeleted(); else setError(true);
    } catch {
      if (alive.current) setError(true);
    } finally {
      inFlight.current = false;
      if (alive.current) { setBusy(false); onPendingChange(false); }
    }
  };

  return <div ref={rootRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={busy} tabIndex={-1}
    className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 text-camera-foreground outline-none sm:items-center" dir="rtl"
    onClick={event => { if (event.target === event.currentTarget && !inFlight.current) onCancel(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Escape") { event.preventDefault(); if (!inFlight.current) onCancel(); }
      if (event.key === "Tab") {
        const buttons = [...(rootRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
        if (!buttons.length) { event.preventDefault(); return; }
        const first = buttons[0], last = buttons.at(-1)!;
        if (event.shiftKey && (document.activeElement === first || document.activeElement === rootRef.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || document.activeElement === rootRef.current)) { event.preventDefault(); first.focus(); }
      }
    }}>
    <div className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-camera-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] ring-1 ring-camera-control">
      <h2 id={titleId} className="text-sm font-bold">حذف اللقطة من المعرض المحلي؟</h2>
      <p className="break-words text-xs text-camera-foreground/70">{capture.type === "photo" ? "صورة" : "فيديو"} · {capture.filter} · {Number.isFinite(new Date(capture.createdAt).getTime()) ? new Date(capture.createdAt).toLocaleString("ar") : "تاريخ غير معروف"}</p>
      <p id={descriptionId} className="text-xs leading-relaxed text-camera-foreground/70">سيُحذف ملف اللقطة من المعرض المحلي. النسخ التي صدّرتها إلى الجهاز لا تتأثر.</p>
      {busy && <p role="status" className="text-xs text-camera-foreground/70">جارٍ حذف اللقطة…</p>}
      {error && <p role="alert" className="rounded-xl bg-destructive/15 p-3 text-xs">لم يكتمل حذف اللقطة. أعد المحاولة.</p>}
      <div className="flex gap-2">
        <Button ref={cancelRef} type="button" variant="camera" disabled={busy} onClick={() => { if (!inFlight.current) onCancel(); }} className="h-11 flex-1 rounded-xl bg-camera-control">إلغاء</Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={() => { void confirm(); }} className="h-11 flex-1 rounded-xl">حذف اللقطة</Button>
      </div>
    </div>
  </div>;
}
