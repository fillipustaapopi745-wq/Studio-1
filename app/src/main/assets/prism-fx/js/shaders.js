/* ─────────────────────────────────────────────────────────────
   PRISM FX — shader library
   Every effect is a GLSL ES 1.00 body that defines
       vec3 effect(vec2 uv)
   The body is compiled between LIB (helpers/uniforms) and
   MAIN_TAIL (color grade, grain, vignette,output). Effects are
   inspired by what's currently trending across TikTok/Reels and
   professional suites (glitch, VHS, CRT, duotone, chromatic
   aberration, teal & orange, bloom, light leaks…).
   ───────────────────────────────────────────────────────────── */

export const VERT = /* glsl */`
attribute vec2 aPos;
varying vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const LIB = /* glsl */`
precision highp float;
varying vec2 vUV;

uniform sampler2D uTex;
uniform vec2  uRes;        // canvas resolution in px
uniform float uTime;       // seconds
uniform float uIntensity;  // 0..1
uniform float uGrain;      // 0..1
uniform float uVignette;   // 0..1
uniform float uBright;     // -1..1
uniform float uContrast;   // -1..1
uniform float uSaturate;   // 0..2
uniform float uSpeed;      // 0..1 (animation speed multiplier)

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 samp(vec2 uv) { return texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb; }

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

// hue wheel (0..1) -> rgb, great for stage lights
vec3 h2r(float h) {
  return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

// 3-octave fractal noise
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = p * 2.03 + 11.17; a *= 0.5; }
  return v;
}

// distance from point to segment (lasers, lightning bolts)
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}

// screen blend (light overlays)
vec3 blendScreen(vec3 a, vec3 b) {
  return 1.0 - (1.0 - a) * (1.0 - b);
}

