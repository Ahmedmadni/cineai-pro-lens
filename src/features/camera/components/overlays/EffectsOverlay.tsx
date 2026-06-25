/**
 * Visual approximations for focus peaking & zebra stripes.
 * Pure CSS overlays — they don't analyze pixels but signal the option is active
 * and provide reference patterns to the user.
 */
export function FocusPeakingOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 mix-blend-screen opacity-60"
      style={{
        backgroundImage:
          "radial-gradient(circle at 30% 30%, rgba(255,80,80,0.35) 0, transparent 30%), radial-gradient(circle at 70% 60%, rgba(255,80,80,0.25) 0, transparent 35%)",
      }}
    />
  );
}

export function ZebraOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-30"
      style={{
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.5) 0, rgba(255,255,255,0.5) 3px, transparent 3px, transparent 8px)",
      }}
    />
  );
}
