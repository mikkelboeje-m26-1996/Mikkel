// All 3D figures: avatars, the two hype hosts, Piki Piki and Birkir.
import * as T from '../lib/three.js';

// ---------- materials with a 1990s "wobble" (vertices snap to a coarse grid) ----------
export function mat(color, opts = {}) {
  const { basic, ...o } = opts;
  const m = basic ? new T.MeshBasicMaterial({ color, ...o }) : new T.MeshLambertMaterial({ color, flatShading: true, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      if (gl_Position.w > 0.1) { vec2 grid = vec2(230., 130.);
        gl_Position.xy = floor(gl_Position.xy / gl_Position.w * grid + .5) / grid * gl_Position.w; }`);
  };
  return m;
}

const texCache = {};
export function tex(kind, a, b, rx = 1, ry = 1) {
  const key = [kind, a, b, rx, ry].join();
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 32, 32); g.fillStyle = b;
  if (kind === 'check') for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) g.fillRect(i * 4, j * 4, 4, 4);
  if (kind === 'stripe') { g.fillRect(0, 12, 32, 7); }
  if (kind === 'plank') for (let j = 0; j < 4; j++) g.fillRect(0, j * 8, 32, 1);
  for (let i = 0; i < 1024; i++) {           // grain
    g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${Math.random() * .22})` : `rgba(255,255,255,${Math.random() * .1})`;
    g.fillRect(i % 32, i >> 5, 1, 1);
  }
  if (kind === 'lava') for (let i = 0; i < 40; i++) { g.fillStyle = [b, '#ffd23e', '#8f1d0c'][i % 3]; g.fillRect(Math.random() * 30 | 0, Math.random() * 30 | 0, 2 + Math.random() * 6 | 0, 1 + Math.random() * 3 | 0); }
  const t = new T.CanvasTexture(c);
  t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry);
  return texCache[key] = t;
}

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (a, b, h, n, m, x, y, z) => mesh(new T.CylinderGeometry(a, b, h, n), m, x, y, z);
const ball = (r, m, x, y, z, d = 1) => mesh(new T.IcosahedronGeometry(r, d), m, x, y, z);
function limb(rt, rb, h, m, n = 6) { const g = new T.CylinderGeometry(rt, rb, h, n); g.translate(0, -h / 2, 0); return new T.Mesh(g, m); }
const grp = (x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); return g; };

// ---------- faces ----------
function paintFace(g, skin, kind = 0) {
  g.fillStyle = skin; g.fillRect(0, 0, 96, 96);
  g.fillStyle = '#fff'; g.fillRect(24, 40, 18, 11); g.fillRect(54, 40, 18, 11);
  g.fillStyle = '#17142a'; g.fillRect(31, 41, 8, 10); g.fillRect(58, 41, 8, 10);
  g.fillStyle = '#3b2417'; g.fillRect(22, 32 + kind % 3, 21, 4); g.fillRect(53, 34 - kind % 3, 21, 4);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(45, 50, 8, 10);
  g.fillStyle = '#6b1f2a';
  if (kind % 4 === 0) g.fillRect(34, 68, 28, 5);
  if (kind % 4 === 1) { g.fillRect(32, 65, 32, 12); g.fillStyle = '#fff'; g.fillRect(35, 65, 26, 4); }
  if (kind % 4 === 2) { g.fillRect(42, 65, 13, 13); }
  if (kind % 4 === 3) { g.fillRect(34, 70, 28, 4); g.fillStyle = '#3b2417'; g.fillRect(32, 61, 32, 5); }
}
// Selfie -> soft oval on top of skin colour, so it melts into the low-poly head.
function paintSelfie(g, img, skin) {
  const b = document.createElement('canvas'); b.width = b.height = 96;
  const q = b.getContext('2d'); q.drawImage(img, 0, 0, 96, 96);
  if (skin === 'auto') {
    let r = 0, gr = 0, bl = 0, n = 0;
    for (const [x, y] of [[28, 56], [60, 56], [42, 22]]) {
      const d = q.getImageData(x, y, 8, 6).data;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; bl += d[i + 2]; n++; }
    }
    skin = `rgb(${r / n | 0},${gr / n | 0},${bl / n | 0})`;
  }
  q.globalCompositeOperation = 'destination-in';
  q.save(); q.translate(48, 48); q.scale(.86, 1.06);
  const gr = q.createRadialGradient(0, 0, 32, 0, 0, 48); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'transparent');
  q.fillStyle = gr; q.fillRect(-70, -70, 140, 140); q.restore();
  g.fillStyle = skin; g.fillRect(0, 0, 96, 96); g.drawImage(b, 0, 0);
  return skin;
}