// chroma-keying (used by the Roto Key studio effect)
uniform vec3  uKeyColor;   // key color (green screen etc.)
uniform float uKeyTol;     // tolerance
uniform float uKeySoft;    // edge softness
uniform float uKeyBg;      // 0 dim, 1 blur, 2 solid, 3 mask
uniform vec3  uKeyBgColor; // solid bg color
`;

export const MAIN_TAIL = /* glsl */`
void main() {
  vec2 uv = vUV;
  vec3 c = effect(uv);

  // color grade
  c = clamp(c + uBright, 0.0, 1.0);
  c = clamp((c - 0.5) * (1.0 + uContrast) + 0.5, 0.0, 1.0);
  float l = luma(c);
  c = clamp(mix(vec3(l), c, uSaturate), 0.0, 1.0);

  // animated film grain
  float g = hash(uv * uRes + vec2(mod(uTime * 61.0, 891.0), mod(uTime * 83.0, 537.0)));
  c += (g - 0.5) * uGrain * 0.24;

  // vignette
  float d = distance(uv * vec2(1.15, 1.0), vec2(0.575, 0.5));
  c *= mix(1.0, smoothstep(0.98, 0.30, d), uVignette);

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/* ────────────────────────── effects ───────────────────────── */

export const FX = [
  {
    id: 'timewarp', cat: 'TikTok Trending',
    name: 'Time Warp Scan', blurb: 'TikTok viral #1: blue laser scan line freezing temporal slices.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float speed = 0.25 + uSpeed * 0.5;
  float scanLine = mod(uTime * speed, 1.0);
  float dist = abs(uv.y - scanLine);
  vec3 lineCol = vec3(0.0, 0.75, 1.0) * smoothstep(0.015, 0.0, dist) * 2.5;
  vec2 sampleUV = uv;
  if (uv.y < scanLine) {
    sampleUV.y = floor(uv.y * 120.0) / 120.0;
    sampleUV.x += sin(sampleUV.y * 25.0 + scanLine * 6.28) * 0.012 * uIntensity;
  }
  vec3 col = samp(sampleUV);
  return col + lineCol * uIntensity;
}
`},

  {
    id: 'boldglamour', cat: 'TikTok Trending',
    name: 'Bold Glamour', blurb: 'TikTok viral studio beauty filter with skin smoothing and eye catchlight.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 base = samp(uv);
  vec2 d = 2.5 / uRes;
  vec3 blur = (
    samp(uv + vec2(-d.x, 0.0)) + samp(uv + vec2(d.x, 0.0)) +
    samp(uv + vec2(0.0, -d.y)) + samp(uv + vec2(0.0, d.y)) +
    samp(uv + vec2(-d.x, -d.y)) + samp(uv + vec2(d.x, d.y))
  ) / 6.0;
  float diff = length(base - blur);
  float smoothMask = smoothstep(0.28, 0.02, diff) * uIntensity;
  vec3 skin = mix(base, blur, smoothMask * 0.7);
  skin += vec3(0.05, 0.02, -0.01) * uIntensity;
  float lum = luma(skin);
  vec3 highlight = vec3(pow(max(lum, 0.001), 3.2)) * vec3(1.1, 1.05, 1.2) * 0.35 * uIntensity;
  return clamp(skin + highlight, 0.0, 1.0);
}
`},

  {
    id: 'aianime', cat: 'TikTok Trending',
    name: 'AI Anime Cel-Shade', blurb: 'Shonen anime contour ink lines with quantized cel-shaded color palette.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec2 d = 1.5 / uRes;
  vec3 gx = samp(uv + vec2(d.x, 0.0)) - samp(uv - vec2(d.x, 0.0));
  vec3 gy = samp(uv + vec2(0.0, d.y)) - samp(uv - vec2(0.0, d.y));
  float edge = length(gx) + length(gy);
  float ink = smoothstep(0.12, 0.28, edge * 2.2 * uIntensity);
  vec3 cel = floor(c * 5.0 + 0.5) / 5.0;
  cel = mix(cel, cel * vec3(1.15, 1.08, 1.25), 0.6);
  return mix(cel, vec3(0.05, 0.05, 0.1), ink);
}
`},

  {
    id: 'kirakira', cat: 'TikTok Trending',
    name: 'Bling Sparkle KiraKira', blurb: 'TikTok viral starburst glitter flares on specular highlights.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float threshold = 0.72 - (1.0 - uIntensity) * 0.2;
  vec3 sparkle = vec3(0.0);
  if (lum > threshold) {
    vec2 p = fract(uv * vec2(28.0, 18.0) + vec2(sin(uTime * 2.0), cos(uTime * 1.7)) * 0.1) - 0.5;
    float d1 = abs(p.x) * 8.0 + abs(p.y);
    float d2 = abs(p.y) * 8.0 + abs(p.x);
    float star = smoothstep(0.25, 0.0, min(d1, d2)) * (lum - threshold) * 4.0;
    float rot = uTime * (0.5 + uSpeed);
    vec3 starCol = vec3(0.5 + 0.5 * sin(rot), 0.5 + 0.5 * sin(rot + 2.09), 0.5 + 0.5 * sin(rot + 4.18));
    sparkle = star * starCol * 1.5 * uIntensity;
  }
  return clamp(c + sparkle, 0.0, 1.0);
}
`},

  {
    id: 'camcorder90s', cat: 'TikTok Trending',
    name: '90s DVCAM Tape', blurb: 'Vintage camcorder tracking jitter, scanlines, and retro video tube grading.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.8 + uSpeed * 0.4);
  float jitter = (hash(vec2(floor(uv.y * 220.0), floor(t * 12.0))) - 0.5) * 0.008 * uIntensity;
  vec2 juv = vec2(uv.x + jitter, uv.y);
  vec3 c;
  c.r = samp(juv + vec2(0.0035 * uIntensity, 0.0)).r;
  c.g = samp(juv).g;
  c.b = samp(juv - vec2(0.0035 * uIntensity, 0.0)).b;
  float scanline = sin(uv.y * uRes.y * 1.2) * 0.08 * uIntensity;
  c -= scanline;
  c = mix(c, vec3(c.r * 0.95, c.g * 1.05, c.b * 0.9), 0.3 * uIntensity);
  return clamp(c, 0.0, 1.0);
}
`},

  {
    id: 'super8film', cat: 'TikTok Trending',
    name: 'Super 8 Kodak Portra', blurb: 'Organic 8mm film gate weave, warm Kodak tones, dust and edge light leak burns.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.6 + uSpeed * 0.5);
  vec2 weave = vec2(vnoise(vec2(t * 18.0, 1.0)), vnoise(vec2(t * 18.0, 25.0))) - 0.5;
  vec2 wuv = uv + weave * 0.004 * uIntensity;
  vec3 c = samp(wuv);
  c.r = pow(max(c.r, 0.001), 0.88) * 1.12;
  c.g = pow(max(c.g, 0.001), 0.94) * 1.02;
  c.b = pow(max(c.b, 0.001), 1.12) * 0.88;
  float leakX = smoothstep(0.0, 0.45, wuv.x + sin(t * 1.5) * 0.2);
  float leakPulse = sin(t * 2.3) * 0.5 + 0.5;
  vec3 lightLeak = vec3(1.2, 0.55, 0.15) * (1.0 - leakX) * leakPulse * 0.6 * uIntensity;
  float dust = step(0.994, hash(wuv * 80.0 + floor(t * 24.0)));
  return clamp(c + lightLeak - vec3(dust * 0.4 * uIntensity), 0.0, 1.0);
}
`},

  {
    id: 'cyberpunk', cat: 'TikTok Trending',
    name: 'Cyberpunk Neon', blurb: 'Neon cyan & magenta duotone split with luminous edge emissions.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 cyan = vec3(0.0, 0.95, 1.0);
  vec3 magenta = vec3(1.0, 0.05, 0.65);
  vec3 duotone = mix(cyan * 0.8, magenta, smoothstep(0.2, 0.85, lum));
  vec3 styled = mix(c, duotone, 0.65 * uIntensity);
  vec2 d = 2.0 / uRes;
  vec3 edge = abs(samp(uv + d) - samp(uv - d));
  float edgeLum = dot(edge, vec3(0.333));
  styled += magenta * smoothstep(0.08, 0.35, edgeLum) * 1.8 * uIntensity;
  return clamp(styled, 0.0, 1.0);
}
`},

  {
    id: 'fisheye', cat: 'TikTok Trending',
    name: 'Y2K Fisheye Skater', blurb: 'Spherical barrel lens distortion with chromatic aberration and round vignette.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec2 p = uv - 0.5;
  float r = length(p);
  float strength = 1.2 * uIntensity;
  float f = 1.0 + r * r * strength;
  vec2 fuv = 0.5 + p * f;
  if (fuv.x < 0.0 || fuv.x > 1.0 || fuv.y < 0.0 || fuv.y > 1.0) {
    return vec3(0.02, 0.02, 0.03);
  }
  float ca = r * 0.015 * uIntensity;
  vec3 c;
  c.r = samp(0.5 + p * (f + ca)).r;
  c.g = samp(fuv).g;
  c.b = samp(0.5 + p * (f - ca)).b;
  c *= smoothstep(0.72, 0.45, r);
  return c;
}
`},

  {
    id: 'softpastelhaze', cat: 'TikTok Trending',
    name: 'Baby Pink Pastel Haze', blurb: 'Dreamy soft focus lens diffusion with pastel blush highlights.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec2 d = 4.0 / uRes;
  vec3 bloom = (samp(uv + vec2(-d.x, 0.0)) + samp(uv + vec2(d.x, 0.0)) +
                samp(uv + vec2(0.0, -d.y)) + samp(uv + vec2(0.0, d.y))) * 0.25;
  vec3 blended = mix(c, max(c, bloom), 0.6 * uIntensity);
  vec3 pastel = vec3(blended.r * 1.1 + 0.06, blended.g * 0.95 + 0.03, blended.b * 1.15 + 0.08);
  return clamp(mix(blended, pastel, 0.5 * uIntensity), 0.0, 1.0);
}
`},

  {
    id: 'velocityzoom', cat: 'TikTok Trending',
    name: 'Velocity Bass Drop', blurb: 'Hyper-dynamic punch zoom pulse with directional radial motion blur.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (1.2 + uSpeed * 0.8);
  float beat = pow(max(abs(sin(t * 3.14159)), 0.001), 6.0) * uIntensity;
  float zoom = 1.0 + beat * 0.35;
  vec2 zuv = 0.5 + (uv - 0.5) / zoom;
  vec3 sum = vec3(0.0);
  vec2 dir = (0.5 - zuv) * beat * 0.04;
  for (int i = 0; i < 4; i++) {
    sum += samp(zuv + dir * float(i));
  }
  return sum * 0.25;
}
`},

  {
    id: 'original', cat: 'Trending now',
    name: 'Original', blurb: 'Clean source — grade, grain and vignette only.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  return samp(uv);
}
`},

  {
    id: 'prism', cat: 'Trending now',
    name: 'Prism Shift', blurb: 'Radial chromatic aberration — the RGB fringe look all over Reels.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec2 dir = uv - 0.5;
  float amt = uIntensity * 0.022;
  vec3 c;
  c.r = samp(uv + dir * amt).r;
  c.g = samp(uv).g;
  c.b = samp(uv - dir * amt).b;
  return c;
}
`},

  {
    id: 'glitch', cat: 'Trending now',
    name: 'Signal Lost', blurb: 'Digital glitch bursts — row slices, block displacement, RGB split.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.7 + uSpeed);
  float tick = floor(t * 9.0);
  float burst = step(1.0 - 0.22 * uIntensity, hash(vec2(tick, 7.13)));

  float row = floor(uv.y * 40.0);
  float sh = (hash(vec2(row, tick)) - 0.5) * 0.10 * burst * uIntensity;
  uv.x = fract(uv.x + sh);

  vec2 cell = floor(uv * vec2(14.0, 9.0));
  float b = hash(cell + tick * 0.37);
  if (b > 0.965 - 0.10 * uIntensity * burst) {
    uv = fract(uv + (vec2(b, hash(cell.yx + tick)) - 0.5) * 0.35);
  }

  float ca = uIntensity * (0.002 + burst * 0.007);
  vec3 c;
  c.r = samp(uv + vec2(ca, 0.0)).r;
  c.g = samp(uv).g;
  c.b = samp(uv - vec2(ca, 0.0)).b;
  c += (hash(uv * uRes + tick) - 0.5) * 0.12 * burst * uIntensity;

  float bar = fract(uv.y - t * 0.03);
  c *= 1.0 + smoothstep(0.02, 0.0, abs(bar - 0.5)) * 0.18 * uIntensity;
  return c;
}
`},

  {
    id: 'vapor', cat: 'Trending now',
    name: 'Vaporwave', blurb: 'Violet-to-pink gradient map, neon highlights and moving scanlines.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  vec3 grad = mix(vec3(0.12, 0.04, 0.32), vec3(0.95, 0.25, 0.75), smoothstep(0.05, 0.55, l));
  grad = mix(grad, vec3(0.25, 0.85, 0.95), smoothstep(0.6, 0.95, l) * 0.7);
  c = mix(c, grad, uIntensity * 0.8);
  c += vec3(0.95, 0.4, 0.85) * pow(max(l, 0.001), 3.0) * 0.35 * uIntensity;
  c *= 1.0 - uIntensity * 0.10 * (0.5 + 0.5 * sin(uv.y * uRes.y * 1.25 + uTime * (2.0 + 4.0 * uSpeed)));
  return c;
}
`},

  {
    id: 'punch', cat: 'Trending now',
    name: 'Punch Zoom', blurb: 'Rhythmic velocity zoom with a chromatic snap — made for beat drops.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.5 + uSpeed);
  float pulse = pow(max(0.5 + 0.5 * sin(t * 6.28318 * 0.45), 0.001), 4.0);
  float z = 1.0 + uIntensity * 0.22 * pulse;
  vec2 zuv = 0.5 + (uv - 0.5) / z;
  float ca = uIntensity * pulse * 0.007;
  vec3 c;
  c.r = samp(zuv + vec2(ca, 0.0)).r;
  c.g = samp(zuv).g;
  c.b = samp(zuv - vec2(ca, 0.0)).b;
  return c;
}
`},

  {
    id: 'mirage', cat: 'Trending now',
    name: 'Mirage', blurb: 'Mirrored split screen that slowly breathes — the clone effect, simplified.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float mid = 0.5 + 0.16 * sin(uTime * 0.9 * (0.3 + uSpeed)) * uIntensity;
  vec2 m = uv;
  if (uv.x < mid) m.x = mid + (mid - uv.x);
  return samp(m);
}
`},

  {
    id: 'kaleido', cat: 'Trending now',
    name: 'Kaleidoscope', blurb: 'Eight-way mirrored rotation — hypnotic TikTok favourite.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= uRes.x / uRes.y;
  float r = length(p);
  float a = atan(p.y, p.x) + uTime * 0.25 * (0.2 + uSpeed);
  float seg = 6.28318 / 8.0;
  a = abs(mod(a, seg) - seg * 0.5);
  vec2 kuv = 0.5 + vec2(cos(a), sin(a)) * r * (1.3 - 0.45 * uIntensity);
  return samp(kuv);
}
`},

  {
    id: 'blockbuster', cat: 'Cinematic',
    name: 'Blockbuster', blurb: 'Teal shadows, warm skin tones, S-curve contrast and letterbox bars.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  vec3 tinted = c * mix(vec3(0.85, 1.02, 1.10), vec3(1.10, 0.98, 0.85), smoothstep(0.0, 1.0, l));
  c = mix(c, tinted, 0.6 * uIntensity);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.5 * uIntensity);
  c *= 1.0 + 0.05 * uIntensity;
  float bar = 0.075 * uIntensity;
  if (uv.y < bar || uv.y > 1.0 - bar) c = vec3(0.0);
  return c;
}
`},

  {
    id: 'noir', cat: 'Cinematic',
    name: 'Noir', blurb: 'High-contrast silver-screen monochrome with gentle projector flicker.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  l = smoothstep(0.02, 0.94, pow(max(l, 0.001), 1.0 + 0.7 * uIntensity));
  float flick = 1.0 + 0.06 * uIntensity * (hash(vec2(floor(uTime * 24.0), 3.1)) - 0.5);
  vec3 m = vec3(l * flick);
  return mix(c, m, uIntensity);
}
`},

  {
    id: 'ethereal', cat: 'Cinematic',
    name: 'Ethereal', blurb: 'Soft-focus diffusion and halation glow — the dreamy wedding-film look.',
    body: /* glsl */`
