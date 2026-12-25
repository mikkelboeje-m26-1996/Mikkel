// The stage: low-resolution 3D renderer, camera, effects and all locations.
import * as T from '../lib/three.js';
import { mat, tex } from './models.js';

const canvas = document.getElementById('stage'), labelBox = document.getElementById('labels');
let renderer, cur = null, shakeAmt = 0, fx = [], labels = [], clock = 0;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const cam = new T.PerspectiveCamera(45, 16 / 9, .1, 200);
const goal = { p: V(0, 3, 10), l: V(0, 1, 0), k: 4 }, look = V(0, 1, 0);
const LINES = 300;                                   // internal picture height in pixels. Lower = chunkier.

function size() { const a = innerWidth / innerHeight; renderer.setSize(Math.round(LINES * a), LINES, false); cam.aspect = a; cam.updateProjectionMatrix(); }
export function init() { renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: false }); renderer.setPixelRatio(1); size(); addEventListener('resize', size); }

export function setScene(s) {
  for (const f of fx) f.end?.(); fx = []; labels.forEach(l => l.el.remove()); labels = [];
  if (cur) cur.scene.traverse(o => o.geometry?.dispose());
  cur = s; return s;
}
export const scene = () => cur?.scene;
export function camTo(p, l, k = 4, cut = false) { goal.p.copy(p); goal.l.copy(l); goal.k = k; if (cut) { cam.position.copy(p); look.copy(l); } }
export const shake = a => { shakeAmt = Math.max(shakeAmt, a); };
export function flash(c = '#fff', o = .55) { const f = document.getElementById('flash'); f.style.transition = 'none'; f.style.background = c; f.style.opacity = o; f.offsetWidth; f.style.transition = 'opacity .6s'; f.style.opacity = 0; }

export function label(obj, name, { h = 2.6, cls = '' } = {}) { const el = document.createElement('div'); el.className = 'tag ' + cls; el.textContent = name; labelBox.append(el); const l = { obj, el, h }; labels.push(l); return el; }

// effect: fn(k 0..1, dt) for `dur` seconds
export function effect(dur, fn, end) { return new Promise(res => fx.push({ t: 0, dur, fn, end: () => { end?.(); res(); } })); }
export function bolt(a, b, color = '#ffe680', dur = .55) {
  const g = new T.Group(), m = mat(color, { basic: true }), s = cur.scene, n = 9, bits = [];
  for (let i = 0; i < n; i++) { const o = new T.Mesh(new T.BoxGeometry(1, 1, 1), m); bits.push(o); g.add(o); }
  s.add(g); let last = -1;
  return effect(dur, k => {
    const step = k * 9 | 0; if (step === last) return; last = step; let p = a.clone();
    bits.forEach((o, i) => { const q = a.clone().lerp(b, (i + 1) / n); if (i < n - 1) q.add(V((Math.random() - .5) * .9, (Math.random() - .5) * .9, (Math.random() - .5) * .6)); const w = .16 * (1 - k * .7); o.position.copy(p).lerp(q, .5); o.scale.set(w, w, p.distanceTo(q)); o.lookAt(q); p = q; });
  }, () => s.remove(g));
}
export function burst(at, colors, n = 26, v = 5, grav = 6, sz = .13, dur = 1.1) {
  const s = cur.scene, g = new T.Group(), ms = colors.map(c => mat(c, { basic: true })), geo = new T.TetrahedronGeometry(sz), ps = [];
  for (let i = 0; i < n; i++) { const o = new T.Mesh(geo, ms[i % ms.length]); o.position.copy(at); const d = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(v * (.5 + Math.random() * .6)); ps.push([o, d]); g.add(o); }
  s.add(g);
  return effect(dur, (k, dt) => ps.forEach(([o, d]) => { d.y -= grav * dt; o.position.addScaledVector(d, dt); o.rotation.x += dt * 9; o.scale.setScalar(1 - k * .8); }), () => s.remove(g));
}
export const CONF = ['#ffc52e', '#69a83c', '#8f2f9c', '#ea6a4e', '#59d6c9', '#f3ecd8'];
let lastFw = 0;
export function fireworks(t, x = 14, y = 9, z = -16) { if (t - lastFw < 0) lastFw = t; if (t - lastFw > 1.1) { lastFw = t; burst(V((Math.random() - .5) * 2 * x, y + Math.random() * 4, z), [CONF[Math.random() * 5 | 0], '#fff'], 24, 5, 3, .22, 1.3); } }

