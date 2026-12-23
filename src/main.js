'use strict';

/* ============================================================================
 * TEARDOWN LAB · 机械八音盒 — main.js (lead)
 * Scene, lighting, simulation, UI binding, guided tour, debug API.
 * Contracts: see music-box/CONTRACT.md
 * ========================================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMusicBox } from './model.js';
import { MusicBoxAudio } from './audio.js';
import { TUNES, MIDI_MIN, TOOTH_COUNT, noteName, freqOf } from './tunes.js';

/* ------------------------------- DOM refs ------------------------------- */
const $ = (id) => document.getElementById(id);
const app = $('app');
const stage = $('stage');
const labelsLayer = $('labels');
const tourCaption = $('tour-caption');
const tourStep = $('tour-step');
const tourTitle = $('tour-title');
const tourText = $('tour-text');
const tourBar = $('tour-bar');
const loading = $('loading');
const statusText = $('status-text');
const tuneList = $('tune-list');
const tuneNow = $('tune-now');
const statRpm = $('stat-rpm');
const statAngle = $('stat-angle');
const statNote = $('stat-note');
const statFreq = $('stat-freq');
const statPlucks = $('stat-plucks');
const statTorque = $('stat-torque');
const statTorqueBar = $('stat-torque-bar');
const rollCanvas = $('roll-canvas');
const scopeCanvas = $('scope-canvas');
const partCard = $('part-card');
const btnPlay = $('btn-play');
const btnStep = $('btn-step');
const speedGroup = $('speed-group');
const btnExplode = $('btn-explode');
const explodeSlider = $('explode-slider');
const explodeValue = $('explode-value');
const btnCutaway = $('btn-cutaway');
const btnLabels = $('btn-labels');
const btnSound = $('btn-sound');
const btnWind = $('btn-wind');
const btnTour = $('btn-tour');
const btnReset = $('btn-reset');

/* ------------------------------- constants ------------------------------- */
const TAU = Math.PI * 2;
const WIND_START = 0.82;
const WIND_DECAY = 0.0028; // per simulated second at 1x
const STEP_ANGLE = THREE.MathUtils.degToRad(3);
const MIN_WIND = 0.02;

const DEFAULT_VIEWS = {
  hero: { pos: [8.6, 5.6, 10.4], target: [0.15, 1.2, 0.0] },
  barrel: { pos: [4.6, 3.0, 4.3], target: [-0.8, 1.15, -1.25] },
  gears: { pos: [7.6, 3.4, 4.6], target: [2.05, 1.4, -0.6] },
  governor: { pos: [7.0, 3.6, 4.9], target: [2.4, 1.95, 0.05] },
  comb: { pos: [3.6, 3.3, 6.9], target: [0.05, 1.35, 0.95] },
  exploded: { pos: [11.8, 7.2, 13.0], target: [0.2, 1.7, 0.0] },
};

/* --------------------------------- state --------------------------------- */
const state = {
  playing: false,
  hasPlayed: false,
  empty: false,
  speed: 1,
  angle: 0,
  wind: WIND_START,
  tuneIndex: 0,
  explodeTarget: 0,
  explodeCurrent: 0,
  cutaway: false,
  labels: true,
  muted: false,
  selectedPart: null,
  tourActive: false,
  plucks: 0,
  currentNote: null,
  noteFlash: 0,
  flashUntil: 0,
  flashText: '',
  audioReady: false,
  loaded: false,
};
let firstFrameDone = false;
let lastWindSent = -1;
let audioPromise = null;
let uiAccum = 0;
let lastFrame = performance.now();

/* ------------------------------- renderer -------------------------------- */
const canvasEl = $('stage-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas: canvasEl,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

/* --------------------------------- scene --------------------------------- */
const scene = new THREE.Scene();
scene.background = makeBackgroundTexture();
scene.fog = new THREE.FogExp2(0x07090d, 0.016);

const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader?.();
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.55;
pmrem.dispose?.();

/* ------------------------------- the model ------------------------------- */
const model = createMusicBox();
scene.add(model.group);
model.group.updateMatrixWorld(true);

const views = { ...DEFAULT_VIEWS };
if (model.views) {
  for (const key of Object.keys(DEFAULT_VIEWS)) {
    const v = model.views[key];
    if (v && Array.isArray(v.pos) && Array.isArray(v.target)) views[key] = v;
  }
}

/* ------------------------------- camera ---------------------------------- */
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 220);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 32;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = 1.53;

function setCameraToView(name) {
  const v = views[name] || views.hero;
  camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
  controls.target.set(v.target[0], v.target[1], v.target[2]);
  camera.lookAt(controls.target);
  controls.update();
}
setCameraToView('hero');

