export type PhotoSize = { width: number; height: number };
export type PhotoPoint = { x: number; y: number };
export type PhotoView = PhotoPoint & { scale: number };
export const MAX_PHOTO_ZOOM = 4;
export const fittedPhotoView = (): PhotoView => ({ scale: 1, x: 0, y: 0 });
const validSize = (size: PhotoSize) => Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0;
const finite = (value: number) => Number.isFinite(value) ? value : 0;
const scaleValue = (value: number) => Math.min(MAX_PHOTO_ZOOM, Math.max(1, Number.isFinite(value) ? value : 1));

export function fitPhoto(image: PhotoSize, viewport: PhotoSize): PhotoSize {
  if (!validSize(image) || !validSize(viewport)) return { width: 0, height: 0 };
  const scale = Math.min(1, viewport.width / image.width, viewport.height / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

export function clampPhotoView(view: PhotoView, fitted: PhotoSize, viewport: PhotoSize): PhotoView {
  if (!validSize(fitted) || !validSize(viewport)) return fittedPhotoView();
  const scale = scaleValue(view.scale);
  const limitX = Math.max(0, (fitted.width * scale - viewport.width) / 2);
  const limitY = Math.max(0, (fitted.height * scale - viewport.height) / 2);
  return { scale, x: Math.max(-limitX, Math.min(limitX, finite(view.x))) || 0, y: Math.max(-limitY, Math.min(limitY, finite(view.y))) || 0 };
}

/** Anchors use viewport-center coordinates; destination supports moving pinch midpoints. */
export function zoomPhotoAt(view: PhotoView, scale: number, anchor: PhotoPoint, fitted: PhotoSize, viewport: PhotoSize, destination = anchor): PhotoView {
  const current = clampPhotoView(view, fitted, viewport);
  const nextScale = scaleValue(scale), ratio = nextScale / current.scale;
  return clampPhotoView({ scale: nextScale,
    x: finite(destination.x) - (finite(anchor.x) - current.x) * ratio,
    y: finite(destination.y) - (finite(anchor.y) - current.y) * ratio,
  }, fitted, viewport);
}
