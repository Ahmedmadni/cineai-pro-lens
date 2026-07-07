// Milestone 5 — AI Reel & Shorts Generator plan builder.
// Produces a structured plan describing how a source clip should be
// segmented, styled and exported for TikTok / Reels / Shorts.
// Actual rendering runs through the studio module + capture queue.
import type { ReelPlatform, StudioTaskInput, StudioTarget } from "./types";

export type ReelSegment = { startMs: number; endMs: number; note: string };

export type ReelPlan = {
  platform: ReelPlatform;
  aspectRatio: "9:16";
  targetDurationMs: number;
  lutId: string | null;
  segments: ReelSegment[];
  captions: boolean;
  transitions: boolean;
  musicPlaceholder: boolean;
};

const PLATFORM_LIMITS: Record<ReelPlatform, number> = {
  tiktok: 60_000, reels: 90_000, shorts: 60_000,
};

export function buildReelPlan(
  source: StudioTarget,
  platform: ReelPlatform,
  opts?: { lutId?: string | null; targetDurationMs?: number },
): ReelPlan {
  const target = Math.min(opts?.targetDurationMs ?? 30_000, PLATFORM_LIMITS[platform]);
  const segCount = Math.max(3, Math.round(target / 6_000));
  const segments: ReelSegment[] = Array.from({ length: segCount }, (_, i) => ({
    startMs: Math.round((i / segCount) * target),
    endMs: Math.round(((i + 1) / segCount) * target),
    note: i === 0 ? "hook" : i === segCount - 1 ? "close" : "beat",
  }));
  return {
    platform, aspectRatio: "9:16",
    targetDurationMs: target,
    lutId: opts?.lutId ?? null,
    segments, captions: true, transitions: true, musicPlaceholder: true,
  };
}

export function reelTask(source: StudioTarget, plan: ReelPlan): StudioTaskInput {
  return {
    id: "reel-generate",
    domain: "reel",
    label: `Reel · ${plan.platform}`,
    targets: [source],
    params: { plan },
    nonDestructive: true,
  };
}
