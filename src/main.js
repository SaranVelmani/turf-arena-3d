import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { buildArena, STUMP_X } from './arena.js';
import { applyLang, dyn } from './i18n.js';
import './style.css';

gsap.registerPlugin(ScrollTrigger);

const isMobile = matchMedia('(max-width: 760px)').matches || navigator.maxTouchPoints > 1;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const quality = { dpr: Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2), low: isMobile };
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- renderer / scene ---------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(quality.dpr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070c);
scene.fog = new THREE.Fog(0x05070c, 40, 120);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(isMobile ? 52 : 38, innerWidth / innerHeight, 0.1, 300);
const A = buildArena(scene, quality);

/* ---------- lights ---------- */
const hemi = new THREE.HemisphereLight(0x34446e, 0x0a0d12, 0.3);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xe4ecff, 1.2);
key.position.set(14, 22, 12);
key.castShadow = true;
key.shadow.mapSize.setScalar(isMobile ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
scene.add(key, key.target);

/* ---------- ball trails ---------- */
function makeTrail(color) {
  const N = 28;
  const pos = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const line = new THREE.Line(g, m);
  line.frustumCulled = false;
  scene.add(line);
  const v = new THREE.Vector3();
  return {
    m,
    update(path, u, span) {
      for (let i = 0; i < N; i++) {
        path(Math.max(0, u - span * (i / (N - 1))), v);
        pos.set([v.x, v.y, v.z], i * 3);
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}
const cTrail = makeTrail(0xff5a3d);
const fTrail = makeTrail(0xc6ff3d);

/* ---------- ball paths ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const quad = (a, b, c, t, o) => o.set(
  (1 - t) ** 2 * a.x + 2 * (1 - t) * t * b.x + t * t * c.x,
  (1 - t) ** 2 * a.y + 2 * (1 - t) * t * b.y + t * t * c.y,
  (1 - t) ** 2 * a.z + 2 * (1 - t) * t * b.z + t * t * c.z,
);
const cubic = (a, b, c, d, t, o) => {
  const it = 1 - t;
  return o.set(
    it ** 3 * a.x + 3 * it * it * t * b.x + 3 * it * t * t * c.x + t ** 3 * d.x,
    it ** 3 * a.y + 3 * it * it * t * b.y + 3 * it * t * t * c.y + t ** 3 * d.y,
    it ** 3 * a.z + 3 * it * it * t * b.z + 3 * it * t * t * c.z + t ** 3 * d.z,
  );
};
const CR = [V(7.0, 2.0, 0.22), V(1.0, 2.25, 0.16), V(-4.6, 0.09, 0.05), V(-6.4, 0.7, 0.02), V(-STUMP_X + 0.06, 0.36, 0), V(-8.75, 0.09, -0.05)];
function cricketPath(u, o) {
  if (u < 0.55) return quad(CR[0], CR[1], CR[2], u / 0.55, o);
  if (u < 0.88) return quad(CR[2], CR[3], CR[4], (u - 0.55) / 0.33, o);
  const k = (u - 0.88) / 0.12;
  return o.set(lerp(CR[4].x, CR[5].x, k), lerp(CR[4].y, CR[5].y, k * k), lerp(CR[4].z, CR[5].z, k));
}
const FB = [V(6.3, 0.17, 0.15), V(8.3, 1.5, -2.7), V(10.7, 2.3, -0.6), V(12.25, 1.2, 0.9)];
const NET_HIT = { y: 1.2, z: 0.9 };
const netBulge = (u) => {
  if (u <= 0.8) return 0;
  const k = (u - 0.8) / 0.2;
  return Math.sin(Math.min(k * 1.6, 1) * Math.PI / 2) * (1 - 0.6 * Math.max(0, k - 0.6) / 0.4) * 0.45;
};
function footballPath(u, o) {
  if (u <= 0.8) return cubic(FB[0], FB[1], FB[2], FB[3], u / 0.8, o);
  const k = (u - 0.8) / 0.2;
  return o.set(12.25 + netBulge(u) - 0.1 * Math.max(0, k - 0.6), Math.max(0.17, 1.2 - 1.3 * k * k), 0.9);
}

/* ---------- post ---------- */
const composer = new EffectComposer(renderer);
composer.setPixelRatio(quality.dpr);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.6, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- scroll state ---------- */
const S = {
  camX: 19, camY: 8.5, camZ: 17, tX: 0, tY: 0, tZ: 0, shift: 0.14,
  lights: 1, mark: 0, bowl: 0, swing: 0, sink: 0, goals: 0, kick: 0, pins: 0, zone: 0, pickMix: 0, exposure: 1,
};
const P = { pick: 0 }; // sport chosen in the slot picker (0 cricket, 1 football)

const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

function buildTimeline() {
  const sections = [...document.querySelectorAll('[data-stage]')];
  const max = document.documentElement.scrollHeight - innerHeight;
  const st = sections.map((s) => Math.min(s.offsetTop / max, 1));
  st.push(1);
  const span = (i) => st[i + 1] - st[i];
  const far = isMobile ? 1.45 : 1;
  const cam = (x, y, z, tx, ty, tz) => ({
    camX: tx + (x - tx) * far, camY: ty + (y - ty) * far, camZ: tz + (z - tz) * far, tX: tx, tY: ty, tZ: tz,
  });
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: '#stages', start: 'top top', end: 'bottom bottom', scrub: 1.1 },
  });
  tl.set({}, {}, 1);

  // 0 hero: slow orbit in
  tl.fromTo(S, cam(19, 8.5, 17, 0, 0, 0), { ...cam(14, 5.5, 13, 0, 0.5, 0), duration: span(0), ease: 'none' }, st[0]);

  // 1 cricket
  let p = st[1], d = span(1);
  tl.to(S, { ...cam(11.5, 2.3, 2.6, -6, 0.6, 0), shift: -0.16, duration: d * 0.3 }, p);
  tl.fromTo(S, { bowl: 0 }, { bowl: 1, duration: d * 0.5, ease: 'none', immediateRender: false }, p + d * 0.28);
  tl.fromTo(S, { swing: 0 }, { swing: 1, duration: d * 0.12, ease: 'power3.in', immediateRender: false }, p + d * 0.58);
  tl.to(S, { ...cam(-4.8, 1.05, 3.1, -8, 0.45, 0), duration: d * 0.42 }, p + d * 0.42);

  // 2 football
  p = st[2]; d = span(2);
  tl.to(S, { sink: 1, mark: 1, duration: d * 0.25 }, p);
  tl.to(S, { goals: 1, duration: d * 0.3 }, p + d * 0.12);
  tl.to(S, { ...cam(3.2, 2.2, -4.4, 11.4, 1, 0), shift: 0.16, duration: d * 0.38 }, p);
  tl.fromTo(S, { kick: 0 }, { kick: 1, duration: d * 0.42, ease: 'none', immediateRender: false }, p + d * 0.36);
  tl.to(S, { ...cam(9.0, 1.5, -3.6, 12.2, 1.05, 0.6), duration: d * 0.4 }, p + d * 0.58);

  // 3 facilities
  p = st[3]; d = span(3);
  tl.to(S, { ...cam(5, 10, 7, 1, 0, -13), shift: -0.16, duration: d * 0.45 }, p);
  tl.to(S, { pins: 1, duration: d * 0.2 }, p + d * 0.3);
  tl.to(S, { ...cam(-7.5, 5.5, -2.5, 3, 0.8, -14), duration: d * 0.45 }, p + d * 0.55);

  // 4 slots: top-down plan view
  p = st[4]; d = span(4);
  tl.to(S, { pins: 0, kick: 0, duration: d * 0.2 }, p);
  tl.to(S, { ...cam(0.01, 40, 9, 0, 0, 0.5), shift: isMobile ? 0 : 0.4, duration: d * 0.5 }, p);
  tl.to(S, { zone: 1, pickMix: 1, duration: d * 0.25 }, p + d * 0.3);

  // 5 book: low, dramatic
  p = st[5]; d = span(5);
  tl.to(S, { zone: 0.35, ...cam(-2.5, 0.8, 6.2, 5, 1.6, 0), shift: 0.22, duration: d * 0.6 }, p);
  tl.to(S, { lights: 1.3, exposure: 1.05, duration: d * 0.3 }, p + d * 0.4);
  return { tl, st };
}

let timeline;
function setupScroll() {
  if (timeline) { timeline.tl.scrollTrigger.kill(); timeline.tl.kill(); }
  timeline = buildTimeline();
}

/* ---------- nav + reveals ---------- */
const navLinks = [...document.querySelectorAll('.nav a[data-go]')];
function setStage(i) { navLinks.forEach((a) => a.classList.toggle('on', +a.dataset.go === i)); }
function initStageTriggers() {
  document.querySelectorAll('[data-stage]').forEach((sec, i) => {
    ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => { if (s.isActive) setStage(i); } });
  });
}
navLinks.forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  lenis.scrollTo(document.querySelectorAll('[data-stage]')[+a.dataset.go], { duration: 1.8 });
}));
document.querySelectorAll('[data-scroll-to]').forEach((b) => b.addEventListener('click', (e) => {
  e.preventDefault();
  lenis.scrollTo(document.querySelector(b.dataset.scrollTo), { duration: 2 });
}));
gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' } });
});
document.querySelectorAll('[data-count]').forEach((el) => {
  const to = +el.dataset.count, o = { v: 0 };
  ScrollTrigger.create({
    trigger: el, start: 'top 85%', once: true,
    onEnter: () => gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-IN'); } }),
  });
});