vec3 blur9(vec2 uv, vec2 o) {
  vec3 s = samp(uv) * 0.2;
  s += samp(uv + vec2( o.x,  0.0)) * 0.1;
  s += samp(uv + vec2(-o.x,  0.0)) * 0.1;
  s += samp(uv + vec2( 0.0,  o.y)) * 0.1;
  s += samp(uv + vec2( 0.0, -o.y)) * 0.1;
  s += samp(uv + vec2( o.x,  o.y)) * 0.1;
  s += samp(uv + vec2(-o.x,  o.y)) * 0.1;
  s += samp(uv + vec2( o.x, -o.y)) * 0.1;
  s += samp(uv + vec2(-o.x, -o.y)) * 0.1;
  return s;
}
vec3 effect(vec2 uv) {
  vec2 o = (1.0 + 2.5 * uIntensity) / uRes;
  vec3 b = blur9(uv, o);
  vec3 c = samp(uv);
  vec3 soft = mix(c, b, 0.5 * uIntensity);
  soft += max(b - 0.4, 0.0) * 1.35 * uIntensity;
  soft = soft * vec3(1.03, 1.0, 0.97) + vec3(0.012, 0.008, 0.010) * uIntensity;
  return soft;
}
`},

  {
    id: 'goldenhour', cat: 'Cinematic',
    name: 'Golden Hour', blurb: 'Drifting warm light-leaks — instant sunset on any footage.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec2 aR = vec2(uRes.x / uRes.y, 1.0);
  vec2 lp = vec2(0.82 + 0.12 * sin(uTime * (0.3 + uSpeed * 0.6)),
                 0.78 + 0.08 * cos(uTime * 0.5 * (0.3 + uSpeed)));
  float lk = smoothstep(0.9, 0.0, distance(uv * aR, lp * aR));
  c += vec3(1.0, 0.5, 0.14) * lk * 0.55 * uIntensity;
  float lk2 = smoothstep(0.7, 0.0, distance(uv * aR, vec2(0.1, 0.05) * aR));
  c += vec3(1.0, 0.75, 0.3) * lk2 * 0.22 * uIntensity;
  c = mix(c, c * vec3(1.07, 0.98, 0.86) + vec3(0.02, 0.012, 0.0), uIntensity * 0.65);
  return c;
}
`},

  {
    id: 'vhs', cat: 'Retro & analog',
    name: 'VHS 87', blurb: 'Tracking wobble, chroma bleed, scanlines — taped-over nostalgia.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.6 + uSpeed);
  float wob = (vnoise(vec2(uv.y * 18.0, t * 2.5)) - 0.5) * 0.007 * uIntensity;
  float row = floor(uv.y * 24.0);
  float tearOn = step(0.975 - 0.05 * uIntensity, hash(vec2(row, floor(t * 8.0))));
  wob += tearOn * (hash(vec2(row, 1.0)) - 0.5) * 0.06 * uIntensity;
  uv.x = fract(uv.x + wob);

  float ca = 0.0022 + 0.004 * uIntensity;
  vec3 c;
  c.r = samp(uv + vec2(ca, 0.0)).r;
  c.g = samp(uv).g;
  c.b = samp(uv - vec2(ca, 0.0)).b;

  float band = fract(uv.y + t * 0.05);
  float track = smoothstep(0.06, 0.0, abs(band - 0.12));
  c = mix(c, vec3(luma(c)) * 1.25, track * 0.3 * uIntensity);

  c = mix(vec3(luma(c)), c, 1.0 - 0.2 * uIntensity) * vec3(1.02, 0.98, 0.94);
  c *= 1.0 - uIntensity * 0.16 * (0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159));
  return c;
}
`},

  {
    id: 'crt', cat: 'Retro & analog',
    name: 'Arcade CRT', blurb: 'Curved glass, aperture grille and scanlines — 90s display emulation.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec2 cc = uv - 0.5;
  float r2 = dot(cc, cc);
  vec2 cuv = 0.5 + cc * (1.0 + r2 * 0.28 * uIntensity);
  if (cuv.x < 0.0 || cuv.x > 1.0 || cuv.y < 0.0 || cuv.y > 1.0) return vec3(0.0);
  vec3 c = samp(cuv);
  float g = 0.75 + 0.25 * sin(cuv.x * uRes.x * 3.14159);
  c *= 1.0 - uIntensity * 0.22 * (1.0 - g);
  c *= 1.0 - uIntensity * 0.14 * (0.5 + 0.5 * sin(cuv.y * uRes.y * 3.14159 * 2.0));
  float ed = smoothstep(1.0, 0.55, r2 * 2.2);
  c *= mix(1.0, ed, uIntensity * 0.8);
  return c;
}
`},

  {
    id: 'pixel', cat: 'Retro & analog',
    name: '8-Bit', blurb: 'Pixel-mosaic and palette crush — classic video-game aesthetic.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float across = mix(160.0, 22.0, uIntensity);
  vec2 grid = vec2(across, max(2.0, floor(across * uRes.y / uRes.x)));
  vec2 guv = (floor(uv * grid) + 0.5) / grid;
  vec3 c = samp(guv);
  float levels = mix(64.0, 5.0, uIntensity);
  return floor(c * levels) / levels;
}
`},

  {
    id: 'thermal', cat: 'Artistic',
    name: 'Heat Vision', blurb: 'Infrared gradient map from deep violet to white-hot.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float t = luma(c);
  vec3 g = vec3(0.05, 0.02, 0.15);
  g = mix(g, vec3(0.55, 0.10, 0.85), smoothstep(0.0, 0.35, t));
  g = mix(g, vec3(1.00, 0.20, 0.25), smoothstep(0.35, 0.60, t));
  g = mix(g, vec3(1.00, 0.85, 0.20), smoothstep(0.60, 0.85, t));
  g = mix(g, vec3(1.0),                smoothstep(0.85, 1.00, t));
  return mix(c, g, uIntensity);
}
`},

  {
    id: 'blueprint', cat: 'Artistic',
    name: 'Blueprint', blurb: 'Sobel edge-detection on deep navy — cyber wireframe style.',
    body: /* glsl */`
float edgeAmt(vec2 uv) {
  vec2 e = 1.5 / uRes;
  float tl = luma(samp(uv + vec2(-e.x, -e.y)));
  float tc = luma(samp(uv + vec2( 0.0, -e.y)));
  float tr = luma(samp(uv + vec2( e.x, -e.y)));
  float ml = luma(samp(uv + vec2(-e.x,  0.0)));
  float mr = luma(samp(uv + vec2( e.x,  0.0)));
  float bl = luma(samp(uv + vec2(-e.x,  e.y)));
  float bc = luma(samp(uv + vec2( 0.0,  e.y)));
  float br = luma(samp(uv + vec2( e.x,  e.y)));
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  return sqrt(gx * gx + gy * gy);
}
vec3 effect(vec2 uv) {
  float ee = edgeAmt(uv);
  vec3 base = vec3(0.015, 0.05, 0.10);
  vec3 lines = vec3(0.35, 0.85, 1.0) * smoothstep(0.06, 0.5, ee);
  vec3 c = base + lines * 1.4 + samp(uv) * 0.25;
  return mix(samp(uv), c, uIntensity);
}
`},

  {
    id: 'poptone', cat: 'Artistic',
    name: 'Pop Tone', blurb: 'Posterized duotone — cyber-yellow on midnight navy.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  float pl = floor(l * 4.0 + 0.5) / 4.0;
  l = mix(l, pl, uIntensity * 0.85);
  vec3 d = mix(vec3(0.03, 0.06, 0.20), vec3(1.0, 0.85, 0.10), smoothstep(0.05, 0.95, l));
  return mix(c, d, uIntensity);
}
`},

  {
    id: 'chromashift', cat: 'Artistic',
    name: 'Chroma Shift', blurb: 'Slowly rotating hue wheel — aurora-like color waves.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec3 h = rgb2hsv(c);
  h.x = fract(h.x + uTime * (0.02 + 0.09 * uSpeed) + 0.30 * uIntensity);
  vec3 shifted = hsv2rgb(h);
  return mix(c, shifted, uIntensity);
}
`},
  /* ───────────── Light & stage ───────────── */

  {
    id: 'disco', cat: 'Light & stage',
    name: 'Disco Fever', blurb: 'Rotating stage beams, sweeping color washes and glitter dust — full party mode.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime * (0.4 + uSpeed);
  vec3 lights = vec3(0.0);

  // moving head beams from the ceiling
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 src = vec2(asp * (0.2 + 0.3 * fi), 1.18);
    float ang = atan(p.x - src.x, p.y - src.y);
    float sweep = sin(t * (0.9 + 0.35 * fi) + fi * 2.1) * 0.75;
    float beam = smoothstep(0.10, 0.0, abs(ang - sweep)) * (1.12 - uv.y);
    lights += h2r(fract(t * 0.12 + fi * 0.33)) * beam * 0.55;
  }
  // color wash spots sweeping the floor
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 sp = vec2(asp * (0.5 + 0.42 * sin(t * (0.55 + 0.3 * fi) + fi * 2.0)),
                   0.55 + 0.4 * cos(t * (0.45 + 0.2 * fi) + fi * 3.1));
    float d = distance(p, sp);
    lights += h2r(fract(t * 0.10 + fi * 0.37 + 0.5)) * smoothstep(0.38, 0.0, d) * 0.38;
  }
  // glitter dust
  float tw = hash(floor(uv * uRes / 6.0) + vec2(floor(t * 8.0)));
  lights += vec3(1.0) * step(0.996, tw) * 0.55;

  float scene = luma(c);
  c *= 1.0 - 0.38 * uIntensity; // dim the room
  c += lights * (0.35 + 1.55 * uIntensity) * (0.3 + 0.7 * scene + 0.15);
  return c;
}
`},

  {
    id: 'laser', cat: 'Light & stage',
    name: 'Laser Show', blurb: 'Razor-sharp concert lasers sweeping in from the rig.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime * (0.4 + uSpeed);
  vec3 beams = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float side = mod(fi, 2.0);
    vec2 src = vec2(asp * (0.04 + 0.92 * side), 1.22);
    vec2 dst = vec2(asp * (0.5 + 0.46 * sin(t * (0.7 + 0.24 * fi) + fi * 2.3)), -0.18);
    float d = sdSeg(p, src, dst);
    vec3 col = h2r(fract(fi * 0.2 + t * 0.06));
    beams += col * 0.0035 / (d + 0.0035) * 0.55;      // hot core
    beams += col * 0.03 / (d + 0.03) * 0.06 * smoothstep(1.3, 0.3, d); // haze
  }
  c *= 1.0 - 0.32 * uIntensity;
  c += beams * (0.3 + 1.35 * uIntensity) * (0.35 + 0.65 * luma(c) + 0.15);
  return c;
}
`},

  {
    id: 'spotlight', cat: 'Light & stage',
    name: 'Spotlight', blurb: 'A single volumetric stage spotlight tracking across the performer.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime * (0.35 + uSpeed);
  vec2 src = vec2(asp * 0.5, 1.28);
  float sway = sin(t * 0.9) * 0.55 + sin(t * 0.23) * 0.2;
  float ang = atan(p.y - src.y, p.x - src.x);
  float dA = ang - (-1.5708 + sway);
  float beam = smoothstep(0.34, 0.06, abs(dA));
  float attn = clamp((2.05 - distance(p, src)) / 1.55, 0.0, 1.0);
  // dust in the beam
  beam *= 0.85 + 0.3 * vnoise(p * 6.0 + vec2(0.0, -t * 0.6));
  vec3 col = mix(vec3(1.0, 0.85, 0.62), vec3(0.72, 0.88, 1.0), 0.5 + 0.5 * sin(t * 0.3));
  float dark = 1.0 - 0.45 * uIntensity;
  c = c * dark + col * beam * attn * (1.1 * uIntensity) * (0.35 + 0.65 * luma(c) + 0.15);
  return c;
}
`},

  {
    id: 'godrays', cat: 'Light & stage',
    name: 'God Rays', blurb: 'Warm volumetric light shafts radiating from a glowing source.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  float t = uTime * (0.3 + 0.6 * uSpeed);
  vec2 src = vec2(asp * 0.72, 1.06);
  vec2 dd = vec2(uv.x * asp, uv.y) - src;
  float r = length(dd);
  float a = atan(dd.y, dd.x);
  float streak = 0.6 * fbm(vec2(a * 9.0, t * 0.15)) + 0.4 * fbm(vec2(a * 23.0 + 7.0, t * 0.23));
  streak = pow(max(streak * 1.6, 0.001), 2.6);
  float fall = smoothstep(1.7, 0.12, r);
  vec3 rays = vec3(1.0, 0.92, 0.72) * streak * fall;
  c = blendScreen(c, rays * (0.95 * uIntensity));
  c += vec3(1.0, 0.95, 0.8) * smoothstep(0.3, 0.0, r) * 0.25 * uIntensity; // core halo
  return c;
}
`},

  {
    id: 'lensflare', cat: 'Light & stage',
    name: 'Lens Flare', blurb: 'Cinematic sun flare with a full anamorphic ghost chain.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  float t = uTime * (0.3 + 0.7 * uSpeed);
  vec2 p = vec2(uv.x * asp, uv.y);
  vec2 lp = vec2(asp * (0.5 + 0.3 * sin(t * 0.4)), 0.62 + 0.18 * cos(t * 0.3));
  float d = distance(p, lp);
  vec3 flare = vec3(1.0, 0.9, 0.7) * smoothstep(0.20, 0.0, d) * 0.55;  // core
  flare += vec3(1.0, 0.85, 0.6) * smoothstep(0.65, 0.0, d) * 0.15;     // haze
  flare += vec3(0.6, 0.8, 1.0) * smoothstep(0.018, 0.0, abs(d - 0.28)) * 0.22; // ring
  for (int i = 1; i <= 4; i++) {
    float fi = float(i);
    vec2 gp = lp + (vec2(asp * 0.5, 0.5) - lp) * (0.35 * fi);
    float gd = distance(p, gp);
    flare += h2r(fract(0.52 + fi * 0.13)) * smoothstep(0.03 + 0.02 * fi, 0.0, gd) * 0.2;
  }
  // anamorphic streak
  float streak = exp(-60.0 * abs(uv.y - lp.y)) * smoothstep(asp * 0.55, 0.0, abs(p.x - lp.x));
  flare += vec3(0.7, 0.85, 1.0) * streak * 0.35;
  c += flare * (0.3 + 1.2 * uIntensity);
  return c;
}
`},

  {
    id: 'neonpulse', cat: 'Light & stage',
    name: 'Neon Pulse', blurb: 'Edges ignited in pulsing neon — cyberpunk concert energy.',
    body: /* glsl */`
