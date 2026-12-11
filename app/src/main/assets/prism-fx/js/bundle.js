(() => {
  // app/src/main/assets/prism-fx/js/shaders.js
  var VERT = (
    /* glsl */
    `
attribute vec2 aPos;
varying vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`
  );
  var LIB = (
    /* glsl */
    `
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
`
  );
  var MAIN_TAIL = (
    /* glsl */
    `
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
`
  );
  var FX = [
    {
      id: "timewarp",
      cat: "TikTok Trending",
      name: "Time Warp Scan",
      blurb: "TikTok viral #1: blue laser scan line freezing temporal slices.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "boldglamour",
      cat: "TikTok Trending",
      name: "Bold Glamour",
      blurb: "TikTok viral studio beauty filter with skin smoothing and eye catchlight.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "aianime",
      cat: "TikTok Trending",
      name: "AI Anime Cel-Shade",
      blurb: "Shonen anime contour ink lines with quantized cel-shaded color palette.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "kirakira",
      cat: "TikTok Trending",
      name: "Bling Sparkle KiraKira",
      blurb: "TikTok viral starburst glitter flares on specular highlights.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "camcorder90s",
      cat: "TikTok Trending",
      name: "90s DVCAM Tape",
      blurb: "Vintage camcorder tracking jitter, scanlines, and retro video tube grading.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "super8film",
      cat: "TikTok Trending",
      name: "Super 8 Kodak Portra",
      blurb: "Organic 8mm film gate weave, warm Kodak tones, dust and edge light leak burns.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "cyberpunk",
      cat: "TikTok Trending",
      name: "Cyberpunk Neon",
      blurb: "Neon cyan & magenta duotone split with luminous edge emissions.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "fisheye",
      cat: "TikTok Trending",
      name: "Y2K Fisheye Skater",
      blurb: "Spherical barrel lens distortion with chromatic aberration and round vignette.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "softpastelhaze",
      cat: "TikTok Trending",
      name: "Baby Pink Pastel Haze",
      blurb: "Dreamy soft focus lens diffusion with pastel blush highlights.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec2 d = 4.0 / uRes;
  vec3 bloom = (samp(uv + vec2(-d.x, 0.0)) + samp(uv + vec2(d.x, 0.0)) +
                samp(uv + vec2(0.0, -d.y)) + samp(uv + vec2(0.0, d.y))) * 0.25;
  vec3 blended = mix(c, max(c, bloom), 0.6 * uIntensity);
  vec3 pastel = vec3(blended.r * 1.1 + 0.06, blended.g * 0.95 + 0.03, blended.b * 1.15 + 0.08);
  return clamp(mix(blended, pastel, 0.5 * uIntensity), 0.0, 1.0);
}
`
      )
    },
    {
      id: "velocityzoom",
      cat: "TikTok Trending",
      name: "Velocity Bass Drop",
      blurb: "Hyper-dynamic punch zoom pulse with directional radial motion blur.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "original",
      cat: "Trending now",
      name: "Original",
      blurb: "Clean source \u2014 grade, grain and vignette only.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  return samp(uv);
}
`
      )
    },
    {
      id: "prism",
      cat: "Trending now",
      name: "Prism Shift",
      blurb: "Radial chromatic aberration \u2014 the RGB fringe look all over Reels.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  vec2 dir = uv - 0.5;
  float amt = uIntensity * 0.022;
  vec3 c;
  c.r = samp(uv + dir * amt).r;
  c.g = samp(uv).g;
  c.b = samp(uv - dir * amt).b;
  return c;
}
`
      )
    },
    {
      id: "glitch",
      cat: "Trending now",
      name: "Signal Lost",
      blurb: "Digital glitch bursts \u2014 row slices, block displacement, RGB split.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "vapor",
      cat: "Trending now",
      name: "Vaporwave",
      blurb: "Violet-to-pink gradient map, neon highlights and moving scanlines.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "punch",
      cat: "Trending now",
      name: "Punch Zoom",
      blurb: "Rhythmic velocity zoom with a chromatic snap \u2014 made for beat drops.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "mirage",
      cat: "Trending now",
      name: "Mirage",
      blurb: "Mirrored split screen that slowly breathes \u2014 the clone effect, simplified.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  float mid = 0.5 + 0.16 * sin(uTime * 0.9 * (0.3 + uSpeed)) * uIntensity;
  vec2 m = uv;
  if (uv.x < mid) m.x = mid + (mid - uv.x);
  return samp(m);
}
`
      )
    },
    {
      id: "kaleido",
      cat: "Trending now",
      name: "Kaleidoscope",
      blurb: "Eight-way mirrored rotation \u2014 hypnotic TikTok favourite.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "blockbuster",
      cat: "Cinematic",
      name: "Blockbuster",
      blurb: "Teal shadows, warm skin tones, S-curve contrast and letterbox bars.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "noir",
      cat: "Cinematic",
      name: "Noir",
      blurb: "High-contrast silver-screen monochrome with gentle projector flicker.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  l = smoothstep(0.02, 0.94, pow(max(l, 0.001), 1.0 + 0.7 * uIntensity));
  float flick = 1.0 + 0.06 * uIntensity * (hash(vec2(floor(uTime * 24.0), 3.1)) - 0.5);
  vec3 m = vec3(l * flick);
  return mix(c, m, uIntensity);
}
`
      )
    },
    {
      id: "ethereal",
      cat: "Cinematic",
      name: "Ethereal",
      blurb: "Soft-focus diffusion and halation glow \u2014 the dreamy wedding-film look.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "goldenhour",
      cat: "Cinematic",
      name: "Golden Hour",
      blurb: "Drifting warm light-leaks \u2014 instant sunset on any footage.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "vhs",
      cat: "Retro & analog",
      name: "VHS 87",
      blurb: "Tracking wobble, chroma bleed, scanlines \u2014 taped-over nostalgia.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "crt",
      cat: "Retro & analog",
      name: "Arcade CRT",
      blurb: "Curved glass, aperture grille and scanlines \u2014 90s display emulation.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "pixel",
      cat: "Retro & analog",
      name: "8-Bit",
      blurb: "Pixel-mosaic and palette crush \u2014 classic video-game aesthetic.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  float across = mix(160.0, 22.0, uIntensity);
  vec2 grid = vec2(across, max(2.0, floor(across * uRes.y / uRes.x)));
  vec2 guv = (floor(uv * grid) + 0.5) / grid;
  vec3 c = samp(guv);
  float levels = mix(64.0, 5.0, uIntensity);
  return floor(c * levels) / levels;
}
`
      )
    },
    {
      id: "thermal",
      cat: "Artistic",
      name: "Heat Vision",
      blurb: "Infrared gradient map from deep violet to white-hot.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "blueprint",
      cat: "Artistic",
      name: "Blueprint",
      blurb: "Sobel edge-detection on deep navy \u2014 cyber wireframe style.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "poptone",
      cat: "Artistic",
      name: "Pop Tone",
      blurb: "Posterized duotone \u2014 cyber-yellow on midnight navy.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  float l = luma(c);
  float pl = floor(l * 4.0 + 0.5) / 4.0;
  l = mix(l, pl, uIntensity * 0.85);
  vec3 d = mix(vec3(0.03, 0.06, 0.20), vec3(1.0, 0.85, 0.10), smoothstep(0.05, 0.95, l));
  return mix(c, d, uIntensity);
}
`
      )
    },
    {
      id: "chromashift",
      cat: "Artistic",
      name: "Chroma Shift",
      blurb: "Slowly rotating hue wheel \u2014 aurora-like color waves.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  vec3 c = samp(uv);
  vec3 h = rgb2hsv(c);
  h.x = fract(h.x + uTime * (0.02 + 0.09 * uSpeed) + 0.30 * uIntensity);
  vec3 shifted = hsv2rgb(h);
  return mix(c, shifted, uIntensity);
}
`
      )
    },
    /* ───────────── Light & stage ───────────── */
    {
      id: "disco",
      cat: "Light & stage",
      name: "Disco Fever",
      blurb: "Rotating stage beams, sweeping color washes and glitter dust \u2014 full party mode.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "laser",
      cat: "Light & stage",
      name: "Laser Show",
      blurb: "Razor-sharp concert lasers sweeping in from the rig.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "spotlight",
      cat: "Light & stage",
      name: "Spotlight",
      blurb: "A single volumetric stage spotlight tracking across the performer.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "godrays",
      cat: "Light & stage",
      name: "God Rays",
      blurb: "Warm volumetric light shafts radiating from a glowing source.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "lensflare",
      cat: "Light & stage",
      name: "Lens Flare",
      blurb: "Cinematic sun flare with a full anamorphic ghost chain.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "neonpulse",
      cat: "Light & stage",
      name: "Neon Pulse",
      blurb: "Edges ignited in pulsing neon \u2014 cyberpunk concert energy.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "aurora",
      cat: "Light & stage",
      name: "Aurora",
      blurb: "Northern-light ribbons rippling across the sky.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "sparkle",
      cat: "Light & stage",
      name: "Sparkle",
      blurb: "Twinkling four-point star glints \u2014 the viral bling overlay.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    /* ───────────── Weather & atmosphere ───────────── */
    {
      id: "rain",
      cat: "Weather & atmosphere",
      name: "Rainstorm",
      blurb: "Layered falling rain with a cool misty grade.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "rainwindow",
      cat: "Weather & atmosphere",
      name: "Rain Window",
      blurb: "Droplets and trails on wet glass refracting the scene behind.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "storm",
      cat: "Weather & atmosphere",
      name: "Thunderstorm",
      blurb: "Jagged lightning strikes with storm-sky illumination (flash-safe pacing).",
      body: (
        /* glsl */
        `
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
  float env = exp(-since * 6.0) * strike;    // smooth single decay \u2014 no strobing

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
`
      )
    },
    {
      id: "snow",
      cat: "Weather & atmosphere",
      name: "Snowfall",
      blurb: "Three-layer drifting snow with parallax depth and a cool cast.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "fireflies",
      cat: "Weather & atmosphere",
      name: "Fireflies",
      blurb: "Golden bokeh lights floating through the frame \u2014 summer-night magic.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "fog",
      cat: "Weather & atmosphere",
      name: "Fog Drift",
      blurb: "Slow rolling mist banks \u2014 instant cinematic mood.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    /* ───────────── Studio ───────────── */
    {
      id: "lightsweep",
      cat: "Light & stage",
      name: "Light Swiper",
      blurb: "A bright diagonal beam swipes across on a loop \u2014 the trending sweep look.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "roto",
      cat: "Studio",
      name: "Roto Key",
      blurb: "Studio keyer \u2014 isolate your subject from a solid backdrop (green/blue screen). Tune it in Studio tools.",
      body: (
        /* glsl */
        `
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
`
      )
    },
    {
      id: "kenburns",
      cat: "Studio",
      name: "Ken Burns",
      blurb: "Slow documentary pan & zoom \u2014 breathes life into stills and static shots.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  float cyc = abs(2.0 * fract(uTime * (0.06 + 0.10 * uSpeed)) - 1.0); // ping-pong 0..1
  float zoom = mix(1.0, 1.0 + 0.28 * uIntensity, cyc);
  vec2 pan = mix(vec2(-0.018, 0.010), vec2(0.018, -0.010), cyc) * (uIntensity * 8.0);
  vec2 kuv = (uv - 0.5) / zoom + 0.5 + pan * 0.05;
  return samp(kuv);
}
`
      )
    },
    {
      id: "shake",
      cat: "Studio",
      name: "Handheld Cam",
      blurb: "Organic handheld shake \u2014 adds shot-on-the-run energy to clean footage.",
      body: (
        /* glsl */
        `
vec3 effect(vec2 uv) {
  float t = uTime * (0.5 + uSpeed) * 7.0;
  vec2 off = (vec2(vnoise(vec2(t, 3.7)), vnoise(vec2(t + 91.3, 8.1))) - 0.5) * 0.035 * uIntensity;
  float a = (vnoise(vec2(t * 0.9, 42.0)) - 0.5) * 0.028 * uIntensity;
  vec2 p = uv - 0.5;
  vec2 r = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
  return samp(r + 0.5 + off);
}
`
      )
    }
  ];
  var FX_CATEGORIES = ["TikTok Trending", "Trending now", "Light & stage", "Cinematic", "Retro & analog", "Weather & atmosphere", "Artistic", "Studio"];
  var fxById = (id) => FX.find((f) => f.id === id) || FX[0];
  var ECHO_FRAG = (
    /* glsl */
    `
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
`
  );
  var COMPOSITE_FRAG = (
    /* glsl */
    `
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
`
  );
  var TEMPLATES = [
    {
      id: "tiktok_recap",
      name: "TikTok Viral Recap",
      tag: "Trending TikTok",
      desc: "Velocity pulse + high contrast + karaoke title",
      fxId: "velocityzoom",
      params: { intensity: 0.85, grain: 0.15, vignette: 0.35, speed: 0.75, bright: 0.04, contrast: 0.15, saturate: 1.25 },
      text: { enabled: true, title: "MY 2026 MOMENTS", sub: "viral drops", preset: "karaoke", size: 1.1, color: "#00e0a4" },
      trans: { inType: 4, outType: 2, dur: 0.6 },
      aspect: "9:16"
    },
    {
      id: "tiktok_glam",
      name: "TikTok Soft Glam",
      tag: "TikTok Beauty",
      desc: "Studio beauty smoothing + pastel blush + dream glow",
      fxId: "boldglamour",
      params: { intensity: 0.8, grain: 0.08, vignette: 0.2, speed: 0.5, bright: 0.06, contrast: -0.05, saturate: 1.1 },
      text: { enabled: true, title: "Golden Hour Glow", sub: "flawless studio look", preset: "fadeUp", size: 0.95, color: "#ffb3d9" },
      trans: { inType: 1, outType: 1, dur: 0.5 },
      aspect: "9:16"
    },
    {
      id: "timewarp_viral",
      name: "TikTok Time Warp Scan",
      tag: "Viral Effect",
      desc: "Signature blue scan line with temporal distortion freeze",
      fxId: "timewarp",
      params: { intensity: 0.9, grain: 0.1, vignette: 0.3, speed: 0.4, bright: 0, contrast: 0.1, saturate: 1.15 },
      text: { enabled: true, title: "TIME WARP FREEZE", sub: "hold your pose", preset: "glitch", size: 1, color: "#00c3ff" },
      trans: { inType: 5, outType: 5, dur: 0.5 },
      aspect: "9:16"
    },
    {
      id: "y2k_skate",
      name: "Y2K Fisheye Cam",
      tag: "Retro Skate",
      desc: "Spherical barrel distortion + 90s tape grain & whip pan",
      fxId: "fisheye",
      params: { intensity: 0.88, grain: 0.35, vignette: 0.55, speed: 0.6, bright: -0.02, contrast: 0.2, saturate: 1.2 },
      text: { enabled: true, title: "TOKYO STREETS", sub: "tape 04 // 2026", preset: "typewriter", size: 1, color: "#ffe600" },
      trans: { inType: 3, outType: 3, dur: 0.7 },
      aspect: "9:16"
    },
    {
      id: "kirakira_bling",
      name: "Bling Sparkle KiraKira",
      tag: "Trending Sparkle",
      desc: "Glittering starburst flares on highlights + crystal glow",
      fxId: "kirakira",
      params: { intensity: 0.85, grain: 0.12, vignette: 0.25, speed: 0.7, bright: 0.05, contrast: 0.1, saturate: 1.3 },
      text: { enabled: true, title: "SHINE BRIGHT", sub: "specular diamond glow", preset: "neonPulse", size: 1, color: "#ffffff" },
      trans: { inType: 2, outType: 4, dur: 0.6 },
      aspect: "9:16"
    },
    {
      id: "cyberpunk_city",
      name: "Cyberpunk 2077 Night",
      tag: "Sci-Fi Neon",
      desc: "Cyan/pink neon split + edge glow + glitch reveal",
      fxId: "cyberpunk",
      params: { intensity: 0.85, grain: 0.22, vignette: 0.4, speed: 0.65, bright: 0.02, contrast: 0.25, saturate: 1.4 },
      text: { enabled: true, title: "NEO KYOTO 2026", sub: "system override", preset: "glitch", size: 1.1, color: "#ff00aa" },
      trans: { inType: 5, outType: 2, dur: 0.6 },
      aspect: "9:16"
    },
    {
      id: "super8_kodak",
      name: "Super 8 Kodak Vintage",
      tag: "Cinema Nostalgia",
      desc: "Authentic 8mm gate jitter + warm film leaks + dust",
      fxId: "super8film",
      params: { intensity: 0.82, grain: 0.4, vignette: 0.45, speed: 0.55, bright: 0.03, contrast: 0.12, saturate: 0.95 },
      text: { enabled: true, title: "SUMMER ARCHIVE", sub: "kodak portra 400", preset: "fadeUp", size: 1, color: "#ffdd99" },
      trans: { inType: 1, outType: 1, dur: 0.8 },
      aspect: "16:9"
    },
    {
      id: "anime_shonen",
      name: "AI Anime Cel-Shade",
      tag: "Manga / Anime",
      desc: "Contour ink lines + posterized cel shading + vibrant pop",
      fxId: "aianime",
      params: { intensity: 0.9, grain: 0.05, vignette: 0.15, speed: 0.5, bright: 0.05, contrast: 0.22, saturate: 1.5 },
      text: { enabled: true, title: "LIMIT BREAK", sub: "episode 01", preset: "zoomPop", size: 1.2, color: "#ff3366" },
      trans: { inType: 4, outType: 4, dur: 0.5 },
      aspect: "9:16"
    }
  ];

  // app/src/main/assets/prism-fx/js/gl.js
  var UNIFORMS = [
    "uTex",
    "uRes",
    "uTime",
    "uIntensity",
    "uGrain",
    "uVignette",
    "uBright",
    "uContrast",
    "uSaturate",
    "uSpeed",
    "uKeyColor",
    "uKeyTol",
    "uKeySoft",
    "uKeyBg",
    "uKeyBgColor"
  ];
  var MAX_CACHED_PROGRAMS = 10;
  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    if (!s) throw new Error("Failed to create shader");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error(`Shader compile failed: ${log}`);
    }
    return s;
  }
  function compileProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error("Failed to create program");
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link failed: ${log}`);
    }
    return prog;
  }
  function uniformLocs(gl, prog, names) {
    const u = {};
    for (const n of names) u[n] = gl.getUniformLocation(prog, n);
    return u;
  }
  function makeTexture(gl) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }
  function isSourceReady(source) {
    if (!source) return false;
    if (source.tagName === "VIDEO") {
      return source.readyState >= 2 && source.videoWidth > 0 && source.videoHeight > 0;
    }
    if (source.tagName === "IMG") {
      return source.complete && source.naturalWidth > 0;
    }
    return (source.width || 0) > 0 && (source.height || 0) > 0;
  }
  var FXRenderer = class {
    constructor(canvas) {
      this.canvas = canvas;
      this.contextLost = false;
      this.programs = /* @__PURE__ */ new Map();
      this.active = null;
      this.quad = null;
      this.tex = null;
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.active = null;
        this.programs.clear();
        console.warn("FXRenderer: WebGL context lost handled.");
      }, false);
      canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this._initGL();
        console.info("FXRenderer: WebGL context restored.");
      }, false);
      this._initGL();
    }
    _initGL() {
      const gl = this.canvas.getContext("webgl", {
        preserveDrawingBuffer: false,
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: "default"
      });
      if (!gl) throw new Error("WebGL is not available in this WebView.");
      this.gl = gl;
      this.programs.clear();
      this.active = null;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.quad = buf;
      this.tex = makeTexture(gl);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    }
    requestEchoReset() {
    }
    resize(w, h) {
      if (!this.canvas) return;
      const maxDim = 720;
      let rw = Math.max(2, w | 0);
      let rh = Math.max(2, h | 0);
      if (rw > maxDim || rh > maxDim) {
        const s = maxDim / Math.max(rw, rh);
        rw = Math.round(rw * s);
        rh = Math.round(rh * s);
      }
      const nw = Math.max(2, Math.round(rw / 2) * 2);
      const nh = Math.max(2, Math.round(rh / 2) * 2);
      if (this.canvas.width !== nw) this.canvas.width = nw;
      if (this.canvas.height !== nh) this.canvas.height = nh;
    }
    _program(fx) {
      if (this.programs.has(fx.id)) {
        const cached = this.programs.get(fx.id);
        this.programs.delete(fx.id);
        this.programs.set(fx.id, cached);
        return cached;
      }
      if (this.programs.size >= MAX_CACHED_PROGRAMS) {
        const oldestKey = this.programs.keys().next().value;
        const oldest = this.programs.get(oldestKey);
        this.programs.delete(oldestKey);
        if (this.active === oldest) this.active = null;
        try {
          this.gl.deleteProgram(oldest.prog);
        } catch {
        }
      }
      const prog = compileProgram(this.gl, VERT, LIB + fx.body + MAIN_TAIL);
      const u = uniformLocs(this.gl, prog, UNIFORMS);
      const entry = { prog, u };
      this.programs.set(fx.id, entry);
      return entry;
    }
    render(fx, source, time, p) {
      const { gl } = this;
      if (!gl || this.contextLost || gl.isContextLost()) return false;
      if (!isSourceReady(source)) return false;
      const entry = this._program(fx);
      if (this.active !== entry) {
        gl.useProgram(entry.prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(entry.u.uTex, 0);
        this.active = entry;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } catch {
        return false;
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.uniform2f(entry.u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(entry.u.uTime, time);
      gl.uniform1f(entry.u.uIntensity, p.intensity ?? 0.75);
      gl.uniform1f(entry.u.uGrain, p.grain ?? 0.22);
      gl.uniform1f(entry.u.uVignette, p.vignette ?? 0.3);
      gl.uniform1f(entry.u.uBright, p.bright ?? 0);
      gl.uniform1f(entry.u.uContrast, p.contrast ?? 0);
      gl.uniform1f(entry.u.uSaturate, p.saturate ?? 1);
      gl.uniform1f(entry.u.uSpeed, p.speed ?? 0.6);
      const kc = p.keyColor || [0.05, 0.63, 0.19];
      const kb = p.keyBgColor || [0.07, 0.02, 0.12];
      gl.uniform3f(entry.u.uKeyColor, kc[0], kc[1], kc[2]);
      gl.uniform1f(entry.u.uKeyTol, p.keyTol ?? 0.34);
      gl.uniform1f(entry.u.uKeySoft, p.keySoft ?? 0.16);
      gl.uniform1f(entry.u.uKeyBg, p.keyBg ?? 0);
      gl.uniform3f(entry.u.uKeyBgColor, kb[0], kb[1], kb[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
    destroy() {
      try {
        this.programs.forEach((p) => this.gl.deleteProgram(p.prog));
        this.programs.clear();
        if (this.tex) this.gl.deleteTexture(this.tex);
        if (this.quad) this.gl.deleteBuffer(this.quad);
      } catch (e) {
        console.warn("FXRenderer destroy notice", e);
      }
    }
  };
  var StudioRenderer = class {
    constructor(canvas) {
      this.canvas = canvas;
      this.contextLost = false;
      this.programs = /* @__PURE__ */ new Map();
      this.activeEntry = null;
      this.intermediateFbo = null;
      this.hist = [null, null];
      this.histRead = 0;
      this._tw = 0;
      this._th = 0;
      this._htw = 0;
      this._hth = 0;
      this._echoReset = true;
      this.quad = null;
      this.sourceTex = null;
      this.textTex = null;
      this.echoProg = null;
      this.compProg = null;
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.programs.clear();
        this.intermediateFbo = null;
        this.hist = [null, null];
        this._tw = 0;
        this._th = 0;
        this._htw = 0;
        this._hth = 0;
        console.warn("StudioRenderer: WebGL context lost handled.");
      }, false);
      canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this._initGL();
        console.info("StudioRenderer: WebGL context restored.");
      }, false);
      this._initGL();
    }
    _initGL() {
      const gl = this.canvas.getContext("webgl", {
        preserveDrawingBuffer: false,
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: "default"
      });
      if (!gl) throw new Error("WebGL is not available in this WebView.");
      this.gl = gl;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.quad = buf;
      this.programs.clear();
      this.activeEntry = null;
      this.sourceTex = makeTexture(gl);
      this.textTex = makeTexture(gl);
      this.intermediateFbo = null;
      this.hist = [null, null];
      this.histRead = 0;
      this._tw = 0;
      this._th = 0;
      this._htw = 0;
      this._hth = 0;
      this._echoReset = true;
      this.echoProg = compileProgram(gl, VERT, ECHO_FRAG);
      this.echoU = uniformLocs(gl, this.echoProg, ["uPrev", "uCur", "uEcho"]);
      this.compProg = compileProgram(gl, VERT, COMPOSITE_FRAG);
      this.compU = uniformLocs(gl, this.compProg, [
        "uVid",
        "uText",
        "uHasText",
        "uRes",
        "uTime",
        "uInType",
        "uInVis",
        "uOutType",
        "uOutVis"
      ]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      this.resize(this.canvas.width, this.canvas.height);
    }
    resize(w, h, maxDim = 720) {
      let rw = Math.max(2, w | 0);
      let rh = Math.max(2, h | 0);
      if (rw > maxDim || rh > maxDim) {
        const s = maxDim / Math.max(rw, rh);
        rw = Math.round(rw * s);
        rh = Math.round(rh * s);
      }
      const nw = Math.max(2, Math.round(rw / 2) * 2);
      const nh = Math.max(2, Math.round(rh / 2) * 2);
      if (this.canvas.width !== nw) this.canvas.width = nw;
      if (this.canvas.height !== nh) this.canvas.height = nh;
      this._echoReset = true;
    }
    requestEchoReset() {
      this._echoReset = true;
    }
    _makeTarget(w, h) {
      const { gl } = this;
      const tex = makeTexture(gl);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex };
    }
    _ensureIntermediateTarget(w, h) {
      if (w === this._tw && h === this._th && this.intermediateFbo) return;
      if (this.intermediateFbo) {
        this.gl.deleteFramebuffer(this.intermediateFbo.fbo);
        this.gl.deleteTexture(this.intermediateFbo.tex);
      }
      this.intermediateFbo = this._makeTarget(w, h);
      this._tw = w;
      this._th = h;
    }
    _ensureHistTargets(w, h) {
      if (w === this._htw && h === this._hth && this.hist[0] && this.hist[1]) return;
      for (const t of this.hist) {
        if (t) {
          this.gl.deleteFramebuffer(t.fbo);
          this.gl.deleteTexture(t.tex);
        }
      }
      this.hist = [this._makeTarget(w, h), this._makeTarget(w, h)];
      this._htw = w;
      this._hth = h;
      this._echoReset = true;
    }
    _releaseUnusedHistTargets() {
      if (!this.hist[0] && !this.hist[1]) return;
      for (let i = 0; i < this.hist.length; i++) {
        const t = this.hist[i];
        if (t) {
          try {
            this.gl.deleteFramebuffer(t.fbo);
            this.gl.deleteTexture(t.tex);
          } catch {
          }
          this.hist[i] = null;
        }
      }
      this._htw = 0;
      this._hth = 0;
      this._echoReset = true;
    }
    _clearTargets() {
      const { gl } = this;
      gl.clearColor(0, 0, 0, 1);
      for (const t of this.hist) {
        if (!t) continue;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    _useQuad(prog) {
      const { gl } = this;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    }
    _program(fx) {
      if (this.programs.has(fx.id)) {
        const cached = this.programs.get(fx.id);
        this.programs.delete(fx.id);
        this.programs.set(fx.id, cached);
        return cached;
      }
      if (this.programs.size >= MAX_CACHED_PROGRAMS) {
        const oldestKey = this.programs.keys().next().value;
        const oldest = this.programs.get(oldestKey);
        this.programs.delete(oldestKey);
        try {
          this.gl.deleteProgram(oldest.prog);
        } catch {
        }
      }
      const prog = compileProgram(this.gl, VERT, LIB + fx.body + MAIN_TAIL);
      const u = uniformLocs(this.gl, prog, UNIFORMS);
      const entry = { prog, u };
      this.programs.set(fx.id, entry);
      return entry;
    }
    /**
     * Render one studio frame with direct-to-screen fast path when no post-compositing is needed.
     */
    render(fx, source, time, p, textSource) {
      const { gl } = this;
      if (!gl || this.contextLost || gl.isContextLost()) return false;
      if (!isSourceReady(source)) return false;
      const w = this.canvas.width, h = this.canvas.height;
      const echo = p.echo ?? 0;
      const tr = p.trans || {};
      const hasTransition = tr.inType > 0 && (tr.inVis ?? 1) < 0.999 || tr.outType > 0 && (tr.outVis ?? 1) < 0.999;
      const hasMultiPass = echo > 5e-3 || Boolean(textSource) || hasTransition;
      if (hasMultiPass) {
        this._ensureIntermediateTarget(w, h);
      }
      if (echo > 5e-3) {
        this._ensureHistTargets(w, h);
      } else {
        this._releaseUnusedHistTargets();
      }
      const targetFbo = hasMultiPass ? this.intermediateFbo.fbo : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
      gl.viewport(0, 0, w, h);
      const entry = this._program(fx);
      this._useQuad(entry.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } catch {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return false;
      }
      gl.uniform1i(entry.u.uTex, 0);
      gl.uniform2f(entry.u.uRes, w, h);
      gl.uniform1f(entry.u.uTime, time);
      gl.uniform1f(entry.u.uIntensity, p.intensity ?? 0.75);
      gl.uniform1f(entry.u.uGrain, p.grain ?? 0.22);
      gl.uniform1f(entry.u.uVignette, p.vignette ?? 0.3);
      gl.uniform1f(entry.u.uBright, p.bright ?? 0);
      gl.uniform1f(entry.u.uContrast, p.contrast ?? 0);
      gl.uniform1f(entry.u.uSaturate, p.saturate ?? 1);
      gl.uniform1f(entry.u.uSpeed, p.speed ?? 0.6);
      const kc = p.keyColor || [0.05, 0.63, 0.19];
      const kb = p.keyBgColor || [0.07, 0.02, 0.12];
      gl.uniform3f(entry.u.uKeyColor, kc[0], kc[1], kc[2]);
      gl.uniform1f(entry.u.uKeyTol, p.keyTol ?? 0.34);
      gl.uniform1f(entry.u.uKeySoft, p.keySoft ?? 0.16);
      gl.uniform1f(entry.u.uKeyBg, p.keyBg ?? 0);
      gl.uniform3f(entry.u.uKeyBgColor, kb[0], kb[1], kb[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!hasMultiPass) {
        return true;
      }
      let currentTex = this.intermediateFbo.tex;
      if (echo > 5e-3) {
        if (this._echoReset) {
          this._clearTargets();
          this._echoReset = false;
        }
        const rd = this.hist[this.histRead];
        const wr = this.hist[1 - this.histRead];
        gl.bindFramebuffer(gl.FRAMEBUFFER, wr.fbo);
        this._useQuad(this.echoProg);
        gl.uniform1i(this.echoU.uPrev, 0);
        gl.uniform1i(this.echoU.uCur, 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, rd.tex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.intermediateFbo.tex);
        gl.uniform1f(this.echoU.uEcho, echo);
        gl.viewport(0, 0, w, h);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        currentTex = wr.tex;
        this.histRead = 1 - this.histRead;
      } else {
        this._echoReset = true;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      this._useQuad(this.compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, currentTex);
      gl.uniform1i(this.compU.uVid, 0);
      if (textSource) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.textTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textSource);
        } catch {
        }
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.uniform1i(this.compU.uText, 1);
        gl.uniform1f(this.compU.uHasText, 1);
      } else {
        gl.uniform1f(this.compU.uHasText, 0);
      }
      gl.uniform2f(this.compU.uRes, w, h);
      gl.uniform1f(this.compU.uTime, time);
      gl.uniform1f(this.compU.uInType, tr.inType ?? 0);
      gl.uniform1f(this.compU.uInVis, tr.inVis ?? 1);
      gl.uniform1f(this.compU.uOutType, tr.outType ?? 0);
      gl.uniform1f(this.compU.uOutVis, tr.outVis ?? 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
    destroy() {
      try {
        this.programs.forEach((p) => this.gl.deleteProgram(p.prog));
        this.programs.clear();
        if (this.echoProg) this.gl.deleteProgram(this.echoProg);
        if (this.compProg) this.gl.deleteProgram(this.compProg);
        if (this.sourceTex) this.gl.deleteTexture(this.sourceTex);
        if (this.textTex) this.gl.deleteTexture(this.textTex);
        if (this.intermediateFbo) {
          this.gl.deleteFramebuffer(this.intermediateFbo.fbo);
          this.gl.deleteTexture(this.intermediateFbo.tex);
        }
        for (const t of this.hist) {
          if (t) {
            this.gl.deleteFramebuffer(t.fbo);
            this.gl.deleteTexture(t.tex);
          }
        }
        if (this.quad) this.gl.deleteBuffer(this.quad);
      } catch (e) {
        console.warn("StudioRenderer destroy notice", e);
      }
    }
  };

  // app/src/main/assets/prism-fx/js/app.js
  var $ = (s) => document.querySelector(s);
  var $$ = (s) => document.querySelectorAll(s);
  var el = {
    // Navigation
    tabStudio: $("#tabStudio"),
    tabCamera: $("#tabCamera"),
    tabBulk: $("#tabBulk"),
    tabCloud: $("#tabCloud"),
    viewStudio: $("#viewStudio"),
    viewCamera: $("#viewCamera"),
    viewBulk: $("#viewBulk"),
    viewCloud: $("#viewCloud"),
    // Top bar controls
    btnAspectToggle: $("#btnAspectToggle"),
    aspectLabel: $("#aspectLabel"),
    btnDemo: $("#btnDemo"),
    btnDemo2: $("#btnDemo2"),
    btnImport: $("#btnImport"),
    btnImport2: $("#btnImport2"),
    btnExportTop: $("#btnExportTop"),
    fileInput: $("#fileInput"),
    projFileInput: $("#projFileInput"),
    // Stage & Media
    preview: $("#preview"),
    stage: $("#stage"),
    playOverlay: $("#playOverlay"),
    aspectTag: $("#aspectTag"),
    compareTag: $("#compareTag"),
    video: $("#video"),
    camVideo: $("#camVideo"),
    camCanvas: $("#camCanvas"),
    exportCanvas: $("#exportCanvas"),
    thumbCanvas: $("#thumbCanvas"),
    textCanvas: $("#textCanvas"),
    // Transport
    btnPlay: $("#btnPlay"),
    icoPlay: $("#icoPlay"),
    icoPause: $("#icoPause"),
    tCur: $("#tCur"),
    tDur: $("#tDur"),
    tlTrack: $("#tlTrack"),
    tlFill: $("#tlFill"),
    tlHead: $("#tlHead"),
    tlStart: $("#tlStart"),
    tlEnd: $("#tlEnd"),
    btnLoop: $("#btnLoop"),
    btnMute: $("#btnMute"),
    btnCompare: $("#btnCompare"),
    // Studio tabs & Panes
    studioTabs: $("#studioTabs"),
    fxName: $("#fxName"),
    fxDesc: $("#fxDesc"),
    sIntensity: $("#sIntensity"),
    oIntensity: $("#oIntensity"),
    fxCategoryBar: $("#fxCategoryBar"),
    gallery: $("#gallery"),
    templatesGrid: $("#templatesGrid"),
    // Color & Adjust
    resetGrade: $("#resetGrade"),
    sGrain: $("#sGrain"),
    oGrain: $("#oGrain"),
    sVignette: $("#sVignette"),
    oVignette: $("#oVignette"),
    sSpeed: $("#sSpeed"),
    oSpeed: $("#oSpeed"),
    sBright: $("#sBright"),
    oBright: $("#oBright"),
    sContrast: $("#sContrast"),
    oContrast: $("#oContrast"),
    sSat: $("#sSat"),
    oSat: $("#oSat"),
    sEcho: $("#sEcho"),
    oEcho: $("#oEcho"),
    // Text overlay
    textOn: $("#textOn"),
    textTitle: $("#textTitle"),
    textSub: $("#textSub"),
    textPreset: $("#textPreset"),
    textColor: $("#textColor"),
    sTextSize: $("#sTextSize"),
    oTextSize: $("#oTextSize"),
    // Transitions
    transIn: $("#transIn"),
    transOut: $("#transOut"),
    sTransDur: $("#sTransDur"),
    oTransDur: $("#oTransDur"),
    // Chroma
    keySwatches: $("#keySwatches"),
    sKeyTol: $("#sKeyTol"),
    oKeyTol: $("#oKeyTol"),
    sKeySoft: $("#sKeySoft"),
    oKeySoft: $("#oKeySoft"),
    keyBg: $("#keyBg"),
    // Media tab
    selAspect: $("#selAspect"),
    selFmt: $("#selFmt"),
    selRes: $("#selRes"),
    btnExport: $("#btnExport"),
    btnAddToQueue: $("#btnAddToQueue"),
    btnSaveToCloud: $("#btnSaveToCloud"),
    // Camera Studio
    btnCamClose: $("#btnCamClose"),
    btnCamFlip: $("#btnCamFlip"),
    btnCamMic: $("#btnCamMic"),
    btnCamTimer: $("#btnCamTimer"),
    btnCamDemoFeed: $("#btnCamDemoFeed"),
    camRecIndicator: $("#camRecIndicator"),
    camRecTimer: $("#camRecTimer"),
    camCategoryStrip: $("#camCategoryStrip"),
    camFilterStrip: $("#camFilterStrip"),
    btnCamSnap: $("#btnCamSnap"),
    btnCamShutter: $("#btnCamShutter"),
    btnCamGallery: $("#btnCamGallery"),
    // Bulk Queue
    bulkList: $("#bulkList"),
    bulkCount: $("#bulkCount"),
    bulkEmptyNotice: $("#bulkEmptyNotice"),
    btnClearBulk: $("#btnClearBulk"),
    btnStartBulk: $("#btnStartBulk"),
    btnBulkAddAllRatios: $("#btnBulkAddAllRatios"),
    btnBulkAddTrending: $("#btnBulkAddTrending"),
    // Projects
    projectsGrid: $("#projectsGrid"),
    btnSaveCurrentProj: $("#btnSaveCurrentProj"),
    btnImportProjFile: $("#btnImportProjFile"),
    // Overlay & Toast
    overlay: $("#exportOverlay"),
    exportSpinner: $("#exportSpinner"),
    exportTitle: $("#exportTitle"),
    exportDetail: $("#exportDetail"),
    exportBar: $("#exportBar"),
    exportPct: $("#exportPct"),
    btnCancelExport: $("#btnCancelExport"),
    btnDownload: $("#btnDownload"),
    btnCloseExport: $("#btnCloseExport"),
    toast: $("#toast")
  };
  var DEFAULTS = {
    fx: { intensity: 0.75, grain: 0.22, vignette: 0.3, speed: 0.6 },
    grade: { bright: 0, contrast: 0, saturate: 1 }
  };
  var state = {
    activeView: "studio",
    activeStudioPane: "effects",
    hasMedia: true,
    // Always true because demo plays immediately on launch!
    mediaType: "demo",
    // 'demo' | 'video' | 'image'
    fileName: "clip",
    fx: fxById("timewarp") || FX[0],
    params: { ...DEFAULTS.fx, ...DEFAULTS.grade, echo: 0, keyTol: 0.34, keySoft: 0.16 },
    trim: { start: 0, end: 6 },
    loop: true,
    compare: false,
    exporting: false,
    duration: 6,
    aspect: "9:16",
    isPlaying: true,
    // Text & transitions
    text: { enabled: false, title: "", sub: "", preset: "fadeUp", size: 1, color: "#7cffe0" },
    trans: { inType: 0, outType: 0, dur: 0.6 },
    keyColor: [0.05, 0.63, 0.19],
    keyBg: 0,
    keyBgColor: [0.07, 0.02, 0.12],
    // Image mode support
    imageElement: null,
    imageAnimTime: 0,
    // Procedural demo generator
    demoTime: 0,
    // Camera state
    camStream: null,
    camNativeActive: false,
    camFacing: "user",
    // 'user' | 'environment'
    camMic: true,
    camTimerSec: 0,
    camRecording: false,
    camRecorder: null,
    camChunks: [],
    camRecStartTime: 0,
    camRecInterval: null,
    camUseDemoFeed: false,
    // Bulk Queue
    bulkQueue: [],
    bulkRunning: false,
    // Audio graph for video exports
    audioCtx: null,
    srcNode: null,
    gainNode: null,
    mediaDest: null,
    // App lifecycle pause flag
    appPaused: typeof document !== "undefined" ? Boolean(document.hidden) : false,
    // Active export session
    recorder: null,
    exportCancel: false,
    lastExportUrl: null
  };
  var renderer = null;
  var exportRenderer = null;
  var camRenderer = null;
  var previewFallbackCtx = null;
  var camFallbackCtx = null;
  try {
    renderer = new StudioRenderer(el.preview);
    renderer.requestEchoReset();
  } catch (err) {
    console.warn("WebGL StudioRenderer unavailable, using 2D fallback:", err);
    previewFallbackCtx = el.preview.getContext("2d");
  }
  function draw2DFallback(canvas, ctxRef, source) {
    if (!source) return ctxRef;
    const ctx = ctxRef || canvas.getContext("2d");
    if (!ctx) return null;
    try {
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    } catch {
    }
    return ctx;
  }
  var demoCanvas = document.createElement("canvas");
  demoCanvas.width = 480;
  demoCanvas.height = 270;
  var demoCtx = demoCanvas.getContext("2d");
  var lastDemoTimeDrawn = -1;
  function drawGlowOrb(ctx, x, y, r, innerColor, outerColor) {
    const halo = ctx.createRadialGradient(x, y, r * 0.25, x, y, r * 1.9);
    halo.addColorStop(0, innerColor);
    halo.addColorStop(0.55, outerColor);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  function updateDemoFrame(time) {
    if (Math.abs(time - lastDemoTimeDrawn) < 5e-3) return demoCanvas;
    lastDemoTimeDrawn = time;
    const W = demoCanvas.width, H = demoCanvas.height;
    const t = time;
    const grad = demoCtx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, `hsl(${t * 35 % 360}, 65%, 11%)`);
    grad.addColorStop(0.5, `hsl(${(t * 35 + 50) % 360}, 60%, 7%)`);
    grad.addColorStop(1, `hsl(${(t * 35 + 110) % 360}, 75%, 13%)`);
    demoCtx.fillStyle = grad;
    demoCtx.fillRect(0, 0, W, H);
    demoCtx.save();
    demoCtx.translate(W / 2, H / 2);
    for (let r = 5; r >= 1; r--) {
      const radius = (t * 55 + r * 44) % 210;
      demoCtx.beginPath();
      demoCtx.arc(0, 0, Math.max(1, radius), 0, Math.PI * 2);
      demoCtx.strokeStyle = `hsla(${(t * 50 + r * 45) % 360}, 90%, 65%, ${Math.max(0, 1 - radius / 210)})`;
      demoCtx.lineWidth = 3;
      demoCtx.stroke();
    }
    const x1 = Math.cos(t * 2) * (W * 0.28);
    const y1 = Math.sin(t * 1.6) * (H * 0.28);
    drawGlowOrb(demoCtx, x1, y1, 28, "#00e0a4", "rgba(0, 224, 164, 0.35)");
    const x2 = -Math.cos(t * 1.7) * (W * 0.28);
    const y2 = -Math.sin(t * 2.2) * (H * 0.28);
    drawGlowOrb(demoCtx, x2, y2, 32, "#7c5cff", "rgba(124, 92, 255, 0.35)");
    demoCtx.restore();
    demoCtx.save();
    demoCtx.textAlign = "center";
    demoCtx.lineJoin = "round";
    demoCtx.font = "900 28px sans-serif";
    demoCtx.lineWidth = 5;
    demoCtx.strokeStyle = "rgba(0,0,0,0.85)";
    demoCtx.strokeText("PRISM \xB7 FX", W / 2, H / 2 - 6);
    demoCtx.fillStyle = "#ffffff";
    demoCtx.fillText("PRISM \xB7 FX", W / 2, H / 2 - 6);
    demoCtx.font = "800 10.5px sans-serif";
    demoCtx.lineWidth = 3;
    demoCtx.strokeText("TIKTOK VIRAL SHADER STUDIO", W / 2, H / 2 + 16);
    demoCtx.fillStyle = "#00e0a4";
    demoCtx.fillText("TIKTOK VIRAL SHADER STUDIO", W / 2, H / 2 + 16);
    demoCtx.restore();
    return demoCanvas;
  }
  var toastTimer = null;
  function toast(msg, isErr = false) {
    el.toast.textContent = msg;
    el.toast.classList.toggle("err", isErr);
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, isErr ? 4e3 : 2500);
  }
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
  }
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function paramsBag() {
    return Object.assign({}, state.params, {
      keyColor: state.keyColor,
      keyBg: state.keyBg,
      keyBgColor: state.keyBgColor
    });
  }
  function hashAngle(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
    return h;
  }
  var FX_EMOJIS = {
    timewarp: "\u{1F300}",
    boldglamour: "\u2728",
    aianime: "\u{1F38C}",
    kirakira: "\u{1F48E}",
    camcorder90s: "\u{1F4FC}",
    super8film: "\u{1F39E}\uFE0F",
    cyberpunk: "\u{1F576}\uFE0F",
    fisheye: "\u{1F41F}",
    softpastelhaze: "\u{1F338}",
    velocityzoom: "\u{1F4A5}",
    prism: "\u{1F308}",
    glitch: "\u26A1",
    vapor: "\u{1F334}",
    punch: "\u{1F94A}",
    mirage: "\u{1FA9E}",
    kaleido: "\u{1F52E}",
    blockbuster: "\u{1F3AC}",
    noir: "\u{1F5A4}",
    ethereal: "\u{1F54A}\uFE0F",
    goldenhour: "\u{1F305}",
    vhs: "\u{1F4FC}",
    crt: "\u{1F4FA}",
    pixel: "\u{1F47E}",
    thermal: "\u{1F321}\uFE0F",
    blueprint: "\u{1F4D0}",
    poptone: "\u{1F3A8}",
    chromashift: "\u{1F3AD}",
    disco: "\u{1F57A}",
    laser: "\u26A1",
    spotlight: "\u{1F526}",
    godrays: "\u2600\uFE0F",
    lensflare: "\u{1F4AB}",
    lightsweep: "\u2728",
    neonpulse: "\u{1F49C}",
    aurora: "\u{1F30C}",
    sparkle: "\u2728",
    rain: "\u{1F327}\uFE0F",
    rainwindow: "\u{1FA9F}",
    storm: "\u26C8\uFE0F",
    snow: "\u2744\uFE0F",
    fireflies: "\u{1F31F}",
    fog: "\u{1F32B}\uFE0F",
    roto: "\u{1F7E9}",
    kenburns: "\u{1F3A5}",
    shake: "\u{1F4F3}",
    original: "\u26AA"
  };
  function switchView(viewName) {
    if (state.activeView === "camera" && viewName !== "camera") {
      stopCamera();
    }
    state.activeView = viewName;
    $$(".b-tab").forEach((t) => t.classList.toggle("active", t.dataset.view === viewName));
    $$(".view-panel").forEach((p) => p.classList.remove("active"));
    if (viewName === "studio") {
      el.viewStudio.classList.add("active");
      stopCamera();
      if (state.hasMedia && state.mediaType === "video" && state.isPlaying && el.video.paused) {
        el.video.play().catch(() => {
        });
      }
      scheduleStudioLoop();
    } else if (viewName === "camera") {
      el.viewCamera.classList.add("active");
      if (state.hasMedia && state.mediaType === "video") el.video.pause();
      startCamera();
    } else if (viewName === "bulk") {
      el.viewBulk.classList.add("active");
      renderBulkQueueUI();
    } else if (viewName === "cloud") {
      el.viewCloud.classList.add("active");
      renderCloudProjectsUI();
    }
  }
  $$(".b-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  $("#brandBtn").addEventListener("click", () => switchView("studio"));
  el.btnCamClose.addEventListener("click", () => switchView("studio"));
  el.btnCamGallery.addEventListener("click", () => switchView("studio"));
  var PANE_IDS = {
    effects: "paneEffects",
    templates: "paneTemplates",
    color: "paneColor",
    text: "paneText",
    trans: "paneTransitions",
    chroma: "paneChroma",
    media: "paneMedia"
  };
  function switchStudioPane(paneName) {
    state.activeStudioPane = paneName;
    const targetId = PANE_IDS[paneName] || `pane${paneName.charAt(0).toUpperCase() + paneName.slice(1)}`;
    $$(".st-tab").forEach((t) => t.classList.toggle("active", t.dataset.pane === paneName));
    $$(".st-pane").forEach((p) => p.classList.toggle("active", p.id === targetId));
  }
  $$(".st-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchStudioPane(btn.dataset.pane));
  });
  var ASPECT_RATIOS = ["9:16", "1:1", "16:9"];
  function toggleAspectRatio() {
    const curIdx = ASPECT_RATIOS.indexOf(state.aspect);
    const next = ASPECT_RATIOS[(curIdx + 1) % ASPECT_RATIOS.length];
    applyAspectRatio(next);
    toast(`Aspect ratio: ${next}`);
  }
  el.btnAspectToggle.addEventListener("click", toggleAspectRatio);
  function applyAspectRatio(aspect) {
    state.aspect = aspect;
    el.aspectLabel.textContent = aspect;
    el.selAspect.value = aspect;
    el.aspectTag.textContent = `${aspect} ${aspect === "9:16" ? "TIKTOK" : aspect === "1:1" ? "SQUARE" : "CINEMA"}`;
    let targetW = 640;
    let targetH = 360;
    if (aspect === "9:16") {
      targetW = 360;
      targetH = 640;
    } else if (aspect === "16:9") {
      targetW = 640;
      targetH = 360;
    } else if (aspect === "1:1") {
      targetW = 480;
      targetH = 480;
    }
    const pw = Math.round(targetW / 2) * 2;
    const ph = Math.round(targetH / 2) * 2;
    el.preview.width = pw;
    el.preview.height = ph;
    if (renderer) renderer.resize(pw, ph);
    el.exportCanvas.width = pw;
    el.exportCanvas.height = ph;
    if (exportRenderer) exportRenderer.resize(pw, ph);
    el.textCanvas.width = pw;
    el.textCanvas.height = ph;
  }
  el.selAspect.addEventListener("change", (e) => applyAspectRatio(e.target.value));
  var fxCards = /* @__PURE__ */ new Map();
  var currentGalleryCat = "all";
  function buildCategoryChips() {
    el.fxCategoryBar.innerHTML = "";
    const allPill = document.createElement("button");
    allPill.type = "button";
    allPill.className = `cat-pill${currentGalleryCat === "all" ? " active" : ""}`;
    allPill.textContent = `All (${FX.length})`;
    allPill.addEventListener("click", () => filterGallery("all"));
    el.fxCategoryBar.appendChild(allPill);
    FX_CATEGORIES.forEach((cat) => {
      const count = FX.filter((f) => f.cat === cat).length;
      if (!count) return;
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `cat-pill${currentGalleryCat === cat ? " active" : ""}`;
      pill.textContent = `${cat} (${count})`;
      pill.addEventListener("click", () => filterGallery(cat));
      el.fxCategoryBar.appendChild(pill);
    });
  }
  function filterGallery(cat) {
    currentGalleryCat = cat;
    $$(".cat-pill").forEach((p) => {
      const isCat = p.textContent.startsWith(cat) || cat === "all" && p.textContent.startsWith("All");
      p.classList.toggle("active", isCat);
    });
    fxCards.forEach((card, id) => {
      const fx = fxById(id);
      const visible = cat === "all" || fx.cat === cat;
      card.style.display = visible ? "" : "none";
    });
  }
  function buildGallery() {
    el.gallery.innerHTML = "";
    buildCategoryChips();
    FX.forEach((fx) => {
      const card = document.createElement("button");
      card.className = `fx-card${fx.id === state.fx.id ? " active" : ""}`;
      card.type = "button";
      card.title = `${fx.name} \u2014 ${fx.blurb}`;
      const thumb = document.createElement("div");
      thumb.className = "fx-thumb";
      thumb.style.background = `linear-gradient(${hashAngle(fx.id)}deg, #182030, #281440)`;
      thumb.innerHTML = `<span class="fx-thumb-icon">${FX_EMOJIS[fx.id] || "\u2728"}</span>`;
      const label = document.createElement("div");
      label.className = "fx-label";
      label.textContent = fx.name;
      card.appendChild(thumb);
      card.appendChild(label);
      card.addEventListener("click", () => selectFX(fx));
      el.gallery.appendChild(card);
      fxCards.set(fx.id, card);
    });
  }
  function selectFX(fx) {
    state.fx = fx;
    el.fxName.textContent = fx.name;
    el.fxDesc.textContent = fx.blurb;
    if (renderer) renderer.requestEchoReset();
    if (exportRenderer) exportRenderer.requestEchoReset();
    if (camRenderer) camRenderer.requestEchoReset();
    fxCards.forEach((c) => c.classList.remove("active"));
    const card = fxCards.get(fx.id);
    if (card) card.classList.add("active");
    $$(".cam-bubble").forEach((b) => b.classList.toggle("active", b.dataset.id === fx.id));
  }
  var activeTemplateId = null;
  function buildTemplatesGrid() {
    el.templatesGrid.innerHTML = "";
    TEMPLATES.forEach((tpl) => {
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.tplId = tpl.id;
      card.className = `tpl-card${activeTemplateId === tpl.id ? " active" : ""}`;
      card.innerHTML = `
      <span class="tpl-badge">${tpl.tag}</span>
      <strong class="tpl-title">${tpl.name}</strong>
      <p class="tpl-desc">${tpl.desc}</p>
    `;
      card.addEventListener("click", () => {
        applyTemplate(tpl);
        toast(`Applied: ${tpl.name}`);
      });
      el.templatesGrid.appendChild(card);
    });
  }
  function applyTemplate(tpl) {
    activeTemplateId = tpl.id;
    $$(".tpl-card").forEach((c) => c.classList.toggle("active", c.dataset.tplId === tpl.id));
    const fx = fxById(tpl.fxId || tpl.fx);
    if (fx) selectFX(fx);
    if (tpl.aspect && ASPECT_RATIOS.includes(tpl.aspect)) {
      applyAspectRatio(tpl.aspect);
    }
    if (tpl.params) {
      Object.assign(state.params, tpl.params);
      syncSlidersToState();
    }
    if (tpl.text) {
      Object.assign(state.text, tpl.text);
      syncTextToState();
    }
    if (tpl.trans) {
      Object.assign(state.trans, tpl.trans);
      syncTransToState();
    }
  }
  var camFilterCat = "all";
  function buildCameraFilterStrip(cat = "all") {
    camFilterCat = cat;
    el.camFilterStrip.innerHTML = "";
    const list = cat === "all" ? FX : FX.filter((f) => f.cat === cat || cat === "TikTok Trending" && f.cat.includes("TikTok"));
    list.forEach((fx) => {
      const bubble = document.createElement("button");
      bubble.type = "button";
      bubble.className = `cam-bubble${fx.id === state.fx.id ? " active" : ""}`;
      bubble.dataset.id = fx.id;
      bubble.innerHTML = `
      <span class="cam-bubble-icon">${FX_EMOJIS[fx.id] || "\u2728"}</span>
      <span class="cam-bubble-name">${fx.name.split(" ")[0]}</span>
    `;
      bubble.title = fx.name;
      bubble.addEventListener("click", () => {
        selectFX(fx);
        $$(".cam-bubble").forEach((b) => b.classList.remove("active"));
        bubble.classList.add("active");
      });
      el.camFilterStrip.appendChild(bubble);
    });
  }
  $$(".cam-cat-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".cam-cat-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      buildCameraFilterStrip(btn.dataset.cat);
    });
  });
  var camRafId = null;
  var camFrameImg = new Image();
  var camFrameReady = false;
  var camFrameInFlight = false;
  var lastFetchedCamSeq = 0;
  camFrameImg.onload = () => {
    camFrameInFlight = false;
    if (camFrameImg.naturalWidth > 0 && camFrameImg.naturalHeight > 0) {
      camFrameReady = true;
      const nw = Math.round(camFrameImg.naturalWidth / 2) * 2;
      const nh = Math.round(camFrameImg.naturalHeight / 2) * 2;
      if (el.camCanvas.width !== nw || el.camCanvas.height !== nh) {
        el.camCanvas.width = nw;
        el.camCanvas.height = nh;
        if (camRenderer) {
          camRenderer.resize(nw, nh);
        } else {
          try {
            camRenderer = new FXRenderer(el.camCanvas);
            camRenderer.resize(nw, nh);
          } catch {
            camRenderer = null;
          }
        }
      }
    }
  };
  camFrameImg.onerror = () => {
    camFrameInFlight = false;
  };
  window.onNativeCameraReady = () => {
    if (state.activeView !== "camera") return;
    state.camNativeActive = true;
    state.camUseDemoFeed = false;
    toast(`Camera active (${(state.camFacing || "user") === "user" ? "Selfie" : "Back"})`);
  };
  window.onNativeCameraUnavailable = () => {
    state.camNativeActive = false;
    state.camUseDemoFeed = true;
    toast("Live camera demo feed active");
    scheduleCameraLoop();
  };
  window.onNativeCameraDenied = () => {
    state.camNativeActive = false;
    state.camUseDemoFeed = true;
    toast("Camera permission denied \u2014 using demo filter feed");
    scheduleCameraLoop();
  };
  function scheduleCameraLoop() {
    if (camRafId !== null || state.activeView !== "camera" || state.appPaused) return;
    camRafId = requestAnimationFrame(cameraRenderLoop);
  }
  function startCamera() {
    try {
      buildCameraFilterStrip(camFilterCat || "all");
      if (state.camUseDemoFeed) {
        if (window.AndroidBridge && typeof window.AndroidBridge.stopNativeCamera === "function") {
          window.AndroidBridge.stopNativeCamera();
        }
        state.camNativeActive = false;
        camFrameReady = false;
        camFrameInFlight = false;
        lastFetchedCamSeq = 0;
        toast("Using demo feed for live camera filters");
        scheduleCameraLoop();
        return;
      }
      const facing = state.camFacing || "user";
      if (window.AndroidBridge && typeof window.AndroidBridge.startNativeCamera === "function") {
        camFrameReady = false;
        camFrameInFlight = false;
        lastFetchedCamSeq = 0;
        window.AndroidBridge.startNativeCamera(facing);
        scheduleCameraLoop();
        return;
      }
      state.camNativeActive = false;
      state.camUseDemoFeed = true;
      toast("Live camera demo feed active");
      scheduleCameraLoop();
    } catch (err) {
      console.warn("Camera startup error, enabling demo feed:", err);
      state.camNativeActive = false;
      state.camUseDemoFeed = true;
      toast("Live camera demo feed active");
      scheduleCameraLoop();
    }
  }
  function stopCamera() {
    if (camRafId !== null) {
      cancelAnimationFrame(camRafId);
      camRafId = null;
    }
    if (state.camRecording) {
      stopCamRecording();
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.stopNativeCamera === "function") {
      try {
        window.AndroidBridge.stopNativeCamera();
      } catch {
      }
    }
    state.camNativeActive = false;
    camFrameReady = false;
    camFrameInFlight = false;
    lastFetchedCamSeq = 0;
    if (state.camStream) {
      state.camStream.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
        }
      });
      state.camStream = null;
    }
    if (el.camVideo) {
      try {
        el.camVideo.pause();
        el.camVideo.srcObject = null;
      } catch {
      }
    }
    if (camRenderer) {
      camRenderer.destroy();
      camRenderer = null;
    }
  }
  var TARGET_FRAME_MS = 32;
  var camTime = 0;
  var lastCamTickMs = 0;
  var lastCamRenderMs = 0;
  function pollNativeCameraFrame() {
    if (state.camUseDemoFeed || camFrameInFlight || !window.AndroidBridge || typeof window.AndroidBridge.getNativeCameraFrameSeq !== "function") {
      return;
    }
    const seq = Number(window.AndroidBridge.getNativeCameraFrameSeq()) || 0;
    if (seq > lastFetchedCamSeq) {
      lastFetchedCamSeq = seq;
      camFrameInFlight = true;
      camFrameImg.src = `/cam-frame.jpg?s=${seq}`;
    }
  }
  function renderCameraFrame(nowMs = performance.now()) {
    const dt = lastCamTickMs ? clamp((nowMs - lastCamTickMs) / 1e3, 1e-3, 0.1) : 0.033;
    lastCamTickMs = nowMs;
    camTime += dt;
    pollNativeCameraFrame();
    let sourceToDraw = null;
    const isNativeReady = !state.camUseDemoFeed && camFrameReady && camFrameImg.complete && camFrameImg.naturalWidth > 0 && camFrameImg.naturalHeight > 0;
    if (isNativeReady) {
      sourceToDraw = camFrameImg;
    } else {
      sourceToDraw = updateDemoFrame(camTime);
    }
    if (sourceToDraw) {
      if (!camRenderer && !camFallbackCtx) {
        el.camCanvas.width = 406;
        el.camCanvas.height = 720;
        try {
          camRenderer = new FXRenderer(el.camCanvas);
        } catch {
          camRenderer = null;
          camFallbackCtx = el.camCanvas.getContext("2d");
        }
      }
      if (camRenderer) {
        try {
          const ok = camRenderer.render(state.fx, sourceToDraw, camTime, paramsBag());
          if (!ok && camRenderer.contextLost) {
            draw2DFallback(el.camCanvas, camFallbackCtx, sourceToDraw);
          }
        } catch (e) {
          console.warn("Cam render error:", e);
        }
      } else {
        camFallbackCtx = draw2DFallback(el.camCanvas, camFallbackCtx, sourceToDraw);
      }
    }
  }
  function cameraRenderLoop(now) {
    camRafId = null;
    if (state.activeView !== "camera" || state.appPaused) return;
    if (now - lastCamRenderMs >= TARGET_FRAME_MS) {
      lastCamRenderMs = now;
      renderCameraFrame(now);
    }
    scheduleCameraLoop();
  }
  el.btnCamFlip.addEventListener("click", () => {
    state.camFacing = state.camFacing === "user" ? "environment" : "user";
    state.camUseDemoFeed = false;
    startCamera();
  });
  el.btnCamMic.addEventListener("click", () => {
    state.camMic = !state.camMic;
    el.btnCamMic.textContent = state.camMic ? "\u{1F3A4}" : "\u{1F507}";
    toast(state.camMic ? "Audio capture unmuted" : "Audio capture muted");
  });
  el.btnCamTimer.addEventListener("click", () => {
    if (state.camTimerSec === 0) state.camTimerSec = 3;
    else if (state.camTimerSec === 3) state.camTimerSec = 5;
    else state.camTimerSec = 0;
    el.btnCamTimer.textContent = `\u23F1 ${state.camTimerSec}s`;
  });
  el.btnCamDemoFeed.addEventListener("click", () => {
    state.camUseDemoFeed = !state.camUseDemoFeed;
    toast(state.camUseDemoFeed ? "Using Demo Feed" : "Connecting Camera");
    startCamera();
  });
  el.btnCamSnap.addEventListener("click", () => {
    try {
      renderCameraFrame(performance.now());
      const dataUrl = el.camCanvas.toDataURL("image/png");
      const filename = `PRISM-SNAP-${state.fx.id}-${Date.now()}.png`;
      if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === "function") {
        window.AndroidBridge.saveMedia(dataUrl, filename, "image/png");
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = filename;
        a.click();
        toast("Snapshot captured!");
      }
    } catch (err) {
      console.error("Snap error:", err);
      toast("Snap failed", true);
    }
  });
  el.btnCamShutter.addEventListener("click", async () => {
    if (state.camRecording) {
      stopCamRecording();
    } else {
      if (state.camTimerSec > 0) {
        toast(`Recording in ${state.camTimerSec}s\u2026`);
        await new Promise((r) => setTimeout(r, state.camTimerSec * 1e3));
        if (state.activeView !== "camera") return;
      }
      startCamRecording();
    }
  });
  function startCamRecording() {
    state.camRecording = true;
    el.btnCamShutter.classList.add("recording");
    el.camRecIndicator.classList.add("active");
    state.camChunks = [];
    state.camRecStartTime = performance.now();
    if (typeof el.camCanvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      toast("Video capture unsupported \u2014 saving snapshot instead");
      stopCamRecording();
      el.btnCamSnap.click();
      return;
    }
    const stream = el.camCanvas.captureStream(24);
    const mime = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
    try {
      state.camRecorder = new MediaRecorder(stream, mime ? { mimeType: mime } : void 0);
    } catch {
      state.camRecorder = new MediaRecorder(stream);
    }
    state.camRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.camChunks.push(e.data);
    };
    state.camRecorder.onstop = () => {
      const ext = mime.includes("mp4") ? "mp4" : "webm";
      const type = mime || "video/webm";
      const blob = new Blob(state.camChunks, { type });
      const filename = `PRISM-CAM-${state.fx.id}-${Date.now()}.${ext}`;
      saveBlobToGallery(blob, filename, type);
    };
    state.camRecorder.start(250);
    state.camRecInterval = setInterval(() => {
      const s = Math.floor((performance.now() - state.camRecStartTime) / 1e3);
      const m = Math.floor(s / 60);
      el.camRecTimer.textContent = `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 500);
  }
  function stopCamRecording() {
    state.camRecording = false;
    el.btnCamShutter.classList.remove("recording");
    el.camRecIndicator.classList.remove("active");
    clearInterval(state.camRecInterval);
    el.camRecTimer.textContent = "00:00";
    if (state.camRecorder && state.camRecorder.state !== "inactive") {
      try {
        state.camRecorder.stop();
      } catch {
      }
    }
  }
  var originalFX = fxById("original");
  var lastSeekT = 0;
  var studioRafId = null;
  var lastStudioTickMs = 0;
  var lastStudioRenderMs = 0;
  function scheduleStudioLoop() {
    if (studioRafId !== null || state.activeView !== "studio" || state.appPaused) return;
    studioRafId = requestAnimationFrame(studioRenderLoop);
  }
  function getCurrentStudioTimeAndSource(dt) {
    let curT = 0;
    let sourceElement = null;
    if (state.mediaType === "demo") {
      if (state.isPlaying && dt > 0) {
        state.demoTime = (state.demoTime + dt) % state.duration;
      }
      curT = state.demoTime;
      sourceElement = updateDemoFrame(curT);
    } else if (state.mediaType === "video") {
      if (el.video.readyState < 2) return { curT: el.video.currentTime || 0, sourceElement: null };
      curT = el.video.currentTime;
      sourceElement = el.video;
      if (!el.video.paused && curT >= state.trim.end - 0.03) {
        if (state.loop) el.video.currentTime = state.trim.start;
        else {
          el.video.pause();
          setPlaying(false);
        }
      }
    } else if (state.mediaType === "image") {
      if (state.isPlaying && dt > 0) {
        state.imageAnimTime = (state.imageAnimTime + dt) % state.duration;
      }
      curT = state.imageAnimTime;
      sourceElement = state.imageElement;
    }
    return { curT, sourceElement };
  }
  function renderStudioFrameOnce(dt = 0) {
    const { curT, sourceElement } = getCurrentStudioTimeAndSource(dt);
    if (!sourceElement) return;
    if (Math.abs(curT - lastSeekT) > 0.75) {
      if (renderer) renderer.requestEchoReset();
    }
    lastSeekT = curT;
    const bag = paramsBag();
    const s = state.trim.start;
    const e = state.trim.end;
    const durT = Math.max(0.05, state.trans.dur);
    bag.trans = {
      inType: state.trans.inType,
      outType: state.trans.outType,
      inVis: state.trans.inType === 0 ? 1 : clamp((curT - s) / durT, 0, 1),
      outVis: state.trans.outType === 0 ? 1 : clamp((e - curT) / durT, 0, 1)
    };
    const textLayer = drawTextFrame(curT);
    if (renderer) {
      const ok = renderer.render(state.compare ? originalFX : state.fx, sourceElement, curT, bag, textLayer);
      if (!ok && renderer.contextLost) {
        previewFallbackCtx = draw2DFallback(el.preview, previewFallbackCtx, sourceElement);
      }
    } else {
      previewFallbackCtx = draw2DFallback(el.preview, previewFallbackCtx, sourceElement);
    }
    updateTimelineUI(curT);
  }
  function studioRenderLoop(now) {
    studioRafId = null;
    if (state.activeView !== "studio" || state.exporting || state.appPaused) return;
    if (now - lastStudioRenderMs >= TARGET_FRAME_MS) {
      const dt = lastStudioTickMs ? clamp((now - lastStudioTickMs) / 1e3, 1e-3, 0.1) : 0.033;
      lastStudioTickMs = now;
      lastStudioRenderMs = now;
      renderStudioFrameOnce(dt);
    }
    scheduleStudioLoop();
  }
  window.onAppPause = function() {
    state.appPaused = true;
    if (studioRafId !== null) {
      cancelAnimationFrame(studioRafId);
      studioRafId = null;
    }
    if (camRafId !== null) {
      cancelAnimationFrame(camRafId);
      camRafId = null;
    }
    if (state.mediaType === "video" && el.video && !el.video.paused) {
      try {
        el.video.pause();
      } catch {
      }
    }
  };
  window.onAppResume = function() {
    state.appPaused = false;
    lastStudioTickMs = 0;
    lastCamTickMs = 0;
    if (state.activeView === "studio") {
      if (state.mediaType === "video" && state.isPlaying && el.video.paused) {
        el.video.play().catch(() => {
        });
      }
      scheduleStudioLoop();
    } else if (state.activeView === "camera") {
      if (!state.camUseDemoFeed) {
        startCamera();
      } else {
        scheduleCameraLoop();
      }
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) window.onAppPause();
    else window.onAppResume();
  });
  scheduleStudioLoop();
  function loadVideo(url) {
    el.video.src = url;
    el.video.load();
    el.video.onloadedmetadata = () => {
      state.hasMedia = true;
      state.mediaType = "video";
      state.imageElement = null;
      state.duration = el.video.duration || 10;
      state.trim = { start: 0, end: state.duration };
      setPlaying(true);
      el.video.play().catch(() => {
      });
      applyAspectRatio(state.aspect);
      toast(`Loaded video (${fmt(state.duration)})`);
    };
  }
  function loadImage(url) {
    const img = new Image();
    img.onload = () => {
      state.hasMedia = true;
      state.mediaType = "image";
      state.imageElement = img;
      state.duration = 5;
      state.trim = { start: 0, end: 5 };
      setPlaying(true);
      applyAspectRatio(state.aspect);
      toast(`Loaded photo (${img.naturalWidth}\xD7${img.naturalHeight})`);
    };
    img.src = url;
  }
  function loadSampleDemo() {
    state.hasMedia = true;
    state.mediaType = "demo";
    state.imageElement = null;
    state.duration = 6;
    state.trim = { start: 0, end: 6 };
    state.demoTime = 0;
    setPlaying(true);
    applyAspectRatio(state.aspect);
    toast("Sample video clip active!");
  }
  function handleFileSelection(file) {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      toast("Please select an MP4, MOV, WebM, PNG, or JPG file.", true);
      return;
    }
    const url = URL.createObjectURL(file);
    state.fileName = file.name.replace(/\.[^/.]+$/, "");
    if (isImage) loadImage(url);
    else loadVideo(url);
  }
  el.fileInput.addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (f) handleFileSelection(f);
    el.fileInput.value = "";
  });
  el.btnImport.addEventListener("click", () => el.fileInput.click());
  el.btnImport2.addEventListener("click", () => el.fileInput.click());
  el.btnDemo.addEventListener("click", loadSampleDemo);
  el.btnDemo2.addEventListener("click", loadSampleDemo);
  function setPlaying(p) {
    state.isPlaying = p;
    el.icoPlay.hidden = p;
    el.icoPause.hidden = !p;
    el.playOverlay.hidden = p;
  }
  function togglePlay() {
    if (state.mediaType === "video") {
      if (el.video.paused) {
        el.video.play().catch(() => {
        });
        setPlaying(true);
      } else {
        el.video.pause();
        setPlaying(false);
      }
    } else {
      setPlaying(!state.isPlaying);
    }
  }
  el.btnPlay.addEventListener("click", togglePlay);
  el.stage.addEventListener("click", (e) => {
    if (e.target.closest(".transport")) return;
    togglePlay();
  });
  el.btnLoop.addEventListener("click", () => {
    state.loop = !state.loop;
    el.btnLoop.dataset.on = String(state.loop);
  });
  el.btnMute.addEventListener("click", () => {
    el.video.muted = !el.video.muted;
    el.btnMute.textContent = el.video.muted ? "Muted" : "Vol";
  });
  var startCompare = () => {
    state.compare = true;
    el.compareTag.hidden = false;
  };
  var endCompare = () => {
    state.compare = false;
    el.compareTag.hidden = true;
  };
  el.btnCompare.addEventListener("pointerdown", startCompare);
  el.btnCompare.addEventListener("pointerup", endCompare);
  el.btnCompare.addEventListener("pointercancel", endCompare);
  function updateTimelineUI(curT) {
    const dur = state.duration || 6;
    el.tCur.textContent = fmt(curT);
    el.tDur.textContent = fmt(dur);
    const pct = clamp(curT / dur, 0, 1) * 100;
    el.tlFill.style.width = `${pct}%`;
    el.tlHead.style.left = `${pct}%`;
    const sPct = clamp(state.trim.start / dur, 0, 1) * 100;
    const ePct = clamp(state.trim.end / dur, 0, 1) * 100;
    el.tlStart.style.left = `${sPct}%`;
    el.tlEnd.style.left = `${ePct}%`;
  }
  var isDraggingTL = false;
  el.tlTrack.addEventListener("pointerdown", (e) => {
    isDraggingTL = true;
    const rect = el.tlTrack.getBoundingClientRect();
    const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    seekTo(frac * state.duration);
    el.tlTrack.setPointerCapture(e.pointerId);
  });
  el.tlTrack.addEventListener("pointermove", (e) => {
    if (!isDraggingTL) return;
    const rect = el.tlTrack.getBoundingClientRect();
    const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    seekTo(frac * state.duration);
  });
  el.tlTrack.addEventListener("pointerup", () => {
    isDraggingTL = false;
  });
  function seekTo(t) {
    if (state.mediaType === "video") el.video.currentTime = t;
    else if (state.mediaType === "demo") state.demoTime = t;
    else state.imageAnimTime = t;
  }
  function bindSlider(slider, output, paramKey, scale = 1, suffix = "%") {
    slider.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      state.params[paramKey] = val;
      output.textContent = `${Math.round(val * scale)}${suffix}`;
    });
  }
  bindSlider(el.sIntensity, el.oIntensity, "intensity", 100, "%");
  bindSlider(el.sGrain, el.oGrain, "grain", 100, "%");
  bindSlider(el.sVignette, el.oVignette, "vignette", 100, "%");
  bindSlider(el.sSpeed, el.oSpeed, "speed", 1, "\xD7");
  bindSlider(el.sBright, el.oBright, "bright", 1, "");
  bindSlider(el.sContrast, el.oContrast, "contrast", 1, "");
  bindSlider(el.sSat, el.oSat, "saturate", 100, "%");
  bindSlider(el.sEcho, el.oEcho, "echo", 100, "%");
  bindSlider(el.sKeyTol, el.oKeyTol, "keyTol", 1, "");
  bindSlider(el.sKeySoft, el.oKeySoft, "keySoft", 1, "");
  el.resetGrade.addEventListener("click", () => {
    Object.assign(state.params, DEFAULTS.grade, { grain: DEFAULTS.fx.grain, vignette: DEFAULTS.fx.vignette });
    syncSlidersToState();
    toast("Reset color grade");
  });
  function syncSlidersToState() {
    el.sIntensity.value = state.params.intensity;
    el.oIntensity.textContent = `${Math.round(state.params.intensity * 100)}%`;
    el.sGrain.value = state.params.grain;
    el.oGrain.textContent = `${Math.round(state.params.grain * 100)}%`;
    el.sVignette.value = state.params.vignette;
    el.oVignette.textContent = `${Math.round(state.params.vignette * 100)}%`;
    el.sBright.value = state.params.bright;
    el.oBright.textContent = String(state.params.bright);
    el.sContrast.value = state.params.contrast;
    el.oContrast.textContent = String(state.params.contrast);
    el.sSat.value = state.params.saturate;
    el.oSat.textContent = `${Math.round(state.params.saturate * 100)}%`;
    el.sSpeed.value = state.params.speed;
    el.oSpeed.textContent = `${state.params.speed}\xD7`;
    el.sEcho.value = state.params.echo;
    el.oEcho.textContent = `${Math.round(state.params.echo * 100)}%`;
  }
  el.textOn.addEventListener("change", (e) => {
    state.text.enabled = e.target.checked;
  });
  el.textTitle.addEventListener("input", (e) => {
    state.text.title = e.target.value;
  });
  el.textSub.addEventListener("input", (e) => {
    state.text.sub = e.target.value;
  });
  el.textPreset.addEventListener("change", (e) => {
    state.text.preset = e.target.value;
  });
  el.textColor.addEventListener("input", (e) => {
    state.text.color = e.target.value;
  });
  el.sTextSize.addEventListener("input", (e) => {
    state.text.size = parseFloat(e.target.value);
    el.oTextSize.textContent = `${state.text.size}\xD7`;
  });
  el.transIn.addEventListener("change", (e) => {
    state.trans.inType = parseInt(e.target.value, 10);
  });
  el.transOut.addEventListener("change", (e) => {
    state.trans.outType = parseInt(e.target.value, 10);
  });
  el.sTransDur.addEventListener("input", (e) => {
    state.trans.dur = parseFloat(e.target.value);
    el.oTransDur.textContent = `${state.trans.dur.toFixed(1)}s`;
  });
  function syncTextToState() {
    el.textOn.checked = state.text.enabled;
    el.textTitle.value = state.text.title || "";
    el.textSub.value = state.text.sub || "";
    el.textPreset.value = state.text.preset || "fadeUp";
    el.textColor.value = state.text.color || "#7cffe0";
    el.sTextSize.value = state.text.size || 1;
    el.oTextSize.textContent = `${state.text.size || 1}\xD7`;
  }
  function syncTransToState() {
    el.transIn.value = state.trans.inType;
    el.transOut.value = state.trans.outType;
    el.sTransDur.value = state.trans.dur;
    el.oTransDur.textContent = `${state.trans.dur}s`;
  }
  $$("#keySwatches .swatch").forEach((sw) => {
    sw.addEventListener("click", () => {
      $$("#keySwatches .swatch").forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
      state.keyColor = sw.dataset.rgb.split(",").map(Number);
    });
  });
  el.keyBg.addEventListener("change", (e) => {
    state.keyBg = parseInt(e.target.value, 10);
  });
  function drawTextFrame(curT) {
    if (!state.text.enabled || !state.text.title && !state.text.sub) return null;
    const cv = el.textCanvas;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    const t = Math.max(0, curT - state.trim.start);
    let title = state.text.title || "";
    const sub = state.text.sub || "";
    const preset = state.text.preset || "fadeUp";
    const baseSize = cv.width / 15 * (state.text.size || 1);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    let alpha = clamp(t / 0.45, 0, 1);
    let yOffset = 0;
    let xOffset = 0;
    let scale = 1;
    if (preset === "fadeUp") {
      const p = clamp(t / 0.5, 0, 1);
      alpha = p;
      yOffset = (1 - p) * 24;
    } else if (preset === "blurIn") {
      const p = clamp(t / 0.55, 0, 1);
      alpha = p * p;
      scale = 1.15 - 0.15 * p;
    } else if (preset === "zoomPop") {
      const p = clamp(t / 0.35, 0, 1);
      const bounce = p < 0.7 ? p / 0.7 * 1.12 : 1.12 - (p - 0.7) / 0.3 * 0.12;
      scale = bounce;
    } else if (preset === "typewriter") {
      const count = Math.max(1, Math.floor(t * 18));
      title = title.slice(0, count);
      alpha = 1;
    } else if (preset === "glitch") {
      if (t < 0.6) {
        xOffset = Math.sin(t * 90) * (1 - t / 0.6) * 12;
      }
      alpha = 1;
    } else if (preset === "neonPulse") {
      scale = 1 + Math.sin(t * 6) * 0.03;
      alpha = 0.85 + 0.15 * Math.sin(t * 8);
    }
    ctx.globalAlpha = alpha;
    ctx.translate(cv.width / 2 + xOffset, cv.height * 0.46 + yOffset);
    ctx.scale(scale, scale);
    if (preset === "meme") {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = `900 ${Math.round(baseSize * 1.05)}px sans-serif`;
      ctx.lineWidth = Math.max(4, Math.round(baseSize * 0.18));
      ctx.strokeStyle = "#000000";
      ctx.fillStyle = "#ffffff";
      if (title) {
        ctx.strokeText(title.toUpperCase(), cv.width / 2, cv.height * 0.14);
        ctx.fillText(title.toUpperCase(), cv.width / 2, cv.height * 0.14);
      }
      if (sub) {
        ctx.strokeText(sub.toUpperCase(), cv.width / 2, cv.height * 0.86);
        ctx.fillText(sub.toUpperCase(), cv.width / 2, cv.height * 0.86);
      }
      ctx.restore();
      return cv;
    }
    if (preset === "karaoke" && title) {
      ctx.font = `900 ${Math.round(baseSize)}px sans-serif`;
      const w = ctx.measureText(title).width + 28;
      const h = baseSize * 1.45;
      ctx.fillStyle = state.text.color || "#00e0a4";
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(-w / 2, -h / 2, w, h, 10);
      } else {
        ctx.rect(-w / 2, -h / 2, w, h);
      }
      ctx.fill();
      ctx.fillStyle = "#090c12";
      ctx.fillText(title, 0, 0);
    } else if (title) {
      ctx.font = `900 ${Math.round(baseSize)}px sans-serif`;
      if (preset === "glitch") {
        ctx.fillStyle = "rgba(255, 0, 90, 0.75)";
        ctx.fillText(title, -3, 0);
        ctx.fillStyle = "rgba(0, 240, 255, 0.75)";
        ctx.fillText(title, 3, 0);
      }
      ctx.lineWidth = Math.max(3, Math.round(baseSize * 0.16));
      ctx.strokeStyle = preset === "neonPulse" ? state.text.color || "#7cffe0" : "rgba(0, 0, 0, 0.85)";
      ctx.strokeText(title, 0, 0);
      ctx.fillStyle = preset === "neonPulse" ? "#ffffff" : state.text.color || "#7cffe0";
      ctx.fillText(title, 0, 0);
    }
    if (sub) {
      ctx.font = `700 ${Math.round(baseSize * 0.52)}px sans-serif`;
      ctx.lineWidth = Math.max(2, Math.round(baseSize * 0.08));
      ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
      ctx.strokeText(sub, 0, baseSize * 0.95);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(sub, 0, baseSize * 0.95);
    }
    ctx.restore();
    return cv;
  }
  function showExportOverlay() {
    el.overlay.hidden = false;
    el.overlay.style.display = "flex";
    el.exportSpinner.classList.remove("done");
    el.exportTitle.textContent = "Rendering GPU Export\u2026";
    el.exportDetail.textContent = "Encoding in real time at full resolution.";
    el.exportBar.style.width = "0%";
    el.exportPct.textContent = "0%";
    el.btnCancelExport.hidden = false;
    el.btnCancelExport.style.display = "";
    el.btnDownload.hidden = true;
    el.btnDownload.style.display = "none";
    el.btnCloseExport.hidden = true;
    el.btnCloseExport.style.display = "none";
  }
  function hideExportOverlay() {
    el.overlay.hidden = true;
    el.overlay.style.display = "none";
  }
  el.btnCancelExport.addEventListener("click", () => {
    state.exportCancel = true;
  });
  el.btnCloseExport.addEventListener("click", hideExportOverlay);
  el.btnExport.addEventListener("click", () => startExport());
  el.btnExportTop.addEventListener("click", () => startExport());
  async function startExport() {
    state.exporting = true;
    state.exportCancel = false;
    showExportOverlay();
    try {
      const s = state.trim.start || 0;
      const e = state.trim.end || (state.duration || 6);
      const totalDur = Math.max(0.5, e - s);
      const fmtChoice = el.selFmt.value;
      let sourceElement = null;
      if (state.mediaType === "video") sourceElement = el.video;
      else if (state.mediaType === "demo") sourceElement = updateDemoFrame(s);
      else sourceElement = state.imageElement;
      const bag = paramsBag();
      if (fmtChoice === "png" || typeof el.preview.captureStream !== "function" || typeof MediaRecorder === "undefined") {
        const tLayer = drawTextFrame(s);
        if (renderer) renderer.render(state.fx, sourceElement, s, bag, tLayer);
        else previewFallbackCtx = draw2DFallback(el.preview, previewFallbackCtx, sourceElement);
        el.preview.toBlob((b) => {
          completeExportUI(b || new Blob([], { type: "image/png" }), "image/png", `${state.fileName}-${state.fx.id}.png`);
        }, "image/png");
        return;
      }
      let stream = null;
      try {
        stream = el.preview.captureStream(25);
      } catch {
      }
      const mime = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
      let rec = null;
      if (stream) {
        try {
          rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 25e5 } : void 0);
        } catch {
          try {
            rec = new MediaRecorder(stream);
          } catch {
          }
        }
      }
      if (!rec) {
        const tLayer = drawTextFrame(s);
        if (renderer) renderer.render(state.fx, sourceElement, s, bag, tLayer);
        el.preview.toBlob((b) => {
          completeExportUI(b || new Blob([], { type: "image/png" }), "image/png", `${state.fileName}-${state.fx.id}.png`);
        }, "image/png");
        return;
      }
      const chunks = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      let exportDone = false;
      let exportLoopId = null;
      const finalizeExport = () => {
        const ext = mime.includes("mp4") ? "mp4" : "webm";
        const filename = `${state.fileName}-${state.fx.id}-${state.aspect}.${ext}`;
        const blob = chunks.length > 0 ? new Blob(chunks, { type: mime }) : new Blob([], { type: mime });
        completeExportUI(blob, mime || "video/webm", filename);
      };
      rec.onstop = () => {
        finalizeExport();
      };
      const onExportFinish = () => {
        if (exportDone) return;
        exportDone = true;
        if (exportLoopId) cancelAnimationFrame(exportLoopId);
        try {
          if (rec.state !== "inactive") {
            rec.stop();
            return;
          }
        } catch {
        }
        finalizeExport();
      };
      rec.start(400);
      const t0 = performance.now();
      const exportLoop = () => {
        if (state.exportCancel) {
          if (exportLoopId) cancelAnimationFrame(exportLoopId);
          try {
            rec.stop();
          } catch {
          }
          state.exporting = false;
          hideExportOverlay();
          scheduleStudioLoop();
          return;
        }
        const elapsed = (performance.now() - t0) / 1e3;
        const progress = clamp(elapsed / totalDur, 0, 1);
        const curT = s + progress * totalDur;
        el.exportBar.style.width = `${Math.round(progress * 100)}%`;
        el.exportPct.textContent = `${Math.round(progress * 100)}%`;
        let frameSource = sourceElement;
        if (state.mediaType === "demo") frameSource = updateDemoFrame(curT);
        else if (state.mediaType === "video") el.video.currentTime = curT;
        const tLayer = drawTextFrame(curT);
        if (renderer) renderer.render(state.fx, frameSource, curT, bag, tLayer);
        if (elapsed >= totalDur || progress >= 1) {
          onExportFinish();
          return;
        }
        exportLoopId = requestAnimationFrame(exportLoop);
      };
      exportLoopId = requestAnimationFrame(exportLoop);
    } catch (err) {
      console.error("Export error:", err);
      state.exporting = false;
      hideExportOverlay();
      scheduleStudioLoop();
      toast("Export error: " + err.message, true);
    }
  }
  function completeExportUI(blob, mime, filename) {
    state.exporting = false;
    el.exportSpinner.classList.add("done");
    el.exportTitle.textContent = "Export Ready";
    el.exportDetail.textContent = `${filename} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`;
    el.exportBar.style.width = "100%";
    el.exportPct.textContent = "100%";
    el.btnCancelExport.hidden = true;
    el.btnCancelExport.style.display = "none";
    saveBlobToGallery(blob, filename, mime);
    el.btnDownload.hidden = false;
    el.btnDownload.style.display = "";
    el.btnDownload.href = URL.createObjectURL(blob);
    el.btnDownload.download = filename;
    el.btnCloseExport.hidden = false;
    el.btnCloseExport.style.display = "";
  }
  function saveBlobToGallery(blob, filename, mimeType) {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Data = reader.result;
      if (window.AndroidBridge && typeof window.AndroidBridge.saveMediaChunk === "function") {
        const CHUNK_SIZE = 5e5;
        const totalLen = base64Data.length;
        for (let i = 0; i < totalLen; i += CHUNK_SIZE) {
          const chunk = base64Data.substring(i, Math.min(i + CHUNK_SIZE, totalLen));
          const isFirst = i === 0;
          const isLast = i + CHUNK_SIZE >= totalLen;
          window.AndroidBridge.saveMediaChunk(chunk, isFirst, isLast, filename, mimeType);
        }
      } else if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === "function") {
        window.AndroidBridge.saveMedia(base64Data, filename, mimeType);
      } else {
        toast(`Exported: ${filename}`);
      }
    };
    reader.readAsDataURL(blob);
  }
  function renderBulkQueueUI() {
    el.bulkList.innerHTML = "";
    el.bulkCount.textContent = `${state.bulkQueue.length} jobs queued`;
    el.btnStartBulk.disabled = state.bulkQueue.length === 0 || state.bulkRunning;
    if (state.bulkQueue.length === 0) {
      el.bulkList.appendChild(el.bulkEmptyNotice);
      return;
    }
    state.bulkQueue.forEach((job, idx) => {
      const row = document.createElement("div");
      row.className = "control-card";
      row.innerHTML = `
      <div class="row-between">
        <strong>${job.fxName} (${job.aspect})</strong>
        <span class="note">${job.status || "Pending"}</span>
      </div>
      <small class="note">${job.filename}</small>
    `;
      el.bulkList.appendChild(row);
    });
  }
  el.btnBulkAddAllRatios.addEventListener("click", () => {
    ["9:16", "1:1", "16:9"].forEach((asp) => {
      state.bulkQueue.push({
        fxId: state.fx.id,
        fxName: state.fx.name,
        aspect: asp,
        filename: `${state.fileName}-${state.fx.id}-${asp}.webm`,
        status: "Ready"
      });
    });
    renderBulkQueueUI();
    toast("Added 3 ratios to bulk queue");
  });
  el.btnBulkAddTrending.addEventListener("click", () => {
    ["timewarp", "kirakira", "cyberpunk", "glitch", "disco"].forEach((id) => {
      const f = fxById(id);
      if (!f) return;
      state.bulkQueue.push({
        fxId: f.id,
        fxName: f.name,
        aspect: state.aspect,
        filename: `${state.fileName}-${f.id}-${state.aspect}.webm`,
        status: "Ready"
      });
    });
    renderBulkQueueUI();
    toast("Added top 5 TikTok looks to queue");
  });
  el.btnClearBulk.addEventListener("click", () => {
    state.bulkQueue = [];
    renderBulkQueueUI();
  });
  el.btnAddToQueue.addEventListener("click", () => {
    state.bulkQueue.push({
      fxId: state.fx.id,
      fxName: state.fx.name,
      aspect: state.aspect,
      filename: `${state.fileName}-${state.fx.id}-${state.aspect}.webm`,
      status: "Ready"
    });
    renderBulkQueueUI();
    toast(`Added ${state.fx.name} to bulk queue`);
  });
  el.btnStartBulk.addEventListener("click", async () => {
    if (state.bulkRunning || !state.bulkQueue.length) return;
    state.bulkRunning = true;
    el.btnStartBulk.disabled = true;
    toast(`Starting bulk render of ${state.bulkQueue.length} jobs\u2026`);
    for (let i = 0; i < state.bulkQueue.length; i++) {
      const job = state.bulkQueue[i];
      job.status = "Rendering\u2026";
      renderBulkQueueUI();
      const fx = fxById(job.fxId);
      if (fx) selectFX(fx);
      applyAspectRatio(job.aspect);
      renderStudioFrameOnce(0);
      await new Promise((r) => setTimeout(r, 120));
      try {
        renderStudioFrameOnce(0);
        const dataUrl = el.preview.toDataURL("image/png");
        const pngName = job.filename.replace(/\.[^/.]+$/, ".png");
        if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === "function") {
          window.AndroidBridge.saveMedia(dataUrl, pngName, "image/png");
        }
      } catch {
      }
      job.status = "Saved to Gallery \u2713";
      renderBulkQueueUI();
    }
    state.bulkRunning = false;
    el.btnStartBulk.disabled = false;
    toast("All batch jobs saved to Gallery!");
  });
  var STORAGE_KEY_PROJECTS = "prism_fx_saved_projects_v1";
  var DEFAULT_SAVED_PROJECTS = [
    { id: "def_1", name: "Viral Time Warp", fxId: "timewarp", aspect: "9:16", params: { intensity: 0.85 }, date: "Starter" },
    { id: "def_2", name: "Cyberpunk Neon", fxId: "cyberpunk", aspect: "9:16", params: { intensity: 0.88, contrast: 0.2 }, date: "Starter" },
    { id: "def_3", name: "Retro DVCAM", fxId: "camcorder90s", aspect: "1:1", params: { intensity: 0.8, grain: 0.32 }, date: "Starter" }
  ];
  function getSavedProjects() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
    }
    return [...DEFAULT_SAVED_PROJECTS];
  }
  function setSavedProjects(list) {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(list));
    } catch {
    }
  }
  function saveCurrentProjectToStore() {
    const proj = {
      id: `proj_${Date.now()}`,
      name: `${state.fx.name} Mix`,
      fxId: state.fx.id,
      aspect: state.aspect,
      params: { ...state.params },
      text: { ...state.text },
      trans: { ...state.trans },
      date: (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    const list = getSavedProjects();
    list.unshift(proj);
    setSavedProjects(list.slice(0, 24));
    renderCloudProjectsUI();
    toast(`Saved project: ${proj.name}`);
  }
  function loadProjectSnapshot(p) {
    const fx = fxById(p.fxId || "timewarp");
    if (fx) selectFX(fx);
    if (p.aspect) applyAspectRatio(p.aspect);
    if (p.params) {
      Object.assign(state.params, p.params);
      syncSlidersToState();
    }
    if (p.text) {
      Object.assign(state.text, p.text);
      syncTextToState();
    }
    if (p.trans) {
      Object.assign(state.trans, p.trans);
      syncTransToState();
    }
    switchView("studio");
    toast(`Loaded: ${p.name}`);
  }
  function renderCloudProjectsUI() {
    el.projectsGrid.innerHTML = "";
    const projs = getSavedProjects();
    projs.forEach((p) => {
      const fx = fxById(p.fxId);
      const card = document.createElement("div");
      card.className = "proj-card";
      card.innerHTML = `
      <strong>${p.name}</strong>
      <span class="note">${fx ? fx.name : p.fx || "Filter"} \xB7 ${p.aspect || "9:16"}</span>
      <small class="note">${p.date || ""}</small>
      <div class="proj-card-actions">
        <button type="button" class="btn primary sm js-load-proj">Open</button>
        <button type="button" class="btn ghost sm js-export-proj">.prism</button>
      </div>
    `;
      card.querySelector(".js-load-proj").addEventListener("click", (e) => {
        e.stopPropagation();
        loadProjectSnapshot(p);
      });
      card.querySelector(".js-export-proj").addEventListener("click", (e) => {
        e.stopPropagation();
        const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(p.name || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.prism`;
        a.click();
        toast("Exported .prism file");
      });
      card.addEventListener("click", () => loadProjectSnapshot(p));
      el.projectsGrid.appendChild(card);
    });
  }
  el.btnSaveCurrentProj.addEventListener("click", saveCurrentProjectToStore);
  if (el.btnSaveToCloud) {
    el.btnSaveToCloud.addEventListener("click", saveCurrentProjectToStore);
  }
  if (el.btnImportProjFile && el.projFileInput) {
    el.btnImportProjFile.addEventListener("click", () => el.projFileInput.click());
    el.projFileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const data = JSON.parse(txt);
        loadProjectSnapshot(data);
        const list = getSavedProjects();
        list.unshift({ ...data, id: `imp_${Date.now()}`, date: "Imported" });
        setSavedProjects(list.slice(0, 24));
        renderCloudProjectsUI();
      } catch {
        toast("Invalid .prism project file", true);
      }
      el.projFileInput.value = "";
    });
  }
  hideExportOverlay();
  buildGallery();
  buildTemplatesGrid();
  buildCameraFilterStrip("all");
  applyAspectRatio("9:16");
  syncSlidersToState();
  selectFX(fxById("timewarp"));
  loadSampleDemo();
  renderCloudProjectsUI();
  scheduleStudioLoop();
})();