/* ---------- slot picker (concept) ---------- */
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 → 23:00
const picker = { day: 0, sel: new Set(), sport: 0 };
const dayDate = (i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; };
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;
const rate = (d, h) => (isWeekend(d) ? (h >= 18 ? 1400 : 1100) : (h >= 18 ? 1200 : 900));
const isBooked = (i, h) => {
  if (i === 0 && h <= new Date().getHours()) return true;
  const d = dayDate(i);
  return ((d.getDate() * 31 + h * 17 + d.getMonth() * 7) % 10) < 3;
};
const fmtH = (h) => `${String(h % 24).padStart(2, '0')}:00`;
const rupees = (n) => '₹' + n.toLocaleString('en-IN');

function renderDays() {
  const L = dyn();
  const el = document.getElementById('days');
  el.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const d = dayDate(i);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'day' + (i === picker.day ? ' on' : '') + (isWeekend(d) ? ' we' : '');
    b.innerHTML = `<span>${i === 0 ? L.today : L.days[d.getDay()]}</span><b>${d.getDate()}</b>`;
    b.setAttribute('aria-pressed', i === picker.day);
    b.addEventListener('click', () => { picker.day = i; picker.sel.clear(); renderPicker(); });
    el.appendChild(b);
  }
}
function renderSlots() {
  const L = dyn();
  const el = document.getElementById('slotGrid');
  el.innerHTML = '';
  const d = dayDate(picker.day);
  HOURS.forEach((h) => {
    const b = document.createElement('button');
    b.type = 'button';
    const booked = isBooked(picker.day, h);
    b.className = 'slot' + (h >= 18 ? ' night' : '') + (booked ? ' booked' : '') + (picker.sel.has(h) ? ' sel' : '');
    b.disabled = booked;
    b.innerHTML = `<span>${fmtH(h)}</span><small>${booked ? L.booked : rupees(rate(d, h))}</small>`;
    b.setAttribute('aria-pressed', picker.sel.has(h));
    b.addEventListener('click', () => {
      picker.sel.has(h) ? picker.sel.delete(h) : picker.sel.add(h);
      renderSlots(); renderSummary();
      gsap.fromTo(S, { lights: 1.25 }, { lights: S.lights > 1.2 ? 1.3 : 1, duration: 0.6 });
    });
    el.appendChild(b);
  });
}
function ranges(hours) {
  const out = [];
  let start = null, prev = null;
  for (const h of hours) {
    if (start === null) { start = prev = h; continue; }
    if (h === prev + 1) { prev = h; continue; }
    out.push(`${fmtH(start)}–${fmtH(prev + 1)}`); start = prev = h;
  }
  if (start !== null) out.push(`${fmtH(start)}–${fmtH(prev + 1)}`);
  return out.join(', ');
}
function renderSummary() {
  const L = dyn();
  const hrs = [...picker.sel].sort((a, b) => a - b);
  const d = dayDate(picker.day);
  const txt = document.getElementById('sumText');
  if (!hrs.length) { txt.textContent = L.none; document.getElementById('sumPrice').textContent = rupees(0); return; }
  const dayName = picker.day === 0 ? L.today : `${L.days[d.getDay()]} ${d.getDate()}`;
  txt.textContent = `${L.sports[picker.sport]} · ${dayName} · ${ranges(hrs)} (${L.hrs(hrs.length)})`;
  document.getElementById('sumPrice').textContent = rupees(hrs.reduce((s, h) => s + rate(d, h), 0));
}
function renderPicker() { renderDays(); renderSlots(); renderSummary(); }
document.querySelectorAll('.sport button').forEach((b) => b.addEventListener('click', () => {
  const v = +b.dataset.sport;
  document.querySelectorAll('.sport button').forEach((x) => x.classList.toggle('on', x === b));
  gsap.to(P, { pick: v, duration: 1.1, ease: 'power2.inOut' });
  picker.sport = v;
  document.querySelector('#bookForm select').selectedIndex = v ? 2 : 0;
  renderSummary();
}));
renderPicker();

