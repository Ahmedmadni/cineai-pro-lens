// Wave C1 — GPU-accelerated live filter renderer.
// Single-pass fragment shader driven by a FilterParams uniform block.
// Samples a <video> element as a texture and writes to a <canvas>.
// Falls back safely: constructor returns { ok: false } if WebGL2 is missing.
import type { FilterParams } from "./types";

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
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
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
uniform float u_splitEnabled;
uniform vec2  u_split;               // x: enabled, y: fraction 0..1 (>=frac → filtered)

vec3 rgb2hsv(vec3 c){
  vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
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
  vec3 acc = vec3(0.0);
  acc += texture(u_tex, uv).rgb * 0.4;
  acc += texture(u_tex, uv + vec2( px.x,  0.0)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2(-px.x,  0.0)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2( 0.0,  px.y)).rgb * 0.15;
  acc += texture(u_tex, uv + vec2( 0.0, -px.y)).rgb * 0.15;
  return acc;
}

void main() {
  vec3 orig = texture(u_tex, v_uv).rgb;
  vec3 c = orig;

  // Softness (cheap blur)
  if (u_softness > 0.001) {
    vec3 blur = sampleBlur(v_uv, 1.5 + u_softness * 3.0);
    c = mix(c, blur, u_softness);
  }

  // Temperature / tint
  c.r += u_temperature * 0.12;
  c.b -= u_temperature * 0.12;
  c.g += u_tint * 0.10;

  // Highlights / shadows (soft s-curve split)
  float L = luma(c);
  float hMask = smoothstep(0.5, 1.0, L);
  float sMask = 1.0 - smoothstep(0.0, 0.5, L);
  c += u_highlights * 0.35 * hMask;
  c += u_shadows    * 0.35 * sMask;

  // Contrast around 0.5
  c = (c - 0.5) * (1.0 + u_contrast) + 0.5;

  // Fade (lift blacks)
  c = mix(c, mix(vec3(0.08, 0.08, 0.09), c, 0.85), u_fade);

  // Hue shift
  if (abs(u_hue) > 0.001) {
    vec3 hsv = rgb2hsv(clamp(c, 0.0, 1.0));
    hsv.x = fract(hsv.x + u_hue / 6.2831853);
    c = hsv2rgb(hsv);
  }

  // Saturation + vibrance
  float Lc = luma(c);
  c = mix(vec3(Lc), c, 1.0 + u_saturation);
  {
    float mx = max(max(c.r, c.g), c.b);
    float mn = min(min(c.r, c.g), c.b);
    float sat = mx - mn;
    float vibAmt = u_vibrance * (1.0 - sat);
    c = mix(vec3(Lc), c, 1.0 + vibAmt);
  }

  // Split toning (shadows → warm/cool, highlights → other)
  if (max(max(length(u_splitShadow), length(u_splitHighlight)), 0.0) > 0.001) {
    float t = smoothstep(0.0, 1.0, Lc);
    vec3 tone = mix(u_splitShadow, u_splitHighlight, t);
    c = mix(c, c * (1.0 + tone * 0.6), u_splitBalance);
  }

  // Bloom / halation (single-tap threshold approx)
  if (u_bloom > 0.001 || u_halation > 0.001) {
    float b = max(0.0, Lc - 0.75);
    c += vec3(1.0, 0.95, 0.9) * b * u_bloom * 1.5;
    c += vec3(1.0, 0.35, 0.2) * b * u_halation * 1.8;
  }

  // Grain
  if (u_grain > 0.001) {
    float g = (hash(gl_FragCoord.xy + u_time) - 0.5) * u_grain * 0.35;
    c += g;
  }

  // Intensity blend
  vec3 outC = mix(orig, c, clamp(u_intensity, 0.0, 1.5));

  // Before/After split
  if (u_split.x > 0.5) {
    outC = v_uv.x >= u_split.y ? outC : orig;
    if (abs(v_uv.x - u_split.y) < (1.5 / u_res.x)) outC = vec3(1.0, 0.85, 0.35);
  }

  outColor = vec4(clamp(outC, 0.0, 1.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error("[FilterRenderer] shader error:", gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

export type RenderInputs = {
  params: FilterParams;
  mirror: boolean;
  split: { enabled: boolean; fraction: number };
};

export class WebGLFilterRenderer {
  readonly ok: boolean;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private tex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private startTime = performance.now();

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) { this.ok = false; return; }
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { this.ok = false; return; }
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.ok = false; return; }
    this.program = p;
    gl.useProgram(p);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const U = [
      "u_tex","u_res","u_time","u_intensity","u_temperature","u_tint",
      "u_contrast","u_highlights","u_shadows","u_saturation","u_vibrance",
      "u_fade","u_grain","u_bloom","u_halation","u_softness","u_hue",
      "u_splitShadow","u_splitHighlight","u_splitBalance","u_splitEnabled",
      "u_split","u_mirror",
    ];
    for (const k of U) this.uniforms[k] = gl.getUniformLocation(p, k);
    gl.uniform1i(this.uniforms.u_tex, 0);
    this.ok = true;
  }

  resize(w: number, h: number) {
    if (!this.gl) return;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  render(video: HTMLVideoElement, inputs: RenderInputs) {
    const gl = this.gl;
    if (!gl || !this.program || !video.videoWidth) return;
    this.resize(video.videoWidth, video.videoHeight);

    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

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

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  captureBitmap(): Promise<Blob | null> {
    return new Promise((res) => this.canvas.toBlob(res, "image/jpeg", 0.95));
  }

  dispose() {
    const gl = this.gl;
    if (!gl) return;
    if (this.tex) gl.deleteTexture(this.tex);
    if (this.program) gl.deleteProgram(this.program);
    this.gl = null;
  }
}
