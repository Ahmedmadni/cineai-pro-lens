import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Download, Upload, X } from "lucide-react";
import type { Capture } from "../../types";
import { GalleryStore, type GalleryRestoreMode } from "../../engine/gallery/store";
import { useGalleryLibrary } from "../../engine/gallery/useGalleryLibrary";
import { readGalleryBackup, serializeGalleryBackup, type GalleryBackup as Backup } from "../../engine/gallery/backup";
import { exportGalleryBackupFile } from "../../engine/gallery/backupFile";

export function GalleryBackup({ captures, onClose }: { captures: Capture[]; onClose: () => void }) {
  const library = useGalleryLibrary();
  const inputId = useId();
  const generation = useRef(0);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [fileName, setFileName] = useState("");
  const [mode, setMode] = useState<GalleryRestoreMode>("merge");
  const [reading, setReading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; generation.current++; };
  }, []);
  const ids = useMemo(() => captures.map(capture => capture.id), [captures]);
  const preview = useMemo(() => {
    if (!backup) return { summary: null, error: null };
    try { return { summary: GalleryStore.previewRestore(backup.entries, ids, mode), error: null }; }
    catch (error) { return { summary: null, error: error instanceof Error ? error.message : "تعذر معاينة الاستعادة" }; }
  }, [backup, ids, mode, library.entries]);

  const exportBackup = async () => {
    setExporting(true); setError(null); setNotice(null);
    try {
      const text = serializeGalleryBackup(GalleryStore.snapshot());
      const via = await exportGalleryBackupFile(text);
      if (mounted.current) setNotice(via === "share-request" ? "تم فتح مشاركة ملف التنظيم. احفظ نسخة خارج التطبيق." : "تم طلب تنزيل ملف التنظيم. راجع التنزيلات واحتفظ بالملف.");
    } catch (error) { if (mounted.current) setError(error instanceof Error ? error.message : "تعذر تصدير التنظيم"); }
    finally { if (mounted.current) setExporting(false); }
  };

  return <div role="dialog" aria-modal="true" aria-label="نسخ تنظيم المعرض واستعادته" className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/60" dir="rtl" onClick={onClose}>
    <div className="max-h-[90vh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={event => event.stopPropagation()}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">نسخ تنظيم المعرض واستعادته</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق نسخ التنظيم" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-white/60">الملف يحفظ الألبومات والوسوم والمفضلة فقط، ولا يتضمن الصور أو الفيديو. الاستعادة تطبّق على اللقطات الموجودة ذات المعرّفات المطابقة؛ لا تعيد الوسائط المفقودة.</p>
      <button type="button" disabled={exporting} onClick={() => void exportBackup()}
        className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">
        <Download className="h-4 w-4" /> {exporting ? "جارٍ تجهيز الملف" : "تصدير ملف التنظيم"}
      </button>
      <label htmlFor={inputId} className="mb-2 flex items-center gap-2 text-xs font-bold text-white"><Upload className="h-4 w-4" /> اختيار ملف التنظيم</label>
      <input id={inputId} type="file" accept=".json,application/json" className="mb-2 block w-full min-w-0 text-xs text-white/70 file:mr-0 file:ml-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
        onChange={async event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          const request = ++generation.current;
          setReading(true); setBackup(null); setError(null); setNotice(null); setMode("merge"); setFileName(file.name);
          try { const result = await readGalleryBackup(file); if (request === generation.current) setBackup(result); }
          catch (error) { if (request === generation.current) setError(error instanceof Error ? error.message : "تعذر قراءة الملف"); }
          finally { if (request === generation.current) setReading(false); }
        }} />
      <p className="mb-3 text-[11px] text-white/50">JSON بحد أقصى 2 ميجابايت. تدعم الملفات القديمة المصدّرة من الأرشيف الذكي.</p>
      {reading && <p role="status" className="mb-3 text-xs text-white/60">جارٍ قراءة ملف التنظيم</p>}
      {(error || preview.error) && <p role="alert" className="mb-3 rounded-xl bg-destructive/15 p-3 text-xs text-white">{error || preview.error}</p>}
      {notice && <p role="status" className="mb-3 rounded-xl bg-primary/10 p-3 text-xs text-primary">{notice}</p>}
      {backup && <div className="space-y-3 border-t border-white/10 pt-3">
        <p className="break-all text-xs text-white/70">الملف: {fileName}{backup.legacy ? " · صيغة قديمة" : ""}</p>
        <label className="block text-xs text-white/70">طريقة الاستعادة
          <select value={mode} onChange={event => { setMode(event.target.value as GalleryRestoreMode); setError(null); setNotice(null); }}
            className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-xs text-white ring-1 ring-white/20">
            <option value="merge">دمج مع التنظيم الحالي</option>
            <option value="replace">استبدال تنظيم اللقطات المطابقة</option>
          </select>
        </label>
        <p className="text-[11px] text-white/60">{mode === "merge" ? "الدمج يجمع الوسوم والمفضلة، ويحافظ على الألبوم الحالي إذا كان موجودًا." : "الاستبدال يغيّر الألبوم والوسوم والمفضلة للمعرّفات المطابقة فقط. بقية اللقطات تبقى كما هي."}</p>
        {preview.summary && <p role="status" className="text-xs text-white/80">مطابقة: {preview.summary.matched} · غير موجودة: {preview.summary.skipped} · ستتغير: {preview.summary.changed}</p>}
        <button type="button" disabled={reading || !preview.summary?.changed} onClick={() => {
          if (!backup || reading) return;
          try {
            const result = GalleryStore.restore(backup.entries, ids, mode);
            setError(null); setNotice(`تم تحديث تنظيم ${result.changed} لقطة. تم تجاهل ${result.skipped} سجل غير مطابق.`);
          } catch (error) { setError(error instanceof Error ? error.message : "تعذرت الاستعادة"); }
        }} className="w-full rounded-xl bg-primary px-3 py-3 text-xs font-bold text-primary-foreground disabled:opacity-40">تطبيق الاستعادة</button>
      </div>}
    </div>
  </div>;
}
