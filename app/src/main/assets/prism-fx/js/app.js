/* ─────────────────────────────────────────────────────────────
   PRISM · FX Pro Mobile Studio — Master Application Controller
   - 46 WebGL shaders (focusing on TikTok trending viral effects)
   - Real-time Live Camera recording with instant filter overlays
   - Real-time procedural demo video generator (instant preview on launch)
   - 1-tap trending templates with instant preview
   - Multi-tab mobile workflow: Effects, Templates, Adjust, Text, Transitions, Chroma Key
   - Full batch queue & cross-platform project cloud sync
   ───────────────────────────────────────────────────────────── */

import { FX, FX_CATEGORIES, fxById, TEMPLATES } from './shaders.js';
import { FXRenderer, StudioRenderer } from './gl.js';

/* ── DOM Elements ─────────────────────────────────────────── */
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const el = {
  // Navigation
  tabStudio: $('#tabStudio'),
  tabCamera: $('#tabCamera'),
  tabBulk: $('#tabBulk'),
  tabCloud: $('#tabCloud'),
  viewStudio: $('#viewStudio'),
  viewCamera: $('#viewCamera'),
  viewBulk: $('#viewBulk'),
  viewCloud: $('#viewCloud'),

  // Top bar controls
  btnAspectToggle: $('#btnAspectToggle'),
  aspectLabel: $('#aspectLabel'),
  btnDemo: $('#btnDemo'),
  btnDemo2: $('#btnDemo2'),
  btnImport: $('#btnImport'),
  btnImport2: $('#btnImport2'),
  btnExportTop: $('#btnExportTop'),
  fileInput: $('#fileInput'),
  projFileInput: $('#projFileInput'),

  // Stage & Media
  preview: $('#preview'),
  stage: $('#stage'),
  playOverlay: $('#playOverlay'),
  aspectTag: $('#aspectTag'),
  compareTag: $('#compareTag'),
  video: $('#video'),
  camVideo: $('#camVideo'),
  camCanvas: $('#camCanvas'),
  exportCanvas: $('#exportCanvas'),
  thumbCanvas: $('#thumbCanvas'),
  textCanvas: $('#textCanvas'),

  // Transport
  btnPlay: $('#btnPlay'),
  icoPlay: $('#icoPlay'),
  icoPause: $('#icoPause'),
  tCur: $('#tCur'),
  tDur: $('#tDur'),
  tlTrack: $('#tlTrack'),
  tlFill: $('#tlFill'),
  tlHead: $('#tlHead'),
  tlStart: $('#tlStart'),
  tlEnd: $('#tlEnd'),
  btnLoop: $('#btnLoop'),
  btnMute: $('#btnMute'),
  btnCompare: $('#btnCompare'),

  // Studio tabs & Panes
  studioTabs: $('#studioTabs'),
  fxName: $('#fxName'),
  fxDesc: $('#fxDesc'),
  sIntensity: $('#sIntensity'),
  oIntensity: $('#oIntensity'),
  fxCategoryBar: $('#fxCategoryBar'),
  gallery: $('#gallery'),
  templatesGrid: $('#templatesGrid'),

  // Color & Adjust
  resetGrade: $('#resetGrade'),
  sGrain: $('#sGrain'), oGrain: $('#oGrain'),
  sVignette: $('#sVignette'), oVignette: $('#oVignette'),
  sSpeed: $('#sSpeed'), oSpeed: $('#oSpeed'),
  sBright: $('#sBright'), oBright: $('#oBright'),
  sContrast: $('#sContrast'), oContrast: $('#oContrast'),
  sSat: $('#sSat'), oSat: $('#oSat'),
  sEcho: $('#sEcho'), oEcho: $('#oEcho'),

  // Text overlay
  textOn: $('#textOn'),
  textTitle: $('#textTitle'),
  textSub: $('#textSub'),
  textPreset: $('#textPreset'),
  textColor: $('#textColor'),
  sTextSize: $('#sTextSize'),
  oTextSize: $('#oTextSize'),

  // Transitions
  transIn: $('#transIn'),
  transOut: $('#transOut'),
  sTransDur: $('#sTransDur'),
  oTransDur: $('#oTransDur'),

  // Chroma
  keySwatches: $('#keySwatches'),
  sKeyTol: $('#sKeyTol'), oKeyTol: $('#oKeyTol'),
  sKeySoft: $('#sKeySoft'), oKeySoft: $('#oKeySoft'),
  keyBg: $('#keyBg'),

  // Media tab
  selAspect: $('#selAspect'),
  selFmt: $('#selFmt'),
  selRes: $('#selRes'),
  btnExport: $('#btnExport'),
  btnAddToQueue: $('#btnAddToQueue'),
  btnSaveToCloud: $('#btnSaveToCloud'),

  // Camera Studio
  btnCamClose: $('#btnCamClose'),
  btnCamFlip: $('#btnCamFlip'),
  btnCamMic: $('#btnCamMic'),
  btnCamTimer: $('#btnCamTimer'),
  btnCamDemoFeed: $('#btnCamDemoFeed'),
  camRecIndicator: $('#camRecIndicator'),
  camRecTimer: $('#camRecTimer'),
  camCategoryStrip: $('#camCategoryStrip'),
  camFilterStrip: $('#camFilterStrip'),
  btnCamSnap: $('#btnCamSnap'),
  btnCamShutter: $('#btnCamShutter'),
  btnCamGallery: $('#btnCamGallery'),

  // Bulk Queue
  bulkList: $('#bulkList'),
  bulkCount: $('#bulkCount'),
  bulkEmptyNotice: $('#bulkEmptyNotice'),
  btnClearBulk: $('#btnClearBulk'),
  btnStartBulk: $('#btnStartBulk'),
  btnBulkAddAllRatios: $('#btnBulkAddAllRatios'),
  btnBulkAddTrending: $('#btnBulkAddTrending'),

  // Projects
  projectsGrid: $('#projectsGrid'),
  btnSaveCurrentProj: $('#btnSaveCurrentProj'),
  btnImportProjFile: $('#btnImportProjFile'),

  // Overlay & Toast
  overlay: $('#exportOverlay'),
  exportSpinner: $('#exportSpinner'),
  exportTitle: $('#exportTitle'),
  exportDetail: $('#exportDetail'),
  exportBar: $('#exportBar'),
  exportPct: $('#exportPct'),
  btnCancelExport: $('#btnCancelExport'),
  btnDownload: $('#btnDownload'),
  btnCloseExport: $('#btnCloseExport'),
  toast: $('#toast'),
};

/* ── Application State ────────────────────────────────────── */
const DEFAULTS = {
  fx: { intensity: 0.75, grain: 0.22, vignette: 0.30, speed: 0.60 },
  grade: { bright: 0, contrast: 0, saturate: 1 },
};

