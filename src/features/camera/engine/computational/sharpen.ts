import { detailDelta } from "./detailMath";

// Luma-only high pass with a noise threshold and bounded edge overshoot.
export function sharpen(img: ImageData, amount = 0.6): ImageData {
  if (!Number.isFinite(amount) || amount <= 0) return img;
  const { width: w, height: h, data } = img;
  const out = new ImageData(w, h);
  const luma = (i: number) => 0.2126 * data[i] + 0.7152 * data[i+1] + 0.0722 * data[i+2];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y*w+x)*4;
      const c = luma(i);
      const left = luma((y*w+Math.max(0,x-1))*4);
      const right = luma((y*w+Math.min(w-1,x+1))*4);
      const top = luma((Math.max(0,y-1)*w+x)*4);
      const bottom = luma((Math.min(h-1,y+1)*w+x)*4);
      const delta = detailDelta(c,(left+right+top+bottom)/4,amount,
        Math.min(c,left,right,top,bottom),Math.max(c,left,right,top,bottom));
      // One additive adjustment preserves RGB differences until channel clipping.
      const bounded = Math.max(-Math.min(data[i],data[i+1],data[i+2]),
        Math.min(255-Math.max(data[i],data[i+1],data[i+2]),delta));
      out.data[i] = data[i] + bounded;
      out.data[i+1] = data[i+1] + bounded;
      out.data[i+2] = data[i+2] + bounded;
      out.data[i+3] = data[i+3];
    }
  }
  return out;
}
