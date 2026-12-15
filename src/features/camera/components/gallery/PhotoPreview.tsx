import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, Maximize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clampPhotoView, fitPhoto, fittedPhotoView, MAX_PHOTO_ZOOM, zoomPhotoAt, type PhotoPoint, type PhotoSize, type PhotoView } from "../../engine/gallery/photoView";

type Props = { src: string; interactive?: boolean };
type Gesture = { base: PhotoView; origin: PhotoPoint; distance: number };
const emptySize = { width: 0, height: 0 };

export function PhotoPreview({ src, interactive = true }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, PhotoPoint>());
  const gesture = useRef<Gesture | null>(null);
  const [image, setImage] = useState<PhotoSize>(emptySize);
  const [viewport, setViewport] = useState<PhotoSize>(emptySize);
  const [view, setView] = useState<PhotoView>(fittedPhotoView);
  const viewRef = useRef(view);
  const [error, setError] = useState(false);
  const helpId = useId();
  const fitted = useMemo(() => fitPhoto(image, viewport), [image, viewport]);
  const ready = fitted.width > 0 && fitted.height > 0 && !error;
  const reset = () => {
    pointers.current.clear(); gesture.current = null;
    const next = fittedPhotoView(); viewRef.current = next; setView(next);
  };
  const apply = (next: PhotoView) => {
    const safe = clampPhotoView(next, fitted, viewport), current = viewRef.current;
    if (safe.scale === current.scale && safe.x === current.x && safe.y === current.y) return;
    viewRef.current = safe; setView(safe);
  };
  const zoom = (scale: number, anchor: PhotoPoint = { x: 0, y: 0 }) => {
    if (!interactive || !ready) return;
    pointers.current.clear(); gesture.current = null;
    apply(zoomPhotoAt(viewRef.current, scale, anchor, fitted, viewport));
    stageRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      setViewport(current => current.width === rect.width && current.height === rect.height ? current : { width: rect.width, height: rect.height });
      reset();
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure); observer.observe(stage);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  useEffect(() => { if (!interactive) { pointers.current.clear(); gesture.current = null; } }, [interactive]);

  const point = (event: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  };
  const beginGesture = () => {
    const [a, b] = [...pointers.current.values()];
    gesture.current = !a ? null : { base: viewRef.current, origin: b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a,
      distance: b ? Math.hypot(b.x - a.x, b.y - a.y) : 0 };
  };
  const endPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    event.stopPropagation(); beginGesture();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return <div className="relative h-full w-full min-w-0 overflow-hidden">
    <div ref={stageRef} role="group" aria-label="معاينة الصورة" aria-describedby={helpId} tabIndex={interactive ? 0 : -1}
      className={`absolute inset-0 overflow-hidden outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-camera-foreground ${view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
      style={{ touchAction: "none" }}
      onDoubleClick={event => { if (!interactive || !ready) return; event.stopPropagation(); if (viewRef.current.scale > 1) reset(); else zoom(2, point(event)); }}
      onKeyDown={event => {
        if (!interactive || !ready || event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
        const key = event.key;
        if (key === "+" || key === "=") zoom(viewRef.current.scale * 1.5);
        else if (key === "-" || key === "_") zoom(viewRef.current.scale / 1.5);
        else if (key === "0") reset();
        else if (!event.shiftKey && viewRef.current.scale > 1 && key.startsWith("Arrow")) {
          const delta = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[key];
          if (!delta) return;
          apply({ ...viewRef.current, x: viewRef.current.x + delta[0], y: viewRef.current.y + delta[1] });
        } else return;
        event.preventDefault(); event.stopPropagation();
      }}
      onPointerDown={event => {
        if (!interactive || !ready || event.button !== 0 || pointers.current.size >= 2) return;
        event.stopPropagation(); stageRef.current?.focus({ preventScroll: true });
        pointers.current.set(event.pointerId, point(event)); event.currentTarget.setPointerCapture(event.pointerId); beginGesture();
      }}
      onPointerMove={event => {
        if (!interactive || !pointers.current.has(event.pointerId)) return;
        event.stopPropagation(); pointers.current.set(event.pointerId, point(event));
        const base = gesture.current, [a, b] = [...pointers.current.values()];
        if (!base || !a) return;
        if (b) {
          if (!base.distance) { beginGesture(); return; }
          const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          apply(zoomPhotoAt(base.base, base.base.scale * Math.hypot(b.x - a.x, b.y - a.y) / base.distance, base.origin, fitted, viewport, midpoint));
        } else apply({ ...base.base, x: base.base.x + a.x - base.origin.x, y: base.base.y + a.y - base.origin.y });
      }} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}>
      <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: fitted.width, height: fitted.height, transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
        <img src={src} alt="اللقطة الحالية" draggable={false} className="h-full w-full select-none object-contain" onLoad={event => {
          setImage({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight }); setError(false); reset();
        }} onError={() => { setError(true); setImage(emptySize); reset(); }} />
      </div>
    </div>
    {error && <p role="alert" className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-camera-foreground/70">تعذر عرض الصورة</p>}
    <p id={helpId} className="sr-only">تكبير معاينة الصورة حتى أربعة أضعاف ملاءمة الشاشة. اسحب لتحريكها أو استخدم إصبعين للتكبير. عند التركيز هنا استخدم زائد وناقص، وصفر للملاءمة، والأسهم للتحريك أثناء التكبير.</p>
    <div role="toolbar" aria-label="تكبير معاينة الصورة" className="absolute bottom-1 left-1/2 flex max-w-full -translate-x-1/2 items-center gap-1 rounded-full bg-camera-background/85 p-1 text-camera-foreground">
      <Button type="button" variant="camera" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={!interactive || !ready || view.scale >= MAX_PHOTO_ZOOM} aria-label="تكبير الصورة" onClick={() => zoom(viewRef.current.scale * 1.5)}><Plus /></Button>
      <output aria-label="مستوى تكبير المعاينة" className="min-w-10 text-center text-xs tabular-nums" dir="ltr">{Number(view.scale.toFixed(1))}×</output>
      <Button type="button" variant="camera" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={!interactive || !ready || view.scale <= 1} aria-label="تصغير الصورة" onClick={() => zoom(viewRef.current.scale / 1.5)}><Minus /></Button>
      <Button type="button" variant="camera" className="h-10 shrink-0 rounded-full px-3 text-xs" disabled={!interactive || !ready} onClick={() => { reset(); stageRef.current?.focus({ preventScroll: true }); }} aria-label="ملاءمة الصورة"><Maximize /> ملاءمة</Button>
    </div>
  </div>;
}
