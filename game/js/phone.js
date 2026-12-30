// The phone: selfie, avatar workshop and controller.
import * as T from '../lib/three.js';
import * as M from './models.js';
import { joinRoom, keepAwake } from './net.js';

const app = document.getElementById('app'), store = { get: k => { try { return localStorage.getItem('hype-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('hype-' + k, v); } catch {} } };
let net, me = {}, last = null, state = 'connecting', role = { on: false }, stream = null, stopPrev = null, step = 'name', inLobby = true;
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? e.className = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(x => x != null)); return e; };
const buzz = p => navigator.vibrate?.(p);
// Strong shake. Android phones vibrate; iPhones do not let web pages vibrate, so every phone also shakes the picture and rumbles through its speaker.
let ac; document.addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} });
function quake(n) {
  const secs = n > 1 ? 4.2 : .7, pat = []; for (let i = 0; i < secs / .45; i++) pat.push(420, 30); buzz(n > 1 ? pat : [350, 40, 250]);
  app.classList.remove('quake'); app.offsetWidth; app.style.setProperty('--q', secs + 's'); app.classList.add('quake'); document.body.classList.add('hit'); setTimeout(() => { app.classList.remove('quake'); document.body.classList.remove('hit'); }, secs * 1000);
  if (ac?.state === 'running') { const t = ac.currentTime, g = ac.createGain(), o = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(95, t + secs); l.frequency.value = 23; d.gain.value = .3; l.connect(d).connect(g.gain); g.gain.setValueAtTime(.5, t); g.gain.linearRampToValueAtTime(.001, t + secs); o.connect(g).connect(ac.destination); o.start(); l.start(); o.stop(t + secs); l.stop(t + secs); }
}
const send = m => net.send(m);
const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };

function page(...kids) {
  stopPrev?.(); stopPrev = null;
  const bar = h('div', { class: 'top' }, h('span', {}, me.name || 'Hype New Year'), h('span', { class: 'dot' }, state === 'open' ? '' : 'Reconnecting...'));
  app.replaceChildren(bar, ...kids.filter(Boolean));
}
const title = t => h('h1', {}, t);

