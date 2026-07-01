/**
 * Selectable composition guide overlays.
 * All guides are pointer-events:none, rendered on the preview.
 */
export type CompositionType =
  | "off" | "thirds" | "golden" | "spiral" | "triangle" | "symmetry" | "leading" | "headroom";

export function CompositionOverlay({ type }: { type: CompositionType }) {
  if (type === "off") return null;
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full text-white/55"
    >
      {type === "thirds" && (
        <g stroke="currentColor" strokeWidth="0.18">
          <line x1="33.3" y1="0" x2="33.3" y2="100" />
          <line x1="66.6" y1="0" x2="66.6" y2="100" />
          <line x1="0" y1="33.3" x2="100" y2="33.3" />
          <line x1="0" y1="66.6" x2="100" y2="66.6" />
        </g>
      )}
      {type === "golden" && (
        <g stroke="oklch(0.85 0.16 78 / 0.7)" strokeWidth="0.2" fill="none">
          <line x1="38.2" y1="0" x2="38.2" y2="100" />
          <line x1="61.8" y1="0" x2="61.8" y2="100" />
          <line x1="0" y1="38.2" x2="100" y2="38.2" />
          <line x1="0" y1="61.8" x2="100" y2="61.8" />
        </g>
      )}
      {type === "spiral" && (
        <g stroke="oklch(0.85 0.16 78 / 0.75)" strokeWidth="0.35" fill="none">
          <path d="M0 62 Q0 0 62 0 Q62 62 24 62 Q24 24 62 24 Q62 38 38 38" />
          <rect x="0" y="0" width="62" height="62" strokeWidth="0.15" />
        </g>
      )}
      {type === "triangle" && (
        <g stroke="currentColor" strokeWidth="0.18">
          <line x1="0" y1="0" x2="100" y2="100" />
          <line x1="100" y1="0" x2="60" y2="60" />
          <line x1="0" y1="100" x2="40" y2="40" />
        </g>
      )}
      {type === "symmetry" && (
        <g stroke="oklch(0.7 0.15 200 / 0.7)" strokeWidth="0.22" strokeDasharray="1 1">
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="0" y1="50" x2="100" y2="50" />
        </g>
      )}
      {type === "leading" && (
        <g stroke="currentColor" strokeWidth="0.18">
          <line x1="0" y1="100" x2="50" y2="50" />
          <line x1="100" y1="100" x2="50" y2="50" />
          <line x1="50" y1="100" x2="50" y2="50" />
        </g>
      )}
      {type === "headroom" && (
        <g stroke="oklch(0.75 0.13 145 / 0.75)" strokeWidth="0.2" strokeDasharray="1.4 1">
          <line x1="0" y1="15" x2="100" y2="15" />
          <line x1="0" y1="28" x2="100" y2="28" />
          <text x="2" y="13" fontSize="3" fill="oklch(0.75 0.13 145)">HEADROOM</text>
        </g>
      )}
    </svg>
  );
}
