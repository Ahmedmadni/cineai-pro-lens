// Wave C2 — Pipeline manager.
// - Owns the ordered list of stages.
// - Runs frames sequentially, records per-stage timings, isolates errors so
//   one stage failing doesn't kill the pipeline.
// - Exposes an AbortController-like API for cancellation.
import { CANONICAL_ORDER, type FrameContext, type PipelineMode, type Stage, type StageId } from "./types";

export type PipelineListener = (ctx: FrameContext) => void;

export class PipelineManager {
  private stages = new Map<StageId, Stage>();
  private listeners = new Set<PipelineListener>();
  private lastError: { stage: StageId; error: unknown } | null = null;

  constructor(initial: Stage[] = []) {
    for (const s of initial) this.stages.set(s.id, s);
  }

  register(stage: Stage) { this.stages.set(stage.id, stage); }
  unregister(id: StageId) { this.stages.delete(id); }
  get(id: StageId) { return this.stages.get(id); }
  setEnabled(id: StageId, enabled: boolean) {
    const s = this.stages.get(id); if (s) s.enabled = enabled;
  }

  subscribe(fn: PipelineListener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  ordered(): Stage[] {
    return [...this.stages.values()]
      .sort((a, b) => (a.order - b.order) || CANONICAL_ORDER.indexOf(a.id) - CANONICAL_ORDER.indexOf(b.id));
  }

  /** Build a fresh FrameContext with sensible defaults. */
  createContext(partial: Partial<FrameContext> & { mode: PipelineMode }): FrameContext {
    return {
      id: crypto.randomUUID(),
      createdAt: performance.now(),
      width: 0, height: 0,
      source: null, bitmap: null, blob: null,
      metadata: {}, timings: {}, cancelled: false,
      ...partial,
    };
  }

  /** Runs the full pipeline. Returns the final context (even on partial failure). */
  async process(ctx: FrameContext): Promise<FrameContext> {
    for (const stage of this.ordered()) {
      if (ctx.cancelled) break;
      if (!stage.enabled) continue;
      const t0 = performance.now();
      try {
        await stage.run(ctx);
      } catch (err) {
        this.lastError = { stage: stage.id, error: err };
        ctx.metadata[`error:${stage.id}`] = String(err);
        // Isolation: continue with next stage.
      }
      ctx.timings[stage.id] = performance.now() - t0;
    }
    for (const l of this.listeners) { try { l(ctx); } catch { /* ignore */ } }
    return ctx;
  }

  getLastError() { return this.lastError; }
}
