import { useEffect, useState } from "react";

export function useOrientation(): "portrait" | "landscape" {
  const [o, setO] = useState<"portrait" | "landscape">(
    typeof window !== "undefined" && window.matchMedia("(orientation: landscape)").matches
      ? "landscape" : "portrait"
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(orientation: landscape)");
    const update = () => setO(mq.matches ? "landscape" : "portrait");
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return o;
}
