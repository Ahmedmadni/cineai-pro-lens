import { createServerFn } from "@tanstack/react-start";

export const analyzePhoto = createServerFn({ method: "POST" })
  .inputValidator((input: { image: string }) => {
    if (typeof input?.image !== "string" || !input.image.startsWith("data:image/")) throw new Error("صورة غير صالحة");
    if (input.image.length > 8_000_000) throw new Error("الصورة كبيرة جدًا");
    return input;
  })
  .handler(async ({ data }) => {
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { error: "مفتاح الذكاء الاصطناعي غير مُعد" };
    let status = 0;
    const openai = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      fetch: async (i, init) => {
        const r = await fetch(i, init);
        status = r.status;
        return r;
      },
    });
    try {
      const result = streamText({
        model: openai.responses("openai/gpt-6-astra"),
        maxRetries: 0,
        system:
          "أنت مدرب تصوير فوتوغرافي محترف. قيّم الصورة بالعربية بإيجاز ودقة. استخدم هذا التنسيق بالضبط:\nالتكوين: X/10 — ملاحظة\nالإضاءة: X/10 — ملاحظة\nالتركيز: X/10 — ملاحظة\nنصائح:\n- نصيحة محددة قابلة للتنفيذ (3 إلى 5 نصائح)",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "قيّم هذه الصورة من حيث التكوين والإضاءة والتركيز وأعطني نصائح تحسين محددة." },
              { type: "image", image: data.image },
            ],
          },
        ],
        providerOptions: {
          openai: { forceReasoning: true, reasoningEffort: "low", store: false },
        },
      });
      const text = await result.text;
      if (!text.trim()) return { error: "لم يُرجع النموذج أي تقييم" };
      return { text };
    } catch (e) {
      console.error("photo coach failed", status, e);
      if (status === 429) return { error: "طلبات كثيرة، حاول بعد قليل" };
      if (status === 402) return { error: "نفدت أرصدة الذكاء الاصطناعي" };
      if (status === 403) return { error: "تم رفض الطلب من مزود الذكاء الاصطناعي" };
      return { error: "تعذر تحليل الصورة" };
    }
  });
