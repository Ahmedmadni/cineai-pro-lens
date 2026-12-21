import { Button } from "@/components/ui/button";

type Props = { count: number; retrying: boolean; onRetry: () => void | Promise<void> };
export function CapturePersistenceNotice({ count, retrying, onRetry }: Props) {
  if (!count && !retrying) return null;
  return <div role={retrying ? "status" : "alert"} className="space-y-2 rounded-xl bg-camera-background p-3 text-xs text-camera-foreground ring-1 ring-camera-control" dir="rtl">
    <p>{retrying ? "جارٍ إعادة الحفظ المحلي…" : `تعذر حفظ ${count} لقطة محليًا. أعد المحاولة أو صدّرها قبل إغلاق التطبيق.`}</p>
    <Button type="button" variant="camera" disabled={retrying} aria-busy={retrying} onClick={() => { void onRetry(); }} className="h-10 rounded-xl bg-camera-control px-3 text-xs">إعادة الحفظ المحلي</Button>
  </div>;
}