function headMesh(skinM, hairM, faceM) {
  const g = new T.SphereGeometry(.36, 10, 8).toNonIndexed(); g.scale(.92, 1.14, .95);
  const p = g.attributes.position, sets = [[], [], []];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) p.setX(i, p.getX(i) * (1 + y * .55)); }
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const s = y > .27 || (z < .02 && y > -.12) ? 1 : z > .08 ? 2 : 0;
    for (let k = 0; k < 3; k++) sets[s].push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  }
  const out = grp();
  [skinM, hairM, faceM].forEach((m, s) => {
    const h = new T.BufferGeometry(), a = sets[s], uv = [];
    if (s === 1) for (let i = 0; i < a.length; i++) a[i] *= 1.07;
    for (let i = 0; i < a.length; i += 3) uv.push(a[i] / .68 + .5, a[i + 1] / .8 + .5);
    h.setAttribute('position', new T.Float32BufferAttribute(a, 3));
    h.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); h.computeVertexNormals();
    out.add(new T.Mesh(h, m));
  });
  return out;
}

// ---------- hats ----------
export const HATS = ['none', 'cap', 'party', 'crown', 'horns', 'mohawk', 'beanie', 'antenna', 'tophat'];
function hat(kind, c) {
  const g = grp(0, .3, 0), m = mat(c), gold = mat('#ffc52e');
  if (kind === 'cap') g.add(cyl(.26, .37, .2, 8, m, 0, .06, 0), box(.42, .05, .34, m, 0, 0, .42));
  if (kind === 'party') g.add(cyl(0, .25, .55, 7, mat('#fff', { map: tex('stripe', c, '#ffc52e', 1, 3) }), 0, .32, 0), ball(.07, gold, 0, .6, 0, 0));
  if (kind === 'crown') { g.add(cyl(.34, .3, .18, 7, gold, 0, .1, 0)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(cyl(0, .07, .18, 4, gold, Math.sin(a) * .31, .26, Math.cos(a) * .31)); } }
  if (kind === 'horns') for (const s of [-1, 1]) { const h = cyl(0, .1, .42, 5, mat('#f3ecd8'), s * .3, .2, 0); h.rotation.z = -s * .5; g.add(h); }
  if (kind === 'mohawk') for (let i = 0; i < 5; i++) { const h = cyl(0, .1, .42, 4, m, 0, .2 - Math.abs(i - 1.5) * .03, .24 - i * .14); h.rotation.x = .3 - i * .22; g.add(h); }
  if (kind === 'beanie') g.add(cyl(.2, .37, .28, 8, m, 0, .08, 0), cyl(.385, .385, .1, 8, mat('#f3ecd8'), 0, -.05, 0), ball(.09, mat('#f3ecd8'), 0, .27, 0, 0));
  if (kind === 'antenna') g.add(cyl(.02, .02, .4, 4, mat('#999'), 0, .25, 0), ball(.09, mat(c, { emissive: c }), 0, .47, 0, 0));
  if (kind === 'tophat') g.add(cyl(.46, .46, .05, 9, mat('#1c1830'), 0, .05, 0), cyl(.3, .27, .42, 9, mat('#1c1830'), 0, .28, 0), cyl(.29, .29, .08, 9, m, 0, .12, 0));
  return g;
}

// ---------- people ----------
export const SHAPES = { normal: [1, 1, 1.12], tall: [.86, 1.24, 1.02], wide: [1.42, .94, 1.12], tiny: [.86, .68, 1.3], tank: [1.3, 1.12, .9] };
export const COLORS = ['#c4283a', '#f07f23', '#ffc52e', '#69a83c', '#1f9c8c', '#3779d0', '#6d43b8', '#d94c96', '#f3ecd8', '#2a2540'];
export const SKINS = ['auto', '#e9b88f', '#8c5a3c', '#7fae3a', '#5b8fd6', '#d472b0'];
export const HAIRS = ['#3b2417', '#1c1830', '#d9a441', '#b5472a', '#d94c96', '#3fb8a8', '#f3ecd8'];
export const PATTERNS = ['noise', 'check', 'stripe'];
const pick = a => a[Math.random() * a.length | 0];
export const randomLook = () => ({ shape: pick(Object.keys(SHAPES)), top: pick(COLORS), legs: pick(COLORS), pattern: pick(PATTERNS), hat: pick(HATS), hatc: pick(COLORS), hair: pick(HAIRS), skin: 'auto' });
const darker = (c, k = .6) => '#' + new T.Color(c).multiplyScalar(k).getHexString();

