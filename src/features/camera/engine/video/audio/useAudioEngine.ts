// Milestone 4 — React binding for AudioEngine.
import { useEffect, useRef, useState } from "react";
import { AudioEngine, detectMic, type AudioEngineOptions, type AudioMeterFrame, type MicInfo } from "./AudioEngine";

const DEFAULT_OPTS: AudioEngineOptions = {
  highPassHz: 80,
  noiseGateDb: -55,
  limiterDb: -3,
  autoGain: false,
  windReduction: false,
};

export function useAudioEngine(stream: MediaStream | null, enabled: boolean, opts?: Partial<AudioEngineOptions>) {
  const engineRef = useRef<AudioEngine | null>(null);
  const [meter, setMeter] = useState<AudioMeterFrame>({ rms: 0, peak: 0, peakHold: 0, clip: false, channels: 0 });
  const [mic, setMic] = useState<MicInfo>({ label: "—", kind: "internal", deviceId: null, sampleRate: null, channels: 0 });
  const [latencyMs, setLatencyMs] = useState(0);

  useEffect(() => {
    if (!enabled || !stream) { engineRef.current?.detach(); engineRef.current = null; return; }
    const eng = new AudioEngine({ ...DEFAULT_OPTS, ...opts });
    eng.attach(stream);
    engineRef.current = eng;
    setLatencyMs(eng.latencyMs());
    void detectMic(stream).then(setMic);
    let raf = 0;
    const tick = () => { setMeter(eng.meter()); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); eng.detach(); engineRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, enabled]);

  useEffect(() => { engineRef.current?.update(opts ?? {}); }, [opts]);

  return { meter, mic, latencyMs, engine: engineRef.current };
}