const tmp = V(0, 0, 0);
export function frame(dt) {
  if (!cur) return; clock += dt;
  cur.update?.(dt, clock);
  for (const f of [...fx]) { f.t += dt; f.fn(Math.min(1, f.t / f.dur), dt); if (f.t >= f.dur) { fx.splice(fx.indexOf(f), 1); f.end?.(); } }
  const k = 1 - Math.exp(-goal.k * dt); cam.position.lerp(goal.p, k); look.lerp(goal.l, k);
  shakeAmt *= Math.exp(-5 * dt); cam.lookAt(look); cam.rotation.z += (Math.random() - .5) * shakeAmt * .1; cam.rotation.x += (Math.random() - .5) * shakeAmt * .1;
  renderer.render(cur.scene, cam);
  for (const l of labels) {
    l.obj.getWorldPosition(tmp); tmp.y += l.h; tmp.project(cam); const vis = tmp.z < 1 && l.obj.visible;
    l.el.style.display = vis ? '' : 'none'; if (vis) l.el.style.transform = `translate(-50%,-100%) translate(${(tmp.x + 1) / 2 * innerWidth}px,${(1 - tmp.y) / 2 * innerHeight}px)`;
  }
}

// ---------- shared scenery ----------
function base(top, bottom, fog, near = 18, far = 60) {
  const s = new T.Scene(); s.fog = new T.Fog(fog, near, far);
  const g = new T.SphereGeometry(90, 12, 10), c = [], a = new T.Color(top), b = new T.Color(bottom), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = a.clone().lerp(b, 1 - Math.max(0, Math.min(1, p.getY(i) / 50))); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })));
  s.add(new T.HemisphereLight('#dfe2ff', '#4a3550', 2.1)); const d = new T.DirectionalLight('#fff0d0', 2.4); d.position.set(4, 8, 7); s.add(d);
  return s;
}
function stars(s, n = 90) { const m = new T.MeshBasicMaterial({ color: '#f3ecd8', fog: false }), g = new T.BoxGeometry(.3, .3, .3); for (let i = 0; i < n; i++) { const o = new T.Mesh(g, m), a = Math.random() * 6.283; o.position.set(Math.cos(a) * 75, 14 + Math.random() * 45, Math.sin(a) * 75); s.add(o); } }
function floor(s, c1, c2, w = 80, d = 80, kind = 'check', rep = 12, y = 0) { const o = new T.Mesh(new T.PlaneGeometry(w, d, 16, 16), mat('#fff', { map: tex(kind, c1, c2, rep, rep) })); o.rotation.x = -Math.PI / 2; o.position.y = y; s.add(o); return o; }
function mountains(s, c, z = -34, n = 12) { const m = mat(c); for (let i = 0; i < n; i++) { const h = 7 + (i * 37 % 9), o = new T.Mesh(new T.ConeGeometry(6 + i % 3 * 2, h, 5), m); o.position.set((i - n / 2) * 8, h / 2 - 1, z - i % 3 * 5); o.rotation.y = i; s.add(o); } }
export function portal(r = 2.6) {
  const g = new T.Group(), rings = []; const cs = ['#ffc52e', '#ea6a4e', '#8f2f9c', '#5a45b5', '#17142a'];
  cs.forEach((c, i) => { const o = new T.Mesh(new T.CircleGeometry(r * (1 - i * .17), 9 - i), new T.MeshBasicMaterial({ color: c, fog: false })); o.position.z = i * .03; rings.push(o); g.add(o); });
  for (let i = 0; i < 10; i++) { const o = new T.Mesh(new T.TetrahedronGeometry(.25), mat('#5a45b5')); o.userData.a = i * .628; g.add(o); rings.push(o); }
  g.userData.spin = t => rings.forEach((o, i) => { if (o.userData.a !== undefined) { const a = o.userData.a + t * .5; o.position.set(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, .1); o.rotation.x = t * 2 + i; } else { o.rotation.z = t * (i % 2 ? 1 : -1) * (.4 + i * .3); } });
  return g;
}
function lamps(s, xs, z) { for (const x of xs) { const p = new T.Mesh(new T.CylinderGeometry(.08, .12, 4, 5), mat('#2a2540')); p.position.set(x, 2, z); const b = new T.Mesh(new T.IcosahedronGeometry(.32, 0), mat('#ffe680', { emissive: '#d98a00' })); b.position.set(x, 4.2, z); s.add(p, b); } }

