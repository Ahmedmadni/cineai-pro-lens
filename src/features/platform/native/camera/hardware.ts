import { registerPlugin } from "@capacitor/core";
import { getPlatform, isNative } from "../capabilities";

export type CameraHardwareInfo = {
  id: string;
  facing: "front" | "back" | "external" | "unknown";
  manualSensor: boolean;
  raw: boolean;
  flash: boolean;
  iso?: { min: number; max: number };
  exposureNs?: { min: number; max: number };
  focalLengthsMm: number[];
  physicalIds: string[];
};

export async function listNativeCameras(): Promise<CameraHardwareInfo[] | null> {
  if (!isNative() || getPlatform() !== "android") return null;
  const bridge = registerPlugin<{ listCameras(): Promise<{ cameras: CameraHardwareInfo[] }> }>("CameraHardware");
  return (await bridge.listCameras()).cameras;
}
