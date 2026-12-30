// The stage: low-resolution 3D renderer, camera, effects and all locations.
import * as T from '../lib/three.js';
import { mat, tex } from './models.js';

const canvas = document.getElementById('stage'), labelBox = document.getElementById('labels');
let renderer, cur = null, shakeAmt = 0, fx = [], labels = [], clock = 0;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const cam = new T.PerspectiveCamera(45, 16 / 9, .1, 200);
const goal = { p: V(0, 3, 10), l: V(0, 1, 0), k: 4 }, look = V(0, 1, 0);
const LINES = 300;                                   // internal picture height in pixels. Lower = chunkier.

function size() { const a = innerWidth / innerHeight; renderer.setSize(Math.round(LINES * a), LINES, false); cam.aspect = a; cam.fov = 2 * Math.atan(Math.tan(Math.PI / 8) * Math.max(1, 16 / 9 / a)) * 180 / Math.PI; cam.updateProjectionMatrix(); }   // narrower screens see more height, never less width
export const tanV = () => Math.tan(cam.fov * Math.PI / 360);
export function init() { renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: false }); renderer.setPixelRatio(1); size(); addEventListener('resize', size); }

export function setScene(s) {
  for (const f of fx) f.end?.(); fx = []; labels.forEach(l => l.el.remove()); labels = [];
  if (cur) cur.scene.traverse(o => o.geometry?.dispose());
  cur = s; return s;
}
export const scene = () => cur?.scene;
let saved = null;                                    // pushScene = visit another place and come back
export function pushScene(s) { saved = { cur, fx, labels, p: goal.p.clone(), l: goal.l.clone() }; labels.forEach(l => l.el.style.display = 'none'); fx = []; labels = []; cur = s; return s; }
export function popScene() { labels.forEach(l => l.el.remove()); cur.scene.traverse(o => o.geometry?.dispose()); for (const f of fx) f.end?.(); ({ cur, fx, labels } = saved); camTo(saved.p, saved.l, 2, true); saved = null; }
export function camTo(p, l, k = 4, cut = false) { goal.p.copy(p); goal.l.copy(l); goal.k = k; if (cut) { cam.position.copy(p); look.copy(l); } }
export const curve = pts => new T.CatmullRomCurve3(pts, false, 'centripetal');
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
// A fireball or a splash of water flying from a to b
export function shot(a, b, kind, dur) {
  const s = cur.scene, g = new T.Group(), f = kind === 'fire', cs = f ? ['#ff5a1f', '#ffc52e', '#fff3c4'] : ['#2f8fe8', '#7fd4ff', '#f3ecd8'], bits = []; let last = 0;
  cs.forEach((c, i) => { const n = f ? 1 : 4; for (let k = 0; k < n; k++) { const o = new T.Mesh(new T.IcosahedronGeometry(f ? .46 - i * .12 : .24 - i * .04, 0), mat(c, { basic: true })); if (f) o.position.set(-i * .02, i * .05, i * .3); else o.position.set((Math.random() - .5) * .7, (Math.random() - .5) * .7, (Math.random() - .5) * .9); bits.push(o); g.add(o); } }); s.add(g);
  return effect(dur, k => { g.position.copy(a).lerp(b, k); g.position.y += Math.sin(k * Math.PI) * (f ? 1 : 2.4); g.lookAt(b); bits.forEach((o, i) => o.rotation.set(k * 14 + i, k * 11, 0)); if (k - last > .1 && k < .95) { last = k; burst(g.position.clone(), cs, f ? 5 : 4, 1.6, f ? -2 : 7, .15, .5); } }, () => { s.remove(g); burst(b.clone(), cs, 30, f ? 6 : 5, f ? 1 : 10, .2, .9); });
}
export const CONF = ['#ffc52e', '#69a83c', '#8f2f9c', '#ea6a4e', '#59d6c9', '#f3ecd8'];
let lastFw = 0;
export function fireworks(t, x = 14, y = 9, z = -16) { if (t - lastFw < 0) lastFw = t; if (t - lastFw > 1.1) { lastFw = t; burst(V((Math.random() - .5) * 2 * x, y + Math.random() * 4, z), [CONF[Math.random() * 5 | 0], '#fff'], 24, 5, 3, .22, 1.3); return true; } }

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
    l.el.style.display = vis ? '' : 'none'; if (vis) l.el.style.transform = `translate(-50%,-100%) translate(${(tmp.x + 1) / 2 * innerWidth}px,${Math.max(l.el.classList.contains('bubble') ? innerHeight * .1 : l.el.classList.contains('arrow') ? (document.querySelector('.quiz')?.getBoundingClientRect().bottom || 0) + l.el.offsetHeight + innerHeight * .025 : 0, (1 - tmp.y) / 2 * innerHeight)}px)`;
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
export function plaza(open = true) {
  const s = base('#141034', '#6a3a7c', '#4a2c66'); stars(s); mountains(s, '#33245c');
  floor(s, '#4d4569', '#3c3558'); const p = portal(); p.position.set(0, 5.2, -9); p.visible = open; s.add(p);
  const st = new T.Mesh(new T.CylinderGeometry(4.4, 4.8, .5, 10), mat('#fff', { map: tex('noise', '#7b6c9a', '#7b6c9a', 3, 1) })); st.position.set(0, .25, -1); s.add(st); lamps(s, [-8, 8], -5);
  return { scene: s, portal: p };
}
export function track(lanes, len) {               // len = running distance
  const s = base('#1a2350', '#c4607c', '#7a4470', 34, 105); stars(s, 40); mountains(s, '#46305f', -len - 22, 16); floor(s, '#3f7a46', '#366b3d', 150, 170, 'noise', 24);
  const w = lanes * 1.35 + 1, r = new T.Mesh(new T.PlaneGeometry(w, len + 6, 4, 30), mat('#fff', { map: tex('noise', '#b98a5e', '#b98a5e', 3, 24) })); r.rotation.x = -Math.PI / 2; r.position.set(0, .14, 2 - len / 2); s.add(r);
  const ln = new T.Mesh(new T.BoxGeometry(w, .06, .8), mat('#fff', { map: tex('check', '#f3ecd8', '#17142a', w / 2 | 0 || 1, 1) })); ln.position.set(0, .2, 4 - len); s.add(ln);
  for (let i = 0; i < len / 2.4 + 2; i++) for (const k of [-1, 1]) { const x = k * (w / 2 + 1.4 + i % 3 * .9), z = 3 - i * 2.4, h = 2 + i % 3 * .7; const c = new T.Mesh(new T.ConeGeometry(.9, h, 5), mat(i % 2 ? '#2c5c3b' : '#38734a')); c.position.set(x, h / 2 + .4, z); const b = new T.Mesh(new T.CylinderGeometry(.14, .18, .6, 5), mat('#5a3a2a')); b.position.set(x, .3, z); s.add(c, b); }
  return { scene: s, w };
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
  // Only seen in the flight at the start: rock gates, hanging chains and eyes that blink in the dark
  const deep = new T.Group(); deep.visible = false; s.add(deep); const eyes = [], eye = mat('#ffd23e', { basic: true });
  for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, z = 30 - (i >> 1) * 1.9, x = side * (6.5 + (i * 7 % 5) * 1.5), h = 7 + i * 5 % 6, o = new T.Mesh(new T.ConeGeometry(1.7 + i % 3 * .5, h, 5), rock); o.position.set(x, h / 2 - .6, z); o.rotation.y = i; deep.add(o); const c = new T.Mesh(new T.ConeGeometry(1.2 + i % 3 * .5, 6 + i % 4, 5), rock); c.position.set(x * .55, 12.5, z - 1.5); c.rotation.x = Math.PI; deep.add(c); }
  for (let i = 0; i < 14; i++) { const g2 = new T.Group(); for (const q of [-1, 1]) { const o = new T.Mesh(new T.IcosahedronGeometry(.2, 0), eye); o.position.x = q * .34; g2.add(o); } g2.position.set((i % 2 ? 1 : -1) * (10 + i * 3 % 7), 3 + i * 7 % 6, 20 - i * 2.6); g2.userData.p = i * 1.7; eyes.push(g2); deep.add(g2); }
  return { scene: s, isle, deep, lava(t) { if (deep.visible) eyes.forEach(e => { e.scale.y = Math.sin(t * .9 + e.userData.p) > .93 ? .08 : 1; e.lookAt(cam.position); }); lt.offset.set(t * .015, Math.sin(t * .3) * .03); const a = l.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(t * 1.6 + a.getX(i) * .7 + a.getY(i)) * .14); a.needsUpdate = true;
    bub.forEach((o, i) => { const k = (t * .55 + o.userData.p) % 1, c = Math.floor(t * .55 + o.userData.p) + i * 7; o.position.set(Math.sin(c * 12.9) * (width / 2 + 2), -.2 + k * .45, Math.cos(c * 7.3) * 3.5 + .8); o.scale.setScalar(k < .9 ? k * 1.1 : 0); }); } };
}
export function podium(teams) {
  const s = base('#141034', '#7c3a78', '#54306a'); stars(s); mountains(s, '#33245c'); floor(s, '#4d4569', '#3c3558');
  const H = [1.9, 1.2, .7], X = [0, -3.2, 3.2], C = ['#ffc52e', '#c9cdd8', '#c07a45'];
  H.forEach((h, i) => { const o = new T.Mesh(new T.BoxGeometry(3, h, 2.2), mat('#fff', { map: tex('noise', C[i], C[i], 2, 1) })); o.position.set(X[i], h / 2, 0); s.add(o); });
  const back = 2.7; for (const x of teams > 4 ? [-5.4, 6.6] : teams > 3 ? [-5.4] : []) { const w = x < 0 ? 6.4 : 4; const o = new T.Mesh(new T.BoxGeometry(w, back, 1.8), mat('#fff', { map: tex('plank', '#5d5484', '#3c3558', 3, 1) })); o.position.set(x, back / 2, -4.6); s.add(o); }
  return { scene: s, H, X, back };
}

