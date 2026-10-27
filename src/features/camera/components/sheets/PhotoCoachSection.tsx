import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Upload, Sparkles, Loader2 } from "lucide-react";
import { Section } from "./Sheet";
import { analyzePhoto } from "@/lib/photoCoach.functions";

async function toDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

export function PhotoCoachSection() {
  const analyze = useServerFn(analyzePhoto);
  const uploadRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (f?: File) => {
    if (!f) return;
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const url = await toDataUrl(f);
      setImg(url);
      const r = await analyze({ data: { image: url } });
      if ("error" in r && r.error) setError(r.error);
      else if ("text" in r) setResult(r.text ?? "");
    } catch {
      setError("تعذر تحليل الصورة");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="مدرب الصور بالذكاء الاصطناعي">
      <p className="mb-3 text-xs text-white/60">التقط أو ارفع صورة لتقييم التكوين والإضاءة والتركيز مع نصائح للتحسين.</p>
      <div className="flex gap-2">
        <button disabled={busy} onClick={() => captureRef.current?.click()} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-sm">
          <Camera className="h-4 w-4" /> التقاط
        </button>
        <button disabled={busy} onClick={() => uploadRef.current?.click()} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-sm">
          <Upload className="h-4 w-4" /> رفع
        </button>
      </div>
      <input ref={captureRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {img && <img src={img} alt="الصورة المحللة" className="mt-3 max-h-56 w-full rounded-xl object-contain bg-black" />}
      {busy && (
        <div className="mt-3 flex items-center gap-2 text-sm text-amber-400">
          <Loader2 className="h-4 w-4 animate-spin" /> جارٍ التحليل…
        </div>
      )}
      {error && <div className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</div>}
      {result && (
        <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm leading-7 whitespace-pre-wrap">
          <div className="mb-1 flex items-center gap-1 font-bold text-amber-400"><Sparkles className="h-4 w-4" /> التقييم</div>
          {result}
        </div>
      )}
    </Section>
  );
}