document.getElementById('bookForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const L = dyn();
  const toast = document.getElementById('toast');
  if (!picker.sel.size) { toast.textContent = L.needSlot; return; }
  toast.textContent = L.toast(new FormData(e.target).get('name'));
  gsap.fromTo(S, { lights: 0.4 }, { lights: 1.3, duration: 0.9, ease: 'steps(6)' });
});

/* ---------- HUD ---------- */
const runsEl = document.getElementById('runs');
const goalsEl = document.getElementById('goals');
const clockEl = document.getElementById('clock');
const progressEl = document.getElementById('progress');
const tickClock = () => { const n = new Date(); clockEl.textContent = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; };
tickClock(); setInterval(tickClock, 10000);

/* ---------- pointer parallax ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; });

/* ---------- theme ---------- */
const TH = { night: 1 };
const SCENE_THEMES = {
  dark: { bg: 0x05070c, fogNear: 35, fogFar: 105, bloom: 0.6, threshold: 0.9, env: 0.25, meta: '#05070c' },
  light: { bg: 0xcddfea, fogNear: 50, fogFar: 140, bloom: 0.12, threshold: 0.97, env: 0.6, meta: '#e9eef0' },
};

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const target = new THREE.Vector3();
const tmp = new THREE.Vector3();
const keyNight = new THREE.Color(0xe4ecff), keyDay = new THREE.Color(0xfff0d6);
const hemiSkyN = new THREE.Color(0x34446e), hemiSkyD = new THREE.Color(0xdde9f3);
const hemiGrN = new THREE.Color(0x0a0d12), hemiGrD = new THREE.Color(0x56633f);
const backNet = A.goalR.userData.backMesh;
const netPos = backNet.geometry.attributes.position;
const netBase = backNet.userData.base;
let lastShift = 999, lastBulge = -1;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const n = TH.night;

  // sport blend (scroll vs picker)
  const mark = lerp(S.mark, P.pick, S.pickMix);
  const sink = lerp(S.sink, P.pick, S.pickMix);
  const goalsUp = lerp(S.goals, P.pick, S.pickMix);
  A.cricketLines.opacity = 1 - mark;
  A.footballLines.opacity = mark;
  A.cricket.position.y = -0.95 * sink;
  A.cricket.visible = sink < 0.99;
  A.goals.position.y = -2.4 * (1 - goalsUp);
  A.goals.visible = goalsUp > 0.01;

  // floodlights
  let avg = 0;
  A.towers.forEach((tw) => {
    const lvl = tw.level * S.lights;
    avg += lvl / 4;
    tw.lampMat.color.setScalar(0.07 + lvl * (0.7 + 3.6 * n));
    tw.spot.intensity = lvl * (0.05 + 0.5 * n);
    tw.beamMat.uniforms.uOp.value = lvl * 0.06 * n;
  });
  key.intensity = lerp(2.2, 0.22 + 0.8 * avg, n);
  key.color.copy(keyDay).lerp(keyNight, n);
  hemi.intensity = lerp(0.9, 0.18 + 0.12 * avg, n);
  hemi.color.copy(hemiSkyD).lerp(hemiSkyN, n);
  hemi.groundColor.copy(hemiGrD).lerp(hemiGrN, n);
  renderer.toneMappingExposure = S.exposure;

  // cricket: delivery, swing, bails
  const cb = A.cBall;
  cricketPath(S.bowl, cb.position);
  cb.rotation.z = -S.bowl * 40;
  cb.visible = sink < 0.5;
  cTrail.update(cricketPath, S.bowl, 0.14);
  cTrail.m.opacity = S.bowl > 0.01 && S.bowl < 0.995 && sink < 0.5 ? 0.9 : 0;
  A.bat.rotation.z = lerp(-0.95, 1.35, S.swing);
  A.bat.rotation.x = lerp(0.15, -0.35, S.swing);
  const hit = clamp01((S.bowl - 0.88) / 0.12);
  const [, mid, off] = A.strikerStumps.stumps;
  mid.rotation.z = hit * 0.5; mid.rotation.x = hit * 0.06;
  off.rotation.z = hit * 0.28;
  const bt = hit * 0.75;
  A.strikerStumps.bails.forEach((b, i) => {
    const s = i ? 1 : -1;
    const base = b.userData.base;
    b.position.set(base.x - 2.6 * bt, Math.max(0.012, base.y + 2.4 * bt - 4.9 * bt * bt), base.z + s * 0.9 * bt);
    b.rotation.set(Math.PI / 2 + bt * 9 * s, bt * 6, bt * 4);
  });

  // football: curler into the net
  const fb = A.fBall;
  footballPath(S.kick, fb.position);
  fb.rotation.y = S.kick * 18; fb.rotation.x = S.kick * 7;
  fb.visible = goalsUp > 0.4;
  fTrail.update(footballPath, Math.min(S.kick, 0.8), 0.16);
  fTrail.m.opacity = S.kick > 0.01 && S.kick < 0.9 && fb.visible ? 0.85 : 0;
  const bulge = netBulge(S.kick) * (1 + (S.kick > 0.8 && S.kick < 1 ? Math.sin(t * 11) * 0.12 : 0));
  if (Math.abs(bulge - lastBulge) > 1e-4) {
    lastBulge = bulge;
    for (let i = 0; i < netPos.count; i++) {
      const y = netBase[i * 3 + 1], z = netBase[i * 3 + 2];
      const g = Math.exp(-((y - NET_HIT.y) ** 2 + (z - NET_HIT.z) ** 2) / 0.45);
      netPos.array[i * 3] = netBase[i * 3] + bulge * g;
    }
    netPos.needsUpdate = true;
  }

  // facilities pins, slot zone
  A.pins.forEach((p, i) => {
    p.material.opacity = S.pins;
    p.position.y = p.userData.y + Math.sin(t * 2 + i) * 0.15 + (1 - S.pins) * 1.5;
  });
  A.zoneMat.opacity = S.zone * (n > 0.5 ? 0.16 + Math.sin(t * 2.4) * 0.04 : 0.22);
  A.stars.rotation.y = t * 0.004;

  // camera
  mouse.sx += (mouse.x - mouse.sx) * 0.04;
  mouse.sy += (mouse.y - mouse.sy) * 0.04;
  const breathe = reduceMotion ? 0 : Math.sin(t * 0.5) * 0.05;
  camera.position.set(S.camX + mouse.sx * 0.4, S.camY - mouse.sy * 0.25 + breathe, S.camZ);
  target.set(S.tX, S.tY, S.tZ);
  camera.lookAt(target);
  const sh = isMobile ? 0 : S.shift;
  if (Math.abs(sh - lastShift) > 1e-4) {
    lastShift = sh;
    camera.setViewOffset(innerWidth, innerHeight, -sh * innerWidth * 0.5, isMobile ? innerHeight * 0.2 : 0, innerWidth, innerHeight);
  }

  // HUD
  const wk = S.bowl > 0.9 ? 1 : 0;
  runsEl.textContent = `${Math.round(38 + 9 * clamp01(S.bowl / 0.5))}/${wk}`;
  const pastFootball = timeline && (lenis.progress || 0) > timeline.st[3];
  goalsEl.textContent = S.kick > 0.82 || pastFootball ? '1' : '0';
  progressEl.style.transform = `scaleX(${lenis.progress || 0})`;

  composer.render();
}