float neonEdge(vec2 uv) {
  vec2 e = 2.0 / uRes;
  float tl = luma(samp(uv + vec2(-e.x, -e.y)));
  float tc = luma(samp(uv + vec2( 0.0, -e.y)));
  float tr = luma(samp(uv + vec2( e.x, -e.y)));
  float ml = luma(samp(uv + vec2(-e.x,  0.0)));
  float mr = luma(samp(uv + vec2( e.x,  0.0)));
  float bl = luma(samp(uv + vec2(-e.x,  e.y)));
  float bc = luma(samp(uv + vec2( 0.0,  e.y)));
  float br = luma(samp(uv + vec2( e.x,  e.y)));
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  return sqrt(gx * gx + gy * gy);
}
vec3 effect(vec2 uv) {
  float e = neonEdge(uv);
  float t = uTime * (0.4 + uSpeed);
  float pulse = 0.6 + 0.4 * sin(t * 2.4);
  vec3 neon = h2r(fract(t * 0.06));
  vec3 c = samp(uv) * (1.0 - 0.5 * uIntensity);
  c += neon * smoothstep(0.08, 0.45, e) * pulse * (1.5 * uIntensity);
  c += neon * smoothstep(0.02, 0.15, e) * 0.3 * uIntensity;
  return c;
}
`},

  {
    id: 'aurora', cat: 'Light & stage',
    name: 'Aurora', blurb: 'Northern-light ribbons rippling across the sky.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  float t = uTime * (0.15 + 0.4 * uSpeed);
  vec3 sky = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float base = 0.66 + fi * 0.10;
    float wave = sin(uv.x * asp * (2.0 + fi) + t * (1.3 + fi * 0.4)) * 0.05
               + fbm(vec2(uv.x * asp * 2.5 + fi * 9.0, t * 0.5)) * 0.09;
    float d = (base + wave) - uv.y;
    float m = smoothstep(0.14, 0.01, abs(d)) * smoothstep(-0.10, 0.06, d);
    vec3 ac = mix(vec3(0.05, 0.9, 0.5), vec3(0.65, 0.25, 0.95), fi / 2.0);
    sky += ac * m * (0.55 + 0.3 * sin(t * 1.8 + fi * 2.0));
  }
  sky *= 0.7 + 0.5 * fbm(vec2(uv.x * asp * 30.0, t * 2.0)); // vertical shimmer
  float mask = smoothstep(0.30, 0.75, uv.y);
  c = blendScreen(c, sky * mask * (0.95 * uIntensity));
  c *= 1.0 - mask * 0.10 * uIntensity;
  return c;
}
`},

  {
    id: 'sparkle', cat: 'Light & stage',
    name: 'Sparkle', blurb: 'Twinkling four-point star glints — the viral bling overlay.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float asp = uRes.x / uRes.y;
  vec2 cellN = 26.0 * vec2(asp, 1.0);
  vec3 sp = vec3(0.0);
  // sample this cell plus 4 neighbors so big stars are not clipped
  vec2 id0 = floor(uv * cellN);
  for (int ox = -1; ox <= 1; ox += 2) {
    for (int oy = -1; oy <= 1; oy += 2) {
      vec2 id = id0 + vec2(float(ox) * 0.5, float(oy) * 0.5);
      float rnd = hash(floor(id) + 0.5);
      if (rnd > 0.985) {
        vec2 ctr = (floor(id) + 0.5 + (vec2(hash(id + 3.3), hash(id + 5.7)) - 0.5) * 0.6) / cellN;
        vec2 q = (uv - ctr) * vec2(asp, 1.0) * 8.0;
        float phase = hash(id + 19.19);
        float tw = pow(max(0.5 + 0.5 * sin(uTime * (2.0 + 4.0 * uSpeed) + phase * 6.28318), 0.001), 3.0);
        float star = exp(-9.0 * length(q));
        star += (exp(-50.0 * abs(q.x)) + exp(-50.0 * abs(q.y))) * exp(-6.0 * length(q)) * 0.9;
        star += (exp(-80.0 * abs(q.x - q.y) * 0.707) + exp(-80.0 * abs(q.x + q.y) * 0.707)) * exp(-10.0 * length(q)) * 0.45;
        sp += vec3(1.0, 0.98, 0.92) * star * tw;
      }
    }
  }
  float gate = smoothstep(0.4, 0.85, luma(c));
  c += sp * (0.25 + 1.25 * uIntensity) * (0.35 + 0.85 * gate);
  return c;
}
`},

  /* ───────────── Weather & atmosphere ───────────── */

  {
    id: 'rain', cat: 'Weather & atmosphere',
    name: 'Rainstorm', blurb: 'Layered falling rain with a cool misty grade.',
    body: /* glsl */`
