import { useEffect, useState } from "react";
import { listNativeCameras, type CameraHardwareInfo } from "@/features/platform/native/camera/hardware";
import { PanelSection } from "../shell/FloatingPanel";

export function HardwareInventory() {
  const [cameras, setCameras] = useState<CameraHardwareInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void listNativeCameras().then(value => { if (active) setCameras(value); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  if (!cameras && !failed) return null;
  return (
    <PanelSection title="إمكانات حساسات Android (Camera2)">
      <p className="mb-2 text-xs text-white/60">مواصفات العتاد فقط؛ لا تعني تفعيل RAW أو التحكم اليدوي في محرك التصوير الحالي.</p>
      {failed && <p className="text-xs text-white/60">تعذر قراءة مواصفات الكاميرات.</p>}
      {cameras?.length === 0 && <p className="text-xs text-white/60">لم يُعثر على كاميرا.</p>}
      {cameras?.map(camera => (
        <div key={camera.id} className="mb-2 rounded-xl border border-white/10 p-3 text-xs space-y-1">
          <div className="font-bold">{camera.facing === "back" ? "خلفية" : camera.facing === "front" ? "أمامية" : "أخرى"} · {camera.id}</div>
          <div>RAW: {camera.raw ? "مدعوم بالعتاد" : "غير مدعوم"}</div>
          <div>تحكم الحساس: {camera.manualSensor ? "مدعوم بالعتاد" : "غير مدعوم"}</div>
          {camera.iso && <div dir="ltr">ISO {camera.iso.min} – {camera.iso.max}</div>}
          {camera.focalLengthsMm.length > 0 && <div dir="ltr">{camera.focalLengthsMm.join(" / ")} mm</div>}
          {camera.physicalIds.length > 0 && <div>معرّفات الحساسات الفرعية: {camera.physicalIds.join("، ")}</div>}
        </div>
      ))}
    </PanelSection>
  );
}
