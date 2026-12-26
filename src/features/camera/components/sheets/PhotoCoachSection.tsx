import { useEffect, useRef, useState } from "react";
import { isNative } from "@/features/platform/native/capabilities";
import { evaluatePhotoLocally } from "../../engine/computational/localPhotoCoach";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Upload, Sparkles, Loader2 } from "lucide-react";
import { Section } from "./Sheet";
import { analyzePhoto } from "@/lib/photoCoach.functions";
import { Button } from "@/components/ui/button";

async function preparePhoto(file: File, local: boolean): Promise<{ url: string; assessment?: string }> {
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  const bmp = await createImageBitmap(file);
  try {
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("تعذر تجهيز الصورة");
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return {
    url: c.toDataURL("image/jpeg", 0.85),
    assessment: local ? evaluatePhotoLocally(ctx.getImageData(0, 0, c.width, c.height)) : undefined,
  };
  } finally {
    bmp.close();
  }
}

export function PhotoCoachSection() {
  const analyze = useServerFn(analyzePhoto);
  const uploadRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const processingRef = useRef(false);
  const [localOnly, setLocalOnly] = useState(false);
  useEffect(() => { setLocalOnly(isNative()); }, []);

  const onFile = async (f?: File) => {
    if (!f || processingRef.current) return;
    processingRef.current = true;
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const local = isNative() || !navigator.onLine;
      const { url, assessment } = await preparePhoto(f, local);
      setImg(url);
      if (local) {
        setResult(assessment ?? "تعذر تقييم الصورة محليًا");
        return;
      }
      const r = await analyze({ data: { image: url } });
      if ("error" in r && r.error) setError(r.error);
      else if ("text" in r) setResult(r.text ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحليل الصورة");
    } finally {
      processingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Section title={localOnly ? "مدرب الصور المحلي" : "مدرب الصور بالذكاء الاصطناعي"}>
      <p className="mb-3 text-xs text-muted-foreground">{localOnly ? "تحليل تقريبي للإضاءة والحدة على الجهاز دون رفع الصورة." : "تُرسل الصورة للتحليل عبر الإنترنت عند اختيارها؛ وفي وضع عدم الاتصال يُستخدم التقييم المحلي."}</p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={busy} aria-busy={busy} onClick={() => captureRef.current?.click()} className="h-10 flex-1">
          <Camera className="h-4 w-4" /> التقاط
        </Button>
        <Button variant="secondary" disabled={busy} aria-busy={busy} onClick={() => uploadRef.current?.click()} className="h-10 flex-1">
          <Upload className="h-4 w-4" /> رفع
        </Button>
      </div>
      <input ref={captureRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {img && <img src={img} alt="الصورة المحللة" className="mt-3 max-h-56 w-full rounded-md object-contain bg-background" />}
      {busy && (
        <div role="status" className="mt-3 flex items-center gap-2 text-sm text-primary">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> جارٍ التحليل…
        </div>
      )}
      {error && <div role="alert" className="mt-3 rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</div>}
      {result && (
        <div aria-live="polite" className="mt-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm leading-7 whitespace-pre-wrap break-words">
          <div className="mb-1 flex items-center gap-1 font-bold text-primary"><Sparkles className="h-4 w-4" /> التقييم</div>
          {result}
        </div>
      )}
    </Section>
  );
}
