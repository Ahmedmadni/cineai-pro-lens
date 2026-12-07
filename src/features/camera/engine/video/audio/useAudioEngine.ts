// Milestone 4 — React binding for AudioEngine.
import { useEffect, useRef, useState } from "react";
import { startVisibleSampler } from "../../../hooks/visibleSampler";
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
    if (!enabled || !stream || !stream.getAudioTracks().some(t => t.readyState === "live")) {
      engineRef.current?.detach(); engineRef.current = null;
      setMeter({ rms: 0, peak: 0, peakHold: 0, clip: false, channels: 0 });
      setMic({ label: "لا يوجد", kind: "unknown", deviceId: null, sampleRate: null, channels: 0 });
      setLatencyMs(0);
      return;
    }
    const eng = new AudioEngine({ ...DEFAULT_OPTS, ...opts });
    try { eng.attach(stream, true); } catch { eng.detach(); }
    engineRef.current = eng;
    setLatencyMs(eng.latencyMs());
    let alive = true;
    void detectMic(stream).then(value => { if (alive) setMic(value); }).catch(() => {});
    const stopSampling = startVisibleSampler(document, () => { if (alive) setMeter(eng.meter()); }, 100);
    return () => { alive = false; stopSampling(); eng.detach(); engineRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, enabled]);

  useEffect(() => { engineRef.current?.update(opts ?? {}); }, [opts]);

  return { meter, mic, latencyMs, engine: engineRef.current };
}