float rainLayer(vec2 uv, float t, float count, float speed, float len) {
  float asp = uRes.x / uRes.y;
  float x = uv.x * asp;
  float col = floor(x * count);
  float rnd = hash(vec2(col, 1.0));
  float dropX = (col + 0.5 + (rnd - 0.5) * 0.7) / count / asp;
  float y = fract(uv.y * (0.25 + 0.5 * rnd) - t * speed * (0.6 + 0.8 * rnd) + rnd * 7.0);
  float streak = smoothstep(len, 0.0, y) * smoothstep(0.0, len * 0.35, y);
  float w = (0.0014 + 0.0012 * rnd) * (60.0 / count);
  return smoothstep(w, 0.0, abs(uv.x - dropX)) * streak;
}
vec3 effect(vec2 uv) {
  float t = uTime * (0.5 + uSpeed);
  float r1 = rainLayer(uv, t, 60.0, 1.35, 0.11);
  float r2 = rainLayer(uv + 0.37, t * 1.35, 95.0, 2.1, 0.07);
  float r3 = rainLayer(uv + 0.71, t * 0.8, 32.0, 0.95, 0.17);
  float rain = r1 * 0.5 + r2 * 0.33 + r3 * 0.38;
  vec3 c = samp(uv) * (1.0 - 0.16 * uIntensity);
  c = mix(c, vec3(0.55, 0.62, 0.72), 0.07 * uIntensity); // cool haze
  c += vec3(0.8, 0.88, 1.0) * rain * (0.55 * uIntensity + 0.12);
  return c;
}
`},

  {
    id: 'rainwindow', cat: 'Weather & atmosphere',
    name: 'Rain Window', blurb: 'Droplets and trails on wet glass refracting the scene behind.',
    body: /* glsl */`
