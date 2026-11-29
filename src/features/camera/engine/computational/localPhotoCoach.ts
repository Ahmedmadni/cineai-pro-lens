import { measureSharpness } from "./quality";

/** Local, heuristic assessment: no ML claims, no network and no invented composition score. */
export function evaluatePhotoLocally(img: ImageData): string {
  const { data } = img;
  let sum = 0, dark = 0, bright = 0, count = 0;
  for (let i = 0; i + 3 < data.length; i += 16) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += luma;
    if (luma < 12) dark++;
    if (luma > 243) bright++;
    count++;
  }
  if (!count) return "تعذر تقييم صورة فارغة";
  const mean = sum / count;
  const sharpness = measureSharpness(img);
  const tips: string[] = [];
  if (mean < 60) tips.push("جرّب إضاءة إضافية أو الوضع الليلي إذا كان المشهد يحتاج ذلك.");
  if (mean > 200 || bright / count > 0.1) tips.push("راجع المناطق شديدة السطوع وقلّل التعريض إذا فقدت تفاصيلها.");
  if (dark / count > 0.15) tips.push("راجع تفاصيل الظلال قبل رفع التعريض.");
  if (sharpness < 0.35) tips.push("تحقق من التركيز وثبات الهاتف؛ المشاهد قليلة التفاصيل قد تعطي مؤشر حدة منخفضًا.");
  if (!tips.length) tips.push("راجع النتيجة عند التكبير وتأكد من أن العنصر الرئيسي واضح.");
  return [
    "تقييم محلي تقريبي — لا يُرسل أي ملف.",
    `الإضاءة: ${mean < 60 ? "منخفضة" : mean > 200 ? "مرتفعة" : "متوسطة"} (متوسط السطوع ${Math.round(mean)}/255)`,
    `مؤشر الحدة: ${Math.round(sharpness * 100)}/100`,
    `بكسلات شديدة السطوع: ${Math.round(bright / count * 100)}٪ — داكنة جدًا: ${Math.round(dark / count * 100)}٪`,
    "التكوين الفني غير مقاس في الوضع المحلي.",
    "نصائح:", ...tips.map(tip => "- " + tip),
  ].join("\n");
}