/* -------------------------------- lights --------------------------------- */
const hemi = new THREE.HemisphereLight(0x8fa9c9, 0x1a130d, 0.26);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffe3bd, 2.5);
keyLight.position.set(7.5, 11, 8.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -10;
keyLight.shadow.camera.right = 10;
keyLight.shadow.camera.top = 10;
keyLight.shadow.camera.bottom = -10;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 42;
keyLight.shadow.camera.updateProjectionMatrix();
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.028;
keyLight.target.position.set(0.2, 0.8, 0);
scene.add(keyLight, keyLight.target);

const rimLight = new THREE.DirectionalLight(0x7fd4ff, 1.7);
rimLight.position.set(-8, 6, -9);
scene.add(rimLight);

const warmFill = new THREE.PointLight(0xffb066, 12, 20, 2);
warmFill.position.set(-4.6, 2.6, 4.8);
scene.add(warmFill);

/* --------------------------------- floor --------------------------------- */
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(18, 96),
  new THREE.MeshStandardMaterial({
    map: makeFloorTexture(),
    color: 0x7c828c,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.14,
  }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.95;
floor.receiveShadow = true;
scene.add(floor);

const floorOuter = new THREE.Mesh(
  new THREE.CircleGeometry(60, 64),
  new THREE.MeshBasicMaterial({ color: 0x07090d }),
);
floorOuter.rotation.x = -Math.PI / 2;
floorOuter.position.y = -0.965;
scene.add(floorOuter);

// Soft warm light pool on the floor under the exhibit
{
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 10, 256, 256, 250);
  g.addColorStop(0, 'rgba(255,214,150,0.22)');
  g.addColorStop(0.45, 'rgba(255,190,110,0.08)');
  g.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(17, 17),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -0.94;
  scene.add(pool);
}

/* --------------------------------- dust ---------------------------------- */
const dust = makeDust();
scene.add(dust.points);

/* --------------------------------- audio --------------------------------- */
const audio = new MusicBoxAudio();

/* ----------------------------- label overlay ----------------------------- */
const labelEntries = [];
const labelV = new THREE.Vector3();

function buildLabels() {
  labelsLayer.innerHTML = '';
  labelEntries.length = 0;
  for (const part of model.parts || []) {
    if (!part || part.showLabel === false) continue;
    if (!part.group || !part.labelAnchor) continue;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'part-label';
    el.dataset.partId = part.id;
    const dot = document.createElement('span');
    dot.className = 'part-label-dot';
    const text = document.createElement('span');
    text.className = 'part-label-text';
    text.textContent = part.label || part.name || part.id;
    el.append(dot, text);
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      manualBreak();
      selectPart(state.selectedPart === part.id ? null : part.id);
    });
    labelsLayer.appendChild(el);
    labelEntries.push({ el, part });
  }
  labelsLayer.classList.toggle('is-hidden', !state.labels);
}

function updateLabels() {
  if (!state.labels) return;
  const w = stage.clientWidth || 1;
  const h = stage.clientHeight || 1;
  for (const { el, part } of labelEntries) {
    if (state.cutaway && part.id === 'dome') {
      if (el.style.display !== 'none') el.style.display = 'none';
      continue;
    }
    labelV.copy(part.labelAnchor);
    part.group.localToWorld(labelV);
    labelV.project(camera);
    const behind = labelV.z > 1 || labelV.z < -1;
    const x = (labelV.x * 0.5 + 0.5) * w;
    const y = (-labelV.y * 0.5 + 0.5) * h;
    // Keep labels out of the title zone and away from the clipped stage edges.
    const visible = !behind && x > 48 && x < w - 48 && y > 172 && y < h - 34;
    if (!visible) {
      if (el.style.display !== 'none') el.style.display = 'none';
      continue;
    }
    if (el.style.display === 'none') el.style.display = '';
    el.style.left = `${x.toFixed(1)}px`;
    el.style.top = `${y.toFixed(1)}px`;
    el.classList.toggle('is-active', part.id === state.selectedPart);
  }
}

/* ------------------------------- part card ------------------------------- */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const EMPTY_CARD = '<div class="part-empty">点击 3D 零件或标注，查看它的名字与作用</div>';

function renderPartCard() {
  if (!partCard) return;
  const parts = model.parts || [];
  const idx = parts.findIndex((p) => p.id === state.selectedPart);
  if (idx < 0) {
    partCard.innerHTML = EMPTY_CARD;
    return;
  }
  const p = parts[idx];
  partCard.innerHTML =
    `<div class="part-head"><span class="part-index">${String(idx + 1).padStart(2, '0')}</span><div><h3 class="part-name">${esc(p.name)}</h3><span class="part-en">${esc(p.en || '')}</span></div></div>` +
    `<p class="part-role">${esc(p.role || '')}</p>` +
    `<div class="part-meta">` +
    `<div class="part-meta-row"><span class="part-meta-label">材质</span><span class="part-meta-value">${esc(p.material || '')}</span></div>` +
    `<div class="part-meta-row"><span class="part-meta-label">小知识</span><span class="part-meta-value">${esc(p.fact || '')}</span></div>` +
    `</div>`;
}

function selectPart(id) {
  if (id !== null && id !== undefined) {
    const exists = (model.parts || []).some((p) => p.id === id);
    if (!exists) id = null;
  }
  state.selectedPart = id ?? null;
  try {
    model.setHighlight(state.selectedPart);
  } catch (err) {
    console.warn('highlight failed', err);
  }
  for (const { el, part } of labelEntries) {
    el.classList.toggle('is-active', part.id === state.selectedPart);
  }
  renderPartCard();
}

