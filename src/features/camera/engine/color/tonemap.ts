// Wave C2 — Tone-mapping helpers (CPU reference implementations).
// Kept for AI-stage / metadata use; the live preview uses gamma inside the shader.

export function reinhard(x: number) { return x / (1 + x); }
export function aces(x: number) {
  const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return Math.max(0, Math.min(1, (x * (a * x + b)) / (x * (c * x + d) + e)));
}
export function gamma(x: number, g = 2.2) { return Math.pow(Math.max(0, x), 1 / g); }
