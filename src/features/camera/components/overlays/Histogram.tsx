type Data = { r: number[]; g: number[]; b: number[]; max: number } | null;

export function Histogram({ data }: { data: Data }) {
  if (!data) return null;
  const W = 120, H = 48;
  const step = 256 / W;
  const pts = (arr: number[]) => {
    const xs: string[] = [];
    for (let x = 0; x < W; x++) {
      const v = arr[Math.floor(x * step)] || 0;
      const y = H - (v / data.max) * H;
      xs.push(`${x},${y.toFixed(1)}`);
    }
    return `0,${H} ${xs.join(" ")} ${W},${H}`;
  };
  return (
    <div className="absolute right-3 top-3 z-10 rounded-md bg-black/60 p-1.5 backdrop-blur">
      <svg width={W} height={H} className="block">
        <polygon points={pts(data.r)} fill="rgba(239,68,68,0.45)" />
        <polygon points={pts(data.g)} fill="rgba(34,197,94,0.45)" />
        <polygon points={pts(data.b)} fill="rgba(59,130,246,0.45)" />
      </svg>
    </div>
  );
}