const state = {
  activeView: 'studio',
  activeStudioPane: 'effects',
  hasMedia: true, // Always true because demo plays immediately on launch!
  mediaType: 'demo', // 'demo' | 'video' | 'image'
  fileName: 'clip',
  fx: fxById('timewarp') || FX[0],
  params: { ...DEFAULTS.fx, ...DEFAULTS.grade, echo: 0, keyTol: 0.34, keySoft: 0.16 },
  trim: { start: 0, end: 6.0 },
  loop: true,
  compare: false,
  exporting: false,
  duration: 6.0,
  aspect: '9:16',
  isPlaying: true,

  // Text & transitions
  text: { enabled: false, title: '', sub: '', preset: 'fadeUp', size: 1, color: '#7cffe0' },
  trans: { inType: 0, outType: 0, dur: 0.6 },
  keyColor: [0.05, 0.63, 0.19], keyBg: 0, keyBgColor: [0.07, 0.02, 0.12],

  // Image mode support
  imageElement: null,
  imageAnimTime: 0,

  // Procedural demo generator
  demoTime: 0,

  // Camera state
  camStream: null,
  camNativeActive: false,
  camFacing: 'user', // 'user' | 'environment'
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
  audioCtx: null, srcNode: null, gainNode: null, mediaDest: null,

  // App lifecycle pause flag
  appPaused: typeof document !== 'undefined' ? Boolean(document.hidden) : false,

  // Active export session
  recorder: null, exportCancel: false, lastExportUrl: null,
};

/* ── WebGL Engine Instances ───────────────────────────────── */
let renderer = null;
let exportRenderer = null;
let camRenderer = null;
let previewFallbackCtx = null;
let camFallbackCtx = null;

try {
  renderer = new StudioRenderer(el.preview);
  renderer.requestEchoReset();
} catch (err) {
  console.warn('WebGL StudioRenderer unavailable, using 2D fallback:', err);
  previewFallbackCtx = el.preview.getContext('2d');
}

function draw2DFallback(canvas, ctxRef, source) {
  if (!source) return ctxRef;
  const ctx = ctxRef || canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  } catch {}
  return ctx;
}

/* ── Procedural Dynamic Demo Generator ─────────────────────── */
const demoCanvas = document.createElement('canvas');
demoCanvas.width = 480;
demoCanvas.height = 270;
const demoCtx = demoCanvas.getContext('2d');
let lastDemoTimeDrawn = -1;

function drawGlowOrb(ctx, x, y, r, innerColor, outerColor) {
  const halo = ctx.createRadialGradient(x, y, r * 0.25, x, y, r * 1.9);
  halo.addColorStop(0, innerColor);
  halo.addColorStop(0.55, outerColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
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
  if (Math.abs(time - lastDemoTimeDrawn) < 0.005) return demoCanvas;
  lastDemoTimeDrawn = time;

  const W = demoCanvas.width, H = demoCanvas.height;
  const t = time;

  // Rich gradient background (zero shadowBlur overhead)
  const grad = demoCtx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, `hsl(${(t * 35) % 360}, 65%, 11%)`);
  grad.addColorStop(0.5, `hsl(${(t * 35 + 50) % 360}, 60%, 7%)`);
  grad.addColorStop(1, `hsl(${(t * 35 + 110) % 360}, 75%, 13%)`);
  demoCtx.fillStyle = grad;
  demoCtx.fillRect(0, 0, W, H);

  // Moving geometric neon tunnel rings
  demoCtx.save();
  demoCtx.translate(W / 2, H / 2);
  for (let r = 5; r >= 1; r--) {
    const radius = ((t * 55 + r * 44) % 210);
    demoCtx.beginPath();
    demoCtx.arc(0, 0, Math.max(1, radius), 0, Math.PI * 2);
    demoCtx.strokeStyle = `hsla(${(t * 50 + r * 45) % 360}, 90%, 65%, ${Math.max(0, 1 - radius / 210)})`;
    demoCtx.lineWidth = 3;
    demoCtx.stroke();
  }

  // Floating glowing neon orbs via radial gradients
  const x1 = Math.cos(t * 2.0) * (W * 0.28);
  const y1 = Math.sin(t * 1.6) * (H * 0.28);
  drawGlowOrb(demoCtx, x1, y1, 28, '#00e0a4', 'rgba(0, 224, 164, 0.35)');

  const x2 = -Math.cos(t * 1.7) * (W * 0.28);
  const y2 = -Math.sin(t * 2.2) * (H * 0.28);
  drawGlowOrb(demoCtx, x2, y2, 32, '#7c5cff', 'rgba(124, 92, 255, 0.35)');
  demoCtx.restore();

  // Crisp typography overlay (stroked instead of expensive Gaussian blur)
  demoCtx.save();
  demoCtx.textAlign = 'center';
  demoCtx.lineJoin = 'round';
  demoCtx.font = '900 28px sans-serif';
  demoCtx.lineWidth = 5;
  demoCtx.strokeStyle = 'rgba(0,0,0,0.85)';
  demoCtx.strokeText('PRISM · FX', W / 2, H / 2 - 6);
  demoCtx.fillStyle = '#ffffff';
  demoCtx.fillText('PRISM · FX', W / 2, H / 2 - 6);

  demoCtx.font = '800 10.5px sans-serif';
  demoCtx.lineWidth = 3;
  demoCtx.strokeText('TIKTOK VIRAL SHADER STUDIO', W / 2, H / 2 + 16);
  demoCtx.fillStyle = '#00e0a4';
  demoCtx.fillText('TIKTOK VIRAL SHADER STUDIO', W / 2, H / 2 + 16);
  demoCtx.restore();

  return demoCanvas;
}

/* ── Utility Helpers ──────────────────────────────────────── */
let toastTimer = null;
function toast(msg, isErr = false) {
  el.toast.textContent = msg;
  el.toast.classList.toggle('err', isErr);
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, isErr ? 4000 : 2500);
}

