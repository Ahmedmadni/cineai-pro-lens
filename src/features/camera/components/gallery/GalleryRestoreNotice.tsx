import { Button } from "@/components/ui/button";

type Props = { failed: boolean; restoring: boolean; onRetry: () => void | Promise<void> };
export function GalleryRestoreNotice({ failed, restoring, onRetry }: Props) {
  if (!failed) return null;
  return <div role={restoring ? "status" : "alert"} className="space-y-2 rounded-xl bg-camera-background p-3 text-xs text-camera-foreground ring-1 ring-camera-control" dir="rtl">
    <p>{restoring ? "جارٍ استعادة المعرض المحلي…" : "تعذر استعادة المعرض المحلي. يمكنك إعادة المحاولة مع الاحتفاظ باللقطات الحالية."}</p>
    <Button type="button" variant="camera" disabled={restoring} aria-busy={restoring} onClick={() => { void onRetry(); }} className="h-10 rounded-xl bg-camera-control px-3 text-xs">إعادة استعادة المعرض</Button>
  </div>;
}
