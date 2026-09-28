import { createFileRoute } from "@tanstack/react-router";
import { CameraScreen } from "@/features/camera/CameraScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CineAI Camera Pro — كاميرا سينمائية بالذكاء الاصطناعي" },
      { name: "description", content: "افتح الكاميرا فورًا: فلاتر سينمائية، تحكم يدوي، أوضاع ليلية وHDR وفيديو 4K." },
      { property: "og:title", content: "CineAI Camera Pro" },
      { property: "og:description", content: "كاميرا سينمائية احترافية بالذكاء الاصطناعي في جيبك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no" },
    ],
  }),
  component: CameraScreen,
});
