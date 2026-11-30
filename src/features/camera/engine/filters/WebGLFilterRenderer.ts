// Wave C1/C2 — GPU-accelerated live filter + LUT renderer.
// Single-pass fragment shader driven by a FilterParams uniform block.
// C2 additions:
//   - sampler3D LUT stage (u_lut / u_lutEnabled / u_lutIntensity / u_lutBlend)
//   - Color-space output selector (sRGB / DisplayP3 gamma — future HDR)
//   - Exposed frame-time stats (last render ms) for the diagnostics monitor.
import type { FilterParams } from "./types";
import type { Lut, LutBlendMode } from "../lut/types";

const VERT = /* glsl */ `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
uniform float u_mirror;
void main() {
  v_uv = vec2((a_pos.x * 0.5 + 0.5), 1.0 - (a_pos.y * 0.5 + 0.5));
  if (u_mirror > 0.5) v_uv.x = 1.0 - v_uv.x;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform sampler3D u_lut;
uniform vec2  u_res;
uniform float u_time;
uniform float u_intensity;
uniform float u_temperature, u_tint;
uniform float u_contrast, u_highlights, u_shadows;
uniform float u_saturation, u_vibrance, u_fade;
uniform float u_grain, u_bloom, u_halation, u_softness;
uniform float u_hue;                 // radians
uniform vec3  u_splitShadow, u_splitHighlight;
uniform float u_splitBalance;
uniform vec2  u_split;               // x: enabled, y: fraction
uniform float u_lutEnabled;
uniform float u_lutIntensity;
uniform float u_lutSize;
uniform int   u_lutBlend;            // 0 normal 1 mul 2 screen 3 overlay 4 softlight
uniform int   u_colorSpace;          // 0 sRGB 1 DisplayP3 2 Rec709 (gamma tweak)

vec3 rgb2hsv(vec3 c){
  vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c){
  vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 sampleBlur(vec2 uv, float r){
  vec2 px = r / u_res;
  vec3 acc = texture(u_tex, uv).rgb * 0.4;
  acc += texture(u_tex, uv + vec2( px.x, 0.0)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2(-px.x, 0.0)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2( 0.0,  px.y)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2( 0.0, -px.y)).rgb * 0.15;
  return acc;
}

vec3 applyLut(vec3 c){
  // Trilinear sample of the 3D LUT texture. WebGL2 sampler3D handles it.
  float s = u_lutSize;
  vec3 coord = clamp(c, 0.0, 1.0) * ((s - 1.0) / s) + (0.5 / s);
  return texture(u_lut, coord).rgb;
}

vec3 blend(vec3 base, vec3 lut){
  if (u_lutBlend == 1) return base * lut;
  if (u_lutBlend == 2) return 1.0 - (1.0 - base) * (1.0 - lut);
  if (u_lutBlend == 3) return vec3(
    base.r < 0.5 ? 2.0*base.r*lut.r : 1.0 - 2.0*(1.0-base.r)*(1.0-lut.r),
    base.g < 0.5 ? 2.0*base.g*lut.g : 1.0 - 2.0*(1.0-base.g)*(1.0-lut.g),
    base.b < 0.5 ? 2.0*base.b*lut.b : 1.0 - 2.0*(1.0-base.b)*(1.0-lut.b)
  );
  if (u_lutBlend == 4) return (1.0 - 2.0*lut)*base*base + 2.0*lut*base;
  return lut; // normal
}

void main() {
  vec3 orig = texture(u_tex, v_uv).rgb;
  vec3 c = orig;

  if (u_softness > 0.001) c = mix(c, sampleBlur(v_uv, 1.5 + u_softness * 3.0), u_softness);

  c.r += u_temperature * 0.12;
  c.b -= u_temperature * 0.12;
  c.g += u_tint * 0.10;

  float L = luma(c);
  float hMask = smoothstep(0.5, 1.0, L);
  float sMask = 1.0 - smoothstep(0.0, 0.5, L);
  c += u_highlights * 0.35 * hMask;
  c += u_shadows    * 0.35 * sMask;

  c = (c - 0.5) * (1.0 + u_contrast) + 0.5;
  c = mix(c, mix(vec3(0.08, 0.08, 0.09), c, 0.85), u_fade);

  if (abs(u_hue) > 0.001) {
    vec3 hsv = rgb2hsv(clamp(c, 0.0, 1.0));
    hsv.x = fract(hsv.x + u_hue / 6.2831853);
    c = hsv2rgb(hsv);
  }

  float Lc = luma(c);
  c = mix(vec3(Lc), c, 1.0 + u_saturation);
  {
    float mx = max(max(c.r, c.g), c.b);
    float mn = min(min(c.r, c.g), c.b);
    float sat = mx - mn;
    float vibAmt = u_vibrance * (1.0 - sat);
    c = mix(vec3(Lc), c, 1.0 + vibAmt);
  }

  if (max(max(length(u_splitShadow), length(u_splitHighlight)), 0.0) > 0.001) {
    float t = smoothstep(0.0, 1.0, Lc);
    vec3 tone = mix(u_splitShadow, u_splitHighlight, t);
    c = mix(c, c * (1.0 + tone * 0.6), u_splitBalance);
  }

  if (u_bloom > 0.001 || u_halation > 0.001) {
    float b = max(0.0, Lc - 0.75);
    c += vec3(1.0, 0.95, 0.9) * b * u_bloom * 1.5;
    c += vec3(1.0, 0.35, 0.2) * b * u_halation * 1.8;
  }

  if (u_grain > 0.001) c += (hash(gl_FragCoord.xy + u_time) - 0.5) * u_grain * 0.35;

  vec3 outC = mix(orig, c, clamp(u_intensity, 0.0, 1.5));

  // LUT stage (Wave C2)
  if (u_lutEnabled > 0.5) {
    vec3 graded = applyLut(clamp(outC, 0.0, 1.0));
    graded = blend(outC, graded);
    outC = mix(outC, graded, clamp(u_lutIntensity, 0.0, 1.0));
  }

  // Color-space output curve (very light — display gamma stays sRGB path)
  if (u_colorSpace == 1) outC = pow(outC, vec3(1.0 / 2.2)) * 1.02;   // P3-ish
  else if (u_colorSpace == 2) outC = pow(outC, vec3(1.0 / 2.4));      // Rec.709

  // Before/After split
  if (u_split.x > 0.5) {
    outC = v_uv.x >= u_split.y ? outC : orig;
    if (abs(v_uv.x - u_split.y) < (1.5 / u_res.x)) outC = vec3(1.0, 0.85, 0.35);
  }

  outColor = vec4(clamp(outC, 0.0, 1.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error("[FilterRenderer] shader error:", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

const BLEND_MAP: Record<LutBlendMode, number> = {
  normal: 0, multiply: 1, screen: 2, overlay: 3, "soft-light": 4,
};

export type RenderInputs = {
  params: FilterParams;
  mirror: boolean;
  split: { enabled: boolean; fraction: number };
  lut: {
    enabled: boolean;
    lut: Lut | null;
    intensity: number;
    blend: LutBlendMode;
  } | null;
  colorSpace?: "sRGB" | "DisplayP3" | "Rec709";
};

export class WebGLFilterRenderer {
  readonly ok: boolean;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private tex: WebGLTexture | null = null;
  private lutTex: WebGLTexture | null = null;
  private uploadedLut: Lut | null = null;
  private maxTextureSize = 0;
  private maxCubeSize = 0;
  private frameValid = false;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private startTime = performance.now();
  /** Last render duration in ms — read by PerfMonitor. */
  lastFrameMs = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) { this.ok = false; return; }
    this.gl = gl;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.maxCubeSize = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE);

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      this.ok = false; this.dispose(); return;
    }
    const p = gl.createProgram();
    if (!p) { gl.deleteShader(vs); gl.deleteShader(fs); this.ok = false; this.dispose(); return; }
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); this.ok = false; this.dispose(); return; }
    this.program = p;
    gl.useProgram(p);

    this.buffer = gl.createBuffer();
    if (!this.buffer) { this.ok = false; this.dispose(); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.tex = gl.createTexture();
    if (!this.tex) { this.ok = false; this.dispose(); return; }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Placeholder identity 3D LUT so sampler3D is always bound.
    this.lutTex = gl.createTexture();
    if (!this.lutTex) { this.ok = false; this.dispose(); return; }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.uploadIdentityLut(2);

    const U = [
      "u_tex","u_lut","u_res","u_time","u_intensity","u_temperature","u_tint",
      "u_contrast","u_highlights","u_shadows","u_saturation","u_vibrance",
      "u_fade","u_grain","u_bloom","u_halation","u_softness","u_hue",
      "u_splitShadow","u_splitHighlight","u_splitBalance",
      "u_split","u_mirror",
      "u_lutEnabled","u_lutIntensity","u_lutSize","u_lutBlend","u_colorSpace",
    ];
    for (const k of U) this.uniforms[k] = gl.getUniformLocation(p, k);
    gl.uniform1i(this.uniforms.u_tex, 0);
    gl.uniform1i(this.uniforms.u_lut, 1);
    this.ok = gl.getError() === gl.NO_ERROR && !gl.isContextLost();
    if (!this.ok) this.dispose();
  }

  private uploadIdentityLut(size: number) {
    const gl = this.gl; if (!gl || !this.lutTex) return;
    const data = new Uint8Array(size * size * size * 3);
    let p = 0;
    for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
      data[p++] = Math.round((r / (size - 1)) * 255);
      data[p++] = Math.round((g / (size - 1)) * 255);
      data[p++] = Math.round((b / (size - 1)) * 255);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, size, size, size, 0, gl.RGB, gl.UNSIGNED_BYTE, data);
  }

  private uploadLut(lut: Lut) {
    const gl = this.gl; if (!gl || !this.lutTex) return;
    if (this.uploadedLut === lut) return;
    if (!Number.isInteger(lut.size) || lut.size < 2 || lut.size > this.maxCubeSize || lut.data.length !== lut.size ** 3 * 3)
      throw new Error("LUT grid unsupported by GPU");
    const bytes = new Uint8Array(lut.data.length);
    for (let i = 0; i < lut.data.length; i++) {
      if (!Number.isFinite(lut.data[i])) throw new Error("Invalid LUT sample");
      bytes[i] = Math.max(0, Math.min(255, Math.round(lut.data[i] * 255)));
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, lut.size, lut.size, lut.size, 0, gl.RGB, gl.UNSIGNED_BYTE, bytes);
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error("LUT texture upload failed");
    this.uploadedLut = lut;
  }

  resize(w: number, h: number) {
    if (!this.gl) return;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  render(video: HTMLVideoElement, inputs: RenderInputs) {
    if (video.readyState < 2) {
      this.frameValid = false;
      throw new Error("GPU frame unavailable");
    }
    this.renderSource(video, video.videoWidth, video.videoHeight, inputs);
  }

  renderStill(source: HTMLCanvasElement, inputs: RenderInputs) {
    this.renderSource(source, source.width, source.height, inputs);
  }

  private renderSource(source: HTMLVideoElement | HTMLCanvasElement, width: number, height: number, inputs: RenderInputs) {
    const gl = this.gl;
    this.frameValid = false;
    if (!gl || !this.program || gl.isContextLost() || width <= 0 || height <= 0)
      throw new Error("GPU frame unavailable");
    if (width > this.maxTextureSize || height > this.maxTextureSize)
      throw new Error("Frame exceeds GPU texture limit");
    const t0 = performance.now();
    this.resize(width, height);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    const lutActive = !!(inputs.lut?.enabled && inputs.lut.lut);
    if (lutActive && inputs.lut!.lut) this.uploadLut(inputs.lut!.lut!);

    const p = inputs.params;
    const u = this.uniforms;
    gl.uniform2f(u.u_res, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.u_time, (performance.now() - this.startTime) / 1000);
    gl.uniform1f(u.u_intensity, p.intensity);
    gl.uniform1f(u.u_temperature, p.temperature);
    gl.uniform1f(u.u_tint, p.tint);
    gl.uniform1f(u.u_contrast, p.contrast);
    gl.uniform1f(u.u_highlights, p.highlights);
    gl.uniform1f(u.u_shadows, p.shadows);
    gl.uniform1f(u.u_saturation, p.saturation);
    gl.uniform1f(u.u_vibrance, p.vibrance);
    gl.uniform1f(u.u_fade, p.fade);
    gl.uniform1f(u.u_grain, p.grain);
    gl.uniform1f(u.u_bloom, p.bloom);
    gl.uniform1f(u.u_halation, p.halation);
    gl.uniform1f(u.u_softness, p.softness);
    gl.uniform1f(u.u_hue, (p.hueShift * Math.PI) / 180);
    gl.uniform3f(u.u_splitShadow, ...p.splitShadow);
    gl.uniform3f(u.u_splitHighlight, ...p.splitHighlight);
    gl.uniform1f(u.u_splitBalance, p.splitBalance);
    gl.uniform2f(u.u_split, inputs.split.enabled ? 1 : 0, inputs.split.fraction);
    gl.uniform1f(u.u_mirror, inputs.mirror ? 1 : 0);
    gl.uniform1f(u.u_lutEnabled, lutActive ? 1 : 0);
    gl.uniform1f(u.u_lutIntensity, inputs.lut?.intensity ?? 1);
    gl.uniform1f(u.u_lutSize, inputs.lut?.lut?.size ?? 2);
    gl.uniform1i(u.u_lutBlend, BLEND_MAP[inputs.lut?.blend ?? "normal"]);
    gl.uniform1i(u.u_colorSpace, inputs.colorSpace === "DisplayP3" ? 1 : inputs.colorSpace === "Rec709" ? 2 : 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error("GPU rendering failed");
    this.frameValid = true;
    this.lastFrameMs = performance.now() - t0;
  }

  captureBitmap(): Promise<Blob | null> {
    if (!this.frameValid || !this.gl || this.gl.isContextLost()) return Promise.resolve(null);
    return new Promise((res, reject) => {
      try { this.canvas.toBlob(res, "image/jpeg", 0.95); } catch (e) { reject(e); }
    });
  }

  dispose() {
    this.frameValid = false;
    this.uploadedLut = null;
    const gl = this.gl;
    if (!gl) return;
    if (this.tex) gl.deleteTexture(this.tex);
    if (this.lutTex) gl.deleteTexture(this.lutTex);
    if (this.program) gl.deleteProgram(this.program);
    if (this.buffer) gl.deleteBuffer(this.buffer);
    this.tex = null;
    this.lutTex = null;
    this.program = null;
    this.buffer = null;
    this.gl = null;
  }
}