// ---------- locations ----------
export function plaza() {
  const s = base('#141034', '#6a3a7c', '#4a2c66'); stars(s); mountains(s, '#33245c');
  floor(s, '#4d4569', '#3c3558'); const p = portal(); p.position.set(0, 5.2, -9); s.add(p);
  const st = new T.Mesh(new T.CylinderGeometry(4.4, 4.8, .5, 10), mat('#fff', { map: tex('noise', '#7b6c9a', '#7b6c9a', 3, 1) })); st.position.set(0, .25, -1); s.add(st); lamps(s, [-8, 8], -5);
  return { scene: s, portal: p };
}
export function track(lanes) {
  const s = base('#1a2350', '#c4607c', '#7a4470', 22, 70); stars(s, 40); mountains(s, '#46305f', -44); floor(s, '#3f7a46', '#366b3d', 90, 90, 'noise', 14);
  const w = lanes * 1.35 + 1, r = new T.Mesh(new T.PlaneGeometry(w, 30, 4, 20), mat('#fff', { map: tex('noise', '#b98a5e', '#b98a5e', 3, 14) })); r.rotation.x = -Math.PI / 2; r.position.set(0, .02, -10); s.add(r);
  const ln = new T.Mesh(new T.BoxGeometry(w, .06, .8), mat('#fff', { map: tex('check', '#f3ecd8', '#17142a', w / 2 | 0 || 1, 1) })); ln.position.set(0, .05, -20); s.add(ln);
  for (let i = 0; i < 12; i++) for (const k of [-1, 1]) { const x = k * (w / 2 + 1.4 + i % 3 * .9), z = 3 - i * 2.4, h = 2 + i % 3 * .7; const c = new T.Mesh(new T.ConeGeometry(.9, h, 5), mat(i % 2 ? '#2c5c3b' : '#38734a')); c.position.set(x, h / 2 + .4, z); const b = new T.Mesh(new T.CylinderGeometry(.14, .18, .6, 5), mat('#5a3a2a')); b.position.set(x, .3, z); s.add(c, b); }
  const p = portal(3.4); p.position.set(0, 4.5, -29); s.add(p); return { scene: s, portal: p, w };
}
export function arena() {
  const s = base('#2b1240', '#d4683c', '#7c3a4c', 20, 60); mountains(s, '#4a2342', -30); floor(s, '#7d4a45', '#6d3f3e', 80, 80, 'noise', 12);
  for (const [x, z, r] of [[-3.4, 3, 4.6], [4.2, -5, 3]]) { const c = new T.Mesh(new T.CylinderGeometry(r, r + .3, .35, 11), mat('#fff', { map: tex('noise', '#a8705a', '#a8705a', 3, 1) })); c.position.set(x, .1, z); s.add(c); }
  return { scene: s };
}
export function cavern(width) {
  const s = base('#12060f', '#5e1a12', '#3a1014', 16, 55); const lt = tex('lava', '#e8501c', '#ff8a2a', 9, 9);
  const l = new T.Mesh(new T.PlaneGeometry(90, 90, 24, 24), mat('#fff', { map: lt, basic: true })); l.rotation.x = -Math.PI / 2; s.add(l);
  const rock = mat('#fff', { map: tex('noise', '#4a2c34', '#4a2c34', 2, 2) });
  for (let i = 0; i < 18; i++) { const o = new T.Mesh(new T.ConeGeometry(1.6 + i % 4 * .6, 6 + i * 5 % 7, 5), rock); const top = i % 2; o.position.set((i - 9) * 3.6, top ? 13 : 1.5, -12 - i % 3 * 3); if (top) o.rotation.x = Math.PI; s.add(o); }
  const isle = new T.Mesh(new T.CylinderGeometry(2.6, 3.6, 1.6, 8), rock); isle.position.set(0, .6, -7); s.add(isle);
  const beam = new T.Mesh(new T.BoxGeometry(width + 3, .4, .5), mat('#fff', { map: tex('plank', '#77708c', '#3c3750', 6, 1) })); beam.position.y = 8.6; s.add(beam);
  const g = new T.PointLight('#ff6a20', 60, 30); g.position.set(0, 1, 3); s.add(g);
  const bub = []; for (let i = 0; i < 22; i++) { const o = new T.Mesh(new T.IcosahedronGeometry(.42, 0), mat('#ffb03a', { basic: true })); o.userData.p = i * .37; bub.push(o); s.add(o); }
  return { scene: s, lava(t) { lt.offset.set(t * .015, Math.sin(t * .3) * .03); const a = l.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(t * 1.6 + a.getX(i) * .7 + a.getY(i)) * .14); a.needsUpdate = true;
    bub.forEach((o, i) => { const k = (t * .55 + o.userData.p) % 1, c = Math.floor(t * .55 + o.userData.p) + i * 7; o.position.set(Math.sin(c * 12.9) * (width / 2 + 2), -.2 + k * .45, Math.cos(c * 7.3) * 3.5 + .8); o.scale.setScalar(k < .9 ? k * 1.1 : 0); }); } };
}
export function podium() {
  const s = base('#141034', '#7c3a78', '#54306a'); stars(s); mountains(s, '#33245c'); floor(s, '#4d4569', '#3c3558');
  const H = [1.9, 1.2, .7], X = [0, -3.2, 3.2], C = ['#ffc52e', '#c9cdd8', '#c07a45'];
  H.forEach((h, i) => { const o = new T.Mesh(new T.BoxGeometry(3, h, 2.2), mat('#fff', { map: tex('noise', C[i], C[i], 2, 1) })); o.position.set(X[i], h / 2, 0); s.add(o); });
  return { scene: s, H, X };
}