// ---------- setting up the player ----------
function lobby() {
  if (step !== 'photo') stopCam();
  if (step === 'name') {
    const i = h('input', { type: 'text', maxLength: 12, placeholder: 'Your name', value: me.name || '', autocomplete: 'off' }), go = () => { if (!i.value.trim()) return i.focus(); me.name = i.value.trim(); store.set('name', me.name); step = 'photo'; lobby(); };
    i.onkeydown = e => { if (e.key === 'Enter') go(); }; page(h('div', { class: 'grow' }, title('Who are you?'), i, h('button', { class: 'wide', onclick: go }, 'Next')));
  } else if (step === 'photo') photo(); else if (step === 'avatar') workshop(); else ready();
}
function grab(src, w, hh, mirror) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), s = Math.min(w, hh); if (mirror) { g.translate(128, 0); g.scale(-1, 1); } g.drawImage(src, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, 128, 128); me.face = c.toDataURL('image/jpeg', .85); }
function photo() {
  const box = h('div', { class: 'shot' }), note = h('p', {}, 'Fill the oval with your whole face. The picture is only sent to the TV and is not saved online.');
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true }); file.setAttribute('capture', 'user');
  file.onchange = () => { const f = file.files[0]; if (!f) return; const im = new Image(); im.onload = () => { grab(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(im.src); photo(); }; im.src = URL.createObjectURL(f); };
  const next = () => { stopCam(); step = 'avatar'; lobby(); };
  if (me.face) { box.append(h('img', { src: me.face, alt: 'Your selfie' })); page(title('Looking good'), box, h('button', { class: 'wide', onclick: next }, 'Use this face'), h('button', { class: 'wide alt', onclick: () => { me.face = null; photo(); } }, 'Take a new one')); return; }
  const main = h('button', { class: 'wide' }, 'Open the camera'), v = h('video', { autoplay: true, muted: true, playsInline: true });
  main.onclick = async () => {
    if (stream) { if (!v.videoWidth) return; grab(v, v.videoWidth, v.videoHeight, true); stopCam(); buzz(30); return photo(); }
    if (!navigator.mediaDevices?.getUserMedia) return file.click();
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 640 } }); v.srcObject = stream; box.append(v); main.textContent = 'Take the selfie'; } catch { note.textContent = 'The browser could not open the camera. Tap the button to use the phone camera instead.'; main.onclick = () => file.click(); }
  };
  page(title('Selfie time'), box, note, file, main, h('button', { class: 'wide alt', onclick: next }, 'Play without a selfie'));
}
let tab = 'Body';
function workshop() {
  const cv = h('canvas', { id: 'prev' }), opts = h('div', { class: 'opts' }), tabs = h('div', { class: 'tabs' }), L = me.look;
  page(title('Build your fighter'), cv, tabs, opts, h('button', { class: 'wide', onclick: () => { step = 'ready'; profile(true); lobby(); } }, 'I am ready!'));
  const r = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: true }), s = new T.Scene(), c = new T.PerspectiveCamera(34, 1, .1, 50); let o, raf, spin = .3, drag = null;
  s.add(new T.HemisphereLight('#dfe2ff', '#4a3550', 2.1)); const d = new T.DirectionalLight('#fff0d0', 2.4); d.position.set(3, 5, 7); s.add(d); const H = 230, w = Math.round(H * cv.clientWidth / cv.clientHeight); r.setSize(w, H, false); c.aspect = w / H; c.updateProjectionMatrix(); c.position.set(0, 1.9, 6.4); c.lookAt(0, 1.55, 0);
  const build = () => { if (o) { s.remove(o); o.traverse(x => x.geometry?.dispose()); } o = M.person(L, me.face, 0); s.add(o); };
  cv.style.touchAction = 'none'; cv.onpointerdown = e => drag = e.clientX; cv.onpointermove = e => { if (drag !== null) { spin += (e.clientX - drag) * .012; drag = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => drag = null;
  const loop = t => { raf = requestAnimationFrame(loop); M.pose(o, 'idle', t / 1000); o.rotation.y = spin + Math.sin(t / 1300) * .25; r.render(s, c); };
  build(); raf = requestAnimationFrame(loop); stopPrev = () => { cancelAnimationFrame(raf); r.dispose(); r.forceContextLoss(); };
  const set = (k, v) => { L[k] = v; store.set('look', JSON.stringify(L)); build(); draw(); buzz(8); }, words = (k, a) => a.map(v => h('button', { class: 'alt' + (L[k] === v ? ' on' : ''), onclick: () => set(k, v) }, v === 'auto' ? 'My own' : v === 'tophat' ? 'top hat' : v)), sw = (k, a) => a.map(v => { const b = h('button', { class: 'sw' + (L[k] === v ? ' on' : ''), title: v, onclick: () => set(k, v) }); b.style.background = v; return b; });
  const T2 = { Body: () => words('shape', Object.keys(M.SHAPES)), Hats: () => [...words('hat', M.HATS), ...(L.hat === 'none' ? [] : sw('hatc', M.COLORS))], Skin: () => [...words('skin', ['auto']), ...sw('skin', M.SKINS.slice(1))], Top: () => [...words('pattern', M.PATTERNS).map(b => (b.textContent === 'noise' && (b.textContent = 'plain'), b)), ...sw('top', M.COLORS)], Legs: () => sw('legs', M.COLORS) };
  const draw = () => { tabs.replaceChildren(...Object.keys(T2).map(k => h('button', { class: 'alt' + (tab === k ? ' on' : ''), onclick: () => { tab = k; draw(); } }, k))); opts.replaceChildren(...T2[tab]()); }; draw();
}
const profile = r => send({ t: 'profile', name: me.name, look: me.look, face: me.face, ready: r });
function ready() { page(h('div', { class: 'grow' }, title('You are in!'), h('p', {}, 'Look for yourself on the TV. The game starts when everybody is ready.'), role.on ? h('button', { class: 'wide', disabled: !role.start, onclick: () => send({ t: 'start' }) }, role.start ? 'Start the game' : 'Waiting for the others') : null, h('button', { class: 'wide alt', onclick: () => { step = 'avatar'; profile(false); lobby(); } }, 'Change my avatar'))); }

// ---------- controller ----------
let runner = null;
const SCREENS = {
  wait: d => { if (d.quake) quake(d.quake); page(h('div', { class: 'grow' }, title(d.title), h('p', {}, d.text))); },
  run: d => {
    if (d.zap) buzz([200, 60, 300]);
    if (runner) return runner.zap(d.zap);                       // same button, same finger: never swap it while somebody is pressing
    const b = h('button', { class: 'huge go' }), t = title('Eyes on the TV'); let held = false, label = '', stunned = 0;
    const draw = () => { const now = Date.now(), l = state !== 'open' ? 'RECONNECTING...' : now < stunned ? 'ZAPPED!' : held ? 'RUNNING' : 'HOLD TO RUN'; if (l !== label) { label = l; b.textContent = l; b.classList.toggle('on', l === 'RUNNING'); t.textContent = l === 'ZAPPED!' ? 'THUNDER! You were thrown back.' : 'Eyes on the TV'; } };
    const tell = () => send({ t: 'hold', on: held }), set = v => { if (v === held) return; held = v; if (v) buzz(15); tell(); draw(); };
    const touch = e => { e.preventDefault(); set(e.targetTouches.length > 0); }, up = () => set(false), hide = () => { if (document.hidden) set(false); };
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) b.addEventListener(k, touch, { passive: false });
    b.onmousedown = e => { e.preventDefault(); set(true); }; addEventListener('mouseup', up); document.addEventListener('visibilitychange', hide); b.oncontextmenu = e => e.preventDefault();
    page(t, b); document.body.classList.add('still'); const beat = setInterval(() => { tell(); draw(); }, 150);      // repeats the truth 7 times a second, so a lost message heals itself
    runner = { zap: z => { if (z) stunned = Date.now() + 1700; draw(); } }; stopPrev = () => { clearInterval(beat); removeEventListener('mouseup', up); document.removeEventListener('visibilitychange', hide); document.body.classList.remove('still'); runner = null; send({ t: 'hold', on: false }); };
    runner.zap(d.zap);
  },

  attack: d => {
    const fire = (v, cls, l) => h('button', { class: 'huge ' + cls, disabled: !!d.locked, onclick: () => { b.forEach(x => x.disabled = true); buzz(60); send({ v }); } }, l), b = [fire('fire', 'fire', 'FIREBALL'), fire('water', 'water', 'WATER SPLASH')];
    if (!d.locked) buzz(40); page(title(d.locked ? 'ONE LAST HIT! Get ready...' : 'Choose your attack'), ...b);
  },
  lever: d => { const b = h('button', { class: 'huge zap', onclick: () => { b.disabled = true; buzz([30, 40, 30]); send({ v: 1 }); } }, 'PULL THE LEVER'); page(title('Your turn'), h('p', {}, d.left === 1 ? 'One fuse left. Good luck with that.' : `${d.left} fuses left. One is live.`), b); },
  pick: d => page(title(d.title), h('p', {}, 'You may not sit next to each other.'), h('div', { class: 'list' }, ...d.list.map(x => h('button', { class: d.mine === x.id ? 'on' : x.wants ? '' : 'alt', onclick: () => send({ v: x.id }) }, x.name, h('small', {}, x.wants ? 'wants you!' : d.mine === x.id ? 'asked' : ''))))),
  teamname: () => write('Name your team', 'The first one to send decides.', 20), write: d => write(d.kind, d.q, 40, d.note),
  choose: d => { buzz(40); page(title(d.title), h('div', { class: 'list ans' }, ...d.options.map((o, i) => h('button', { class: 'alt', onclick: () => send({ v: i }) }, o)))); },
};
function write(a, b, max, note) { const i = h('input', { type: 'text', maxLength: max, placeholder: 'Type here', autocomplete: 'off' }), go = () => { if (i.value.trim()) send({ v: i.value.trim() }); else i.focus(); }; i.onkeydown = e => { if (e.key === 'Enter') go(); }; buzz(40); page(title(a), h('p', {}, b), note ? h('p', { class: 'dot', style: 'color:var(--amber)' }, note) : null, i, h('button', { class: 'wide', onclick: go }, 'Send')); }
function draw() { if (last && last.s !== 'lobby') SCREENS[last.s]?.(last); else lobby(); }