export function person(look, selfie, kind = 0) {
  const L = { shape: 'normal', top: '#c4283a', legs: '#2a2540', pattern: 'noise', hat: 'none', hatc: '#ffc52e', hair: '#3b2417', skin: 'auto', ...look };
  const [w, h, hs] = SHAPES[L.shape] || SHAPES.normal;
  const base = L.skin === 'auto' ? ['#e9b88f', '#c98e66', '#8c5a3c', '#f0c9a8'][kind % 4] : L.skin;
  const skin = mat(base), hair = mat('#fff', { map: tex('noise', L.hair, L.hair) });
  const top = mat('#fff', { map: tex(L.pattern, L.top, L.pattern === 'stripe' ? '#f3ecd8' : darker(L.top), L.pattern === 'stripe' ? 1 : 2, 1) });
  const sleeve = mat('#fff', { map: tex(L.pattern === 'check' ? 'check' : 'noise', L.top, darker(L.top)) });
  const legs = mat('#fff', { map: tex(L.legCheck ? 'check' : 'noise', L.legs, darker(L.legs)) }), shoe = mat(L.shoe || '#4a4550');
  // face texture
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  if (L.paint) L.paint(g, base); else paintFace(g, base, kind);
  const ft = new T.CanvasTexture(c); ft.magFilter = ft.minFilter = T.NearestFilter; ft.generateMipmaps = false; ft.colorSpace = T.SRGBColorSpace;
  const face = mat('#fff', { map: ft });
  if (selfie) { const img = new Image(); img.onload = () => { const s = paintSelfie(g, img, L.skin); skin.color.set(s); ft.needsUpdate = true; }; img.src = selfie; }

  const root = grp(), body = grp(); root.add(body); body.scale.set(w, h, w);
  const R = root.userData = { root, body, w, h, height: 2.3 * h + .3, mats: [skin, hair, top, sleeve, legs, shoe, face], phase: Math.random() * 9 };
  R.hips = grp(0, 1, 0); body.add(R.hips);
  const pel = cyl(.29, .32, .26, 8, legs); pel.scale.z = .7;
  R.torso = grp(0, .08, 0); const chest = cyl(.4, .3, .76, 8, top, 0, .38, 0); chest.scale.z = .62;
  R.torso.add(chest, cyl(.13, .15, .16, 6, skin, 0, .8, 0));
  R.hips.add(pel, R.torso);
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    const a = R['arm' + k] = grp(s * .42, .7, 0), f = R['fore' + k] = grp(0, -.38, 0);
    a.add(limb(.14, .13, .42, sleeve), f); f.add(limb(.13, .15, .36, sleeve), box(.17, .22, .15, skin, 0, -.45, .02), box(.06, .13, .07, skin, -s * .1, -.42, .07));
    R.torso.add(a);
    const l = R['leg' + k] = grp(s * .17, -.04, 0), n = R['shin' + k] = grp(0, -.46, 0);
    l.add(limb(.19, .16, .5, legs), n); n.add(limb(.16, .21, .4, legs));
    const foot = box(.25, .15, .46, shoe, 0, -.43, .1); n.add(foot); R.hips.add(l);
  }
  R.head = grp(0, .86, 0); R.head.scale.set(hs / w, hs / h, hs / w);
  const hm = headMesh(skin, hair, face); hm.position.y = .36; hm.add(hat(L.hat, L.hatc));
  if (L.extra) L.extra(hm, R.torso);
  R.head.add(hm); R.torso.add(R.head);
  return root;
}

