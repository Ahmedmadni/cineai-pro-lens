import { getPlatform } from "./capabilities";

export type ThermalLevel = "nominal" | "fair" | "serious" | "critical";

// Android PowerManager statuses: NONE, LIGHT, MODERATE, SEVERE, CRITICAL, EMERGENCY, SHUTDOWN.
export function thermalLevel(status: unknown): ThermalLevel | null {
  if (typeof status !== "number" || !Number.isInteger(status) || status < 0 || status > 6) return null;
  return status === 0 ? "nominal" : status <= 2 ? "fair" : status === 3 ? "serious" : "critical";
}

export async function getNativeThermalStatus(): Promise<number | null> {
  if (getPlatform() !== "android") return null;
  try {
    const { registerPlugin } = await import("@capacitor/core");
    const plugin = registerPlugin<{ thermalStatus(): Promise<{ status: unknown }> }>("CameraHardware");
    const result = await plugin.thermalStatus();
    return thermalLevel(result.status) ? result.status as number : null;
  } catch { return null; }
}
