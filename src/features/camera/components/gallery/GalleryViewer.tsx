import { useEffect, useMemo, useRef, useState } from "react";
import { X, Download, Trash2, Video, Grid3X3, Info, Upload, Star, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAndroidBackButton } from "@/features/platform/native/hooks";
import type { Capture } from "../../types";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { galleryNavigation } from "../../engine/gallery/galleryNavigation";
import { MetadataInspector } from "./MetadataInspector";
import { ExportCenter } from "./ExportCenter";
import { PhotoPreview } from "./PhotoPreview";
import { VideoPreview } from "./VideoPreview";
import { CaptureDeleteDialog, type DeleteCaptureHandler } from "./CaptureDeleteDialog";
import type { OriginalCaptureSaver } from "../../engine/gallery/originalMedia";
import type { SaveMediaResult } from "@/features/platform/native/types";
import { shareOriginalCapture, type OriginalShareProgress, type OriginalShareResult } from "../../engine/gallery/originalShare";

type Props = {
  captures: Capture[];
  current: Capture;
  onClose: () => void;
  onSelect: (c: Capture) => void;
  onDelete: DeleteCaptureHandler;
  onDownload: OriginalCaptureSaver;
  onOpenGrid?: () => void;
};

const controlClass = "h-10 w-10 shrink-0 rounded-full bg-camera-control p-0 [&_svg]:size-5";
type OriginalActionState = { id: string; blob: Blob; kind: "save" | "share"; status: "pending" | "success" | "error" | "cancelled" | "unsupported"; result?: SaveMediaResult; shareResult?: OriginalShareResult; progress?: OriginalShareProgress; cancelling?: boolean };

function originalActionMessage(action: OriginalActionState | null, same: boolean): string | null {
  if (!action) return null;
  if (action.status === "pending" && action.cancelling) return "جارٍ إلغاء تجهيز الملف…";
  if (action.status === "pending") return action.kind === "share" ? same ? "جارٍ مشاركة الملف الأصلي…" : "جارٍ مشاركة اللقطة السابقة…" : same ? "جارٍ حفظ الملف الأصلي…" : "جارٍ حفظ اللقطة السابقة…";
  if (!same) return null;
  if (action.kind === "share") {
    if (action.status === "cancelled") return "أُلغيت المشاركة.";
    if (action.status === "unsupported") return "مشاركة الملفات غير متاحة هنا. استخدم تنزيل الأصل.";
    if (action.status === "error") return action.shareResult?.error === "EMPTY_MEDIA" ? "اللقطة لا تحتوي على ملف قابل للمشاركة." : "لم تكتمل مشاركة الملف الأصلي. أعد المحاولة.";
    return "انتهى طلب مشاركة الملف الأصلي.";
  }
  if (action.status === "error") return action.result?.error === "EMPTY_MEDIA" ? "اللقطة لا تحتوي على ملف قابل للحفظ." : "تعذر حفظ الملف الأصلي. أعد المحاولة.";
  return action.result?.via === "download" ? "تم طلب تنزيل الملف الأصلي." : action.result?.via === "mediastore" ? "تم حفظ الملف الأصلي في معرض الجهاز." : "تم حفظ الملف الأصلي في ملفات الجهاز.";
}