/* ---------- resize ---------- */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  lastShift = 999;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
});

/* ---------- theme + language ---------- */
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};
function applyTheme(mode, animate = true) {
  const th = SCENE_THEMES[mode] || SCENE_THEMES.dark;
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', th.meta);
  const c = new THREE.Color(th.bg);
  const d = animate && !reduceMotion ? 0.9 : 0;
  gsap.to(scene.background, { r: c.r, g: c.g, b: c.b, duration: d });
  gsap.to(scene.fog.color, { r: c.r, g: c.g, b: c.b, duration: d });
  scene.fog.near = th.fogNear; scene.fog.far = th.fogFar;
  gsap.to(bloom, { strength: th.bloom, duration: d });
  bloom.threshold = th.threshold;
  scene.environmentIntensity = th.env;
  gsap.to(TH, { night: mode === 'light' ? 0 : 1, duration: d });
  key.position.set(mode === 'light' ? -10 : 14, mode === 'light' ? 26 : 22, mode === 'light' ? 8 : 12);
  A.setTheme(mode);
}
applyTheme(document.documentElement.dataset.theme || 'dark', false);
document.getElementById('themeToggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  store.set('fl-theme', next);
});
applyLang(document.documentElement.lang);
renderPicker();
document.getElementById('langToggle').addEventListener('click', () => {
  const next = document.documentElement.lang === 'ta' ? 'en' : 'ta';
  applyLang(next);
  renderPicker();
  store.set('fl-lang', next);
  ScrollTrigger.refresh();
});

/* ---------- boot ---------- */
async function boot() {
  await document.fonts?.ready;
  setupScroll();
  initStageTriggers();
  let rebuild;
  addEventListener('resize', () => { clearTimeout(rebuild); rebuild = setTimeout(setupScroll, 300); });
  renderer.compile(scene, camera);
  frame();
  renderer.setAnimationLoop(frame);
  setStage(0);

  // floodlights switch on one tower at a time
  const loader = document.getElementById('loader');
  const intro = gsap.timeline({ delay: 0.3 });
  intro.to('#loader .bar i', { scaleX: 1, duration: 0.9, ease: 'power2.inOut' })
    .to(loader, { opacity: 0, duration: 0.6, onComplete: () => loader.remove() }, '+=0.15');
  A.towers.forEach((tw, i) => {
    intro.to(tw, { level: 1, duration: reduceMotion ? 0.01 : 0.45, ease: 'steps(5)' }, 1.3 + i * 0.28);
  });
  intro.from('.hero .reveal-intro', { y: 60, opacity: 0, stagger: 0.09, duration: 1.1, ease: 'power3.out' }, 1.5)
    .from('.hud, .nav', { opacity: 0, duration: 1 }, '<0.3');
}
boot();
