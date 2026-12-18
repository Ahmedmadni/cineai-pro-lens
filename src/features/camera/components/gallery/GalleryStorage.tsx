import { useMemo } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { HardDrive, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { useAndroidBackButton } from "@/features/platform/native/hooks";
import type { Capture } from "../../types";
import { formatStorageBytes, galleryStorageSize, type CaptureStorageSize } from "../../engine/gallery/galleryStorage";
import type { useGalleryStorage } from "../../engine/gallery/useGalleryStorage";

type Props = { captures: Capture[]; matches: Capture[]; storage: ReturnType<typeof useGalleryStorage>; onClose: () => void; returnFocus: HTMLElement | null };
const sizeLabel = (size: CaptureStorageSize) => size.unknown ? `${formatStorageBytes(size.bytes)} + ${size.unknown} بحجم غير معروف` : formatStorageBytes(size.bytes);

export function GalleryStorage({ captures, matches, storage, onClose, returnFocus }: Props) {
  const all = useMemo(() => galleryStorageSize(captures), [captures]);
  const matching = useMemo(() => galleryStorageSize(matches), [matches]);
  const ready = storage.estimate?.status === "ready" ? storage.estimate : null;
  useAndroidBackButton(() => { onClose(); return true; });

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogPortal>
      <DialogOverlay className="z-[70]" />
      <DialogPrimitive.Content dir="rtl" onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); }}
        className="fixed inset-x-3 bottom-3 z-[71] max-h-[90dvh] space-y-4 overflow-y-auto rounded-3xl bg-camera-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-camera-foreground ring-1 ring-camera-control outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%_-_1.5rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle className="flex items-center gap-2 text-sm font-bold"><HardDrive className="size-4" /> مساحة التخزين</DialogTitle>
          <Button type="button" variant="camera" size="icon" aria-label="إغلاق مساحة التخزين" onClick={onClose} className="h-10 w-10 shrink-0 rounded-full bg-camera-control"><X className="size-4" /></Button>
        </div>
        <DialogDescription className="text-xs leading-relaxed text-camera-foreground/70">مجموع أحجام ملفات اللقطات المحمّلة في المعرض. هذه الأحجام لا تشمل قواعد البيانات والملفات المؤقتة، ولا تؤكد حفظ كل لقطة على القرص.</DialogDescription>
        <table aria-label="أحجام اللقطات المحمّلة" className="w-full table-fixed text-right text-xs">
          <thead className="text-camera-foreground/60"><tr><th scope="col" className="py-2">النوع</th><th scope="col">العدد</th><th scope="col">حجم الملفات</th></tr></thead>
          <tbody>{([["صور", all.photos], ["فيديو", all.videos], ["الإجمالي", all.total]] as const).map(([label, size]) => <tr key={label} className="border-t border-camera-control">
            <th scope="row" className="py-3 font-medium">{label}</th><td>{size.count}</td><td className="break-words"><bdi>{sizeLabel(size)}</bdi></td>
          </tr>)}</tbody>
        </table>
        <section aria-label="نتائج الفلاتر الحالية" className="rounded-xl bg-camera-control p-3 text-xs">
          <h3 className="mb-1 font-bold">نتائج الفلاتر الحالية</h3><p>{matching.total.count} لقطة · <bdi>{sizeLabel(matching.total)}</bdi></p>
        </section>
        <section aria-label="تقدير تخزين الموقع" className="space-y-3 border-t border-camera-control pt-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">تقدير تخزين الموقع</h3>
            <Button type="button" variant="camera" size="sm" disabled={storage.loading} aria-busy={storage.loading} onClick={() => { void storage.refresh(); }} className="gap-2 rounded-xl bg-camera-control text-xs"><RefreshCw className="size-3.5" /> تحديث التقدير</Button>
          </div>
          <p className="leading-relaxed text-camera-foreground/60">يشمل تقدير المتصفح بيانات هذا الموقع وملفاته الأخرى. الحصة تخص الموقع ولا تمثل مساحة الجهاز أو ضمانًا لمساحة متاحة للكتابة.</p>
          {storage.loading && <p role="status">جارٍ قراءة تقدير التخزين…</p>}
          {storage.estimate?.status === "unsupported" && <p role="status">تقدير التخزين غير متاح في هذا المتصفح.</p>}
          {storage.estimate?.status === "failed" && <p role="alert">تعذر قراءة تقدير التخزين. يمكنك إعادة المحاولة.</p>}
          {ready && <>
            <dl className="grid grid-cols-2 gap-2"><dt>استهلاك الموقع التقديري</dt><dd><bdi>{formatStorageBytes(ready.usage)}</bdi></dd><dt>حصة الموقع التقديرية</dt><dd><bdi>{formatStorageBytes(ready.quota)}</bdi></dd></dl>
            {ready.percent !== null && <progress aria-label="استخدام حصة الموقع" value={ready.percent} max={100} className="h-2 w-full accent-primary" />}
          </>}
        </section>
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>;
}