/* ----------------------------- tune buttons ------------------------------ */
function buildTuneButtons() {
  tuneList.innerHTML = '';
  TUNES.forEach((tune, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tune-btn';
    btn.dataset.tuneId = tune.id;
    const b = document.createElement('b');
    b.textContent = tune.name;
    const s = document.createElement('span');
    s.textContent = tune.en || '';
    btn.append(b, s);
    btn.addEventListener('click', () => {
      manualBreak();
      selectTune(i);
    });
    tuneList.appendChild(btn);
  });
}

/* ------------------------------ status / UI ------------------------------ */
function angleDeg() {
  const a = ((state.angle % TAU) + TAU) % TAU;
  return (a * 180) / Math.PI;
}

function windFactor(w = state.wind) {
  if (w >= 0.15) return 1;
  return 0.55 + 0.45 * (w / 0.15);
}

function currentOmega() {
  const tune = TUNES[state.tuneIndex];
  return (TAU / tune.loopSeconds) * state.speed * windFactor();
}

function currentRpm() {
  if (!state.playing) return 0;
  const tune = TUNES[state.tuneIndex];
  return (60 / tune.loopSeconds) * state.speed * windFactor();
}

function setStatus() {
  let status = 'idle';
  let text = '待机';
  if (state.tourActive) {
    status = 'touring';
    text = '自动导览';
  } else if (state.playing) {
    status = 'playing';
    text = '运行中';
  } else if (state.empty) {
    status = 'empty';
    text = '发条已尽 · 请上弦';
  } else if (performance.now() < state.flashUntil) {
    status = 'idle';
    text = state.flashText || '已上弦';
  } else if (state.hasPlayed) {
    status = 'paused';
    text = '已暂停';
  }
  if (app) app.dataset.status = status;
  if (statusText && statusText.textContent !== text) statusText.textContent = text;
}

