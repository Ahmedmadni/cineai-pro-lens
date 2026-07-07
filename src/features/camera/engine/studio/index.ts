// Milestone 5 — Studio facade.
export * from "./types";
export { studioRegistry } from "./registry";
export { enqueueStudioTask, enqueueStudioBatch } from "./StudioOrchestrator";
export type { StudioJobHandle } from "./StudioOrchestrator";
export { useStudio } from "./useStudio";
export { planFromPrompt, toTasks as promptToTasks } from "./promptWorkspace";
export type { PromptPlan } from "./promptWorkspace";
export { Templates } from "./templates";
export type { Template, TemplateKind } from "./templates";
export { AssetLibrary } from "./assetLibrary";
export type { Asset, AssetKind } from "./assetLibrary";
export { buildReelPlan, reelTask } from "./reelGenerator";
export type { ReelPlan, ReelPlatform, ReelSegment } from "./reelGenerator";
