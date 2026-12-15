// Wave C3 — Metadata inspector drawer.
// Stored capture data and observed video information, plus organization/JSON actions.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { probeVideo, type VideoProbe } from "../../engine/video/probeVideo";
import { X, Copy, Download, Star, Tag, Folder } from "lucide-react";
import type { Capture } from "../../types";
import { buildInspectorDetails, formatRecordedShutter, readInspectorSidecar } from "../../engine/metadata/inspectorDetails";
import { describeUnverifiedColorSpace } from "../../engine/color/outputPolicy";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { copyCaptureMetadata, exportCaptureMetadataFile } from "../../engine/gallery/metadataFile";

type Props = { capture: Capture; onClose: () => void };

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-start justify-between gap-3 border-b border-white/5 py-2 text-xs">
    <span className="shrink-0 text-white/50">{label}</span>
    <span className="min-w-0 break-words text-left font-mono text-white/90 [overflow-wrap:anywhere]">{value ?? "غير متاح"}</span>
  </div>
);

export function MetadataInspector({ capture, onClose }: Props) {
  const lib = useGalleryLibrary();
  const entry = lib.entry(capture.id);
  const [tagDraft, setTagDraft] = useState("");
  const [albumEdit, setAlbumEdit] = useState<{ id: string; value: string } | null>(null);
  const albumDraft = albumEdit?.id === capture.id ? albumEdit.value : entry.album ?? "";
  const albumInputId = useId();
  const alive = useRef(true);
  const actionOwner = useRef<symbol | null>(null);
  const captureId = useRef(capture.id); captureId.current = capture.id;
  const [busy, setBusy] = useState<"copy" | "export" | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => setFeedback(null), [capture.id]);
  useEffect(() => setTagDraft(""), [capture.id]);
  const [observed, setObserved] = useState<{ id: string; blob: Blob; value: VideoProbe | null } | null>(null);
  useEffect(() => {
    if (capture.type !== "video") return;
    const ctrl = new AbortController();
    void probeVideo(capture.blob, ctrl.signal).then(value => {
      if (!ctrl.signal.aborted) setObserved({ id: capture.id, blob: capture.blob, value });
    });
    return () => ctrl.abort();
  }, [capture.id, capture.type, capture.blob]);
  const probeSettled = observed?.id === capture.id && observed.blob === capture.blob;
  const measured = probeSettled ? observed.value : null;
  const isVideo = capture.type === "video";

  const meta = useMemo(() => buildInspectorDetails(capture, readInspectorSidecar(capture.id), measured), [capture, measured]);
  const json = JSON.stringify({ ...meta, library: entry, sizeBytes: capture.blob?.size ?? 0 }, null, 2);

  const runAction = async (kind: "copy" | "export") => {
    if (actionOwner.current) return;
    const owner = Symbol(), id = capture.id, snapshot = json;
    actionOwner.current = owner; setBusy(kind); setFeedback(null);
    try {
      let text: string;
      if (kind === "copy") { await copyCaptureMetadata(snapshot); text = "تم نسخ JSON إلى الحافظة."; }
      else {
        const delivery = await exportCaptureMetadataFile(snapshot, id);
        text = delivery === "share-request" ? "انتهى طلب المشاركة. احفظ الملف في الوجهة التي تختارها." : "تم طلب تنزيل ملف JSON.";
      }
      if (alive.current && actionOwner.current === owner && captureId.current === id) setFeedback({ error: false, text });
    } catch (error) {
      if (alive.current && actionOwner.current === owner && captureId.current === id) setFeedback({ error: true,
        text: kind === "copy" && error instanceof Error ? error.message : "لم يكتمل تصدير JSON. أعد المحاولة." });
    } finally {
      if (actionOwner.current === owner) { actionOwner.current = null; if (alive.current) setBusy(null); }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
      <div
        className="max-h-[85vh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">تفاصيل اللقطة</h2>
          <div className="flex gap-2">
            <button onClick={() => lib.toggleFavorite(capture.id)} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="مفضلة" aria-pressed={entry.favorite}>
              <Star className={`h-4 w-4 ${entry.favorite ? "fill-primary text-primary" : "text-white"}`} />
            </button>
            <button type="button" disabled={!!busy} aria-busy={busy === "copy"} onClick={() => { void runAction("copy"); }} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 disabled:opacity-40" aria-label="نسخ JSON">
              <Copy className="h-4 w-4 text-white" />
            </button>
            <button type="button" disabled={!!busy} aria-busy={busy === "export"} onClick={() => { void runAction("export"); }} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 disabled:opacity-40" aria-label="تصدير JSON">
              <Download className="h-4 w-4 text-white" />
            </button>
            <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="إغلاق">
              <X className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>

        {busy && <p role="status" className="mb-3 text-xs text-white/70">{busy === "copy" ? "جارٍ نسخ JSON…" : "جارٍ تجهيز ملف JSON…"}</p>}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={`mb-3 rounded-xl p-3 text-xs ${feedback.error ? "bg-destructive/15 text-white" : "bg-primary/10 text-primary"}`}>{feedback.text}</p>}
        {lib.error && <p role="alert" className="mb-3 rounded-xl bg-destructive/15 p-3 text-xs text-white">{lib.error}</p>}

        <p className="mb-3 text-[11px] leading-relaxed text-white/60">{meta.metadataSource === "stored-sidecar" ? "قيم الكاميرا من البيانات المحفوظة مع اللقطة، وليست قراءة EXIF مستقلة من الملف." : "لا تتوفر بيانات كاميرا محفوظة لهذه اللقطة."} {isVideo ? "الدقة والنسبة من قراءة ملف الفيديو عند توفرها." : "الدقة والنسبة من مقاسات الصورة المسجلة في المعرض."}</p>

        <Row label="المعرف" value={capture.id.slice(0, 8)} />
        <Row label="التاريخ" value={meta.createdAt !== null && Number.isFinite(new Date(meta.createdAt).getTime()) ? new Date(meta.createdAt).toLocaleString("ar") : "تاريخ غير معروف"} />
        <Row label="النوع" value={capture.type === "photo" ? "صورة" : "فيديو"} />
        <Row label="الوضع" value={meta.mode} />
        <Row label="الدقة" value={meta.resolution ?? (isVideo && !probeSettled ? "جارٍ القراءة" : "غير متاحة")} />
        <Row label="النسبة" value={meta.ratio} />
        <Row label="FPS" value={isVideo ? "غير مقاس من الملف" : "لا ينطبق على الصورة"} />
        {isVideo && meta.declaredFps !== null && <Row label="FPS المطلوب" value={`${meta.declaredFps} · إعداد محفوظ`} />}
        {isVideo && <>
          <Row label="صيغة الملف" value={capture.blob.type || "غير معروفة"} />
          <Row label="مدة الفيديو" value={meta.observedFile?.durationSeconds != null ? `${meta.observedFile.durationSeconds.toFixed(2)} ث` : "غير متاحة"} />
          <Row label="متوسط معدل البيانات الكلي" value={meta.observedFile?.averageBitrate != null ? `${(meta.observedFile.averageBitrate / 1e6).toFixed(2)} Mbps` : "غير متاح"} />
        </>}
        <Row label="ISO" value={meta.iso} />
        <Row label="الغالق" value={formatRecordedShutter(meta.shutter)} />
        <Row label="توازن اللون" value={meta.wb !== null ? `${meta.wb}K` : null} />
        <Row label="تعويض التعريض" value={meta.exposureComp} />
        <Row label="التقريب" value={meta.zoom !== null ? `${meta.zoom}×` : null} />
        <Row label="الفلتر" value={meta.filterName ? `${meta.filterName}${meta.filterIntensity !== null ? ` (${Math.round(meta.filterIntensity * 100)}%)` : ""}` : null} />
        <Row label="LUT" value={meta.lutName ? `${meta.lutName}${meta.lutIntensity !== null ? ` · ${Math.round(meta.lutIntensity * 100)}%` : ""}` : null} />
        <Row label="فضاء اللون" value={describeUnverifiedColorSpace(meta.declaredColorSpace)} />
        <Row label="وحدات AI" value={meta.aiModules.length ? meta.aiModules.join("، ") : null} />
        <Row label="الحجم" value={`${(((capture.blob?.size ?? 0) / 1024 / 1024) || 0).toFixed(2)} MB`} />
        <Row label="إصدار المعالجة" value={meta.version} />

        <form className="mt-4" onSubmit={event => {
          event.preventDefault();
          if (lib.setAlbum(capture.id, albumDraft.trim() || null)) setAlbumEdit(null);
        }}>
          <label htmlFor={albumInputId} className="mb-2 flex items-center gap-1 text-xs font-bold text-white/70">
            <Folder className="h-3.5 w-3.5" /> الألبوم
          </label>
          <p className="mb-2 text-[11px] text-white/50">اختر ألبومًا موجودًا أو اكتب اسمًا جديدًا. اتركه فارغًا لإزالة اللقطة من الألبوم.</p>
          <div className="flex gap-2">
            <input
              id={albumInputId}
              list={`${albumInputId}-options`}
              value={albumDraft}
              onChange={event => setAlbumEdit({ id: capture.id, value: event.target.value })}
              placeholder="اسم الألبوم"
              className="h-10 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-xs text-white outline-none focus:ring-2 focus:ring-primary/60"
            />
            <datalist id={`${albumInputId}-options`}>
              {lib.albums.map(name => <option key={name} value={name} />)}
            </datalist>
            <button type="submit" className="rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground">حفظ</button>
          </div>
          <p className="mt-2 text-[11px] text-white/60" aria-live="polite">الألبوم المحفوظ: {entry.album ?? "بدون ألبوم"}</p>
        </form>

        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1 text-xs font-bold text-white/70">
            <Tag className="h-3.5 w-3.5" /> الوسوم
          </div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {entry.tags.map((t) => (
              <button
                key={t}
                onClick={() => lib.removeTag(capture.id, t)}
                className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/80"
              >
                {t} ×
              </button>
            ))}
            {entry.tags.length === 0 && <span className="text-[11px] text-white/40">لا توجد وسوم</span>}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (lib.addTag(capture.id, tagDraft)) setTagDraft("");
            }}
          >
            <input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="أضف وسمًا واضغط Enter"
              aria-label="وسم جديد"
              className="h-9 w-full rounded-full bg-white/10 px-3 text-xs text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-primary/60"
            />
          </form>
        </div>
      </div>
    </div>
  );
}