function syncControls() {
  if (btnPlay) {
    btnPlay.dataset.playing = String(state.playing);
    btnPlay.setAttribute('aria-pressed', String(state.playing));
  }
  if (speedGroup) {
    for (const b of speedGroup.querySelectorAll('button[data-speed]')) {
      const active = Number(b.dataset.speed) === state.speed;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }
  if (explodeSlider) explodeSlider.value = String(Math.round(state.explodeTarget * 100));
  if (explodeValue) explodeValue.textContent = `${Math.round(state.explodeTarget * 100)}%`;
  if (btnExplode) btnExplode.setAttribute('aria-pressed', String(state.explodeTarget > 0.5));
  if (btnCutaway) btnCutaway.setAttribute('aria-pressed', String(state.cutaway));
  if (btnLabels) btnLabels.setAttribute('aria-pressed', String(state.labels));
  if (btnSound) btnSound.setAttribute('aria-pressed', String(!state.muted));
  if (btnTour) btnTour.dataset.touring = String(state.tourActive);
  if (tuneList) {
    for (const b of tuneList.querySelectorAll('.tune-btn')) {
      const active = b.dataset.tuneId === TUNES[state.tuneIndex].id;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }
  if (tuneNow) tuneNow.textContent = TUNES[state.tuneIndex].name;
  if (labelsLayer) labelsLayer.classList.toggle('is-hidden', !state.labels);
  setStatus();
}

function syncLiveUI() {
  if (statRpm) statRpm.textContent = currentRpm().toFixed(2);
  if (statAngle) statAngle.textContent = `${angleDeg().toFixed(0)}°`;
  const n = state.currentNote;
  if (statNote) statNote.textContent = n ? n.name : '—';
  if (statFreq) statFreq.textContent = n ? `${n.freq.toFixed(1)} Hz` : '— Hz';
  if (statPlucks) statPlucks.textContent = String(state.plucks);
  const pct = Math.round(state.wind * 100);
  if (statTorque) statTorque.textContent = `${pct}%`;
  if (statTorqueBar) statTorqueBar.style.width = `${pct.toFixed(1)}%`;
}

/* ------------------------------ simulation ------------------------------- */
function handleEvents(events) {
  if (!events || !events.length) return;
  for (const ev of events) {
    try {
      audio.noteOn(ev.midi, { velocity: ev.vel ?? 0.85, pan: ev.pan ?? 0 });
    } catch (err) {
      console.warn('noteOn failed', err);
    }
    state.plucks += 1;
    state.currentNote = { midi: ev.midi, name: noteName(ev.midi), freq: freqOf(ev.midi) };
    state.noteFlash = 1;
  }
}

function ensureAudio() {
  if (state.audioReady) return;
  if (audioPromise) return;
  audioPromise = audio
    .resume()
    .then((ok) => {
      state.audioReady = !!ok;
      if (!ok) audioPromise = null;
      return state.audioReady;
    })
    .catch(() => {
      audioPromise = null;
      return false;
    });
}

function setPlaying(on, { silent = false } = {}) {
  on = !!on;
  if (on === state.playing) {
    syncControls();
    return;
  }
  if (on) {
    if (state.wind <= MIN_WIND) {
      state.wind = WIND_START;
      model.setWind(state.wind);
      lastWindSent = state.wind;
    }
    state.playing = true;
    state.hasPlayed = true;
    state.empty = false;
    ensureAudio();
    if (!silent) audio.click('lever');
  } else {
    state.playing = false;
    if (!silent) audio.click('lever');
  }
  model.setPlaying(state.playing);
  setStatus();
  syncControls();
}

function togglePlay() {
  if (state.playing) setPlaying(false);
  else setPlaying(true);
}

function step() {
  if (state.tourActive) stopTour();
  ensureAudio();
  if (state.playing) setPlaying(false, { silent: true });
  state.hasPlayed = true;
  state.empty = false;
  const stepAngle = STEP_ANGLE;
  state.angle += stepAngle;
  const omega = Math.max(currentOmega(), 0.05);
  const dtSim = Math.min(stepAngle / omega, 0.5);
  const events = model.update(state.angle, dtSim);
  handleEvents(events);
  audio.click('ratchet');
  state.noteFlash = Math.max(state.noteFlash, 0.5);
  syncControls();
  syncLiveUI();
  drawRoll();
}

function wind() {
  if (state.tourActive) stopTour();
  ensureAudio();
  state.wind = Math.min(1, state.wind + 0.18);
  state.empty = false;
  model.setWind(state.wind);
  lastWindSent = state.wind;
  state.flashUntil = performance.now() + 950;
  state.flashText = '已上弦';
  for (let i = 0; i < 4; i++) {
    setTimeout(() => {
      try {
        audio.click('ratchet');
      } catch {}
    }, 20 + i * 78);
  }
  setStatus();
  syncControls();
  syncLiveUI();
  setTimeout(() => {
    if (!state.playing && !state.tourActive) setStatus();
  }, 1000);
}

function setSpeed(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return;
  state.speed = n;
  syncControls();
  syncLiveUI();
}

function applyExplodeRaw(v) {
  const clamped = Math.min(1, Math.max(0, Number(v) || 0));
  state.explodeTarget = clamped;
  if (explodeSlider) explodeSlider.value = String(Math.round(clamped * 100));
  if (explodeValue) explodeValue.textContent = `${Math.round(clamped * 100)}%`;
  if (btnExplode) btnExplode.setAttribute('aria-pressed', String(clamped > 0.5));
}

function applyCutawayRaw(on) {
  state.cutaway = !!on;
  model.setCutaway(state.cutaway);
  if (btnCutaway) btnCutaway.setAttribute('aria-pressed', String(state.cutaway));
}

function applyLabelsRaw(on) {
  state.labels = !!on;
  if (labelsLayer) labelsLayer.classList.toggle('is-hidden', !state.labels);
  if (btnLabels) btnLabels.setAttribute('aria-pressed', String(state.labels));
}

function selectTune(index) {
  const i = Math.min(TUNES.length - 1, Math.max(0, Number(index) || 0));
  if (state.tourActive) stopTour();
  state.tuneIndex = i;
  const tune = TUNES[i];
  model.setTune(tune);
  model.resetAngle(0);
  model.setExplode(state.explodeCurrent);
  state.angle = 0;
  state.currentNote = null;
  state.plucks = 0;
  state.noteFlash = 0;
  ensureAudio();
  audio.click('lever');
  buildPickMeshes();
  syncControls();
  syncLiveUI();
  drawRoll();
}

function toggleSound() {
  state.muted = !state.muted;
  try {
    audio.setMuted(state.muted);
  } catch {}
  if (!state.muted) ensureAudio();
  syncControls();
}

function setMuted(muted) {
  state.muted = !!muted;
  try {
    audio.setMuted(state.muted);
  } catch {}
  if (!state.muted) ensureAudio();
  syncControls();
}

function manualBreak() {
  if (state.tourActive) stopTour();
}

/* --------------------------------- tour ---------------------------------- */
const TOUR_STEPS = [
  {
    view: 'hero', explode: 0, cutaway: false, labels: true, select: null, dur: 4.6,
    title: '序章 · 玻璃展柜',
    text: '黄铜、胡桃木与三十六枚钢齿。上紧发条，音筒开始转动——这是一台会自己演奏的机械八音盒。',
  },
  {
    view: 'barrel', explode: 0, cutaway: true, labels: true, select: 'barrel', dur: 5.2,
    title: '动力 · 发条与上弦',
    text: '上弦时，发条在盒内一圈圈收紧；松开棘轮，储存的扭矩沿齿轮系缓慢释放，驱动整台机芯。',
  },
  {
    view: 'gears', explode: 0, cutaway: false, labels: true, select: 'gears', dur: 5.4,
    title: '传动 · 齿轮与调速器',
    text: '72 齿大齿轮把动力交给 46 齿音筒齿轮，再带动小齿轮让飞球调速器旋转。离心力让飞球张开，稳住音筒转速。',
  },
  {
    view: 'comb', explode: 0, cutaway: false, labels: true, select: 'comb', dur: 6.0,
    title: '发声 · 音筒与音梳',
    text: '音筒每转一圈，音钉依次拨动三十六枚钢齿。齿长决定音高：长齿低吟，短齿清亮，三个八度的旋律由此而来。',
  },
  {
    view: 'exploded', explode: 1, cutaway: false, labels: true, select: null, dur: 5.4,
    title: '拆解 · 爆炸视图',
    text: '沿装配方向把所有零件拉开：音筒、音梳、发条盒、齿轮组、调速器与上弦钥匙，各自的职责一目了然。',
  },
  {
    view: 'hero', explode: 0, cutaway: false, labels: true, select: null, dur: 4.8,
    title: '尾声 · 再听一遍',
    text: '合上玻璃罩，让它再转一圈。三十六枚钢齿，三首曲子，约 2.5 RPM 的旧时光。',
  },
];

const tour = {
  active: false,
  index: -1,
  base: 0,
  fromPos: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toPos: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
};

function beginTourStep(i) {
  if (!state.tourActive) return;
  if (i >= TOUR_STEPS.length) {
    finishTour();
    return;
  }
  tour.index = i;
  tour.base = performance.now();
  const step = TOUR_STEPS[i];
  const view = views[step.view] || views.hero;
  tour.fromPos.copy(camera.position);
  tour.fromTarget.copy(controls.target);
  tour.toPos.set(view.pos[0], view.pos[1], view.pos[2]);
  tour.toTarget.set(view.target[0], view.target[1], view.target[2]);
  applyExplodeRaw(step.explode ?? 0);
  applyCutawayRaw(!!step.cutaway);
  applyLabelsRaw(step.labels !== false);
  selectPart(step.select ?? null);
  if (tourStep) tourStep.textContent = `${String(i + 1).padStart(2, '0')} / ${String(TOUR_STEPS.length).padStart(2, '0')}`;
  if (tourTitle) tourTitle.textContent = step.title;
  if (tourText) tourText.textContent = step.text;
  if (tourBar) tourBar.style.width = `${(i / TOUR_STEPS.length) * 100}%`;
}

function updateTour(now) {
  if (!state.tourActive || tour.index < 0) return;
  const step = TOUR_STEPS[tour.index];
  if (!step) return;
  const t = (now - tour.base) / 1000;
  const camT = easeInOutCubic(Math.min(t / 1.5, 1));
  camera.position.lerpVectors(tour.fromPos, tour.toPos, camT);
  controls.target.lerpVectors(tour.fromTarget, tour.toTarget, camT);
  camera.lookAt(controls.target);
  const p = Math.min(t / step.dur, 1);
  if (tourBar) tourBar.style.width = `${((tour.index + p) / TOUR_STEPS.length) * 100}%`;
  if (p >= 1) beginTourStep(tour.index + 1);
}

function startTour() {
  if (state.tourActive) return;
  ensureAudio();
  if (state.wind <= MIN_WIND) {
    state.wind = WIND_START;
    model.setWind(state.wind);
    lastWindSent = state.wind;
  }
  state.tourActive = true;
  state.empty = false;
  controls.enabled = false;
  if (btnTour) btnTour.dataset.touring = 'true';
  if (tourCaption) tourCaption.hidden = false;
  if (!state.playing) {
    state.playing = true;
    state.hasPlayed = true;
    model.setPlaying(true);
  }
  tour.active = true;
  tour.index = -1;
  setStatus();
  syncControls();
  beginTourStep(0);
}

function finishTour() {
  state.tourActive = false;
  tour.active = false;
  controls.enabled = true;
  if (tourCaption) tourCaption.hidden = true;
  if (btnTour) btnTour.dataset.touring = 'false';
  camera.position.copy(tour.toPos);
  controls.target.copy(tour.toTarget);
  camera.lookAt(controls.target);
  controls.update();
  setStatus();
  syncControls();
}

function stopTour() {
  if (!state.tourActive) return;
  state.tourActive = false;
  tour.active = false;
  controls.enabled = true;
  if (tourCaption) tourCaption.hidden = true;
  if (btnTour) btnTour.dataset.touring = 'false';
  camera.lookAt(controls.target);
  controls.update();
  setStatus();
  syncControls();
}

function toggleTour() {
  if (state.tourActive) stopTour();
  else startTour();
}

/* --------------------------------- reset --------------------------------- */
function resetAll() {
  stopTour();
  state.playing = false;
  state.hasPlayed = false;
  state.empty = false;
  state.speed = 1;
  state.angle = 0;
  state.tuneIndex = 0;
  state.wind = WIND_START;
  state.explodeTarget = 0;
  state.explodeCurrent = 0;
  state.cutaway = false;
  state.labels = true;
  state.selectedPart = null;
  state.plucks = 0;
  state.currentNote = null;
  state.noteFlash = 0;
  state.flashUntil = 0;
  try {
    model.setPlaying(false);
    model.setTune(TUNES[0]);
    model.resetAngle(0);
    model.setWind(state.wind);
    model.setExplode(0);
    model.setCutaway(false);
    model.setHighlight(null);
  } catch (err) {
    console.warn('reset model failed', err);
  }
  lastWindSent = state.wind;
  setCameraToView('hero');
  buildPickMeshes();
  renderPartCard();
  syncControls();
  syncLiveUI();
  drawRoll();
  try {
    audio.click('lever');
  } catch {}
}

/* ------------------------------- canvases -------------------------------- */
const spectrumBuf = new Uint8Array(40);
const bars = new Float32Array(40);

function fitCanvas(c) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = c.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (c.width !== pw || c.height !== ph) {
    c.width = pw;
    c.height = ph;
  }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function drawRoll() {
  if (!rollCanvas) return;
  let fitted;
  try {
    fitted = fitCanvas(rollCanvas);
  } catch {
    return;
  }
  const { ctx, w, h } = fitted;
  const tune = TUNES[state.tuneIndex];
  ctx.clearRect(0, 0, w, h);
  const padX = 3;
  const padY = 4;
  const plotW = Math.max(1, w - padX * 2);
  const plotH = Math.max(1, h - padY * 2);
  const rows = TOOTH_COUNT;
  const rowH = plotH / rows;
  const loopPos = ((state.angle % TAU) + TAU) % TAU;
  const curT = (loopPos / TAU) * tune.loopSeconds;

  // faint frame
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX + 0.5, padY + 0.5, plotW - 1, plotH - 1);

  // notes
  for (const n of tune.notes) {
    const row = Math.max(0, Math.min(rows - 1, n.midi - MIDI_MIN));
    const x = padX + (n.t / tune.loopSeconds) * plotW;
    const y = padY + (1 - (row + 0.5) / rows) * plotH;
    const played = n.t <= curT;
    const isCurrent = Math.abs(n.t - curT) < 0.42;
    ctx.fillStyle = isCurrent ? '#fff3d6' : played ? 'rgba(230,181,102,0.92)' : 'rgba(230,181,102,0.26)';
    const bw = Math.max(1.6, (0.24 / tune.loopSeconds) * plotW);
    const bh = Math.max(1.5, rowH * 0.64);
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 1);
      ctx.fill();
    } else {
      ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
    }
  }

  // playhead
  const px = padX + (curT / tune.loopSeconds) * plotW;
  const grad = ctx.createLinearGradient(0, padY, 0, h - padY);
  grad.addColorStop(0, 'rgba(127,212,255,0)');
  grad.addColorStop(0.18, 'rgba(127,212,255,0.85)');
  grad.addColorStop(0.82, 'rgba(127,212,255,0.85)');
  grad.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px, padY + 1);
  ctx.lineTo(px, h - padY - 1);
  ctx.stroke();
}