// t = time in seconds. Every pose is a pure function of time.
export function pose(o, name, t) {
  const R = o.userData; t += R.phase; const s = Math.sin, r = (p, x = 0, y = 0, z = 0) => p.rotation.set(x, y, z);
  R.body.position.y = 0; r(R.body); r(R.torso); r(R.head); r(R.hips);
  for (const k of ['armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']) r(R[k]);
  R.armL.rotation.z = -.22; R.armR.rotation.z = .22; R.foreL.rotation.x = R.foreR.rotation.x = -.25;
  R.legL.rotation.z = -.1; R.legR.rotation.z = .1;
  if (name === 'idle') { R.torso.rotation.x = s(t * 2) * .03; R.head.rotation.y = s(t * .7) * .25; R.armL.rotation.x = s(t * 2) * .06; }
  if (name === 'run') { const a = s(t * 11); R.legL.rotation.x = a * .9; R.legR.rotation.x = -a * .9; R.shinL.rotation.x = .5 + a * .4; R.shinR.rotation.x = .5 - a * .4; R.armL.rotation.x = -a; R.armR.rotation.x = a; R.foreL.rotation.x = R.foreR.rotation.x = -1.4; R.torso.rotation.x = .2; R.body.position.y = Math.abs(s(t * 11)) * .08; }
  if (name === 'freeze') { r(R.armL, -.5, 0, -1); r(R.armR, -.9, 0, .8); R.legL.rotation.x = -.6; R.shinL.rotation.x = .8; }
  if (name === 'hype') { const b = Math.abs(s(t * 7)); R.body.position.y = b * .22; r(R.armL, 0, 0, -2.5 - s(t * 14) * .3); r(R.armR, 0, 0, 2.5 + s(t * 14) * .3); R.head.rotation.x = s(t * 7) * .15; R.shinL.rotation.x = R.shinR.rotation.x = .25 * (1 - b); }
  if (name === 'talk') { r(R.armR, -1.2 + s(t * 6) * .35, 0, .3); R.foreR.rotation.x = -.7; r(R.armL, -.3 + s(t * 4) * .2, 0, -.35); R.head.rotation.x = s(t * 9) * .1; R.body.position.y = Math.abs(s(t * 5)) * .06; }
  if (name === 'clap') { const c = .22 + Math.abs(s(t * 9)) * .4; r(R.armL, -1.15, c - .5, -.05); r(R.armR, -1.15, .5 - c, .05); R.foreL.rotation.z = .5 - c * .8; R.foreR.rotation.z = -.5 + c * .8; }
  if (name === 'attack') { r(R.armR, -2.2 + s(t * 8) * .8, 0, .2); R.torso.rotation.y = s(t * 8) * .4; R.legL.rotation.x = -.4; }
  if (name === 'fallen') { R.body.rotation.x = -1.5; R.body.position.y = .25; r(R.armL, 0, 0, -1.5); r(R.armR, 0, 0, 1.5); }
  if (name === 'flail') { r(R.armL, s(t * 17) * 1.2, 0, -2 + s(t * 13) * .6); r(R.armR, -s(t * 16) * 1.2, 0, 2 - s(t * 12) * .6); R.legL.rotation.x = s(t * 15) * .9; R.legR.rotation.x = -s(t * 15) * .9; }
  if (name === 'hang') { r(R.armL, s(t * 2) * .25, 0, -2.75 + s(t * 1.7) * .15); r(R.armR, -s(t * 2.2) * .25, 0, 2.75 + s(t * 1.5) * .15); R.foreL.rotation.x = R.foreR.rotation.x = -.2; R.legL.rotation.z = -.02; R.legR.rotation.z = .02; R.torso.rotation.x = s(t * 1.3) * .12; }
  if (name === 'scared') { const j = s(t * 38) * .05; r(R.armL, -2.35 + j, 0, .3); r(R.armR, -2.35 - j, 0, -.3); R.foreL.rotation.x = R.foreR.rotation.x = -.75; r(R.head, s(t * 33) * .06, s(t * 2.6) * .55, j); r(R.torso, s(t * 1.9) * .2, 0, j); R.legL.rotation.z = -.02 + j; R.legR.rotation.z = .02 + j; R.shinL.rotation.x = .2 + j * 3; R.shinR.rotation.x = .2 - j * 3; }
  if (name === 'sneeze') { const c = (t * .45) % 1; const k = c > .8 ? 1 : c > .55 ? -(c - .55) * 1.6 : 0; R.torso.rotation.x = k * .7; R.head.rotation.x = k * .5; r(R.armR, -1.7, 0, -.3); R.foreR.rotation.x = -1.6; }
  if (name === 'win') { const b = Math.abs(s(t * 5)); R.body.position.y = b * .15; r(R.armR, 0, 0, 2.7); r(R.armL, 0, 0, -2.7 + b * .4); }
}
export function tint(o, hex) { for (const m of o.userData.mats) if (m.emissive) m.emissive.set(hex); }

