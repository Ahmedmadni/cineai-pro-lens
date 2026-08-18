// Milestone 4 — React binding for the shared VideoPipeline.
import { useEffect, useMemo, useState } from "react";
import { getVideoPipeline, type VideoPipelineState } from "./VideoPipeline";

export function useVideoPipeline() {
  const pipe = getVideoPipeline();
  const [state, setState] = useState<VideoPipelineState>(pipe.get());
  useEffect(() => { const unsub = pipe.subscribe(setState); return () => { unsub(); }; }, [pipe]);

  // Stable identity so consumers can safely use these in effect dependencies.
  const actions = useMemo(
    () => ({
      applyPreset: pipe.applyPreset.bind(pipe),
      setStabilization: pipe.setStabilization.bind(pipe),
      setLut: pipe.setLut.bind(pipe),
      setAiModules: pipe.setAiModules.bind(pipe),
      toggleStage: pipe.toggleStage.bind(pipe),
      cropFactor: () => pipe.cropFactor(),
    }),
    [pipe],
  );

  return useMemo(() => ({ state, ...actions }), [state, actions]);
}