function drawScope() {
  if (!scopeCanvas) return;
  let fitted;
  try {
    fitted = fitCanvas(scopeCanvas);
  } catch {
    return;
  }
  const { ctx, w, h } = fitted;
  ctx.clearRect(0, 0, w, h);
  let ok = false;
  try {
    if (typeof audio.getSpectrum === 'function') ok = audio.getSpectrum(spectrumBuf);
  } catch {
    ok = false;
  }
  const n = bars.length;
  for (let i = 0; i < n; i++) {
    const target = ok ? spectrumBuf[Math.min(i, spectrumBuf.length - 1)] / 255 : 0;
    bars[i] = Math.max(target, bars[i] * 0.86);
  }
  const gap = 1.5;
  const bw = Math.max(1, (w - gap * (n - 1)) / n);
  const pulse = state.noteFlash;
  for (let i = 0; i < n; i++) {
    const fallback = pulse * 0.4 * Math.exp(-Math.abs(i - n * 0.36) / (n * 0.2));
    const v = Math.min(1, Math.max(bars[i], fallback));
    const bh = Math.max(1.2, v * (h - 4));
    const x = i * (bw + gap);
    const g = ctx.createLinearGradient(0, h - bh, 0, h);
    g.addColorStop(0, 'rgba(230,181,102,0.95)');
    g.addColorStop(0.55, 'rgba(180,205,220,0.75)');
    g.addColorStop(1, 'rgba(127,212,255,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(x, h - bh, bw, bh);
  }
}

/* -------------------------------- picking -------------------------------- */
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const pickMeshes = [];

function buildPickMeshes() {
  pickMeshes.length = 0;
  model.group.traverse((o) => {
    if (!o.isMesh || !o.userData || !o.userData.partId) return;
    if (o.userData.noPick === true) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const glassy = o.userData.partId === 'dome' && mat && (mat.transparent === true || (mat.opacity ?? 1) < 0.9);
    if (glassy) return;
    pickMeshes.push(o);
  });
}

function pickPartAt(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  let hits;
  try {
    hits = raycaster.intersectObjects(pickMeshes, false);
  } catch {
    return null;
  }
  for (const hit of hits) {
    let obj = hit.object;
    while (obj) {
      if (obj.userData && obj.userData.partId) return obj.userData.partId;
      obj = obj.parent;
    }
  }
  return null;
}

/* --------------------------------- resize -------------------------------- */
function resize() {
  if (!stage) return;
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

/* --------------------------------- loop ---------------------------------- */
function tick(time) {
  const now = typeof time === 'number' ? time : performance.now();
  // Allow up to 0.25s so slow frames do not slow the music down; the model's
  // pin-crossing logic handles multi-pin jumps, and huge pauses stay bounded.
  const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.25);
  lastFrame = now;

  // tour camera (before sim so state changes from tour apply on same frame)
  if (state.tourActive) updateTour(now);

  // simulation
  let events = null;
  if (state.playing) {
    state.wind = Math.max(0, state.wind - WIND_DECAY * dt * state.speed);
    if (state.wind <= MIN_WIND) {
      state.wind = 0;
      state.playing = false;
      state.empty = true;
      model.setPlaying(false);
      try {
        audio.click('thud');
      } catch {}
      setStatus();
      syncControls();
    }
    if (state.playing) {
      state.angle += currentOmega() * dt;
      events = model.update(state.angle, dt);
    }
  }
  if (!state.playing) {
    try {
      model.update(state.angle, dt);
    } catch {}
  }
  if (events && events.length) {
    handleEvents(events);
  }

  // wind visual
  if (Math.abs(state.wind - lastWindSent) > 0.0005) {
    lastWindSent = state.wind;
    try {
      model.setWind(state.wind);
    } catch {}
  }

  // exploded view easing
  const k = 1 - Math.exp(-dt * 9);
  state.explodeCurrent += (state.explodeTarget - state.explodeCurrent) * k;
  if (Math.abs(state.explodeTarget - state.explodeCurrent) < 0.0008) state.explodeCurrent = state.explodeTarget;
  try {
    model.setExplode(state.explodeCurrent);
  } catch {}

  if (!state.tourActive) controls.update();

  state.noteFlash *= Math.exp(-dt * 4.6);

  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld();
  updateLabels();

  // visuals
  drawRoll();
  drawScope();
  if (dust) dust.update(now / 1000, dt);

  // throttled live UI
  uiAccum += dt;
  if (uiAccum >= 0.08) {
    uiAccum = 0;
    syncLiveUI();
  }

  renderer.render(scene, camera);

  if (!firstFrameDone) {
    firstFrameDone = true;
    state.loaded = true;
    window.__MB_READY__ = true;
    if (loading) {
      loading.classList.add('is-hidden');
      setTimeout(() => {
        if (loading) loading.hidden = true;
      }, 750);
    }
  }
}

/* --------------------------------- events -------------------------------- */
function bindEvents() {
  const on = (el, type, handler) => {
    if (el) el.addEventListener(type, handler);
  };

  on(btnPlay, 'click', () => {
    manualBreak();
    togglePlay();
  });
  on(btnStep, 'click', () => {
    manualBreak();
    step();
  });
  if (speedGroup) {
    for (const b of speedGroup.querySelectorAll('button[data-speed]')) {
      b.addEventListener('click', () => {
        manualBreak();
        setSpeed(Number(b.dataset.speed));
      });
    }
  }
  on(btnExplode, 'click', () => {
    manualBreak();
    applyExplodeRaw(state.explodeTarget > 0.5 ? 0 : 1);
  });
  on(explodeSlider, 'input', () => {
    manualBreak();
    applyExplodeRaw(Number(explodeSlider.value) / 100);
  });
  on(btnCutaway, 'click', () => {
    manualBreak();
    applyCutawayRaw(!state.cutaway);
  });
  on(btnLabels, 'click', () => {
    manualBreak();
    applyLabelsRaw(!state.labels);
  });
  on(btnSound, 'click', () => toggleSound());
  on(btnWind, 'click', () => {
    manualBreak();
    wind();
  });
  on(btnTour, 'click', () => toggleTour());
  on(btnReset, 'click', () => {
    manualBreak();
    resetAll();
  });

  // canvas picking (click without drag)
  let down = null;
  on(canvasEl, 'pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  on(canvasEl, 'pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const elapsed = performance.now() - down.t;
    down = null;
    if (moved > 6 || elapsed > 550) return;
    if (state.tourActive) stopTour();
    const id = pickPartAt(e.clientX, e.clientY);
    selectPart(id);
  });
  on(canvasEl, 'pointercancel', () => {
    down = null;
  });
  let hoverAt = 0;
  on(canvasEl, 'pointermove', (e) => {
    if (down || state.tourActive) return;
    const now = performance.now();
    if (now - hoverAt < 110) return;
    hoverAt = now;
    const id = pickPartAt(e.clientX, e.clientY);
    canvasEl.style.cursor = id ? 'pointer' : '';
  });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target;
    const tag = (target && target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
    switch (e.code) {
      case 'Space':
        if (tag === 'BUTTON' || tag === 'A') return; // let native activation handle
        e.preventDefault();
        manualBreak();
        togglePlay();
        break;
      case 'KeyE':
        e.preventDefault();
        manualBreak();
        applyExplodeRaw(state.explodeTarget > 0.5 ? 0 : 1);
        break;
      case 'KeyX':
        e.preventDefault();
        manualBreak();
        applyCutawayRaw(!state.cutaway);
        break;
      case 'KeyT':
        e.preventDefault();
        toggleTour();
        break;
      case 'KeyM':
        toggleSound();
        break;
      case 'KeyL':
        e.preventDefault();
        manualBreak();
        applyLabelsRaw(!state.labels);
        break;
      case 'KeyR':
        e.preventDefault();
        manualBreak();
        resetAll();
        break;
      case 'Digit1':
        manualBreak();
        selectTune(0);
        break;
      case 'Digit2':
        manualBreak();
        selectTune(1);
        break;
      case 'Digit3':
        manualBreak();
        selectTune(2);
        break;
      default:
        break;
    }
  });

  if (window.ResizeObserver && stage) {
    const ro = new ResizeObserver(() => resize());
    ro.observe(stage);
  }
  window.addEventListener('resize', resize);
}

