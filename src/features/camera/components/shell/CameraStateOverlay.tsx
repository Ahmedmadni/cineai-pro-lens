import { Images } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  state: "loading" | "empty-gallery";
  onBack?: () => void;
};

/**
 * Startup and empty-library states for the camera screen.
 * Uses the camera chrome tokens so it reads as part of the same shell.
 */
export function CameraStateOverlay({ state, onBack }: Props) {
  if (state === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-camera-background/70"
        dir="rtl"
      >
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-camera-control border-t-camera-foreground" />
        <p className="text-sm font-bold text-camera-foreground">جارٍ تشغيل الكاميرا…</p>
        <p className="text-xs text-camera-foreground/60">
          قد يطلب المتصفح إذن الوصول إلى الكاميرا والميكروفون.
        </p>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-background px-8 text-center"
      dir="rtl"
    >
      <Images className="h-10 w-10 text-camera-foreground/40" />
      <div className="space-y-1.5">
        <p className="text-base font-bold text-camera-foreground">لا توجد لقطات بعد</p>
        <p className="text-xs text-camera-foreground/60">
          اضغط زر الالتقاط لحفظ أول صورة، وستظهر هنا.
        </p>
      </div>
      {onBack && (
        <Button
          type="button"
          variant="camera"
          onClick={onBack}
          className="rounded-full bg-camera-control px-5 py-2 text-sm font-bold"
        >
          الرجوع إلى الكاميرا
        </Button>
      )}
    </div>
  );
}