vec3 wetBlur(vec2 uv, vec2 o) {
  vec3 s = samp(uv) * 0.4;
  s += samp(uv + vec2( o.x,  0.0)) * 0.15;
  s += samp(uv + vec2(-o.x,  0.0)) * 0.15;
  s += samp(uv + vec2( 0.0,  o.y)) * 0.15;
  s += samp(uv + vec2( 0.0, -o.y)) * 0.15;
  return s;
}
vec2 glassOff(vec2 uv, float t) {
  float cells = 8.0;
  float asp = uRes.x / uRes.y;
  vec2 gv = vec2(uv.x * asp, uv.y) * cells;
  vec2 id = floor(gv);
  vec2 f = fract(gv) - 0.5;
  float r1 = hash(id);
  vec2 dp = vec2(sin(t * 0.3 + r1 * 6.28318), cos(t * 0.26 + hash(id + 7.7) * 6.28318)) * 0.16;
  float d = length(f - dp);
  float drop = smoothstep(0.30, 0.05, d);
  float col = floor(gv.x);
  float tr1 = hash(vec2(col, 0.0));
  float ty = fract(uv.y * (3.0 + 2.0 * tr1) - t * (0.05 + 0.12 * tr1) + tr1 * 9.0);
  float trail = smoothstep(0.4, 0.0, abs(ty - 0.5)) * smoothstep(0.35, 0.0, abs(f.x)) * step(0.6, tr1);
  vec2 grad = (f - dp) / max(d, 0.02) * drop + vec2(0.0, 1.0) * trail;
  return grad * clamp(drop + trail * 0.8, 0.0, 1.0) * 0.55;
}
vec3 effect(vec2 uv) {
  float t = uTime * (0.5 + uSpeed);
  vec2 off = glassOff(uv, t);
  vec2 o = (2.5 + 2.0 * uIntensity) / uRes;
  vec3 bg = wetBlur(uv + off * 0.035 * uIntensity, o);
  bg *= vec3(0.92, 0.96, 1.02) * (1.0 - 0.12 * uIntensity);
  bg += vec3(0.55, 0.65, 0.8) * length(off) * 0.7 * uIntensity; // droplet refraction flash
  return mix(samp(uv), bg, 0.45 + 0.45 * uIntensity);
}
`},

  {
    id: 'storm', cat: 'Weather & atmosphere',
    name: 'Thunderstorm', blurb: 'Jagged lightning strikes with storm-sky illumination (flash-safe pacing).',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime * (0.5 + uSpeed);
  vec3 c = samp(uv) * (1.0 - 0.28 * uIntensity) * mix(vec3(1.0), vec3(0.9, 0.93, 1.08), uIntensity);

  float interval = 3.5;
  float idx = floor(t / interval);
  float sr = hash(vec2(idx, 11.31));
  float strike = step(0.45, sr);
  float since = t - idx * interval;
  float env = exp(-since * 6.0) * strike;    // smooth single decay — no strobing

  // jagged bolt accumulated per row-band
  float yq = clamp(floor((1.0 - uv.y) * 8.0), 0.0, 7.0);
  float acc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    acc += step(fi, yq) * (hash(vec2(idx * 3.17 + fi * 13.7, 5.0)) - 0.5) * 0.09;
  }
  float boltX = asp * (0.3 + 0.4 * hash(vec2(idx, 7.7))) + acc;
  float d = abs(p.x - boltX);
  float core = 0.0022 / (d + 0.0022);
  float glow = 0.03 / (d + 0.03);
  float illum = exp(-distance(p, vec2(boltX, 0.85)) * 2.1);
  vec3 boltCol = vec3(0.86, 0.9, 1.0);
  c += boltCol * (core * 1.15 + glow * 0.22) * env * uIntensity * 1.5;
  c += boltCol * illum * env * uIntensity * 0.6; // sky flash
  return c;
}
`},

  {
    id: 'snow', cat: 'Weather & atmosphere',
    name: 'Snowfall', blurb: 'Three-layer drifting snow with parallax depth and a cool cast.',
    body: /* glsl */`
float snowLayer(vec2 uv, float t, float cells, float size, float speed, float sway, float seed) {
  float asp = uRes.x / uRes.y;
  vec2 st = vec2(uv.x * asp, uv.y) + seed;
  st.x += sin(t * 0.9 + st.y * 5.0 + seed) * sway;
  vec2 gv = st * cells;
  vec2 id = floor(vec2(gv.x, gv.y));
  float rnd = hash(id + seed);
  float fy = fract(gv.y - t * speed * (0.6 + 0.7 * rnd) + rnd * 12.0);
  float fx = fract(gv.x + rnd * 6.0) - 0.5;
  float d = length(vec2(fx, fy - 0.5));
  return smoothstep(size, size * 0.3, d) * step(0.55, rnd);
}
vec3 effect(vec2 uv) {
  float t = uTime * (0.6 + uSpeed);
  float sn = snowLayer(uv, t, 16.0, 0.16, 0.30, 0.012, 1.0)
           + snowLayer(uv, t * 1.4, 28.0, 0.10, 0.5, 0.02, 3.1) * 0.8
           + snowLayer(uv, t * 2.0, 46.0, 0.055, 0.8, 0.03, 5.7) * 0.55;
  vec3 c = mix(samp(uv), samp(uv) * vec3(0.96, 0.99, 1.05), 0.45 * uIntensity);
  c += vec3(0.95, 0.97, 1.0) * clamp(sn, 0.0, 1.0) * (0.3 + 0.85 * uIntensity);
  return c;
}
`},

  {
    id: 'fireflies', cat: 'Weather & atmosphere',
    name: 'Fireflies', blurb: 'Golden bokeh lights floating through the frame — summer-night magic.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime * (0.4 + 0.6 * uSpeed);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    float r1 = hash(vec2(fi, 3.1));
    float r2 = hash(vec2(fi, 7.7));
    float r3 = hash(vec2(fi, 13.3));
    vec2 pos = vec2(asp * fract(r1 + t * (0.02 + 0.05 * r2) * (r3 > 0.5 ? 1.0 : -1.0)),
                    fract(r2 + t * (0.015 + 0.04 * r3)));
    pos += 0.04 * vec2(sin(t * (1.0 + r1) + r3 * 6.28), cos(t * (0.8 + r2) + r1 * 6.28));
    float d = distance(p, pos);
    float tw = pow(max(0.5 + 0.5 * sin(t * (2.0 + 3.0 * r2) + r1 * 6.28), 0.001), 2.0);
    float sz = 0.004 + 0.010 * r3;
    glow += vec3(1.0, 0.85, 0.45) * sz / (d + sz) * tw * (0.5 + 0.5 * r1) * 0.14;
  }
  vec3 c = samp(uv) * (1.0 - 0.22 * uIntensity);
  c += glow * (0.3 + 1.0 * uIntensity);
  return c;
}
`},

  {
    id: 'fog', cat: 'Weather & atmosphere',
    name: 'Fog Drift', blurb: 'Slow rolling mist banks — instant cinematic mood.',
    body: /* glsl */`
float fogFbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.1 + 17.0; a *= 0.5; }
  return v;
}
vec3 effect(vec2 uv) {
  float t = uTime * (0.3 + uSpeed);
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float f = fogFbm(p * 2.2 + vec2(t * 0.35, t * 0.06));
  float f2 = fogFbm(p * 4.5 - vec2(t * 0.25, 0.0));
  float fog = smoothstep(0.32, 0.78, f * 0.68 + f2 * 0.32);
  fog *= 0.35 + 0.65 * smoothstep(1.05, 0.2, uv.y);  // thicker near the ground
  vec3 c = samp(uv) * (1.0 - 0.1 * uIntensity);
  c += vec3(0.75, 0.8, 0.9) * fog * (0.72 * uIntensity);
  return c;
}
`},

  /* ───────────── Studio ───────────── */

  {
    id: 'lightsweep', cat: 'Light & stage',
    name: 'Light Swiper', blurb: 'A bright diagonal beam swipes across on a loop — the trending sweep look.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float t = uTime * (0.4 + uSpeed);
  float e = uv.x + (1.0 - uv.y) * 0.45;
  float pos = fract(t * 0.28) * 2.2 - 0.6;
  float w = 0.05 + 0.05 * uIntensity;
  float beam = smoothstep(w, 0.0, abs(e - pos));
  float glow = smoothstep(w * 4.0, 0.0, abs(e - pos)) * 0.30;
  float trail = smoothstep(0.45, 0.0, e - pos) * step(0.0, e - pos) * 0.08;
  vec3 col = mix(vec3(1.0, 0.98, 0.92), vec3(0.75, 0.85, 1.0), 0.5 + 0.5 * sin(t * 0.6));
  c += col * (beam * 0.85 + glow + trail) * uIntensity * (0.40 + 0.6 * luma(c) + 0.12);
  return c;
}
`},

  {
    id: 'roto', cat: 'Studio',
    name: 'Roto Key', blurb: 'Studio keyer — isolate your subject from a solid backdrop (green/blue screen). Tune it in Studio tools.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float d = distance(c, uKeyColor);
  float m = smoothstep(uKeyTol - uKeySoft * 0.5, uKeyTol + uKeySoft * 0.5, d); // 1 = subject

  // edge despill: pull the dominant key channel toward the others near edges
  float edge = 1.0 - abs(m - 0.5) * 2.0;
  vec3 key3 = clamp((uKeyColor - min(uKeyColor.r, min(uKeyColor.g, uKeyColor.b))) * 4.0, 0.0, 1.0);
  float dom = dot(c, key3);
  float rest = (c.r + c.g + c.b - dom) / max(2.0 - dot(key3, vec3(1.0)) + 1.0, 1.0);
  c -= key3 * max(dom - rest, 0.0) * edge * 0.6;

  vec3 bg;
  if (uKeyBg < 0.5) {
    bg = samp(uv) * 0.18;                                    // dim original
  } else if (uKeyBg < 1.5) {
    vec2 o = 3.0 / uRes;                                     // blur original
    bg = (samp(uv) * 0.30 + (samp(uv + vec2(o.x, 0.0)) + samp(uv - vec2(o.x, 0.0))
        + samp(uv + vec2(0.0, o.y)) + samp(uv - vec2(0.0, o.y))) * 0.175) * 0.9;
  } else if (uKeyBg < 2.5) {
    bg = uKeyBgColor;                                        // solid color
  } else {
    return vec3(m);                                          // mask view
  }
  return mix(bg, c, m);
}
`},

  {
    id: 'kenburns', cat: 'Studio',
    name: 'Ken Burns', blurb: 'Slow documentary pan & zoom — breathes life into stills and static shots.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float cyc = abs(2.0 * fract(uTime * (0.06 + 0.10 * uSpeed)) - 1.0); // ping-pong 0..1
  float zoom = mix(1.0, 1.0 + 0.28 * uIntensity, cyc);
  vec2 pan = mix(vec2(-0.018, 0.010), vec2(0.018, -0.010), cyc) * (uIntensity * 8.0);
  vec2 kuv = (uv - 0.5) / zoom + 0.5 + pan * 0.05;
  return samp(kuv);
}
`},

  {
    id: 'shake', cat: 'Studio',
    name: 'Handheld Cam', blurb: 'Organic handheld shake — adds shot-on-the-run energy to clean footage.',
    body: /* glsl */`
vec3 effect(vec2 uv) {
  float t = uTime * (0.5 + uSpeed) * 7.0;
  vec2 off = (vec2(vnoise(vec2(t, 3.7)), vnoise(vec2(t + 91.3, 8.1))) - 0.5) * 0.035 * uIntensity;
  float a = (vnoise(vec2(t * 0.9, 42.0)) - 0.5) * 0.028 * uIntensity;
  vec2 p = uv - 0.5;
  vec2 r = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
  return samp(r + 0.5 + off);
}
`},
];

export const FX_CATEGORIES = ['TikTok Trending', 'Trending now', 'Light & stage', 'Cinematic', 'Retro & analog', 'Weather & atmosphere', 'Artistic', 'Studio'];
export const fxById = (id) => FX.find((f) => f.id === id) || FX[0];

/* ─────────────────────────────────────────────────────────────
   Studio pipeline shaders (used by StudioRenderer in gl.js)
   ───────────────────────────────────────────────────────────── */

/** Motion echo: light-trail accumulation over the previous frame history. */
export const ECHO_FRAG = /* glsl */`
precision highp float;
varying vec2 vUV;
uniform sampler2D uPrev;
uniform sampler2D uCur;
uniform float uEcho;
void main() {
  vec3 cur = texture2D(uCur, vUV).rgb;
  vec3 prv = texture2D(uPrev, vUV).rgb;
  float fade = mix(0.90, 0.985, uEcho);
  gl_FragColor = vec4(clamp(max(cur, prv * fade), 0.0, 1.0), 1.0);
}
`;

/**
 * Compositor: applies A–B in/out transitions to the video layer, then
 * overlays the (premultiplied) text layer on top.
 * Transition ids: 0 none 1 fade 2 light-sweep 3 whip 4 zoom 5 glitch
 *                 6 slide-left 7 slide-up 8 blur. "vis" = 1 fully visible.
 */
