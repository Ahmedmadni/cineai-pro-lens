import type { DeviceCapabilities } from "../types";

type Range = DeviceCapabilities["iso"];
export const shutterUnits = (seconds: number) => seconds * 10_000;

export function inRange(value: number, range: Range): boolean {
  return !!range && Number.isFinite(value) && Number.isFinite(range.min) &&
    Number.isFinite(range.max) && value >= range.min && value <= range.max;
}

export function supportedValues<T extends number>(values: readonly T[], range: Range, convert = (v: number) => v): T[] {
  return values.filter(v => inRange(convert(v), range));
}

export function manualConstraints(caps: DeviceCapabilities, input: {
  zoom: number; exposure: number; flash: boolean; iso: number | null;
  shutter: number | null; wb: number | null; focusManual: number | null;
}): MediaTrackConstraintSet[] {
  const adv: MediaTrackConstraintSet[] = [];
  const add = (value: Record<string, string | number | boolean>) => adv.push(value as MediaTrackConstraintSet);
  if (inRange(input.zoom, caps.zoom)) add({ zoom: input.zoom });
  if (inRange(input.exposure, caps.exposure)) add({ exposureCompensation: input.exposure });
  if (caps.torch) add({ torch: input.flash });
  const exposure: Record<string, number | string> = {};
  if (input.iso !== null && inRange(input.iso, caps.iso)) exposure.iso = input.iso;
  if (input.shutter !== null && inRange(shutterUnits(input.shutter), caps.shutter)) exposure.exposureTime = shutterUnits(input.shutter);
  if (Object.keys(exposure).length && caps.exposureModes?.includes("manual")) add({ ...exposure, exposureMode: "manual" });
  else if (caps.exposureModes?.includes("continuous")) add({ exposureMode: "continuous" });
  if (input.wb !== null && inRange(input.wb, caps.wb) && caps.wbModes?.includes("manual")) add({ colorTemperature: input.wb, whiteBalanceMode: "manual" });
  else if (caps.wbModes?.includes("continuous")) add({ whiteBalanceMode: "continuous" });
  if (input.focusManual !== null && inRange(input.focusManual, caps.focus) && caps.focusModes?.includes("manual")) add({ focusDistance: input.focusManual, focusMode: "manual" });
  else if (caps.focusModes?.includes("continuous")) add({ focusMode: "continuous" });
  return adv;
}
