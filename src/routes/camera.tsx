import { createFileRoute } from "@tanstack/react-router";
import { CameraScreen } from "@/features/camera/CameraScreen";

export const Route = createFileRoute("/camera")({
  head: () => ({
    meta: [
      { title: "الكاميرا — CineAI Camera Pro" },
      {
        name: "description",
        content:
          "كاميرا احترافية بفلاتر سينمائية، تحكم يدوي كامل، أوضاع تصوير متقدمة (ليلي، ماكرو، بانوراما، HDR، تايم لابس) ودعم 4K.",
      },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no" },
      { property: "og:title", content: "الكاميرا — CineAI Camera Pro" },
      { property: "og:description", content: "التصوير المباشر بالفلاتر السينمائية والتحكم اليدوي ومدرب الصور الذكي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CameraScreen,
});
