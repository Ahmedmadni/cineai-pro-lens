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
    ],
  }),
  component: CameraScreen,
});