/* ------------------------------- utilities ------------------------------- */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeBackgroundTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(512, 300, 40, 512, 300, 780);
  g.addColorStop(0, '#1c2736');
  g.addColorStop(0.4, '#111925');
  g.addColorStop(0.74, '#0a0f16');
  g.addColorStop(1, '#05070a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 640);
  const g2 = ctx.createRadialGradient(512, 660, 10, 512, 660, 560);
  g2.addColorStop(0, 'rgba(230,181,102,0.12)');
  g2.addColorStop(1, 'rgba(230,181,102,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, 1024, 640);
  // faint deterministic grain
  let s = 20261223;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.008 + rnd() * 0.018).toFixed(3)})`;
    ctx.fillRect(rnd() * 1024, rnd() * 640, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#111a24');
  g.addColorStop(0.52, '#090d13');
  g.addColorStop(1, '#05070a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // blueprint grid
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * size;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(127,212,255,0.085)' : 'rgba(127,212,255,0.035)';
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  // concentric brass rings
  for (const r of [0.14, 0.24, 0.34, 0.43, 0.49]) {
    ctx.strokeStyle = 'rgba(230,181,102,0.14)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r * size, 0, Math.PI * 2);
    ctx.stroke();
  }
  // dashed cyan ring
  ctx.setLineDash([5, 11]);
  ctx.strokeStyle = 'rgba(127,212,255,0.20)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 0.465 * size, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // tick marks
  ctx.strokeStyle = 'rgba(230,181,102,0.22)';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = 0.485 * size;
    const r1 = (i % 6 === 0 ? 0.472 : 0.478) * size;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(a) * r0, size / 2 + Math.sin(a) * r0);
    ctx.lineTo(size / 2 + Math.cos(a) * r1, size / 2 + Math.sin(a) * r1);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeDust() {
  const count = 110;
  const positions = new Float32Array(count * 3);
  const seeds = [];
  let s = 987654321;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rnd() * 2 - 1) * 9;
    positions[i * 3 + 1] = rnd() * 6.5 + 0.25;
    positions[i * 3 + 2] = (rnd() * 2 - 1) * 7;
    seeds.push({ phase: rnd() * Math.PI * 2, speed: 0.14 + rnd() * 0.34 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe4b8,
    size: 0.038,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    update(t, dt) {
      for (let i = 0; i < count; i++) {
        const sd = seeds[i];
        positions[i * 3 + 1] += sd.speed * dt * 0.16;
        positions[i * 3] += Math.sin(t * 0.22 + sd.phase) * dt * 0.045;
        if (positions[i * 3 + 1] > 6.9) positions[i * 3 + 1] = 0.2;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/* ------------------------------- debug API ------------------------------- */
function apiState() {
  let audioState = null;
  try {
    audioState = typeof audio.getState === 'function' ? audio.getState() : null;
  } catch {
    audioState = null;
  }
  return {
    playing: state.playing,
    speed: state.speed,
    angle: state.angle,
    angleDeg: angleDeg(),
    rpm: currentRpm(),
    wind: state.wind,
    tuneId: TUNES[state.tuneIndex].id,
    tuneName: TUNES[state.tuneIndex].name,
    explode: state.explodeCurrent,
    explodeTarget: state.explodeTarget,
    cutaway: state.cutaway,
    labels: state.labels,
    muted: state.muted,
    selectedPart: state.selectedPart,
    tourActive: state.tourActive,
    plucks: state.plucks,
    currentNote: state.currentNote ? state.currentNote.name : null,
    audioReady: state.audioReady,
    audioState,
    status: app ? app.dataset.status : null,
    statusText: statusText ? statusText.textContent : null,
  };
}

function apiInfo() {
  return {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    points: renderer.info.render.points,
    stage: [stage ? stage.clientWidth : 0, stage ? stage.clientHeight : 0],
    parts: (model.parts || []).map((p) => p.id),
    labels: labelEntries.length,
    views: Object.keys(views),
    canvas: [canvasEl.width, canvasEl.height],
  };
}

function setView(name) {
  manualBreak();
  setCameraToView(name);
}

window.__MB__ = {
  state: apiState,
  info: apiInfo,
  play() {
    manualBreak();
    setPlaying(true);
  },
  pause() {
    setPlaying(false);
  },
  togglePlay() {
    manualBreak();
    togglePlay();
  },
  setSpeed(v) {
    manualBreak();
    setSpeed(v);
  },
  step() {
    step();
  },
  setExplode(v) {
    manualBreak();
    applyExplodeRaw(v);
  },
  setCutaway(on) {
    manualBreak();
    applyCutawayRaw(on);
  },
  setLabels(on) {
    manualBreak();
    applyLabelsRaw(on);
  },
  setMuted(m) {
    setMuted(m);
  },
  setTune(id) {
    const i = TUNES.findIndex((t) => t.id === id);
    if (i >= 0) selectTune(i);
  },
  selectPart(id) {
    manualBreak();
    selectPart(id);
  },
  wind() {
    wind();
  },
  startTour() {
    startTour();
  },
  stopTour() {
    stopTour();
  },
  reset() {
    resetAll();
  },
  setView,
};

/* --------------------------------- boot ---------------------------------- */
function boot() {
  buildTuneButtons();
  buildLabels();
  buildPickMeshes();
  renderPartCard();

  try {
    model.setTune(TUNES[0]);
    model.resetAngle(0);
    model.setWind(state.wind);
    model.setPlaying(false);
    model.setExplode(0);
    model.setCutaway(false);
    model.setHighlight(null);
  } catch (err) {
    console.warn('model init failed', err);
  }
  lastWindSent = state.wind;

  bindEvents();
  resize();
  syncControls();
  syncLiveUI();
  drawRoll();
  drawScope();

  lastFrame = performance.now();
  renderer.setAnimationLoop(tick);
}

boot();
