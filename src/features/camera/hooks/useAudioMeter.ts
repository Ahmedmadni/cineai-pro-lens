import { useEffect, useState } from "react";

/** Returns 0..1 RMS level from the stream's audio track. */
export function useAudioMeter(stream: MediaStream | null, enabled: boolean) {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!stream || !enabled) { setLevel(0); return; }
    const audioTracks = stream.getAudioTracks();
    if (!audioTracks.length) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const source = ac.createMediaStreamSource(new MediaStream(audioTracks));
    const analyser = ac.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let raf = 0;
    const loop = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 2));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      void ac.close();
    };
  }, [stream, enabled]);

  return level;
}