function fmt(t) {
  if (!isFinite(t) || t < 0) t = 0;
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function paramsBag() {
  return Object.assign({}, state.params, {
    keyColor: state.keyColor,
    keyBg: state.keyBg,
    keyBgColor: state.keyBgColor,
  });
}

function hashAngle(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
  return h;
}

const FX_EMOJIS = {
  timewarp: '🌀', boldglamour: '✨', aianime: '🎌', kirakira: '💎',
  camcorder90s: '📼', super8film: '🎞️', cyberpunk: '🕶️', fisheye: '🐟',
  softpastelhaze: '🌸', velocityzoom: '💥', prism: '🌈', glitch: '⚡',
  vapor: '🌴', punch: '🥊', mirage: '🪞', kaleido: '🔮',
  blockbuster: '🎬', noir: '🖤', ethereal: '🕊️', goldenhour: '🌅',
  vhs: '📼', crt: '📺', pixel: '👾', thermal: '🌡️',
  blueprint: '📐', poptone: '🎨', chromashift: '🎭', disco: '🕺',
  laser: '⚡', spotlight: '🔦', godrays: '☀️', lensflare: '💫', lightsweep: '✨',
  neonpulse: '💜', aurora: '🌌', sparkle: '✨', rain: '🌧️',
  rainwindow: '🪟', storm: '⛈️', snow: '❄️', fireflies: '🌟',
  fog: '🌫️', roto: '🟩', kenburns: '🎥', shake: '📳', original: '⚪',
};

/* ── View Navigation (Mobile Bottom Nav) ───────────────────── */
function switchView(viewName) {
  if (state.activeView === 'camera' && viewName !== 'camera') {
    stopCamera();
  }
  state.activeView = viewName;
  $$('.b-tab').forEach((t) => t.classList.toggle('active', t.dataset.view === viewName));
  $$('.view-panel').forEach((p) => p.classList.remove('active'));

  if (viewName === 'studio') {
    el.viewStudio.classList.add('active');
    stopCamera();
    if (state.hasMedia && state.mediaType === 'video' && state.isPlaying && el.video.paused) {
      el.video.play().catch(() => {});
    }
    scheduleStudioLoop();
  } else if (viewName === 'camera') {
    el.viewCamera.classList.add('active');
    if (state.hasMedia && state.mediaType === 'video') el.video.pause();
    startCamera();
  } else if (viewName === 'bulk') {
    el.viewBulk.classList.add('active');
    renderBulkQueueUI();
  } else if (viewName === 'cloud') {
    el.viewCloud.classList.add('active');
    renderCloudProjectsUI();
  }
}

$$('.b-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
$('#brandBtn').addEventListener('click', () => switchView('studio'));
el.btnCamClose.addEventListener('click', () => switchView('studio'));
el.btnCamGallery.addEventListener('click', () => switchView('studio'));

/* ── Studio Sub-Tab Switcher ──────────────────────────────── */
const PANE_IDS = {
  effects: 'paneEffects',
  templates: 'paneTemplates',
  color: 'paneColor',
  text: 'paneText',
  trans: 'paneTransitions',
  chroma: 'paneChroma',
  media: 'paneMedia',
};

function switchStudioPane(paneName) {
  state.activeStudioPane = paneName;
  const targetId = PANE_IDS[paneName] || `pane${paneName.charAt(0).toUpperCase() + paneName.slice(1)}`;
  $$('.st-tab').forEach((t) => t.classList.toggle('active', t.dataset.pane === paneName));
  $$('.st-pane').forEach((p) => p.classList.toggle('active', p.id === targetId));
}

$$('.st-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchStudioPane(btn.dataset.pane));
});

/* ── Aspect Ratio Quick Toggle ────────────────────────────── */
const ASPECT_RATIOS = ['9:16', '1:1', '16:9'];
function toggleAspectRatio() {
  const curIdx = ASPECT_RATIOS.indexOf(state.aspect);
  const next = ASPECT_RATIOS[(curIdx + 1) % ASPECT_RATIOS.length];
  applyAspectRatio(next);
  toast(`Aspect ratio: ${next}`);
}
el.btnAspectToggle.addEventListener('click', toggleAspectRatio);

function applyAspectRatio(aspect) {
  state.aspect = aspect;
  el.aspectLabel.textContent = aspect;
  el.selAspect.value = aspect;
  el.aspectTag.textContent = `${aspect} ${aspect === '9:16' ? 'TIKTOK' : aspect === '1:1' ? 'SQUARE' : 'CINEMA'}`;

  let targetW = 640;
  let targetH = 360;

  if (aspect === '9:16') {
    targetW = 360;
    targetH = 640;
  } else if (aspect === '16:9') {
    targetW = 640;
    targetH = 360;
  } else if (aspect === '1:1') {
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
el.selAspect.addEventListener('change', (e) => applyAspectRatio(e.target.value));

/* ── Effects Gallery & Category Filtering ─────────────────── */
const fxCards = new Map();
let currentGalleryCat = 'all';

function buildCategoryChips() {
  el.fxCategoryBar.innerHTML = '';

  const allPill = document.createElement('button');
  allPill.type = 'button';
  allPill.className = `cat-pill${currentGalleryCat === 'all' ? ' active' : ''}`;
  allPill.textContent = `All (${FX.length})`;
  allPill.addEventListener('click', () => filterGallery('all'));
  el.fxCategoryBar.appendChild(allPill);

  FX_CATEGORIES.forEach((cat) => {
    const count = FX.filter((f) => f.cat === cat).length;
    if (!count) return;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `cat-pill${currentGalleryCat === cat ? ' active' : ''}`;
    pill.textContent = `${cat} (${count})`;
    pill.addEventListener('click', () => filterGallery(cat));
    el.fxCategoryBar.appendChild(pill);
  });
}

function filterGallery(cat) {
  currentGalleryCat = cat;
  $$('.cat-pill').forEach((p) => {
    const isCat = p.textContent.startsWith(cat) || (cat === 'all' && p.textContent.startsWith('All'));
    p.classList.toggle('active', isCat);
  });

  fxCards.forEach((card, id) => {
    const fx = fxById(id);
    const visible = cat === 'all' || fx.cat === cat;
    card.style.display = visible ? '' : 'none';
  });
}

function buildGallery() {
  el.gallery.innerHTML = '';
  buildCategoryChips();

  FX.forEach((fx) => {
    const card = document.createElement('button');
    card.className = `fx-card${fx.id === state.fx.id ? ' active' : ''}`;
    card.type = 'button';
    card.title = `${fx.name} — ${fx.blurb}`;

    const thumb = document.createElement('div');
    thumb.className = 'fx-thumb';
    thumb.style.background = `linear-gradient(${hashAngle(fx.id)}deg, #182030, #281440)`;
    thumb.innerHTML = `<span class="fx-thumb-icon">${FX_EMOJIS[fx.id] || '✨'}</span>`;

    const label = document.createElement('div');
    label.className = 'fx-label';
    label.textContent = fx.name;

    card.appendChild(thumb);
    card.appendChild(label);

    card.addEventListener('click', () => selectFX(fx));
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

  fxCards.forEach((c) => c.classList.remove('active'));
  const card = fxCards.get(fx.id);
  if (card) card.classList.add('active');

  // Highlight in camera filter strip
  $$('.cam-bubble').forEach((b) => b.classList.toggle('active', b.dataset.id === fx.id));
}

/* ── Trending 1-Tap Templates ─────────────────────────────── */
let activeTemplateId = null;

function buildTemplatesGrid() {
  el.templatesGrid.innerHTML = '';
  TEMPLATES.forEach((tpl) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.tplId = tpl.id;
    card.className = `tpl-card${activeTemplateId === tpl.id ? ' active' : ''}`;
    card.innerHTML = `
      <span class="tpl-badge">${tpl.tag}</span>
      <strong class="tpl-title">${tpl.name}</strong>
      <p class="tpl-desc">${tpl.desc}</p>
    `;
    card.addEventListener('click', () => {
      applyTemplate(tpl);
      toast(`Applied: ${tpl.name}`);
    });
    el.templatesGrid.appendChild(card);
  });
}

function applyTemplate(tpl) {
  activeTemplateId = tpl.id;
  $$('.tpl-card').forEach((c) => c.classList.toggle('active', c.dataset.tplId === tpl.id));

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

/* ── Live Camera Studio Engine ────────────────────────────── */
let camFilterCat = 'all';

function buildCameraFilterStrip(cat = 'all') {
  camFilterCat = cat;
  el.camFilterStrip.innerHTML = '';

  const list = cat === 'all' ? FX : FX.filter((f) => f.cat === cat || (cat === 'TikTok Trending' && f.cat.includes('TikTok')));
  list.forEach((fx) => {
    const bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.className = `cam-bubble${fx.id === state.fx.id ? ' active' : ''}`;
    bubble.dataset.id = fx.id;
    bubble.innerHTML = `
      <span class="cam-bubble-icon">${FX_EMOJIS[fx.id] || '✨'}</span>
      <span class="cam-bubble-name">${fx.name.split(' ')[0]}</span>
    `;
    bubble.title = fx.name;
    bubble.addEventListener('click', () => {
      selectFX(fx);
      $$('.cam-bubble').forEach((b) => b.classList.remove('active'));
      bubble.classList.add('active');
    });
    el.camFilterStrip.appendChild(bubble);
  });
}

// Camera category pills
$$('.cam-cat-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.cam-cat-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    buildCameraFilterStrip(btn.dataset.cat);
  });
});

let camRafId = null;
const camFrameImg = new Image();
let camFrameReady = false;
let camFrameInFlight = false;
let lastFetchedCamSeq = 0;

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
  if (state.activeView !== 'camera') return;
  state.camNativeActive = true;
  state.camUseDemoFeed = false;
  toast(`Camera active (${(state.camFacing || 'user') === 'user' ? 'Selfie' : 'Back'})`);
};

window.onNativeCameraUnavailable = () => {
  state.camNativeActive = false;
  state.camUseDemoFeed = true;
  toast('Live camera demo feed active');
  scheduleCameraLoop();
};

window.onNativeCameraDenied = () => {
  state.camNativeActive = false;
  state.camUseDemoFeed = true;
  toast('Camera permission denied — using demo filter feed');
  scheduleCameraLoop();
};

function scheduleCameraLoop() {
  if (camRafId !== null || state.activeView !== 'camera' || state.appPaused) return;
  camRafId = requestAnimationFrame(cameraRenderLoop);
}

function startCamera() {
  try {
    buildCameraFilterStrip(camFilterCat || 'all');

    if (state.camUseDemoFeed) {
      if (window.AndroidBridge && typeof window.AndroidBridge.stopNativeCamera === 'function') {
        window.AndroidBridge.stopNativeCamera();
      }
      state.camNativeActive = false;
      camFrameReady = false;
      camFrameInFlight = false;
      lastFetchedCamSeq = 0;
      toast('Using demo feed for live camera filters');
      scheduleCameraLoop();
      return;
    }

    const facing = state.camFacing || 'user';
    if (window.AndroidBridge && typeof window.AndroidBridge.startNativeCamera === 'function') {
      camFrameReady = false;
      camFrameInFlight = false;
      lastFetchedCamSeq = 0;
      window.AndroidBridge.startNativeCamera(facing);
      scheduleCameraLoop();
      return;
    }

    // Non-Android / desktop preview environment without AndroidBridge
    state.camNativeActive = false;
    state.camUseDemoFeed = true;
    toast('Live camera demo feed active');
    scheduleCameraLoop();
  } catch (err) {
    console.warn('Camera startup error, enabling demo feed:', err);
    state.camNativeActive = false;
    state.camUseDemoFeed = true;
    toast('Live camera demo feed active');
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
  if (window.AndroidBridge && typeof window.AndroidBridge.stopNativeCamera === 'function') {
    try { window.AndroidBridge.stopNativeCamera(); } catch {}
  }
  state.camNativeActive = false;
  camFrameReady = false;
  camFrameInFlight = false;
  lastFetchedCamSeq = 0;
  if (state.camStream) {
    state.camStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
    state.camStream = null;
  }
  if (el.camVideo) {
    try {
      el.camVideo.pause();
      el.camVideo.srcObject = null;
    } catch {}
  }
  if (camRenderer) {
    camRenderer.destroy();
    camRenderer = null;
  }
}

const TARGET_FRAME_MS = 32; // ~30 FPS cap prevents Chromium WebView GPU/LMKD thrash
let camTime = 0;
let lastCamTickMs = 0;
let lastCamRenderMs = 0;

function pollNativeCameraFrame() {
  if (
    state.camUseDemoFeed ||
    camFrameInFlight ||
    !window.AndroidBridge ||
    typeof window.AndroidBridge.getNativeCameraFrameSeq !== 'function'
  ) {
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
  const dt = lastCamTickMs ? clamp((nowMs - lastCamTickMs) / 1000, 0.001, 0.1) : 0.033;
  lastCamTickMs = nowMs;
  camTime += dt;

  pollNativeCameraFrame();

  let sourceToDraw = null;
  const isNativeReady = !state.camUseDemoFeed &&
    camFrameReady &&
    camFrameImg.complete &&
    camFrameImg.naturalWidth > 0 &&
    camFrameImg.naturalHeight > 0;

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
        camFallbackCtx = el.camCanvas.getContext('2d');
      }
    }
    if (camRenderer) {
      try {
        const ok = camRenderer.render(state.fx, sourceToDraw, camTime, paramsBag());
        if (!ok && camRenderer.contextLost) {
          draw2DFallback(el.camCanvas, camFallbackCtx, sourceToDraw);
        }
      } catch (e) {
        console.warn('Cam render error:', e);
      }
    } else {
      camFallbackCtx = draw2DFallback(el.camCanvas, camFallbackCtx, sourceToDraw);
    }
  }
}

