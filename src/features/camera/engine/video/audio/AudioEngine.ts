// Milestone 4 — Professional audio DSP engine.
// Wraps the raw audio track with an AudioContext graph:
//   source -> highpass -> noiseGate -> compressor(limiter) -> autoGain -> analyser -> destination
// The processed graph is monitored via getByteTimeDomainData for live meters,
// and its output can be captured as a MediaStreamTrack for recording via
// createMediaStreamDestination() if the recorder needs the post-DSP audio.

export type AudioEngineOptions = {
  highPassHz: number;         // 0 = off
  noiseGateDb: number;        // -80..0, threshold below which mic is muted
  limiterDb: number;          // -30..0, output ceiling
  autoGain: boolean;
  windReduction: boolean;
};

export type AudioMeterFrame = {
  rms: number;                // 0..1
  peak: number;               // 0..1
  peakHold: number;           // 0..1
  clip: boolean;
  channels: number;
};

export type MicInfo = {
  label: string;
  kind: "internal" | "external" | "bluetooth" | "unknown";
  deviceId: string | null;
  sampleRate: number | null;
  channels: number;
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private hp: BiquadFilterNode | null = null;
  private gate: DynamicsCompressorNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private gain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private peakHold = 0;
  private peakHoldT = 0;

  constructor(private opts: AudioEngineOptions) {}

  attach(stream: MediaStream) {
    this.detach();
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const tracks = stream.getAudioTracks();
    if (!tracks.length) return;

    const ctx = new AC();
    this.ctx = ctx;
    const source = ctx.createMediaStreamSource(new MediaStream(tracks));
    this.src = source;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = this.opts.highPassHz > 0 ? this.opts.highPassHz : (this.opts.windReduction ? 120 : 20);
    this.hp = hp;

    // Simple gate: strong ratio + fast attack when below threshold
    const gate = ctx.createDynamicsCompressor();
    gate.threshold.value = this.opts.noiseGateDb;
    gate.knee.value = 6;
    gate.ratio.value = 20;
    gate.attack.value = 0.003;
    gate.release.value = 0.15;
    this.gate = gate;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = this.opts.limiterDb;
    comp.knee.value = 0;
    comp.ratio.value = 20;
    comp.attack.value = 0.002;
    comp.release.value = 0.1;
    this.comp = comp;

    const gain = ctx.createGain();
    gain.gain.value = this.opts.autoGain ? 1.4 : 1;
    this.gain = gain;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.4;
    this.analyser = analyser;

    const dest = ctx.createMediaStreamDestination();
    this.dest = dest;

    source.connect(hp).connect(gate).connect(comp).connect(gain).connect(analyser).connect(dest);
  }

  detach() {
    try { this.src?.disconnect(); } catch { /* noop */ }
    try { this.ctx?.close(); } catch { /* noop */ }
    this.ctx = this.src = this.hp = this.gate = this.comp = this.gain = this.analyser = this.dest = null;
  }

  update(opts: Partial<AudioEngineOptions>) {
    this.opts = { ...this.opts, ...opts };
    if (this.hp) this.hp.frequency.value = this.opts.highPassHz > 0 ? this.opts.highPassHz : (this.opts.windReduction ? 120 : 20);
    if (this.gate) this.gate.threshold.value = this.opts.noiseGateDb;
    if (this.comp) this.comp.threshold.value = this.opts.limiterDb;
    if (this.gain) this.gain.gain.value = this.opts.autoGain ? 1.4 : 1;
  }

  meter(): AudioMeterFrame {
    if (!this.analyser) return { rms: 0, peak: 0, peakHold: 0, clip: false, channels: 0 };
    const buf = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(buf);
    let sum = 0; let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
    const rms = Math.min(1, Math.sqrt(sum / buf.length) * 2);
    const now = performance.now();
    if (peak >= this.peakHold || now - this.peakHoldT > 800) { this.peakHold = peak; this.peakHoldT = now; }
    return {
      rms, peak, peakHold: this.peakHold,
      clip: peak >= 0.98,
      channels: this.ctx?.destination.channelCount ?? 1,
    };
  }

  /** Post-DSP audio stream to feed the recorder if desired. */
  outputStream(): MediaStream | null { return this.dest?.stream ?? null; }
  latencyMs(): number { return (this.ctx?.baseLatency ?? 0) * 1000; }
}

export async function detectMic(stream: MediaStream | null): Promise<MicInfo> {
  const track = stream?.getAudioTracks()[0];
  if (!track) return { label: "لا يوجد", kind: "internal", deviceId: null, sampleRate: null, channels: 0 };
  const label = track.label ?? "";
  const lower = label.toLowerCase();
  const kind: MicInfo["kind"] =
    lower.includes("bluetooth") || lower.includes("airpods") || lower.includes("hands-free") ? "bluetooth" :
    lower.includes("usb") || lower.includes("external") || lower.includes("headset") ? "external" :
    "internal";
  const settings = track.getSettings() as MediaTrackSettings & { sampleRate?: number; channelCount?: number };
  return {
    label: label || "الميكروفون الداخلي",
    kind,
    deviceId: settings.deviceId ?? null,
    sampleRate: settings.sampleRate ?? null,
    channels: settings.channelCount ?? 1,
  };
}