export function startPhone(code) {
  // the player number is remembered per room, also in a new tab or after a restart of the browser
  const key = 'pid-' + code; let pid = store.get(key); if (!pid) { pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); store.set(key, pid); }
  me.name = store.get('name') || ''; me.look = M.randomLook(); me.look.hat = 'party'; try { Object.assign(me.look, JSON.parse(store.get('look') || '{}')); } catch {}
  page(h('div', { class: 'grow' }, title('Connecting to the TV...'), h('p', {}, `Room ${code}`)));
  net = joinRoom(code, {
    onState: s => {
      state = s; runner?.zap();
      if (s === 'noroom') return page(h('div', { class: 'grow' }, title('Room not found'), h('p', {}, `No TV is showing the code ${code}. Still looking... You can also scan the QR code again.`)));
      const d = app.querySelector('.dot'); if (d) d.textContent = s === 'open' ? '' : 'Reconnecting...';
    },
    onOpen: () => { send({ t: 'hi', pid }); if (step === 'ready' && inLobby) profile(true); },
    onMsg: m => {
      if (m.t === 'full' && m.back?.length) return page(h('div', { class: 'grow' }, title('The game has started'), h('p', {}, 'Lost your connection? Tap your name to jump back in.'), h('div', { class: 'list' }, ...m.back.map(x => h('button', { onclick: () => send({ t: 'hi', pid, claim: x.id }) }, x.name)))));
      if (m.t === 'full') { net.stop(); return page(h('div', { class: 'grow' }, title('So close'), h('p', {}, m.why))); }
      if (m.t === 'vip') { const ch = role.on !== m.on || role.start !== m.start; role = m; if (ch && (last?.s === 'wait' || last?.s === 'lobby' && step === 'ready')) draw(); return; }
      if (m.t === 'ui') { if (m.s === 'lobby') { if (!inLobby) step = 'ready', profile(true); inLobby = true; const same = last?.s === 'lobby'; last = m; if (!same) lobby(); } else { stopCam(); inLobby = false; last = m; draw(); } }
    },
  });
  keepAwake();
}

// Preview file only: try the avatar maker on the same screen. done(profile) is called at "I am ready!".
export function tryOut(done) { me = { name: '', look: M.randomLook(), face: null }; state = 'open'; step = 'name'; inLobby = true; net = { send: m => { if (m.t === 'profile' && m.ready) { stopPrev?.(); stopPrev = null; done(m); } } }; lobby(); }
