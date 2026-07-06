// Milestone 4 — Lightweight non-destructive timeline model.
// A Timeline is an ordered list of Clips; each Clip references a source
// media id + in/out points + speed. Rendering / export is a downstream
// concern; this module is a pure data structure with editing operations.

export type Clip = {
  id: string;
  sourceId: string;
  inMs: number;
  outMs: number;
  speed: number;         // 1 = normal, 0.5 = slow-mo, 2 = fast
  reversed: boolean;
  frozen: boolean;       // freeze-frame at inMs
};

export type Timeline = {
  id: string;
  clips: Clip[];
  createdAt: number;
  updatedAt: number;
};

export function newTimeline(): Timeline {
  return { id: crypto.randomUUID(), clips: [], createdAt: Date.now(), updatedAt: Date.now() };
}
export function addClip(t: Timeline, c: Omit<Clip, "id">): Timeline {
  return touch({ ...t, clips: [...t.clips, { id: crypto.randomUUID(), ...c }] });
}
export function trim(t: Timeline, clipId: string, inMs: number, outMs: number): Timeline {
  return touch({ ...t, clips: t.clips.map((c) => c.id === clipId ? { ...c, inMs, outMs } : c) });
}
export function split(t: Timeline, clipId: string, atMs: number): Timeline {
  const i = t.clips.findIndex((c) => c.id === clipId); if (i < 0) return t;
  const c = t.clips[i];
  const a: Clip = { ...c, outMs: atMs };
  const b: Clip = { ...c, id: crypto.randomUUID(), inMs: atMs };
  const next = [...t.clips]; next.splice(i, 1, a, b);
  return touch({ ...t, clips: next });
}
export function merge(t: Timeline, ids: string[]): Timeline {
  if (ids.length < 2) return t;
  const clips = ids.map((id) => t.clips.find((c) => c.id === id)).filter((c): c is Clip => !!c);
  if (clips.length !== ids.length) return t;
  const merged: Clip = { ...clips[0], outMs: clips[clips.length - 1].outMs };
  return touch({ ...t, clips: [merged, ...t.clips.filter((c) => !ids.includes(c.id))] });
}
export function reorder(t: Timeline, fromIdx: number, toIdx: number): Timeline {
  const next = [...t.clips];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return touch({ ...t, clips: next });
}
export function setSpeed(t: Timeline, clipId: string, speed: number): Timeline {
  return touch({ ...t, clips: t.clips.map((c) => c.id === clipId ? { ...c, speed } : c) });
}
export function reverse(t: Timeline, clipId: string): Timeline {
  return touch({ ...t, clips: t.clips.map((c) => c.id === clipId ? { ...c, reversed: !c.reversed } : c) });
}
export function freezeFrame(t: Timeline, clipId: string, frozen: boolean): Timeline {
  return touch({ ...t, clips: t.clips.map((c) => c.id === clipId ? { ...c, frozen } : c) });
}
export function totalDuration(t: Timeline): number {
  return t.clips.reduce((sum, c) => sum + Math.max(0, (c.outMs - c.inMs) / Math.max(0.1, c.speed)), 0);
}
function touch(t: Timeline): Timeline { return { ...t, updatedAt: Date.now() }; }