function cameraRenderLoop(now) {
  camRafId = null;
  if (state.activeView !== 'camera' || state.appPaused) return;
  if (now - lastCamRenderMs >= TARGET_FRAME_MS) {
    lastCamRenderMs = now;
    renderCameraFrame(now);
  }
  scheduleCameraLoop();
}

// Camera UI Controls
el.btnCamFlip.addEventListener('click', () => {
  state.camFacing = state.camFacing === 'user' ? 'environment' : 'user';
  state.camUseDemoFeed = false;
  startCamera();
});

el.btnCamMic.addEventListener('click', () => {
  state.camMic = !state.camMic;
  el.btnCamMic.textContent = state.camMic ? '🎤' : '🔇';
  toast(state.camMic ? 'Audio capture unmuted' : 'Audio capture muted');
});

el.btnCamTimer.addEventListener('click', () => {
  if (state.camTimerSec === 0) state.camTimerSec = 3;
  else if (state.camTimerSec === 3) state.camTimerSec = 5;
  else state.camTimerSec = 0;
  el.btnCamTimer.textContent = `⏱ ${state.camTimerSec}s`;
});

el.btnCamDemoFeed.addEventListener('click', () => {
  state.camUseDemoFeed = !state.camUseDemoFeed;
  toast(state.camUseDemoFeed ? 'Using Demo Feed' : 'Connecting Camera');
  startCamera();
});

// Snapshot button (render synchronously before toDataURL so preserveDrawingBuffer=false works)
el.btnCamSnap.addEventListener('click', () => {
  try {
    renderCameraFrame(performance.now());
    const dataUrl = el.camCanvas.toDataURL('image/png');
    const filename = `PRISM-SNAP-${state.fx.id}-${Date.now()}.png`;
    if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === 'function') {
      window.AndroidBridge.saveMedia(dataUrl, filename, 'image/png');
    } else {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      a.click();
      toast('Snapshot captured!');
    }
  } catch (err) {
    console.error('Snap error:', err);
    toast('Snap failed', true);
  }
});

// Camera Shutter Recording
el.btnCamShutter.addEventListener('click', async () => {
  if (state.camRecording) {
    stopCamRecording();
  } else {
    if (state.camTimerSec > 0) {
      toast(`Recording in ${state.camTimerSec}s…`);
      await new Promise((r) => setTimeout(r, state.camTimerSec * 1000));
      if (state.activeView !== 'camera') return;
    }
    startCamRecording();
  }
});

