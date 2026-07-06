// Milestone 4 — React binding for the shared VideoPipeline.
import { useEffect, useState } from "react";
import { getVideoPipeline, type VideoPipelineState } from "./VideoPipeline";

export function useVideoPipeline() {
  const pipe = getVideoPipeline();
  const [state, setState] = useState<VideoPipelineState>(pipe.get());
  useEffect(() => { const unsub = pipe.subscribe(setState); return () => { unsub(); }; }, [pipe]);
  return {
    state,
    applyPreset: pipe.applyPreset.bind(pipe),
    setStabilization: pipe.setStabilization.bind(pipe),
    setLut: pipe.setLut.bind(pipe),
    setAiModules: pipe.setAiModules.bind(pipe),
    toggleStage: pipe.toggleStage.bind(pipe),
    cropFactor: () => pipe.cropFactor(),
  };
}