// Birkir's back room, where Thunder Roulette is played
export function den() {
  const s = new T.Scene(); s.background = new T.Color('#0d0a14'); s.fog = new T.Fog('#0d0a14', 9, 22);
  s.add(new T.HemisphereLight('#8f86c8', '#2a1a20', .9)); const light = new T.PointLight('#ffd27a', 70, 16, 1.6); light.position.set(0, 4.6, 0); s.add(light);
  floor(s, '#5b4334', '#33241d', 24, 24, 'plank', 8);
  const wall = mat('#fff', { map: tex('check', '#35524b', '#2a423d', 5, 3) }); for (const [x, z, ry] of [[0, -6, 0], [-8, 0, 1.571], [8, 0, -1.571]]) { const w = new T.Mesh(new T.PlaneGeometry(18, 9, 6, 4), wall); w.position.set(x, 4.5, z); w.rotation.y = ry; s.add(w); }
  const B = (w, h, d, c, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c); o.position.set(x, y, z); s.add(o); return o; }, C = (a, b, h, n, c, x, y, z, p = s) => { const o = new T.Mesh(new T.CylinderGeometry(a, b, h, n), typeof c === 'string' ? mat(c) : c); o.position.set(x, y, z); p.add(o); return o; };
  const haz = mat('#fff', { map: tex('check', '#ffc52e', '#17142a', 6, 1) }); B(18, .35, .1, haz, 0, 1.6, -5.9);
  for (let i = 0; i < 5; i++) { const x = -6 + i * 3; if (i !== 2) { B(1.7, 2.2, .7, '#4a4550', x, 1.1, -5.5); B(.18, .18, .1, i % 2 ? '#c4283a' : '#69c24a', x - .5, 1.8, -5.1); B(.9, .5, .1, '#17142a', x + .2, 1.6, -5.1); } C(.13, .13, 9, 5, '#6b5c50', x + 1.4, 4.5, -5.7); }
  C(2.05, 1.8, .22, 8, mat('#fff', { map: tex('noise', '#2f7d3b', '#2f7d3b', 2, 2) }), 0, 1.06, 0); C(2.15, 2.15, .14, 8, '#4a2c1c', 0, .97, 0); C(.5, .9, .95, 6, '#33241d', 0, .47, 0);
  C(.02, .02, 3, 3, '#17142a', 0, 6.4, 0); C(.12, .75, .5, 8, '#3c6b5f', 0, 4.95, 0); const bulb = C(.2, .2, .15, 6, mat('#fff3c4', { basic: true }), 0, 4.72, 0);
  const machine = new T.Group(); machine.position.set(0, 1.17, 0); s.add(machine); C(1, 1.12, .22, 9, '#4a4550', 0, .11, 0, machine); const turret = new T.Group(); turret.position.y = .22; machine.add(turret); C(.86, .86, .1, 6, '#77708c', 0, .05, 0, turret);
  const caps = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, o = C(.15, .15, .5, 6, mat('#59d6c9', { emissive: '#0d4a44' }), Math.sin(a) * .62, .35, Math.cos(a) * .62, turret); caps.push(o); }
  C(.07, .16, 1.1, 5, '#8d88a0', 0, .75, 0, machine); for (let i = 0; i < 4; i++) C(.26 - i * .04, .26 - i * .04, .07, 7, '#c07a45', 0, .5 + i * .2, 0, machine); const orb = C(.17, .17, .26, 6, mat('#bff6ff', { emissive: '#2aa6c0' }), 0, 1.4, 0, machine);
  const lever = new T.Group(); lever.position.set(0, .1, 1.12); machine.add(lever); C(.05, .05, .7, 5, '#c9cdd8', 0, .35, 0, lever); C(.12, .12, .2, 6, '#c4283a', 0, .75, 0, lever);
  return { scene: s, light, bulb, turret, caps, orb, lever };
}