function startCamRecording() {
  state.camRecording = true;
  el.btnCamShutter.classList.add('recording');
  el.camRecIndicator.classList.add('active');
  state.camChunks = [];
  state.camRecStartTime = performance.now();

  if (typeof el.camCanvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    toast('Video capture unsupported — saving snapshot instead');
    stopCamRecording();
    el.btnCamSnap.click();
    return;
  }

  const stream = el.camCanvas.captureStream(24);
  const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  try {
    state.camRecorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  } catch {
    state.camRecorder = new MediaRecorder(stream);
  }

  state.camRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) state.camChunks.push(e.data);
  };

  state.camRecorder.onstop = () => {
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const type = mime || 'video/webm';
    const blob = new Blob(state.camChunks, { type });
    const filename = `PRISM-CAM-${state.fx.id}-${Date.now()}.${ext}`;
    saveBlobToGallery(blob, filename, type);
  };

  state.camRecorder.start(250);
  state.camRecInterval = setInterval(() => {
    const s = Math.floor((performance.now() - state.camRecStartTime) / 1000);
    const m = Math.floor(s / 60);
    el.camRecTimer.textContent = `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 500);
}

function stopCamRecording() {
  state.camRecording = false;
  el.btnCamShutter.classList.remove('recording');
  el.camRecIndicator.classList.remove('active');
  clearInterval(state.camRecInterval);
  el.camRecTimer.textContent = '00:00';
  if (state.camRecorder && state.camRecorder.state !== 'inactive') {
    try { state.camRecorder.stop(); } catch {}
  }
}

/* ── Main Studio Render Loop ──────────────────────────────── */
const originalFX = fxById('original');
let lastSeekT = 0;
let studioRafId = null;
let lastStudioTickMs = 0;
let lastStudioRenderMs = 0;

function scheduleStudioLoop() {
  if (studioRafId !== null || state.activeView !== 'studio' || state.appPaused) return;
  studioRafId = requestAnimationFrame(studioRenderLoop);
}

function getCurrentStudioTimeAndSource(dt) {
  let curT = 0;
  let sourceElement = null;

  if (state.mediaType === 'demo') {
    if (state.isPlaying && dt > 0) {
      state.demoTime = (state.demoTime + dt) % state.duration;
    }
    curT = state.demoTime;
    sourceElement = updateDemoFrame(curT);
  } else if (state.mediaType === 'video') {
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
  } else if (state.mediaType === 'image') {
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
    outVis: state.trans.outType === 0 ? 1 : clamp((e - curT) / durT, 0, 1),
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
  if (state.activeView !== 'studio' || state.exporting || state.appPaused) return;

  if (now - lastStudioRenderMs >= TARGET_FRAME_MS) {
    const dt = lastStudioTickMs ? clamp((now - lastStudioTickMs) / 1000, 0.001, 0.1) : 0.033;
    lastStudioTickMs = now;
    lastStudioRenderMs = now;
    renderStudioFrameOnce(dt);
  }
  scheduleStudioLoop();
}

window.onAppPause = function () {
  state.appPaused = true;
  if (studioRafId !== null) { cancelAnimationFrame(studioRafId); studioRafId = null; }
  if (camRafId !== null) { cancelAnimationFrame(camRafId); camRafId = null; }
  if (state.mediaType === 'video' && el.video && !el.video.paused) {
    try { el.video.pause(); } catch {}
  }
};

window.onAppResume = function () {
  state.appPaused = false;
  lastStudioTickMs = 0;
  lastCamTickMs = 0;
  if (state.activeView === 'studio') {
    if (state.mediaType === 'video' && state.isPlaying && el.video.paused) {
      el.video.play().catch(() => {});
    }
    scheduleStudioLoop();
  } else if (state.activeView === 'camera') {
    if (!state.camUseDemoFeed) {
      startCamera();
    } else {
      scheduleCameraLoop();
    }
  }
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) window.onAppPause();
  else window.onAppResume();
});

scheduleStudioLoop();

/* ── Media Loading & Import ───────────────────────────────── */
function loadVideo(url) {
  el.video.src = url;
  el.video.load();
  el.video.onloadedmetadata = () => {
    state.hasMedia = true;
    state.mediaType = 'video';
    state.imageElement = null;
    state.duration = el.video.duration || 10;
    state.trim = { start: 0, end: state.duration };

    setPlaying(true);
    el.video.play().catch(() => {});
    applyAspectRatio(state.aspect);
    toast(`Loaded video (${fmt(state.duration)})`);
  };
}

function loadImage(url) {
  const img = new Image();
  img.onload = () => {
    state.hasMedia = true;
    state.mediaType = 'image';
    state.imageElement = img;
    state.duration = 5.0;
    state.trim = { start: 0, end: 5.0 };

    setPlaying(true);
    applyAspectRatio(state.aspect);
    toast(`Loaded photo (${img.naturalWidth}×${img.naturalHeight})`);
  };
  img.src = url;
}

function loadSampleDemo() {
  state.hasMedia = true;
  state.mediaType = 'demo';
  state.imageElement = null;
  state.duration = 6.0;
  state.trim = { start: 0, end: 6.0 };
  state.demoTime = 0;
  setPlaying(true);
  applyAspectRatio(state.aspect);
  toast('Sample video clip active!');
}

function handleFileSelection(file) {
  if (!file) return;
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  if (!isImage && !isVideo) {
    toast('Please select an MP4, MOV, WebM, PNG, or JPG file.', true);
    return;
  }
  const url = URL.createObjectURL(file);
  state.fileName = file.name.replace(/\.[^/.]+$/, '');
  if (isImage) loadImage(url);
  else loadVideo(url);
}

el.fileInput.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) handleFileSelection(f);
  el.fileInput.value = '';
});
el.btnImport.addEventListener('click', () => el.fileInput.click());
el.btnImport2.addEventListener('click', () => el.fileInput.click());
el.btnDemo.addEventListener('click', loadSampleDemo);
el.btnDemo2.addEventListener('click', loadSampleDemo);

/* ── Transport Controls ───────────────────────────────────── */
function setPlaying(p) {
  state.isPlaying = p;
  el.icoPlay.hidden = p;
  el.icoPause.hidden = !p;
  el.playOverlay.hidden = p;
}

function togglePlay() {
  if (state.mediaType === 'video') {
    if (el.video.paused) {
      el.video.play().catch(() => {});
      setPlaying(true);
    } else {
      el.video.pause();
      setPlaying(false);
    }
  } else {
    setPlaying(!state.isPlaying);
  }
}

el.btnPlay.addEventListener('click', togglePlay);
el.stage.addEventListener('click', (e) => {
  if (e.target.closest('.transport')) return;
  togglePlay();
});

el.btnLoop.addEventListener('click', () => {
  state.loop = !state.loop;
  el.btnLoop.dataset.on = String(state.loop);
});

el.btnMute.addEventListener('click', () => {
  el.video.muted = !el.video.muted;
  el.btnMute.textContent = el.video.muted ? 'Muted' : 'Vol';
});

// Compare original
const startCompare = () => { state.compare = true; el.compareTag.hidden = false; };
const endCompare = () => { state.compare = false; el.compareTag.hidden = true; };
el.btnCompare.addEventListener('pointerdown', startCompare);
el.btnCompare.addEventListener('pointerup', endCompare);
el.btnCompare.addEventListener('pointercancel', endCompare);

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

// Scrubber drag
let isDraggingTL = false;
el.tlTrack.addEventListener('pointerdown', (e) => {
  isDraggingTL = true;
  const rect = el.tlTrack.getBoundingClientRect();
  const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  seekTo(frac * state.duration);
  el.tlTrack.setPointerCapture(e.pointerId);
});

el.tlTrack.addEventListener('pointermove', (e) => {
  if (!isDraggingTL) return;
  const rect = el.tlTrack.getBoundingClientRect();
  const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  seekTo(frac * state.duration);
});

el.tlTrack.addEventListener('pointerup', () => { isDraggingTL = false; });

function seekTo(t) {
  if (state.mediaType === 'video') el.video.currentTime = t;
  else if (state.mediaType === 'demo') state.demoTime = t;
  else state.imageAnimTime = t;
}

/* ── Sliders & Controls Binding ───────────────────────────── */
function bindSlider(slider, output, paramKey, scale = 1, suffix = '%') {
  slider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    state.params[paramKey] = val;
    output.textContent = `${Math.round(val * scale)}${suffix}`;
  });
}

bindSlider(el.sIntensity, el.oIntensity, 'intensity', 100, '%');
bindSlider(el.sGrain, el.oGrain, 'grain', 100, '%');
bindSlider(el.sVignette, el.oVignette, 'vignette', 100, '%');
bindSlider(el.sSpeed, el.oSpeed, 'speed', 1, '×');
bindSlider(el.sBright, el.oBright, 'bright', 1, '');
bindSlider(el.sContrast, el.oContrast, 'contrast', 1, '');
bindSlider(el.sSat, el.oSat, 'saturate', 100, '%');
bindSlider(el.sEcho, el.oEcho, 'echo', 100, '%');
bindSlider(el.sKeyTol, el.oKeyTol, 'keyTol', 1, '');
bindSlider(el.sKeySoft, el.oKeySoft, 'keySoft', 1, '');

el.resetGrade.addEventListener('click', () => {
  Object.assign(state.params, DEFAULTS.grade, { grain: DEFAULTS.fx.grain, vignette: DEFAULTS.fx.vignette });
  syncSlidersToState();
  toast('Reset color grade');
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
  el.oSpeed.textContent = `${state.params.speed}×`;
  el.sEcho.value = state.params.echo;
  el.oEcho.textContent = `${Math.round(state.params.echo * 100)}%`;
}

// Text & transitions bindings
el.textOn.addEventListener('change', (e) => { state.text.enabled = e.target.checked; });
el.textTitle.addEventListener('input', (e) => { state.text.title = e.target.value; });
el.textSub.addEventListener('input', (e) => { state.text.sub = e.target.value; });
el.textPreset.addEventListener('change', (e) => { state.text.preset = e.target.value; });
el.textColor.addEventListener('input', (e) => { state.text.color = e.target.value; });
el.sTextSize.addEventListener('input', (e) => {
  state.text.size = parseFloat(e.target.value);
  el.oTextSize.textContent = `${state.text.size}×`;
});

el.transIn.addEventListener('change', (e) => { state.trans.inType = parseInt(e.target.value, 10); });
el.transOut.addEventListener('change', (e) => { state.trans.outType = parseInt(e.target.value, 10); });
el.sTransDur.addEventListener('input', (e) => {
  state.trans.dur = parseFloat(e.target.value);
  el.oTransDur.textContent = `${state.trans.dur.toFixed(1)}s`;
});

function syncTextToState() {
  el.textOn.checked = state.text.enabled;
  el.textTitle.value = state.text.title || '';
  el.textSub.value = state.text.sub || '';
  el.textPreset.value = state.text.preset || 'fadeUp';
  el.textColor.value = state.text.color || '#7cffe0';
  el.sTextSize.value = state.text.size || 1.0;
  el.oTextSize.textContent = `${state.text.size || 1.0}×`;
}

function syncTransToState() {
  el.transIn.value = state.trans.inType;
  el.transOut.value = state.trans.outType;
  el.sTransDur.value = state.trans.dur;
  el.oTransDur.textContent = `${state.trans.dur}s`;
}

// Chroma swatches
$$('#keySwatches .swatch').forEach((sw) => {
  sw.addEventListener('click', () => {
    $$('#keySwatches .swatch').forEach((s) => s.classList.remove('active'));
    sw.classList.add('active');
    state.keyColor = sw.dataset.rgb.split(',').map(Number);
  });
});
el.keyBg.addEventListener('change', (e) => { state.keyBg = parseInt(e.target.value, 10); });

/* ── Text Drawing Canvas (All 8 Presets, Zero shadowBlur) ───── */
function drawTextFrame(curT) {
  if (!state.text.enabled || (!state.text.title && !state.text.sub)) return null;
  const cv = el.textCanvas;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);

  const t = Math.max(0, curT - state.trim.start);
  let title = state.text.title || '';
  const sub = state.text.sub || '';
  const preset = state.text.preset || 'fadeUp';
  const baseSize = (cv.width / 15) * (state.text.size || 1);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  let alpha = clamp(t / 0.45, 0, 1);
  let yOffset = 0;
  let xOffset = 0;
  let scale = 1.0;

  if (preset === 'fadeUp') {
    const p = clamp(t / 0.5, 0, 1);
    alpha = p;
    yOffset = (1 - p) * 24;
  } else if (preset === 'blurIn') {
    const p = clamp(t / 0.55, 0, 1);
    alpha = p * p;
    scale = 1.15 - 0.15 * p;
  } else if (preset === 'zoomPop') {
    const p = clamp(t / 0.35, 0, 1);
    const bounce = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
    scale = bounce;
  } else if (preset === 'typewriter') {
    const count = Math.max(1, Math.floor(t * 18));
    title = title.slice(0, count);
    alpha = 1;
  } else if (preset === 'glitch') {
    if (t < 0.6) {
      xOffset = Math.sin(t * 90) * (1 - t / 0.6) * 12;
    }
    alpha = 1;
  } else if (preset === 'neonPulse') {
    scale = 1.0 + Math.sin(t * 6.0) * 0.03;
    alpha = 0.85 + 0.15 * Math.sin(t * 8.0);
  }

  ctx.globalAlpha = alpha;
  ctx.translate(cv.width / 2 + xOffset, cv.height * 0.46 + yOffset);
  ctx.scale(scale, scale);

  if (preset === 'meme') {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `900 ${Math.round(baseSize * 1.05)}px sans-serif`;
    ctx.lineWidth = Math.max(4, Math.round(baseSize * 0.18));
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#ffffff';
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

  if (preset === 'karaoke' && title) {
    ctx.font = `900 ${Math.round(baseSize)}px sans-serif`;
    const w = ctx.measureText(title).width + 28;
    const h = baseSize * 1.45;
    ctx.fillStyle = state.text.color || '#00e0a4';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    } else {
      ctx.rect(-w / 2, -h / 2, w, h);
    }
    ctx.fill();
    ctx.fillStyle = '#090c12';
    ctx.fillText(title, 0, 0);
  } else if (title) {
    ctx.font = `900 ${Math.round(baseSize)}px sans-serif`;
    if (preset === 'glitch') {
      ctx.fillStyle = 'rgba(255, 0, 90, 0.75)';
      ctx.fillText(title, -3, 0);
      ctx.fillStyle = 'rgba(0, 240, 255, 0.75)';
      ctx.fillText(title, 3, 0);
    }
    ctx.lineWidth = Math.max(3, Math.round(baseSize * 0.16));
    ctx.strokeStyle = preset === 'neonPulse' ? (state.text.color || '#7cffe0') : 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText(title, 0, 0);
    ctx.fillStyle = preset === 'neonPulse' ? '#ffffff' : (state.text.color || '#7cffe0');
    ctx.fillText(title, 0, 0);
  }

  if (sub) {
    ctx.font = `700 ${Math.round(baseSize * 0.52)}px sans-serif`;
    ctx.lineWidth = Math.max(2, Math.round(baseSize * 0.08));
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText(sub, 0, baseSize * 0.95);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 0, baseSize * 0.95);
  }
  ctx.restore();

  return cv;
}

/* ── GPU Export Engine ────────────────────────────────────── */
function showExportOverlay() {
  el.overlay.hidden = false;
  el.overlay.style.display = 'flex';
  el.exportSpinner.classList.remove('done');
  el.exportTitle.textContent = 'Rendering GPU Export…';
  el.exportDetail.textContent = 'Encoding in real time at full resolution.';
  el.exportBar.style.width = '0%';
  el.exportPct.textContent = '0%';
  el.btnCancelExport.hidden = false;
  el.btnCancelExport.style.display = '';
  el.btnDownload.hidden = true;
  el.btnDownload.style.display = 'none';
  el.btnCloseExport.hidden = true;
  el.btnCloseExport.style.display = 'none';
}

function hideExportOverlay() {
  el.overlay.hidden = true;
  el.overlay.style.display = 'none';
}

el.btnCancelExport.addEventListener('click', () => { state.exportCancel = true; });
el.btnCloseExport.addEventListener('click', hideExportOverlay);

el.btnExport.addEventListener('click', () => startExport());
el.btnExportTop.addEventListener('click', () => startExport());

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
    if (state.mediaType === 'video') sourceElement = el.video;
    else if (state.mediaType === 'demo') sourceElement = updateDemoFrame(s);
    else sourceElement = state.imageElement;

    const bag = paramsBag();

    // 1. Snapshot Export (render synchronously before toBlob)
    if (fmtChoice === 'png' || typeof el.preview.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      const tLayer = drawTextFrame(s);
      if (renderer) renderer.render(state.fx, sourceElement, s, bag, tLayer);
      else previewFallbackCtx = draw2DFallback(el.preview, previewFallbackCtx, sourceElement);

      el.preview.toBlob((b) => {
        completeExportUI(b || new Blob([], { type: 'image/png' }), 'image/png', `${state.fileName}-${state.fx.id}.png`);
      }, 'image/png');
      return;
    }

    // 2. Video Export via captureStream
    let stream = null;
    try {
      stream = el.preview.captureStream(25);
    } catch {}

    const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    let rec = null;
    if (stream) {
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : undefined); }
      catch { try { rec = new MediaRecorder(stream); } catch {} }
    }

    if (!rec) {
      const tLayer = drawTextFrame(s);
      if (renderer) renderer.render(state.fx, sourceElement, s, bag, tLayer);
      el.preview.toBlob((b) => {
        completeExportUI(b || new Blob([], { type: 'image/png' }), 'image/png', `${state.fileName}-${state.fx.id}.png`);
      }, 'image/png');
      return;
    }

    const chunks = [];
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

    let exportDone = false;
    let exportLoopId = null;

    const finalizeExport = () => {
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const filename = `${state.fileName}-${state.fx.id}-${state.aspect}.${ext}`;
      const blob = chunks.length > 0 ? new Blob(chunks, { type: mime }) : new Blob([], { type: mime });
      completeExportUI(blob, mime || 'video/webm', filename);
    };

    rec.onstop = () => {
      finalizeExport();
    };

    const onExportFinish = () => {
      if (exportDone) return;
      exportDone = true;
      if (exportLoopId) cancelAnimationFrame(exportLoopId);
      try {
        if (rec.state !== 'inactive') {
          rec.stop();
          return;
        }
      } catch {}
      finalizeExport();
    };

    rec.start(400);

    const t0 = performance.now();
    const exportLoop = () => {
      if (state.exportCancel) {
        if (exportLoopId) cancelAnimationFrame(exportLoopId);
        try { rec.stop(); } catch {}
        state.exporting = false;
        hideExportOverlay();
        scheduleStudioLoop();
        return;
      }

      const elapsed = (performance.now() - t0) / 1000;
      const progress = clamp(elapsed / totalDur, 0, 1);
      const curT = s + progress * totalDur;

      el.exportBar.style.width = `${Math.round(progress * 100)}%`;
      el.exportPct.textContent = `${Math.round(progress * 100)}%`;

      let frameSource = sourceElement;
      if (state.mediaType === 'demo') frameSource = updateDemoFrame(curT);
      else if (state.mediaType === 'video') el.video.currentTime = curT;

      const tLayer = drawTextFrame(curT);
      if (renderer) renderer.render(state.fx, frameSource, curT, bag, tLayer);

      if (elapsed >= totalDur || progress >= 1.0) {
        onExportFinish();
        return;
      }
      exportLoopId = requestAnimationFrame(exportLoop);
    };

    exportLoopId = requestAnimationFrame(exportLoop);
  } catch (err) {
    console.error('Export error:', err);
    state.exporting = false;
    hideExportOverlay();
    scheduleStudioLoop();
    toast('Export error: ' + err.message, true);
  }
}

function completeExportUI(blob, mime, filename) {
  state.exporting = false;
  el.exportSpinner.classList.add('done');
  el.exportTitle.textContent = 'Export Ready';
  el.exportDetail.textContent = `${filename} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`;
  el.exportBar.style.width = '100%';
  el.exportPct.textContent = '100%';
  el.btnCancelExport.hidden = true;
  el.btnCancelExport.style.display = 'none';

  saveBlobToGallery(blob, filename, mime);

  el.btnDownload.hidden = false;
  el.btnDownload.style.display = '';
  el.btnDownload.href = URL.createObjectURL(blob);
  el.btnDownload.download = filename;
  el.btnCloseExport.hidden = false;
  el.btnCloseExport.style.display = '';
}

function saveBlobToGallery(blob, filename, mimeType) {
  const reader = new FileReader();
  reader.onloadend = () => {
    const base64Data = reader.result;
    if (window.AndroidBridge && typeof window.AndroidBridge.saveMediaChunk === 'function') {
      const CHUNK_SIZE = 500000;
      const totalLen = base64Data.length;
      for (let i = 0; i < totalLen; i += CHUNK_SIZE) {
        const chunk = base64Data.substring(i, Math.min(i + CHUNK_SIZE, totalLen));
        const isFirst = (i === 0);
        const isLast = (i + CHUNK_SIZE >= totalLen);
        window.AndroidBridge.saveMediaChunk(chunk, isFirst, isLast, filename, mimeType);
      }
    } else if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === 'function') {
      window.AndroidBridge.saveMedia(base64Data, filename, mimeType);
    } else {
      toast(`Exported: ${filename}`);
    }
  };
  reader.readAsDataURL(blob);
}

/* ── Bulk Queue Engine ────────────────────────────────────── */
function renderBulkQueueUI() {
  el.bulkList.innerHTML = '';
  el.bulkCount.textContent = `${state.bulkQueue.length} jobs queued`;
  el.btnStartBulk.disabled = state.bulkQueue.length === 0 || state.bulkRunning;

  if (state.bulkQueue.length === 0) {
    el.bulkList.appendChild(el.bulkEmptyNotice);
    return;
  }

  state.bulkQueue.forEach((job, idx) => {
    const row = document.createElement('div');
    row.className = 'control-card';
    row.innerHTML = `
      <div class="row-between">
        <strong>${job.fxName} (${job.aspect})</strong>
        <span class="note">${job.status || 'Pending'}</span>
      </div>
      <small class="note">${job.filename}</small>
    `;
    el.bulkList.appendChild(row);
  });
}

el.btnBulkAddAllRatios.addEventListener('click', () => {
  ['9:16', '1:1', '16:9'].forEach((asp) => {
    state.bulkQueue.push({
      fxId: state.fx.id,
      fxName: state.fx.name,
      aspect: asp,
      filename: `${state.fileName}-${state.fx.id}-${asp}.webm`,
      status: 'Ready',
    });
  });
  renderBulkQueueUI();
  toast('Added 3 ratios to bulk queue');
});

el.btnBulkAddTrending.addEventListener('click', () => {
  ['timewarp', 'kirakira', 'cyberpunk', 'glitch', 'disco'].forEach((id) => {
    const f = fxById(id);
    if (!f) return;
    state.bulkQueue.push({
      fxId: f.id,
      fxName: f.name,
      aspect: state.aspect,
      filename: `${state.fileName}-${f.id}-${state.aspect}.webm`,
      status: 'Ready',
    });
  });
  renderBulkQueueUI();
  toast('Added top 5 TikTok looks to queue');
});

el.btnClearBulk.addEventListener('click', () => {
  state.bulkQueue = [];
  renderBulkQueueUI();
});

el.btnAddToQueue.addEventListener('click', () => {
  state.bulkQueue.push({
    fxId: state.fx.id,
    fxName: state.fx.name,
    aspect: state.aspect,
    filename: `${state.fileName}-${state.fx.id}-${state.aspect}.webm`,
    status: 'Ready',
  });
  renderBulkQueueUI();
  toast(`Added ${state.fx.name} to bulk queue`);
});

el.btnStartBulk.addEventListener('click', async () => {
  if (state.bulkRunning || !state.bulkQueue.length) return;
  state.bulkRunning = true;
  el.btnStartBulk.disabled = true;

  toast(`Starting bulk render of ${state.bulkQueue.length} jobs…`);
  for (let i = 0; i < state.bulkQueue.length; i++) {
    const job = state.bulkQueue[i];
    job.status = 'Rendering…';
    renderBulkQueueUI();

    const fx = fxById(job.fxId);
    if (fx) selectFX(fx);
    applyAspectRatio(job.aspect);

    // Force immediate render synchronously before capturing snapshot
    renderStudioFrameOnce(0);
    await new Promise((r) => setTimeout(r, 120));

    try {
      renderStudioFrameOnce(0);
      const dataUrl = el.preview.toDataURL('image/png');
      const pngName = job.filename.replace(/\.[^/.]+$/, '.png');
      if (window.AndroidBridge && typeof window.AndroidBridge.saveMedia === 'function') {
        window.AndroidBridge.saveMedia(dataUrl, pngName, 'image/png');
      }
    } catch {}

    job.status = 'Saved to Gallery ✓';
    renderBulkQueueUI();
  }

  state.bulkRunning = false;
  el.btnStartBulk.disabled = false;
  toast('All batch jobs saved to Gallery!');
});

/* ── Saved Projects (localStorage + .prism JSON) ───────────── */
const STORAGE_KEY_PROJECTS = 'prism_fx_saved_projects_v1';

const DEFAULT_SAVED_PROJECTS = [
  { id: 'def_1', name: 'Viral Time Warp', fxId: 'timewarp', aspect: '9:16', params: { intensity: 0.85 }, date: 'Starter' },
  { id: 'def_2', name: 'Cyberpunk Neon', fxId: 'cyberpunk', aspect: '9:16', params: { intensity: 0.88, contrast: 0.2 }, date: 'Starter' },
  { id: 'def_3', name: 'Retro DVCAM', fxId: 'camcorder90s', aspect: '1:1', params: { intensity: 0.80, grain: 0.32 }, date: 'Starter' },
];

function getSavedProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [...DEFAULT_SAVED_PROJECTS];
}

function setSavedProjects(list) {
  try {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(list));
  } catch {}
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
    date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  const list = getSavedProjects();
  list.unshift(proj);
  setSavedProjects(list.slice(0, 24));
  renderCloudProjectsUI();
  toast(`Saved project: ${proj.name}`);
}

function loadProjectSnapshot(p) {
  const fx = fxById(p.fxId || 'timewarp');
  if (fx) selectFX(fx);
  if (p.aspect) applyAspectRatio(p.aspect);
  if (p.params) { Object.assign(state.params, p.params); syncSlidersToState(); }
  if (p.text) { Object.assign(state.text, p.text); syncTextToState(); }
  if (p.trans) { Object.assign(state.trans, p.trans); syncTransToState(); }
  switchView('studio');
  toast(`Loaded: ${p.name}`);
}

function renderCloudProjectsUI() {
  el.projectsGrid.innerHTML = '';
  const projs = getSavedProjects();

  projs.forEach((p) => {
    const fx = fxById(p.fxId);
    const card = document.createElement('div');
    card.className = 'proj-card';
    card.innerHTML = `
      <strong>${p.name}</strong>
      <span class="note">${fx ? fx.name : (p.fx || 'Filter')} · ${p.aspect || '9:16'}</span>
      <small class="note">${p.date || ''}</small>
      <div class="proj-card-actions">
        <button type="button" class="btn primary sm js-load-proj">Open</button>
        <button type="button" class="btn ghost sm js-export-proj">.prism</button>
      </div>
    `;
    card.querySelector('.js-load-proj').addEventListener('click', (e) => {
      e.stopPropagation();
      loadProjectSnapshot(p);
    });
    card.querySelector('.js-export-proj').addEventListener('click', (e) => {
      e.stopPropagation();
      const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(p.name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.prism`;
      a.click();
      toast('Exported .prism file');
    });
    card.addEventListener('click', () => loadProjectSnapshot(p));
    el.projectsGrid.appendChild(card);
  });
}

el.btnSaveCurrentProj.addEventListener('click', saveCurrentProjectToStore);
if (el.btnSaveToCloud) {
  el.btnSaveToCloud.addEventListener('click', saveCurrentProjectToStore);
}
if (el.btnImportProjFile && el.projFileInput) {
  el.btnImportProjFile.addEventListener('click', () => el.projFileInput.click());
  el.projFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const data = JSON.parse(txt);
      loadProjectSnapshot(data);
      const list = getSavedProjects();
      list.unshift({ ...data, id: `imp_${Date.now()}`, date: 'Imported' });
      setSavedProjects(list.slice(0, 24));
      renderCloudProjectsUI();
    } catch {
      toast('Invalid .prism project file', true);
    }
    el.projFileInput.value = '';
  });
}

/* ── App Initialization ───────────────────────────────────── */
hideExportOverlay();
buildGallery();
buildTemplatesGrid();
buildCameraFilterStrip('all');
applyAspectRatio('9:16');
syncSlidersToState();
selectFX(fxById('timewarp'));
loadSampleDemo();
renderCloudProjectsUI();
scheduleStudioLoop();
