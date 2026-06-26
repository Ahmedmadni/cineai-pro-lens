import type { DetectedFace } from "../../hooks/useFaceDetection";

type Props = {
  faces: DetectedFace[];
  mirrored?: boolean;
  /** If true, shows a "centered" badge when face is well-framed. */
  alignmentHint?: boolean;
};

/**
 * Renders face bounding boxes + eye/mouth markers as SVG overlay on top of the
 * viewfinder. Coordinates are normalized 0..1 and rendered via percent so they
 * remain accurate regardless of preview size / object-fit.
 */
export function FaceOverlay({ faces, mirrored, alignmentHint = true }: Props) {
  if (faces.length === 0) return null;
  const mx = (x: number) => (mirrored ? 1 - x : x);

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
    >
      {faces.map((f, i) => {
        const cx = f.x + f.w / 2;
        const cy = f.y + f.h / 2;
        const centered = Math.abs(cx - 0.5) < 0.08 && Math.abs(cy - 0.42) < 0.1;
        const left = mirrored ? 1 - (f.x + f.w) : f.x;
        return (
          <g key={i}>
            <rect
              x={left} y={f.y} width={f.w} height={f.h}
              fill="none"
              stroke={centered ? "rgb(74 222 128)" : "rgb(250 204 21)"}
              strokeWidth={0.004}
              rx={0.02}
              vectorEffect="non-scaling-stroke"
            />
            {/* corner brackets */}
            {[
              [left, f.y], [left + f.w, f.y],
              [left, f.y + f.h], [left + f.w, f.y + f.h],
            ].map(([x, y], k) => (
              <circle key={k} cx={x} cy={y} r={0.006}
                fill={centered ? "rgb(74 222 128)" : "rgb(250 204 21)"} />
            ))}
            {f.eyes?.map((e, k) => (
              <circle key={`e-${k}`} cx={mx(e.x)} cy={e.y} r={0.008}
                fill="rgb(56 189 248)" opacity={0.9} />
            ))}
            {f.mouth && (
              <circle cx={mx(f.mouth.x)} cy={f.mouth.y} r={0.006}
                fill="rgb(244 114 182)" opacity={0.9} />
            )}
            {alignmentHint && centered && i === 0 && (
              <text
                x={left + f.w / 2} y={f.y - 0.012}
                fontSize={0.025} textAnchor="middle"
                fill="rgb(74 222 128)" stroke="rgba(0,0,0,0.6)" strokeWidth={0.002}
                paintOrder="stroke"
              >وجه متمركز</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