// Outer space, where the hosts ended up. Used while they explain the rules.
export function space() {
  const s = new T.Scene(); s.background = new T.Color('#0f0b24'); s.add(new T.HemisphereLight('#dfe2ff', '#4a3550', 2.1)); const d = new T.DirectionalLight('#fff0d0', 2.4); d.position.set(4, 6, 8); s.add(d);
  const g = new T.BoxGeometry(.09, .09, .09), m = new T.MeshBasicMaterial({ color: '#f3ecd8' }), all = new T.Group(); s.add(all); for (let i = 0; i < 160; i++) { const o = new T.Mesh(g, m); o.position.set((Math.random() - .5) * 46, (Math.random() - .5) * 28, -8 - Math.random() * 14); all.add(o); }
  const earth = new T.Mesh(new T.IcosahedronGeometry(6, 2), mat('#fff', { map: tex('noise', '#3b78b8', '#3b78b8', 4, 4) })); earth.position.set(0, -9.5, -9); s.add(earth);
  for (let i = 0; i < 9; i++) { const o = new T.Mesh(new T.IcosahedronGeometry(1 + i % 3 * .5, 0), mat('#4f9a3f')); const a = i * 2.4; o.position.set(Math.sin(a) * 5.4, Math.cos(a * .7) * 5.2, Math.cos(a) * 3).setLength(5.45); earth.add(o); }
  return { scene: s, drift(t) { all.rotation.z = t * .01; earth.rotation.y = t * .05; } };
}
