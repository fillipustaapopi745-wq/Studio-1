/* ─────────────────────────────────────────────────────────────
   PRISM FX — High-Performance Mobile WebGL Render Engine
   - 100% Single-Context architecture (Zero cross-canvas texture sharing)
   - Zero-copy internal FBO pipeline
   - Direct-to-screen fast path for pure filter playback
   - Resource cleanup & WebGL context loss handling
   ───────────────────────────────────────────────────────────── */

import { VERT, LIB, MAIN_TAIL, ECHO_FRAG, COMPOSITE_FRAG } from './shaders.js';

const UNIFORMS = [
  'uTex', 'uRes', 'uTime', 'uIntensity', 'uGrain', 'uVignette',
  'uBright', 'uContrast', 'uSaturate', 'uSpeed',
  'uKeyColor', 'uKeyTol', 'uKeySoft', 'uKeyBg', 'uKeyBgColor',
];

const MAX_CACHED_PROGRAMS = 10;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  if (!s) throw new Error('Failed to create shader');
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
    throw new Error('Failed to create program');
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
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
  if (source.tagName === 'VIDEO') {
    return source.readyState >= 2 && source.videoWidth > 0 && source.videoHeight > 0;
  }
  if (source.tagName === 'IMG') {
    return source.complete && source.naturalWidth > 0;
  }
  return (source.width || 0) > 0 && (source.height || 0) > 0;
}

/* ═══════════════════ single-pass FX renderer (Live Camera) ═══════════════════ */
export class FXRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.contextLost = false;
    this.programs = new Map();
    this.active = null;
    this.quad = null;
    this.tex = null;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.active = null;
      this.programs.clear();
      console.warn('FXRenderer: WebGL context lost handled.');
    }, false);

    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this._initGL();
      console.info('FXRenderer: WebGL context restored.');
    }, false);

    this._initGL();
  }

  _initGL() {
    const gl = this.canvas.getContext('webgl', {
      preserveDrawingBuffer: false,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
    });
    if (!gl) throw new Error('WebGL is not available in this WebView.');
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
    // No-op on single-pass camera renderer (kept for API symmetry)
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
      try { this.gl.deleteProgram(oldest.prog); } catch {}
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
      console.warn('FXRenderer destroy notice', e);
    }
  }
}

/* ═══════════════════ Full Studio Pipeline Renderer ═══════════════════ */
export class StudioRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.contextLost = false;
    this.programs = new Map();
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

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.programs.clear();
      this.intermediateFbo = null;
      this.hist = [null, null];
      this._tw = 0;
      this._th = 0;
      this._htw = 0;
      this._hth = 0;
      console.warn('StudioRenderer: WebGL context lost handled.');
    }, false);

    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this._initGL();
      console.info('StudioRenderer: WebGL context restored.');
    }, false);

    this._initGL();
  }

  _initGL() {
    const gl = this.canvas.getContext('webgl', {
      preserveDrawingBuffer: false,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
    });
    if (!gl) throw new Error('WebGL is not available in this WebView.');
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
    this.echoU = uniformLocs(gl, this.echoProg, ['uPrev', 'uCur', 'uEcho']);

    this.compProg = compileProgram(gl, VERT, COMPOSITE_FRAG);
    this.compU = uniformLocs(gl, this.compProg, [
      'uVid', 'uText', 'uHasText', 'uRes', 'uTime', 'uInType', 'uInVis', 'uOutType', 'uOutVis',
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
        } catch {}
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
      try { this.gl.deleteProgram(oldest.prog); } catch {}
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
    const hasTransition = (tr.inType > 0 && (tr.inVis ?? 1) < 0.999) || (tr.outType > 0 && (tr.outVis ?? 1) < 0.999);
    const hasMultiPass = echo > 0.005 || Boolean(textSource) || hasTransition;

    if (hasMultiPass) {
      this._ensureIntermediateTarget(w, h);
    }
    if (echo > 0.005) {
      this._ensureHistTargets(w, h);
    } else {
      this._releaseUnusedHistTargets();
    }

    // 1 — Run FX shader directly into internal FBO (or direct to screen if no post-compositing)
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

    // 2 — Echo accumulation (ping-pong in same GL context)
    if (echo > 0.005) {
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

    // 3 — Composite (Transitions + Text Overlay) to screen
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
        // Texture update skipped if mid-resize
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.uniform1i(this.compU.uText, 1);
      gl.uniform1f(this.compU.uHasText, 1.0);
    } else {
      gl.uniform1f(this.compU.uHasText, 0.0);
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
      console.warn('StudioRenderer destroy notice', e);
    }
  }
}