export function GalleryViewer({ captures, current, onClose, onSelect, onDelete, onDownload, onOpenGrid }: Props) {
  const lib = useGalleryLibrary();
  const [showMeta, setShowMeta] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Capture | null>(null);
  const deletePending = useRef(false);
  const restoreDeleteFocus = useRef(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const [originalAction, setOriginalAction] = useState<OriginalActionState | null>(null);
  const actionOwner = useRef<symbol | null>(null);
  const shareController = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const currentCapture = useRef(current); currentCapture.current = current;
  const rootRef = useRef<HTMLDivElement>(null);
  const activeThumbnailRef = useRef<HTMLButtonElement>(null);
  const navigation = useMemo(() => galleryNavigation(captures, current.id), [captures, current.id]);
  const fav = lib.entry(current.id).favorite;

  useAndroidBackButton(() => {
    if (deleteTarget) { if (!deletePending.current) setDeleteTarget(null); }
    else if (showMeta) setShowMeta(false);
    else if (showExport) setShowExport(false);
    else onClose();
    return true;
  });

  useEffect(() => {
    alive.current = true;
    const previous = document.activeElement;
    rootRef.current?.focus();
    return () => { alive.current = false; shareController.current?.abort(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  useEffect(() => {
    setShowMeta(false); setShowExport(false); setDeleteTarget(null); deletePending.current = false;
    rootRef.current?.focus({ preventScroll: true });
    activeThumbnailRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current.id]);
  useEffect(() => {
    if (!deleteTarget && restoreDeleteFocus.current) {
      restoreDeleteFocus.current = false; deleteButtonRef.current?.focus({ preventScroll: true });
    }
  }, [deleteTarget]);
  useEffect(() => { setOriginalAction(state => state?.status === "pending" ? state : null); }, [current.id, current.blob]);

  const runOriginalAction = async (kind: "save" | "share") => {
    if (actionOwner.current) return;
    const owner = Symbol(), target = { ...current };
    actionOwner.current = owner; setOriginalAction({ id: target.id, blob: target.blob, kind, status: "pending" });
    try {
      let outcome: OriginalActionState;
      if (kind === "save") {
        const result = await onDownload(target);
        outcome = { id: target.id, blob: target.blob, kind, status: result.ok && result.via !== "none" ? "success" : "error", result };
      } else {
        const controller = new AbortController(); shareController.current = controller;
        const result = await shareOriginalCapture(target, controller.signal, progress => {
          if (alive.current && actionOwner.current === owner) setOriginalAction(state => state?.status === "pending" && !state.cancelling ? { ...state, progress } : state);
        });
        outcome = { id: target.id, blob: target.blob, kind, status: result.status === "requested" ? "success" : result.status === "failed" ? "error" : result.status, shareResult: result };
      }
      if (alive.current && actionOwner.current === owner) {
        const same = currentCapture.current.id === target.id && currentCapture.current.blob === target.blob;
        setOriginalAction(same ? outcome : null);
      }
    } catch {
      if (alive.current && actionOwner.current === owner) {
        const same = currentCapture.current.id === target.id && currentCapture.current.blob === target.blob;
        setOriginalAction(same ? { id: target.id, blob: target.blob, kind, status: "error" } : null);
      }
    } finally { if (actionOwner.current === owner) { actionOwner.current = null; shareController.current = null; } }
  };
  const sameActionTarget = originalAction !== null && originalAction.id === current.id && originalAction.blob === current.blob;
  const actionMessage = originalActionMessage(originalAction, sameActionTarget);
  const actionPending = originalAction?.status === "pending";
  const sharingPending = actionPending && originalAction.kind === "share";
  const preparingShare = sharingPending && originalAction.progress?.phase === "preparing";
  const cancelSharePreparation = () => {
    if (!preparingShare || originalAction.cancelling || !shareController.current) return;
    shareController.current.abort();
    setOriginalAction(state => state?.status === "pending" ? { ...state, cancelling: true } : state);
  };

  const select = (capture: Capture | null | undefined) => {
    if (capture && capture.id !== current.id) onSelect(capture);
  };

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="عارض اللقطات" tabIndex={-1}
      className="fixed inset-0 z-50 flex min-w-0 flex-col overflow-hidden bg-camera-background text-camera-foreground outline-none" dir="rtl"
      onKeyDown={event => {
        if (deleteTarget || showMeta || showExport || event.defaultPrevented || event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        const target = event.target;
        if (target instanceof Element && target.closest("input, textarea, select, video, [contenteditable]:not([contenteditable='false']), [role='slider'], [role='textbox'], [role='combobox']")) return;
        if (event.key === "Escape") { event.preventDefault(); onClose(); }
        else if (event.key === "ArrowLeft") { event.preventDefault(); select(navigation.next); }
        else if (event.key === "ArrowRight") { event.preventDefault(); select(navigation.previous); }
        else if (event.key === "Home") { event.preventDefault(); if (navigation.index >= 0) select(captures[0]); }
        else if (event.key === "End") { event.preventDefault(); if (navigation.index >= 0) select(captures.at(-1)); }
      }}>
      <div className="contents" inert={!!deleteTarget} aria-hidden={!!deleteTarget}>
      <div className="flex shrink-0 items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <Button type="button" variant="camera" size="icon" onClick={onClose} className={controlClass} aria-label="إغلاق"><X /></Button>
        {onOpenGrid && <Button type="button" variant="camera" size="icon" onClick={onOpenGrid} className={controlClass} aria-label="عرض الشبكة"><Grid3X3 /></Button>}
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-xs font-bold">{current.filter}</p>
          <p className="truncate text-[10px] text-camera-foreground/60">{current.mode} · {new Date(current.createdAt).toLocaleString("ar")}</p>
        </div>
      </div>
      <div role="toolbar" aria-label="إجراءات اللقطة" className="flex shrink-0 justify-center gap-2 px-3 pb-2">
        <Button type="button" variant="camera" size="icon" onClick={() => lib.toggleFavorite(current.id)} className={controlClass} aria-label="مفضلة" aria-pressed={fav}><Star className={fav ? "fill-primary text-primary" : ""} /></Button>
        <Button type="button" variant="camera" size="icon" onClick={() => setShowMeta(true)} className={controlClass} aria-label="التفاصيل"><Info /></Button>
        <Button type="button" variant="camera" size="icon" onClick={() => setShowExport(true)} className={controlClass} aria-label="تصدير"><Upload /></Button>
        <Button type="button" variant="camera" size="icon" disabled={actionPending} aria-busy={actionPending && originalAction.kind === "save"} onClick={() => { void runOriginalAction("save"); }} className={controlClass} aria-label="تنزيل" title="حفظ الملف الأصلي"><Download /></Button>
        <Button type="button" variant="camera" size="icon" disabled={actionPending} aria-busy={sharingPending} onClick={() => { void runOriginalAction("share"); }} className={controlClass} aria-label="مشاركة الأصل" title="مشاركة الملف الأصلي"><Share2 /></Button>
        <Button ref={deleteButtonRef} type="button" variant="camera" size="icon" onClick={() => { restoreDeleteFocus.current = true; deletePending.current = false; setDeleteTarget({ ...current }); }} className={`${controlClass} bg-destructive/80 text-destructive-foreground hover:bg-destructive`} aria-label="حذف"><Trash2 /></Button>
      </div>
      {lib.error && <p role="alert" className="mx-3 rounded-xl bg-destructive/15 p-3 text-xs">{lib.error}</p>}
      {actionMessage && <p role={originalAction?.status === "error" ? "alert" : "status"} className="mx-3 shrink-0 py-1 text-xs text-camera-foreground/80">{actionMessage}</p>}
      {preparingShare && <div className="mx-3 flex shrink-0 flex-wrap items-center gap-2 pb-1">
        <progress aria-label="تجهيز الملف للمشاركة" max={originalAction.progress!.totalBytes} value={originalAction.progress!.completedBytes} className="h-2 min-w-16 flex-1 accent-primary" />
        <span className="text-xs tabular-nums" aria-hidden="true">{Math.floor(100 * originalAction.progress!.completedBytes / originalAction.progress!.totalBytes)}%</span>
        <Button type="button" variant="camera" size="sm" disabled={originalAction.cancelling} onClick={cancelSharePreparation} className="shrink-0 text-xs">إلغاء التجهيز</Button>
      </div>}
      <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden p-2">
        {current.type === "photo" ? <PhotoPreview key={`${current.id}:${current.url}`} src={current.url} interactive={!showMeta && !showExport && !deleteTarget && !sharingPending} />
          : <VideoPreview key={`${current.id}:${current.url}`} src={current.url} interactive={!showMeta && !showExport && !deleteTarget && !sharingPending} />}
      </div>
      <div aria-label="التنقل بين اللقطات" className="flex shrink-0 items-center justify-center gap-1 px-3 py-1">
        <Button type="button" variant="camera" size="icon" className={controlClass} disabled={!navigation.previous} onClick={() => select(captures[0])} aria-label="أول لقطة"><ChevronsRight /></Button>
        <Button type="button" variant="camera" size="icon" className={controlClass} disabled={!navigation.previous} onClick={() => select(navigation.previous)} aria-label="اللقطة السابقة"><ChevronRight /></Button>
        <p role="status" aria-live="polite" className="min-w-0 flex-1 text-center text-xs tabular-nums sm:flex-none sm:px-4">{navigation.index >= 0 ? `لقطة ${navigation.index + 1} من ${navigation.total}` : "اللقطة غير متاحة في القائمة"}</p>
        <Button type="button" variant="camera" size="icon" className={controlClass} disabled={!navigation.next} onClick={() => select(navigation.next)} aria-label="اللقطة التالية"><ChevronLeft /></Button>
        <Button type="button" variant="camera" size="icon" className={controlClass} disabled={!navigation.next} onClick={() => select(captures.at(-1))} aria-label="آخر لقطة"><ChevronsLeft /></Button>
      </div>
      <div aria-label="مصغرات قريبة من اللقطة الحالية" className="flex shrink-0 gap-2 overflow-x-auto px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
        {navigation.thumbnails.map((capture, offset) => <button type="button" key={capture.id} ref={capture.id === current.id ? activeThumbnailRef : undefined}
          onClick={() => select(capture)} aria-label={`فتح اللقطة ${navigation.start + offset + 1}`} aria-current={capture.id === current.id ? "true" : undefined}
          className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10 ${capture.id === current.id ? "border-primary" : "border-transparent"}`}>
          {capture.type === "photo" ? <img src={capture.url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <><video src={capture.url} muted playsInline preload="none" className="h-full w-full object-cover" /><Video className="absolute right-1 top-1 h-3 w-3" /></>}
        </button>)}
      </div>
      {showMeta && <MetadataInspector capture={current} onClose={() => setShowMeta(false)} />}
      {showExport && <ExportCenter capture={current} onClose={() => setShowExport(false)} />}
      </div>
      {deleteTarget && <CaptureDeleteDialog key={deleteTarget.id} capture={deleteTarget} onDelete={onDelete} onCancel={() => setDeleteTarget(null)} onDeleted={() => setDeleteTarget(null)} onPendingChange={pending => { deletePending.current = pending; }} />}
    </div>
  );
}
