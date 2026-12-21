/**
 * Main-screen state resolution.
 *
 * The camera screen owns three visible states beyond the live preview:
 * loading (stream not up yet), empty (no captures yet) and error (handled by
 * the existing stream-error overlay). This helper keeps the branching in one
 * pure place so the screen itself stays presentational.
 */

export type CameraScreenState = "loading" | "empty-gallery" | null;

export type CameraScreenStateInput = {
  /** The camera stream has produced a live preview. */
  ready: boolean;
  /** Stream failure message; the dedicated error overlay owns this case. */
  error: string | null;
  /** Any floating surface (tool, sheet, preview, gallery) is open. */
  surfaceOpen: boolean;
  galleryOpen: boolean;
  captureCount: number;
};

export function resolveCameraScreenState(input: CameraScreenStateInput): CameraScreenState {
  // A failed stream already shows its own overlay with a retry action.
  if (input.error) return null;

  // Opening an empty gallery should say so instead of showing a blank grid.
  if (input.galleryOpen && input.captureCount === 0) return "empty-gallery";

  // Never stack a startup hint underneath a surface the user is already using.
  if (input.surfaceOpen) return null;

  if (!input.ready) return "loading";

  return null;
}
