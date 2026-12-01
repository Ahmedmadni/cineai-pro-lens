import { WebGLFilterRenderer, type RenderInputs } from "./WebGLFilterRenderer";

/** Grade a completed SDR stack exactly once, on an isolated renderer. */
export async function gradeStill(source: HTMLCanvasElement, inputs: RenderInputs): Promise<Blob> {
  const target = document.createElement("canvas");
  let renderer: WebGLFilterRenderer | undefined;
  try {
    renderer = new WebGLFilterRenderer(target);
    if (!renderer.ok) throw new Error("تعذر تشغيل معالجة الألوان الرسومية");
    renderer.renderStill(source, { ...inputs, mirror: false, split: { enabled: false, fraction: 0.5 } });
    const blob = await renderer.captureBitmap();
    if (!blob) throw new Error("تعذر حفظ الصورة المعالجة");
    return blob;
  } finally {
    renderer?.dispose();
    target.width = target.height = 1;
  }
}