// ---------- the hosts ----------
export function hostGreen() {
  const shades = mat('#17142a');
  return person({ shape: 'tall', top: '#3c8a3a', legs: '#2f6e30', pattern: 'check', legCheck: true, skin: '#c9a86a', hair: '#1c1830', shoe: '#221d2c',
    paint(g, s) { paintFace(g, s, 1); },
    extra(h, torso) {
      h.add(box(.62, .26, .56, mat('#1c1830'), 0, .42, -.02), box(.62, .15, .1, shades, 0, .06, .32), box(.05, .06, .4, shades, -.32, .06, .12), box(.05, .06, .4, shades, .32, .06, .12));
      const sh = box(.2, .6, .05, mat('#e9e2cc'), 0, .42, .23); torso.add(sh, box(.09, .42, .05, mat('#ffc52e'), 0, .42, .26));
      for (const s of [-1, 1]) { const l = box(.1, .46, .05, mat('#235a26'), s * .14, .48, .25); l.rotation.z = s * .2; torso.add(l); }
    } });
}
export function hostPurple() {
  const m = mat('#ffc52e');
  return person({ shape: 'normal', top: '#8f2f9c', legs: '#7a2688', pattern: 'noise', skin: '#d8b27a', hair: '#b5472a', shoe: '#d8d3c4', hat: 'beanie', hatc: '#1f9c8c',
    paint(g, s) { paintFace(g, s, 2); },
    extra(h, torso) {
      for (const s of [-1, 1]) h.add(cyl(.12, .12, .05, 7, m, s * .15, .06, .33).rotateX(1.57), cyl(.09, .09, .06, 7, mat('#d94c96'), s * .15, .06, .335).rotateX(1.57));
      torso.add(box(.64, .1, .5, mat('#f3ecd8'), 0, .5, 0), box(.6, .07, .48, mat('#1f9c8c'), 0, .4, 0), cyl(.2, .22, .16, 7, mat('#6b2077'), 0, .8, 0));
    } });
}

