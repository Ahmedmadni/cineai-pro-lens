/** The WebView pipeline is SDR. Never promote a legacy preference to a verified output tag. */
export function webWorkingSpace(_requested: unknown): "sRGB" { return "sRGB"; }
export function describeUnverifiedColorSpace(value: unknown): string {
  return value === "sRGB" || value === "DisplayP3" || value === "Rec709"
    ? String(value) + " · إعداد سابق غير مقاس من الملف"
    : "غير مقاس من الملف";
}