export const COMPOSITE_FRAG = /* glsl */`
precision highp float;
varying vec2 vUV;
uniform sampler2D uVid;
uniform sampler2D uText;
uniform float uHasText;
uniform vec2  uRes;
uniform float uTime;
uniform float uInType, uInVis, uOutType, uOutVis;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
vec3 vid(vec2 uv) { return texture2D(uVid, clamp(uv, 0.001, 0.999)).rgb; }

vec3 applyT(float type, float vis, vec2 uv) {
  if (type < 0.5 || vis > 0.999) return vid(uv);
  float k = 1.0 - vis;
  if (type < 1.5) return vid(uv) * vis;                                   // 1 fade
  if (type < 2.5) {                                                       // 2 light sweep
    float pos = mix(-0.3, 1.7, vis);
    float e = uv.x + (1.0 - uv.y) * 0.45;
    float visible = 1.0 - smoothstep(pos - 0.10, pos + 0.02, e);
    vec3 beam = vec3(1.15, 1.08, 0.95) * smoothstep(0.12, 0.0, abs(e - pos)) * 1.5;
    return vid(uv) * visible + beam;
  }
  if (type < 3.5) {                                                       // 3 whip pan
    float kk = k * k * 0.35;
    vec3 s = vec3(0.0);
    for (int i = 0; i < 5; i++) { float fi = float(i); s += vid(uv - vec2(kk * fi / 4.0, 0.0)); }
    return s * 0.2 * (0.4 + 0.6 * smoothstep(0.0, 0.3, vis));
  }
  if (type < 4.5) {                                                       // 4 zoom punch
    float z = mix(1.5, 1.0, vis);
    vec2 zuv = 0.5 + (uv - 0.5) / z;
    float ca = k * 0.02;
    vec3 c = vec3(vid(zuv + vec2(ca, 0.0)).r, vid(zuv).g, vid(zuv - vec2(ca, 0.0)).b);
    return c * (0.55 + 0.45 * vis * vis);
  }
  if (type < 5.5) {                                                       // 5 glitch
    float tick = floor(uTime * 24.0);
    float row = floor(uv.y * 28.0);
    float sh = (hash(vec2(row, tick)) - 0.5) * 0.3 * k;
    vec2 guv = uv + vec2(sh, 0.0);
    float ca = 0.012 * k;
    vec3 g = vec3(vid(guv + vec2(ca, 0.0)).r, vid(guv).g, vid(guv - vec2(ca, 0.0)).b);
    g += (hash(uv * uRes + tick) - 0.5) * 0.22 * k;
    return g * smoothstep(0.0, 0.12, vis);
  }
  if (type < 6.5) {                                                       // 6 slide (from right)
    vec2 suv = uv + vec2(k * k, 0.0);
    if (suv.x > 0.999) return vec3(0.0);
    return vid(suv);
  }
  if (type < 7.5) {                                                       // 7 slide up (from bottom)
    vec2 suv = uv - vec2(0.0, k * k);
    if (suv.y < 0.001) return vec3(0.0);
    return vid(suv);
  }
  vec2 o = (k * 10.0) / uRes;                                             // 8 blur fade
  vec3 b = vid(uv) * 0.34 + (vid(uv + vec2(o.x, 0.0)) + vid(uv - vec2(o.x, 0.0))
         + vid(uv + vec2(0.0, o.y)) + vid(uv - vec2(0.0, o.y))) * 0.165;
  return b * (0.5 + 0.5 * smoothstep(0.0, 0.5, vis));
}

void main() {
  vec2 uv = vUV;
  vec3 c = applyT(uInType, uInVis, uv);
  c = applyT(uOutType, uOutVis, uv);
  if (uHasText > 0.5) {
    vec4 t = texture2D(uText, uv);
    c = c * (1.0 - t.a) + t.rgb;   // text texture is premultiplied
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;


export const TEMPLATES = [
  {
    id: 'tiktok_recap',
    name: 'TikTok Viral Recap',
    tag: 'Trending TikTok',
    desc: 'Velocity pulse + high contrast + karaoke title',
    fxId: 'velocityzoom',
    params: { intensity: 0.85, grain: 0.15, vignette: 0.35, speed: 0.75, bright: 0.04, contrast: 0.15, saturate: 1.25 },
    text: { enabled: true, title: 'MY 2026 MOMENTS', sub: 'viral drops', preset: 'karaoke', size: 1.1, color: '#00e0a4' },
    trans: { inType: 4, outType: 2, dur: 0.6 },
    aspect: '9:16',
  },
  {
    id: 'tiktok_glam',
    name: 'TikTok Soft Glam',
    tag: 'TikTok Beauty',
    desc: 'Studio beauty smoothing + pastel blush + dream glow',
    fxId: 'boldglamour',
    params: { intensity: 0.80, grain: 0.08, vignette: 0.20, speed: 0.50, bright: 0.06, contrast: -0.05, saturate: 1.1 },
    text: { enabled: true, title: 'Golden Hour Glow', sub: 'flawless studio look', preset: 'fadeUp', size: 0.95, color: '#ffb3d9' },
    trans: { inType: 1, outType: 1, dur: 0.5 },
    aspect: '9:16',
  },
  {
    id: 'timewarp_viral',
    name: 'TikTok Time Warp Scan',
    tag: 'Viral Effect',
    desc: 'Signature blue scan line with temporal distortion freeze',
    fxId: 'timewarp',
    params: { intensity: 0.90, grain: 0.10, vignette: 0.30, speed: 0.40, bright: 0, contrast: 0.1, saturate: 1.15 },
    text: { enabled: true, title: 'TIME WARP FREEZE', sub: 'hold your pose', preset: 'glitch', size: 1.0, color: '#00c3ff' },
    trans: { inType: 5, outType: 5, dur: 0.5 },
    aspect: '9:16',
  },
  {
    id: 'y2k_skate',
    name: 'Y2K Fisheye Cam',
    tag: 'Retro Skate',
    desc: 'Spherical barrel distortion + 90s tape grain & whip pan',
    fxId: 'fisheye',
    params: { intensity: 0.88, grain: 0.35, vignette: 0.55, speed: 0.60, bright: -0.02, contrast: 0.2, saturate: 1.2 },
    text: { enabled: true, title: 'TOKYO STREETS', sub: 'tape 04 // 2026', preset: 'typewriter', size: 1.0, color: '#ffe600' },
    trans: { inType: 3, outType: 3, dur: 0.7 },
    aspect: '9:16',
  },
  {
    id: 'kirakira_bling',
    name: 'Bling Sparkle KiraKira',
    tag: 'Trending Sparkle',
    desc: 'Glittering starburst flares on highlights + crystal glow',
    fxId: 'kirakira',
    params: { intensity: 0.85, grain: 0.12, vignette: 0.25, speed: 0.70, bright: 0.05, contrast: 0.1, saturate: 1.3 },
    text: { enabled: true, title: 'SHINE BRIGHT', sub: 'specular diamond glow', preset: 'neonPulse', size: 1.0, color: '#ffffff' },
    trans: { inType: 2, outType: 4, dur: 0.6 },
    aspect: '9:16',
  },
  {
    id: 'cyberpunk_city',
    name: 'Cyberpunk 2077 Night',
    tag: 'Sci-Fi Neon',
    desc: 'Cyan/pink neon split + edge glow + glitch reveal',
    fxId: 'cyberpunk',
    params: { intensity: 0.85, grain: 0.22, vignette: 0.40, speed: 0.65, bright: 0.02, contrast: 0.25, saturate: 1.4 },
    text: { enabled: true, title: 'NEO KYOTO 2026', sub: 'system override', preset: 'glitch', size: 1.1, color: '#ff00aa' },
    trans: { inType: 5, outType: 2, dur: 0.6 },
    aspect: '9:16',
  },
  {
    id: 'super8_kodak',
    name: 'Super 8 Kodak Vintage',
    tag: 'Cinema Nostalgia',
    desc: 'Authentic 8mm gate jitter + warm film leaks + dust',
    fxId: 'super8film',
    params: { intensity: 0.82, grain: 0.40, vignette: 0.45, speed: 0.55, bright: 0.03, contrast: 0.12, saturate: 0.95 },
    text: { enabled: true, title: 'SUMMER ARCHIVE', sub: 'kodak portra 400', preset: 'fadeUp', size: 1.0, color: '#ffdd99' },
    trans: { inType: 1, outType: 1, dur: 0.8 },
    aspect: '16:9',
  },
  {
    id: 'anime_shonen',
    name: 'AI Anime Cel-Shade',
    tag: 'Manga / Anime',
    desc: 'Contour ink lines + posterized cel shading + vibrant pop',
    fxId: 'aianime',
    params: { intensity: 0.90, grain: 0.05, vignette: 0.15, speed: 0.50, bright: 0.05, contrast: 0.22, saturate: 1.5 },
    text: { enabled: true, title: 'LIMIT BREAK', sub: 'episode 01', preset: 'zoomPop', size: 1.2, color: '#ff3366' },
    trans: { inType: 4, outType: 4, dur: 0.5 },
    aspect: '9:16',
  }
];
