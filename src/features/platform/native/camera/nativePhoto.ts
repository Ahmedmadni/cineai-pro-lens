import type { NativeLutPayload } from "./nativeLut";
import { registerPlugin } from "@capacitor/core";
import { getPlatform, isNative } from "../capabilities";

const NativePhoto = registerPlugin<{ open(options: { front: boolean; video?: boolean; raw?: boolean; lut?: NativeLutPayload }): Promise<{ closed: boolean }> }>("NativePhoto");
export function supportsNativePhoto() { return isNative() && getPlatform() === "android"; }
export async function openNativePhoto(front: boolean, video = false, raw = false, lut?: NativeLutPayload) {
  if (!supportsNativePhoto()) throw new Error("التصوير الأصلي متاح على Android فقط");
  await NativePhoto.open({ front, video, raw, lut });
}
