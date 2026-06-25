import type { Mode } from "../../types";

export function ModeGuide({ mode, recording }: { mode: Mode; recording?: boolean }) {
  switch (mode) {
    case "panorama":
      return (
        <div className="pointer-events-none absolute inset-x-6 top-1/2 z-10 -translate-y-1/2">
          <div className="relative h-1.5 w-full rounded-full bg-white/15 backdrop-blur">
            <div className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary" />
          </div>
          <p className="mt-2 text-center text-xs text-white/80">حرّك الجهاز ببطء نحو اليسار ←</p>
        </div>
      );
    case "doc":
      return (
        <div className="pointer-events-none absolute inset-6 z-10 rounded-2xl border-2 border-dashed border-primary/80">
          <span className="absolute -top-6 right-0 rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-primary">إطار المستند</span>
        </div>
      );
    case "qr":
      return (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <div className="relative h-60 w-60 rounded-2xl border-2 border-primary">
            <span className="absolute -top-6 right-1/2 translate-x-1/2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-primary">وجّه نحو الرمز</span>
            <div className="absolute left-2 top-2 h-6 w-6 border-l-4 border-t-4 border-primary" />
            <div className="absolute right-2 top-2 h-6 w-6 border-r-4 border-t-4 border-primary" />
            <div className="absolute bottom-2 left-2 h-6 w-6 border-b-4 border-l-4 border-primary" />
            <div className="absolute bottom-2 right-2 h-6 w-6 border-b-4 border-r-4 border-primary" />
          </div>
        </div>
      );
    case "macro":
      return (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <div className="h-32 w-32 rounded-full border-2 border-primary/70" />
        </div>
      );
    case "night":
      return (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-primary">وضع ليلي — اثبت الجهاز</span>
        </div>
      );
    case "longexposure":
      return (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-primary">تعريض طويل — لا تحرك الكاميرا</span>
        </div>
      );
    case "slowmo":
      return recording ? (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-primary">حركة بطيئة — 0.5x</span>
        </div>
      ) : null;
    case "hyperlapse":
      return recording ? (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-primary">هايبر لابس — 4x</span>
        </div>
      ) : null;
    default:
      return null;
  }
}