// ---------- monsters ----------
const ORANGE = '#ffa03e', DEEP = '#e8651a';   // the monsters' two colours. Change them here for both.
const fur = () => mat('#fff', { map: tex('noise', ORANGE, ORANGE, 2, 2), emissive: '#4a2808' });
function dogEar(side, size) {            // short, wide ear that sticks out sideways, with a folded tip
  const g = grp(), m = mat(DEEP, { emissive: '#2a0e02' }), flat = (pts, d, mm) => new T.Mesh(new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x * side, y))), { depth: d, bevelEnabled: false }), mm);
  const pad = flat([[.1, -.08], [.16, .15], [.46, .22], [.55, .08], [.44, -.06]], .03, mat('#ffc58a')); pad.position.z = .16;
  const tip = grp(.56 * side, .2, .08); tip.add(flat([[-.12, .16], [.12, .06], [.2, -.3], [.06, -.5], [-.1, -.28]], .13, m)); tip.rotation.set(-.35, 0, side * .18);
  g.add(flat([[0, -.2], [.1, .24], [.5, .34], [.66, .12], [.5, -.14]], .16, m), pad, tip); g.scale.setScalar(size); g.userData = { side, tip }; return g;
}
function ears(parent, x, y, z, size) { return [-1, 1].map(s => { const e = dogEar(s, size); e.position.set(s * x, y, z); e.rotation.set(0, -s * .3, s * .18); parent.add(e); return e; }); }
function wiggleEars(list, t, perk, talk) { list.forEach((e, i) => { const { side, tip } = e.userData; e.rotation.z = side * (.18 + perk * .16 + Math.sin(t * 2.3 + i) * .05 + talk * Math.sin(t * 13 + i) * .16); tip.rotation.z = side * (.18 + perk * .35 + talk * Math.sin(t * 13 + i + 1) * .3 + ((t + i * .4) % 4 < .25 ? .3 : 0)); }); }
function springTail() {                  // a bouncy spring with a charged orb at the end
  const g = grp(), dir = new T.Vector3(1.55, 1.65, 0).normalize(), a = mat('#b9b5c8'), b = mat('#8a63d8');
  for (let i = 0; i < 9; i++) { const k = (i + .5) / 9, o = mesh(new T.TorusGeometry(.33 - .014 * i, .065, 5, 9), i % 2 ? b : a, 1.55 * k + .1, 1.65 * k, 0); o.lookAt(o.position.clone().add(dir)); o.rotateX(.45); g.add(o); }
  const orb = ball(.29, mat('#bff6ff', { emissive: '#2aa6c0' }), 1.85, 1.85, 0); g.add(orb); g.userData.orb = orb; return g;
}
export function pikpik() {               // two big round eyes, stubby legs, dog ears and a spring tail
  const o = grp(), skin = fur(), b = grp(0, .95, 0); o.add(b);
  const bod = ball(.8, skin); bod.scale.set(1.05, .92, 1); b.add(bod);
  b.add(ball(.6, mat('#f07a2c', { emissive: '#3a1404' }), 0, -.24, .3));
  const eyes = [], irises = [], pupils = [], lids = [];
  for (const s of [-1, 1]) {
    const e = grp(s * .33, .24, .6), iris = ball(.18, mat('#1f9c8c'), 0, -.01, .156), pupil = ball(.108, mat('#17142a'), 0, -.01, .285); pupil.scale.z = .5;
    const lid = ball(.33, skin, 0, .02, -.02); e.add(ball(.3, mat('#fbf6e6')), iris, pupil, lid); b.add(e); eyes.push(e); irises.push(iris); pupils.push(pupil); lids.push(lid);
  }
  const mouth = box(.34, .07, .1, mat('#2a1c55'), 0, -.32, .82); b.add(mouth, box(.14, .13, .08, mat('#fbf6e6'), .06, -.36, .87));
  const ear = ears(b, .5, .5, .05, 1);
  const legs = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, l = limb(.17, .12, .42, skin, 5); l.position.set(s * .5, -.5, .45 - (i >> 1) * .45); legs.push(l); b.add(l); }
  const coil = grp(0, .72, -.2); coil.add(cyl(.03, .03, .4, 4, mat('#8d88a0'), 0, .2, 0)); const bulb = ball(.13, mat('#bff6ff', { emissive: '#2aa6c0' }), 0, .46, 0, 0); coil.add(bulb); b.add(coil);
  const tail = springTail(); tail.position.set(.72, -.15, -.55); tail.rotation.y = .25; b.add(tail);
  o.userData = { b, eyes, irises, pupils, lids, legs, bulb, mouth, skin, tail, ear, height: 2.4 };
  return o;
}
export function animPik(o, t, { alert = 0, talk = 0, walk = 0, warn = 0 } = {}) {
  const u = o.userData; u.b.position.y = .95 + Math.sin(t * 3) * .04 + (talk ? Math.abs(Math.sin(t * 9)) * .15 : 0);
  u.b.scale.set(1, 1 + Math.sin(t * 3) * .02, 1);
  const open = Math.max(alert, talk, (t % 3.4) < 3.2 ? .75 : 0), red = (alert > .5 || warn) && t * (warn ? 14 : 8) % 2 < 1 ? '#ff2a00' : '#2aa6c0';
  u.lids.forEach(l => { l.position.z = -.02 - open * .19; l.position.y = .02 + open * .12; });
  u.pupils.forEach(p => p.scale.x = p.scale.y = 1 - alert * .45); u.irises.forEach(i => i.material.emissive.set(alert > .5 ? '#c21500' : '#000000'));
  u.bulb.material.emissive.set(red); u.tail.userData.orb.material.emissive.set(red);
  u.tail.rotation.z = Math.sin(t * 5) * .07 + talk * Math.sin(t * 18) * .1; u.tail.scale.setScalar(1 + Math.sin(t * 6) * .04);
  wiggleEars(u.ear, t, Math.max(alert, warn), talk);
  u.mouth.scale.y = 1 + talk * 2.5 * Math.abs(Math.sin(t * 14));
  u.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 8 + i * 2) * .5 * walk);
}
export function birkir() {               // Piki Piki evolved: far too much human face
  const o = grp(), skin = fur(), dark = mat('#5a45b5'), b = grp(0, 1.5, 0); o.add(b);
  const belly = ball(1.15, skin, 0, -.35, 0); belly.scale.set(1.12, .95, 1); b.add(belly);
  const patch = ball(.85, mat('#fff0d2'), 0, -.42, .42); b.add(patch, box(.07, .12, .06, mat('#b07a10'), 0, -.55, 1.25));
  const head = grp(0, .75, .12); b.add(head);
  const sk = new T.Mesh(new T.SphereGeometry(.82, 9, 7), skin); sk.scale.set(1, 1.02, .9); head.add(sk);
  const flesh = mat('#f0b48f'), fc = new T.Mesh(new T.SphereGeometry(.72, 9, 7), flesh); fc.position.set(0, -.04, .2); fc.scale.set(1, 1, .85); head.add(fc);
  const nose = cyl(.08, .2, .42, 5, mat('#e39a78'), 0, 0, .88); nose.rotation.x = -.35; head.add(nose);
  const lids = [], brows = [];
  for (const s of [-1, 1]) {
    head.add(ball(.15, mat('#fbf6e6'), s * .28, .2, .72), ball(.07, mat('#2a6a8c'), s * .27, .19, .86, 0), box(.12, .22, .16, mat('#e39a78'), s * .72, 0, .2));
    const lid = box(.33, .13, .14, mat('#d98d6c'), s * .28, .3, .78); lids.push(lid);
    const br = box(.36, .1, .12, mat('#7a4a1e'), s * .29, .44, .74); br.rotation.z = s * .22; brows.push(br); head.add(lid, br);
  }
  const ear = ears(head, .6, .5, -.05, 1.05);
  const jaw = grp(0, -.3, .5); head.add(jaw);
  const mouth = box(.74, .26, .3, mat('#5e1422'), 0, 0, .12), tT = grp(0, .09, .33), tB = grp(0, -.09, .33);
  for (let i = -3; i <= 3; i++) { tT.add(box(.095, .13, .06, mat('#fff6d8'), i * .1, 0, -Math.abs(i) * .015)); if (Math.abs(i) < 3) tB.add(box(.09, .09, .06, mat('#f0dfae'), i * .1, 0, -Math.abs(i) * .015)); }
  jaw.add(mouth, tT, tB);
  const hair = mat('#6b3d18'), tuft = grp(0, .8, .1); for (let i = 0; i < 5; i++) { const h = cyl(0, .09, .5, 4, hair, -.3 + i * .15, .06, .05); h.rotation.z = -1; tuft.add(h); } head.add(tuft);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = grp(s * 1.05, .15, .25); a.add(limb(.24, .2, .55, skin), box(.32, .22, .28, flesh, 0, -.62, .04)); a.rotation.z = s * .5; arms.push(a);
    const l = grp(s * .6, -1.05, .15); l.add(limb(.34, .3, .35, skin), box(.5, .2, .7, flesh, 0, -.38, .2)); legs.push(l); b.add(a, l);
    b.add(ball(.2, dark, s * .8, .1, -.7, 0));
  }
  const tail = springTail(); tail.scale.setScalar(1.35); tail.position.set(.95, -.6, -.75); tail.rotation.y = .2; b.add(tail);
  o.userData = { b, tail, ear, head, jaw, mouth, tB, arms, legs, brows, lids, height: 3.6 };
  return o;
}
export function animBirkir(o, t, { talk = 0, roar = 0 } = {}) {
  const u = o.userData, s = Math.sin; u.b.position.y = 1.5 + s(t * 2) * .05 + talk * Math.abs(s(t * 7)) * .12;
  const m = Math.max(roar, talk * Math.abs(s(t * 15))); u.tB.position.y = -.09 - m * .32; u.mouth.scale.y = 1 + m * 1.3; u.mouth.position.y = -m * .16;
  u.head.rotation.set(s(t * 3) * .05 * (1 + talk) - roar * .15, s(t * 1.1) * .12, s(t * 1.7) * .08);
  u.arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.z = k * (.5 + talk * .5 + roar * 1.9 + s(t * 6 + i) * .15 * (1 + talk)); a.rotation.x = -roar * .5 - talk * .4; });
  wiggleEars(u.ear, t, roar, talk);
  u.tail.rotation.z = s(t * 4) * .06 + roar * s(t * 22) * .12;
  u.brows.forEach((b, i) => b.position.y = .44 + s(t * 5) * .03 + roar * .08); u.lids.forEach(l => l.position.y = .3 + roar * .08);
}
