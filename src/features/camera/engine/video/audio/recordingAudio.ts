export type RecordingAudioMode = "raw" | "speech" | "wind";
export const AUDIO_PRESETS = {
  raw: { highPassHz: 0, thresholdDb: 0, ratio: 1 },
  speech: { highPassHz: 80, thresholdDb: -18, ratio: 3 },
  wind: { highPassHz: 120, thresholdDb: -18, ratio: 3 },
} as const;
export function normalizeAudioMode(value: unknown): RecordingAudioMode {
  return value === "speech" || value === "wind" ? value : "raw";
}

/** Own only the generated audio track; never stop the camera's original tracks. */
export async function prepareRecordingAudio(source: MediaStream, requested: RecordingAudioMode) {
  const mode = normalizeAudioMode(requested);
  const tracks = source.getAudioTracks().filter(t => t.readyState === "live");
  if (mode === "raw" || !tracks.length) return { stream: source, mode: "raw" as const, dispose() {} };
  if (tracks.length !== 1) throw new Error("المعالجة الصوتية تتطلب مسار ميكروفون واحدًا");
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) throw new Error("المعالجة الصوتية غير مدعومة");
  const ctx = new AC();
  let destination: MediaStreamAudioDestinationNode | undefined;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    destination?.stream.getTracks().forEach(t => t.stop());
    void ctx.close().catch(() => {});
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const preset = AUDIO_PRESETS[mode];
    const input = ctx.createMediaStreamSource(new MediaStream(tracks));
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = preset.highPassHz;
    hp.Q.value = 0.707;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = preset.thresholdDb;
    comp.ratio.value = preset.ratio;
    comp.knee.value = 12;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;
    destination = ctx.createMediaStreamDestination();
    const channels = tracks[0].getSettings().channelCount;
    if (channels === 1 || channels === 2) destination.channelCount = channels;
    input.connect(hp).connect(comp).connect(destination);
    await Promise.race([
      ctx.resume(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("تعذر تشغيل معالجة الصوت")), 1500); }),
    ]);
    if (ctx.state !== "running" || tracks[0].readyState !== "live" || document.hidden)
      throw new Error("مسار الصوت المعالج غير جاهز");
    const audio = destination.stream.getAudioTracks()[0];
    if (!audio || audio.readyState !== "live") throw new Error("لم يتم إنشاء مسار صوت معالج");
    return { stream: new MediaStream([...source.getVideoTracks(), audio]), mode, context: ctx, dispose };
  } catch (e) { dispose(); throw e; }
  finally { if (timer !== undefined) clearTimeout(timer); }
}
