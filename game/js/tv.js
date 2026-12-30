// The TV: lobby, story and every round. The TV decides everything; phones only send button presses.
import * as C from './content.js';
import * as M from './models.js';
import * as S from './scenes.js';
import * as A from './audio.js';
import { hostRoom, keepAwake } from './net.js';
import qrcode from '../lib/qr.js';

const { V } = S, params = new URLSearchParams(location.search), FAST = +params.get('fast') || 1;
const MIN = 4, MAX = 12, LIVES = 2, REWARD = 70, PRICE = 100;
const ui = document.getElementById('ui'), rnd = n => Math.random() * n | 0, pick = a => a[rnd(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = rnd(i--);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const fill = (s, n) => s.replace(/\{n\}/g, () => n);
let players = [], phase = 'lobby', roomCode = '', netState = 'Opening the room...', inbox = null, vipId = null;
const online = p => p.bot || p.on;

function el(cls, html = '', parent = ui) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent.append(d); return d; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clear = () => { ui.innerHTML = ''; };

// ---------- talking to phones ----------
function show(p, s, data = {}) {
  p.ui = { t: 'ui', s, ...data };
  if (p.bot) botReact(p, s, data); else if (p.conn?.open) p.conn.send(p.ui);
}
const showAll = (s, d) => players.forEach(p => show(p, s, d));
const wait = (title, text = 'Look at the TV') => ['wait', { title, text }];
function onMsg(c, m) {
  if (m.t === 'hi') {
    let p = players.find(x => x.id === m.pid);
    if (!p && m.claim) { p = players.find(x => x.id === m.claim && !x.bot && !x.on); if (p) p.id = String(m.pid).slice(0, 40); }     // same person, new browser tab
    if (!p) {
      if (phase !== 'lobby' || players.length >= MAX) return c.send({ t: 'full', why: phase === 'lobby' ? 'The room is full.' : 'The game has already started. Join the next one!', back: phase === 'lobby' ? [] : players.filter(x => !x.bot && !x.on).map(x => ({ id: x.id, name: x.name })) });
      p = { id: String(m.pid).slice(0, 40), name: '', look: null, face: null, ready: false }; players.push(p); p.ui = { t: 'ui', s: 'lobby' };
    } else if (p.conn && p.conn !== c) { const o = p.conn; p.conn = null; o.pid = null; o.close(); }
    p.conn = c; p.on = true; c.pid = p.id; c.send(p.ui); vip(); offline(); if (phase === 'lobby') lobbyDraw(); return;
  }
  const p = players.find(x => x.id === c.pid); if (!p) return;
  if (m.t === 'profile' && phase === 'lobby') {
    p.name = String(m.name || '').trim().slice(0, 12) || 'Player'; let n = p.name, i = 2; while (players.some(o => o !== p && o.name === p.name)) p.name = n.slice(0, 10) + ' ' + i++;
    p.look = m.look; p.face = /^data:image\/jpeg;base64,/.test(m.face || '') && m.face.length < 60000 ? m.face : null; p.ready = !!m.ready;
    if (p.ready) A.sfx.join(); lobbySpawn(p); lobbyDraw(); return;
  }
  if (m.t === 'start') { if (p.id === vipId) startGame(); return; }
  inbox?.(p, m);
}
// small note on the TV about phones that are gone for a moment
const missing = document.createElement('div'); missing.className = 'missing slab'; missing.hidden = true; document.body.append(missing);
function offline() { const l = phase === 'lobby' ? [] : players.filter(p => !p.bot && !p.on); missing.hidden = !l.length; missing.textContent = 'Reconnecting: ' + l.map(p => p.name).join(', '); }
function onDrop(c) { const p = players.find(x => x.conn === c); if (!p) return; p.on = false; p.conn = null; p.holding = false; if (phase === 'lobby' && !p.ready) { players = players.filter(x => x !== p); lobbySpawn(p, true); } vip(); offline(); if (phase === 'lobby') lobbyDraw(); }
function vip() { const v = players.find(p => !p.bot && p.on); vipId = v?.id; for (const p of players) if (p.conn?.open) p.conn.send({ t: 'vip', on: p === v, start: phase === 'lobby' && canStart() }); }

// Wait for one valid answer from each player in ps. check(p, m) returns undefined to refuse.
function collect(ps, secs, check, { first = false, clock = true } = {}) {
  return new Promise(res => {
    const got = new Map(); let left = secs; const t = clock ? el('timer', Math.ceil(left)) : null;
    const end = () => { clearInterval(iv); inbox = null; t?.remove(); res(got); };
    const iv = setInterval(() => { left--; if (t) { t.textContent = left; if (left <= 5 && left > 0) A.sfx.tick(); } if (left <= 0) end(); }, 1000 / FAST);
    inbox = (p, m) => { if (!ps.includes(p) || got.has(p)) return; const v = check(p, m); if (v === undefined) return; got.set(p, v); if (first || got.size === ps.length) end(); };
  });
}

// ---------- test players ----------
function addBot() {
  if (players.length >= MAX) return; const used = players.map(p => p.name), n = C.BOT_NAMES.find(x => !used.includes(x)) || 'Bot';
  const p = { id: 'bot' + Math.random(), bot: true, name: n, look: M.randomLook(), ready: true, on: true }; players.push(p); lobbySpawn(p); lobbyDraw(); vip();
}
function botReact(p, s, d) {
  const go = (m, a = 1, b = 3) => setTimeout(() => { if (p.ui.s === s) inbox?.(p, m); }, (a + Math.random() * b) * 1000 / FAST);
  if (s === 'attack') go({ v: pick(['fire', 'water']) }, .8, 4); if (s === 'choose') go({ v: rnd(d.options.length) }, 2, 3); if (s === 'write') go({ v: pick(d.bot) }, 2, 4);
  if (s === 'lever') go({ v: 1 }, 1, 1.5); if (s === 'teamname') go({ v: pick(C.TEAM_NAMES) + (Math.random() < .5 ? '' : ' ' + (rnd(98) + 1)) }, 1, 3);
  if (s === 'pick') { const o = d.list.filter(x => x.wants || x.bot); if (o.length) go({ v: (o.find(x => x.wants) || pick(o)).id }, 1.5, 3); }
}

// ---------- story helpers ----------
let canSkip = false, cutting = false; const wake = new Set();
function skip() { if (!canSkip) return; cutting = true; A.hush(); [...wake].forEach(f => f()); wake.clear(); }
const sleep = s => cutting ? Promise.resolve() : new Promise(r => { const f = () => { clearTimeout(t); wake.delete(f); r(); }, t = setTimeout(f, s * 1000 / FAST); wake.add(f); });
async function cutscene(fn) { cutting = false; canSkip = true; vip(); const b = el('off', '<button class="alt">Skip</button>'); b.firstChild.onclick = skip; await fn(); canSkip = cutting = false; b.remove(); vip(); }
let talker = null, cast = {};
async function say(who, text, key = text, name = '') {
  if (cutting) return; ui.querySelector('.hx-say')?.remove();
  const d = el('hx-say slab ' + who, `<span class="who">${C.HOSTS[who]}</span><p></p>`), p = d.lastChild; talker = who;
  let i = 0; const iv = setInterval(() => { i += 2; p.innerHTML = esc(text.slice(0, i)); if (name) p.innerHTML = p.innerHTML.replace(esc(name), () => `<b class="nm">${esc(name)}</b>`); if (i % 6 === 0) A.sfx.tick(); if (i >= text.length) clearInterval(iv); }, 30);
  await Promise.race([A.speak(text, who, FAST, key, name), new Promise(r => { wake.add(r); })]);
  clearInterval(iv); talker = null; d.remove(); await sleep(.15);
}
const lines = async (list, before) => { for (const [w, t] of list) { before?.(w); await say(w, t); if (w !== 'pikpik' && cast.pikpik && Math.random() < .5 && !cutting) { pik(cast.pikpik, pick(['Piki piki?', 'Piki!']), 3.4); await sleep(1.25); } } };

// Piki Piki says its name all the time, with a speech bubble
function pik(o, t = 'Piki piki?', h = 3.2) { A.clip('pikpik', t); const b = S.label(o, t, { h, cls: 'bubble' }); setTimeout(() => b.remove(), 1000); }
const place = (o, x, y, z, ry = 0, sc = 1) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(sc); S.scene().add(o); return o; };
const fresh = p => p.obj = M.person(p.look, p.face, players.indexOf(p));
const top = o => o.position.clone().add(V(0, (o.userData.height || 2.5) * o.scale.y, 0));
function crowd(x0 = 4) { players.forEach((p, i) => { const s = i % 2 ? 1 : -1, k = i >> 1; place(fresh(p), s * (x0 + k % 3 * 1.25), 0, 1.2 - (k / 3 | 0) * 1.6 - k % 3 * .3, -s * .7, .8); }); }

// ---------- lobby ----------
let spawned = new Map();
const canStart = () => players.length >= MIN && players.every(p => p.ready || !p.on);
function lobbySpawn(p, gone) {
  const old = spawned.get(p.id); if (old) { S.scene().remove(old.o); old.l.remove(); spawned.delete(p.id); }
  if (!gone && p.look) { const o = fresh(p), i = players.indexOf(p), row = i / 4 | 0; place(o, (i % 4 - 1.5) * 1.55 + (row % 2) * .7, .5, 1.2 - row * 1.5, 0, .85); const l = S.label(o, p.name, { h: 2.5 }); spawned.set(p.id, { o, l, ready: p.ready }); if (p.ready) S.burst(top(o), S.CONF, 14, 3); }
}
function lobbyDraw() {
  const box = ui.querySelector('.join'); if (!box) return;
  box.querySelector('.code').textContent = roomCode || '....'; box.querySelector('.net').textContent = roomCode ? 'Scan with your phone camera, or open the address and type the code.' : netState;
  const cv = box.querySelector('canvas'); cv.hidden = !roomCode;
  if (roomCode && cv.dataset.c !== roomCode) {
    cv.dataset.c = roomCode; const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', roomCode); if (params.get('ps')) u.searchParams.set('ps', params.get('ps'));
    const q = qrcode(0, 'M'); q.addData(u.href); q.make(); const n = q.getModuleCount(), g = cv.getContext('2d'); cv.width = cv.height = (n + 6) * 8; g.fillStyle = '#fff'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#17142a';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 3) * 8, (y + 3) * 8, 8, 8);
  }
  const r = players.filter(p => p.ready).length; box.querySelector('.count').textContent = players.length < MIN ? `${players.length} of at least ${MIN} players` : `${r} of ${players.length} players ready`;
  box.querySelector('.start').disabled = !canStart(); vip();
}
let startGame = () => {};
async function lobby() {
  phase = 'lobby'; clear(); A.play('lobby'); spawned = new Map(); players = players.filter(online);
  const loc = S.setScene(S.plaza(false)); S.camTo(V(-1.9, 3.6, 9.6), V(-1.9, 2.2, 0), 3, true);
  loc.update = (dt, t) => { loc.portal.userData.spin(t); S.fireworks(t); for (const [id, x] of spawned) M.pose(x.o, players.find(p => p.id === id)?.ready ? 'hype' : 'idle', t); };
  const b = el('join slab', `<h2>Join on your phone</h2><canvas hidden></canvas><div class="code"></div><p class="net"></p><p class="count"></p><div class="row"><button class="start">Start game</button><button class="alt bot">Add test player</button></div>`);
  if (window.PREVIEW) {
    const mk = document.createElement('button'); mk.className = 'make'; mk.textContent = 'Make my avatar'; b.querySelector('.row').before(mk);
    mk.onclick = async () => { const ph = await import('./phone.js'); document.body.className = 'phone'; ph.tryOut(m => { document.body.className = 'tv'; if (players.length >= MAX) return; const p = { id: 'me' + Math.random(), bot: true, name: m.name, look: { ...m.look }, face: m.face, ready: true, on: true }; players.push(p); A.sfx.join(); lobbySpawn(p); lobbyDraw(); }); };
  }
  b.querySelector('.bot').onclick = addBot; b.querySelector('.start').onclick = () => startGame();
  players.forEach(p => { if (!p.bot) p.ready = false; lobbySpawn(p); }); lobbyDraw(); showAll('lobby');
  await new Promise(r => { startGame = () => { if (phase === 'lobby' && canStart()) { phase = 'game'; startGame = () => {}; r(); } }; }); A.sfx.win(); players = players.filter(online); players.forEach(p => A.prepareName(p.name)); vip();
}

// ---------- story scene with the two hosts ----------
function storyScene(withZib, open = true) {
  clear(); const loc = S.setScene(S.plaza(open)); cast = { green: place(M.hostGreen(), -1.15, .5, .2, .2), purple: place(M.hostPurple(), 1.15, .5, .2, -.2) }; crowd();
  if (withZib) cast.pikpik = place(M.pikpik(), 0, .5, -3.4, 0, 1.15);
  loc.update = (dt, t) => {
    loc.portal.userData.spin(t);
    for (const k of ['green', 'purple']) if (cast[k] && !cast[k].fly) cast[k].rotation.y += ((cast.look ? 2.7 : .2) * (k === 'green' ? 1 : -1) - cast[k].rotation.y) * Math.min(1, dt * 6), M.pose(cast[k], talker === k ? (t % 2.4 < 1 ? 'hype' : 'talk') : 'idle', t);
    if (cast.pikpik) M.animPik(cast.pikpik, t, { alert: cast.alert || 0, talk: talker === 'pikpik' ? 1 : 0 }); if (cast.birkir) M.animBirkir(cast.birkir, t, { talk: talker === 'birkir' ? 1 : 0, roar: cast.roar || 0 });
    players.forEach(p => M.pose(p.obj, cast.panic ? 'flail' : 'idle', t));
  };
  S.camTo(V(0, 3.2, 9.5), V(0, 2, 0), 2, true); return loc;
}
const focus = w => { const x = w === 'green' ? -1 : w === 'purple' ? 1 : 0; S.camTo(V(x * 1.6, 2.7, 6.2), V(x * .8, 1.75, 0), 5); };
async function openPortal(loc) {             // the sky rips open and Piki Piki jumps out
  const P = loc.portal, far = P.position.clone(); cast.look = true; S.camTo(V(0, 3.6, 8.2), V(0, 3.9, -6), 2.2); await sleep(.7); A.play(null); A.sfx.rip(); P.visible = true; P.scale.set(.02, .02, 1);
  S.effect(1.1 / FAST, k => { P.scale.set(.03 + Math.sin(k * 60) * .02, k, 1); S.shake(.25 + k * .5); }).then(() => { S.flash('#fff', .7); A.sfx.boom(); S.burst(far.clone().add(V(0, 0, 1)), ['#ffc52e', '#8f6be0', '#fff'], 46, 9, 4, .22, 1.5); S.effect(.8 / FAST, k => P.scale.set(1 + Math.sin(k * 9) * .22 * (1 - k) - (1 - k) ** 4, 1 + Math.sin(k * 7) * .1 * (1 - k), 1), () => P.scale.set(1, 1, 1)); });
  await sleep(2.2); if (cutting) return; const Z = cast.pikpik = place(M.pikpik(), 0, 4, -8.7, 0, .05); S.effect(.6 / FAST, k => Z.scale.setScalar(.05 + k * .95)); await sleep(.7); await say('pikpik', 'Piki piki!'); await sleep(.3);
  S.effect(1.3 / FAST, k => { Z.position.set(k * 15, 4 + Math.sin(k * Math.PI) * 3.4 - k * 3.6, -8.7 + k * 2); Z.rotation.y = k * 1.4; }, () => { S.scene().remove(Z); cast.pikpik = null; }); A.sfx.fall(); await sleep(1.3);
}
async function intro() {
  showAll(...wait('Hype hype!', 'The show is on the TV')); A.play('lobby'); const loc = storyScene(false, false);
  await cutscene(async () => {
    await sleep(1); let opened = false;
    for (const [w, t] of C.INTRO) { if (cutting) break; if (w === 'pikpik' && !opened) { opened = true; await openPortal(loc); cast.look = false; A.play('lobby'); continue; } focus(w); await say(w, t); }
  });
}

// ---------- round 1: red light, green light ----------
const RUN_LENGTH = 46, RUN_SECONDS = 24, SETBACK = 1 / 4, GRACE = .28;     // GRACE = seconds you have to let go after FREEZE
            // distance, and how many seconds of running it takes
async function redLight() {
  clear(); const n = players.length, loc = S.setScene(S.track(n, RUN_LENGTH)); S.camTo(V(0, 6.2, 11), V(0, .6, -6), 2, true);
  const Z = place(M.pikpik(), 0, 0, -RUN_LENGTH - .5, Math.PI, 2.5); let ang = Math.PI, want = Math.PI, alert = 0, redFor = 0, light = 'green', until = 0, now = 0, tease = 0, force = false, caught = 0, reds = 0, beat = 0, shot = 'eye', scan = 0, scanTo = 0, scanAt = 0, zoomK = 0, judge = 0, look = 3, culprits = [], mark = null, cue = 0, isCareful = false;
  players.forEach((p, i) => { place(fresh(p), (i - (n - 1) / 2) * 1.35, 0, 3, Math.PI, .9); Object.assign(p, { prog: 0, done: false, seen: false, home: undefined, holding: false, stun: 0 }); S.label(p.obj, p.name, { h: 2.3 }); });
  const ban = el('hx-banner slab low', '<div class="big">Red light, green light</div><p>Hold the button to run. Let go when Piki Piki turns around!</p>'), set = (c, a, b) => { ban.className = 'hx-banner slab low ' + c; ban.innerHTML = `<div class="big">${a}</div><p>${b}</p>`; };
  showAll('run'); let live = false, over; const finished = new Promise(r => over = r);
  inbox = (p, m) => { if (m.t === 'hold') { p.holding = !!m.on; p.heard = performance.now(); } };
  loc.update = (dt, t) => {
    dt *= Math.min(FAST, 1.2); ang += (want - ang) * Math.min(1, dt * 11); if (light === 'red' && live) { scanAt -= dt; if (scanAt < 0) { scanAt = .45 + Math.random() * .55; scanTo = scanTo > .1 ? -.35 - Math.random() * .45 : scanTo < -.1 && Math.random() < .3 ? 0 : .35 + Math.random() * .45; } } else scanTo = 0;
    scan += (scanTo - scan) * Math.min(1, dt * 9); Z.userData.eyes.forEach(e => e.rotation.set(Math.sin(t * 1.7) * .08 * alert, scan * .7, 0)); Z.rotation.y = ang + scan * .6 + (light === 'green' ? Math.sin(tease) * .5 : 0); tease = Math.max(0, tease - dt * 5);
    alert += ((light === 'red' ? 1 : 0) - alert) * Math.min(1, dt * 10); M.animPik(Z, t, { alert, warn: isCareful ? 1 : 0, talk: isCareful ? 1 : 0 }); caught = Math.max(0, caught - dt);
    if (live) {
      now += dt;
      if (light === 'green' && !isCareful && now > cue) { isCareful = true; pik(Z, pick(['Piki piki?', 'Piki... piki...']), 6.6); set('warn', 'Careful...', 'Piki Piki is about to turn around!'); }
      // green -> red (it LOOKS, and remembers who moved) -> judge (it names them, THEN the thunder falls) -> green
      if (light === 'green' && now > until) {
        light = 'red'; isCareful = false; want = 0; redFor = 0; judge = 0; beat = .5; look = 2.8 + Math.random() * 1.1; culprits = []; A.sfx.turn(); A.play(null); A.sfx.tense(); set('stop', 'FREEZE!', pick(['It is looking for you...', 'Do not even blink...', 'Who moved?']));
      } else if (light === 'red' && !judge && redFor > look) {
        judge = 1; const who = culprits = players.filter(p => p.seen && !p.done);
        if (!who.length) { until = now + 1; set('go', 'Nobody moved...', 'Lucky you'); }
        else {
          const names = who.map(p => p.name); set('stop', `${esc(names.length > 3 ? names.length + ' players' : names.join(' and '))} moved!`, 'Piki Piki saw everything'); pik(Z, 'PIKI PIKI!!', 6.6); A.sfx.siren(); caught = 99;
          until = now + 1.3 + who.length * .4 + 1.7; mark = { at: now + 1.3, list: [...who] };
        }
      } else if (light === 'red' && judge && now > until) {
        light = 'green'; judge = 0; caught = 0; want = Math.PI; newGreen(); A.play('run'); set('go', 'RUN!', 'It is not looking...'); players.forEach(p => { p.seen = false; p.home = undefined; });
      }
      if (mark && now > mark.at) { const p = mark.list.shift(); mark.at = now + .4; if (!mark.list.length) mark = null; if (p) zapHome(p); }
      if (light === 'red') { redFor += dt; if (!judge) beat -= dt; if (beat < 0 && !judge) { beat = Math.max(.42, .85 - redFor * .12); A.sfx.heartFast(); } }
    }
    const watch = live && light === 'red' && redFor > GRACE && !judge;
    let lead = 0;
    for (const p of players) {
      if (p.bot && live && !p.done) { if (light === 'green') { p.holding = true; p.slip = Math.random() < .12; } else if (redFor > .2 && (!p.slip || redFor > 1.4)) p.holding = false; }
      p.stun = Math.max(0, p.stun - dt); const run = live && p.holding && (p.bot || performance.now() - p.heard < 1500) && !p.done && !p.stun && !judge;
      if (run && watch) { p.seen = true; p.prog = Math.min(.97, p.prog + dt / RUN_SECONDS * .5); } else if (run && !(light === 'red' && p.prog > .96)) { p.prog = Math.min(1, p.prog + dt / RUN_SECONDS * (1 + now / 90)); if (p.prog >= 1) { p.done = true; A.sfx.coin(); S.burst(top(p.obj), S.CONF); show(p, ...wait('You made it!', 'Cheer for the slow ones')); } }
      if (!p.fly) p.obj.position.z = 3 - p.prog * RUN_LENGTH; if (p.done) p.obj.rotation.y += (0 - p.obj.rotation.y) * dt * 3;
      M.pose(p.obj, p.stun > 0 ? 'fallen' : p.done ? 'win' : run ? 'run' : light === 'red' && p.prog ? 'freeze' : 'idle', run || p.stun ? t : light === 'red' && !p.done ? 0 : t); if (!p.done) lead = Math.max(lead, p.prog);
    }
    const back = Math.min(...players.map(p => p.done ? 1 : p.prog)), zoom = live && light === 'red' && redFor > .3 && !judge;
    zoomK = zoom ? zoomK + dt : 0;
    const half = look * .52, cut = zoom && redFor > half && shot === 'eye'; shot = zoom && redFor > half ? 'faces' : 'eye'; if (cut) zoomK = 0;
    if (zoom && shot === 'eye') S.camTo(V(Math.sin(zoomK * .9) * 1.3, 4.3, 7.4 - RUN_LENGTH - Math.min(2.2, zoomK * .75)), V(0, 3.3, -RUN_LENGTH - .5), 5);          // first: the eye, searching
    else if (zoom) { const z = 3 - lead * RUN_LENGTH, w = (n - 1) / 2 * 1.35, q = Math.sin(zoomK * 1.1 - .9); S.camTo(V(q * w * .8, 2.1, z - 4.8), V(q * w, 1.35, z), 5, cut); }              // then: the players, standing still (or not)
    else if (judge && culprits.length) { const zs = culprits.map(p => p.home ?? (p.home = p.obj.position.z)), far = Math.max(...zs); S.camTo(V(0, 6.2, far + 11.5), V(0, 1.6, far - 7), 9, !culprits.shown); culprits.shown = true; }   // last: the guilty ones, and the thunder
    else S.camTo(V(0, 6.2 + n * .22, 11 + n * .3 - back * (RUN_LENGTH - 12)), V(0, .6, -4.5 - back * (RUN_LENGTH - 14)), light === 'red' ? 2.5 : 4, judge === 1 && !culprits.length); if (judge && !culprits.length) judge = 2;
    if (live && (force || players.every(p => p.done || !online(p)))) { live = false; over(); }
  };
  // Always the same order: RUN! -> Careful... (Piki Piki talks) -> FREEZE! Only the lengths change, so nobody can count along.
  function newGreen(first) { const run = first ? 2.4 : 1.3 + Math.random() * 3.7, careful = .75 + Math.random() * .85; cue = now + run; until = cue + careful; isCareful = false; }
  function zapHome(p) {
    p.stun = 1.6; if (p.bot) p.holding = false; p.fly = true;
    A.sfx.zap(); A.scream(); set('stop', `THUNDER for ${esc(p.name)}!`, 'Thrown back a quarter of the track'); S.flash('#ffe680', .4); S.shake(.8); S.bolt(Z.position.clone().add(V(0, 5.6, 0)), top(p.obj)); S.burst(top(p.obj), ['#ffe680', '#fff'], 16); M.tint(p.obj, '#5a4a10');
    show(p, 'run', { zap: true }); p.ui = { t: 'ui', s: 'run' }; const from = p.prog, to = Math.max(0, from - SETBACK); setTimeout(() => { p.fly = false; M.tint(p.obj, '#000000'); S.effect(.6 / FAST, k => { p.prog = from + (to - from) * k; }); }, 800 / FAST);
  }
  await sleep(3.5); for (const c of ['3', '2', '1']) { set('', c, 'Get ready'); A.sfx.blip(); await sleep(.8); }
  live = true; newGreen(true); A.play('run'); set('go', 'RUN!', 'It is not looking...');
  let lateBtn; const late = setTimeout(() => { canSkip = true; wake.add(() => { force = true; }); lateBtn = el('off', '<button class="alt">Skip</button>'); lateBtn.firstChild.onclick = skip; }, 150000 / FAST);
  await finished; clearTimeout(late); lateBtn?.remove(); canSkip = cutting = false; wake.clear(); vip(); inbox = null; A.play(null); A.sfx.win(); set('go', 'Everybody made it!', 'Piki Piki is cornered'); light = 'red'; want = 0; await sleep(3);
}
async function interlude() { showAll(...wait('Hype!', 'The show is on the TV')); storyScene(true); await cutscene(async () => { await sleep(.5); await lines(C.AFTER_RUN, focus); }); }

// ---------- round 2: the battle. It is rigged: the players ALWAYS lose. ----------
async function battle() {
  clear(); A.play('battle'); const loc = S.setScene(S.arena()), Z = place(M.pikpik(), 4.2, .3, -5, -.65, 1.5), n = players.length; let alert = 0, hop = 0;
  players.forEach((p, i) => { const cols = Math.ceil(n / 2), row = i / cols | 0, c = i % cols - (Math.min(cols, n - row * cols) - 1) / 2; place(fresh(p), -3.6 + c * 1.15 + row * .5, .28, 2 + row * 2 + c * .55, 2.45, .85); p.hp = 100; p.act = 'idle'; p.tag = S.label(p.obj, p.name, { h: 2.4 }); p.tag.insertAdjacentHTML('beforeend', '<i><b></b></i>'); });
  loc.update = (dt, t) => { hop = Math.max(0, hop - dt * 3); Z.position.y = .3 + Math.sin(hop * Math.PI) * 1.1; M.animPik(Z, t, { alert }); players.forEach(p => M.pose(p.obj, p.act, t)); };
  S.camTo(V(-9, 5.6, 11.5), V(.6, .75, -1), 2, true);
  const hp = el('hp slab', '<span>PIKI PIKI</span><i><b></b></i>'), bar = hp.querySelector('b'), ban = el('hx-banner slab low', '<div class="big">Beat Piki Piki!</div><p>It strikes first. Hold on!</p>'); ban.style.maxWidth = '74%';
  let zhp = 100; const setZ = v => { zhp = v; bar.style.width = v + '%'; bar.style.background = v < 25 ? '#e0452c' : v < 55 ? '#ffc52e' : '#69c24a'; }, setP = (p, v) => { p.hp = v; const b = p.tag.querySelector('b'); b.style.width = v + '%'; b.style.background = v < 30 ? '#e0452c' : '#69c24a'; };
  const mouth = () => Z.position.clone().add(V(-.4, 1.8, .6)), say2 = (a, b = '') => { ban.innerHTML = `<div class="big">${a}</div><p>${b}</p>`; };
  const PZ = [66, 34, 4], PP = [76, 52, 30, 9];        // life left after each round: Piki Piki, and the players
  // Piki Piki strikes everybody
  async function thunder(mega, left) {
    alert = 1; say2(mega ? 'PIKI PIKI used MEGA THUNDER!' : 'PIKI PIKI used THUNDER!'); await sleep(mega ? 1.4 : 1); hop = 1; pik(Z, 'PIKI PIKI!!', 4); A.sfx.zap(); S.flash('#ffe680', .5); S.shake(1.3);
    players.forEach(p => { S.bolt(mouth(), top(p.obj)); setP(p, mega ? 0 : left + rnd(9) - 4); if (mega) p.act = 'fallen'; });
    showAll('wait', mega ? { title: 'YOU FAINTED!', text: 'Piki Piki was far too strong', quake: 2 } : { title: 'Ouch!', text: 'Thunder hit you', quake: 1 }); await sleep(1.7); if (!mega) alert = 0;
  }
  await sleep(2);
  for (let r = 0; r < 3; r++) {
    await thunder(false, PP[r]);
    say2(r === 2 ? 'It is getting weak!' : 'Hit it back!', 'Choose FIREBALL or WATER SPLASH on your phone'); A.sfx.blip(); showAll('attack');
    const from = zhp, to = PZ[r], flying = []; let hits = 0;
    const launch = (p, kind) => {                    // happens the moment somebody presses the button
      p.act = 'attack'; say2(`${esc(p.name)} used ${C.ATTACKS[kind]}!`); A.sfx[kind](); show(p, ...wait(C.ATTACKS[kind] + '!', 'Look at the TV'));
      flying.push(S.shot(top(p.obj), mouth(), kind, .6 / FAST).then(() => { hits++; A.sfx.hit(); S.shake(.3); hop = Math.max(hop, .35); setZ(from + (to - from) * hits / n); if (Math.random() < .3) pik(Z, pick(['Piki!', 'Piki piki?']), 4); p.act = 'idle'; }));
    };
    const got = await collect(players.filter(online), 15, (p, m) => m.v === 'fire' || m.v === 'water' ? (launch(p, m.v), m.v) : undefined);
    for (const p of players) if (!got.has(p)) { launch(p, pick(['fire', 'water'])); await sleep(.25); }       // too slow, or phone gone: it fires by itself
    await Promise.all(flying); await sleep(1.1);
  }
  // Piki Piki strikes once more, everybody survives, and now it is the PLAYERS' turn. They are sure they have won...
  await thunder(false, PP[3]);
  say2('ONE LAST HIT!', 'You are all still standing. Finish it!'); A.sfx.win(); showAll('attack', { final: true });
  const HOT = { fire: ['#ff7a2e', '#ffc52e'], water: ['#4aa8ff', '#d8f0ff'] }, ready = new Map();
  const load = (p, kind) => { ready.set(p, kind); p.act = 'hype'; A.sfx.blip(); S.burst(top(p.obj), HOT[kind], 10, 2.5); say2('ONE LAST HIT!', `${ready.size} of ${n} ready to attack`); show(p, ...wait(C.ATTACKS[kind] + ' is ready!', 'Everybody attacks together. Look at the TV')); };
  const last = await collect(players.filter(online), 15, (p, m) => m.v === 'fire' || m.v === 'water' ? (load(p, m.v), m.v) : undefined);
  for (const p of players) if (!last.has(p)) load(p, pick(['fire', 'water'])); await sleep(.6);
  for (const c of ['3', '2', '1']) { say2(c, 'All together now!'); A.sfx.tick(); A.sfx.heart(); players.forEach(p => S.burst(top(p.obj), HOT[ready.get(p)], 5, 2)); await sleep(.85); }
  // ...and this is the unfair part: it heals before a single attack is fired
  A.play(null); alert = 1; hop = 1; say2('PIKI PIKI used HEAL!', 'Before anybody could attack!'); showAll(...wait('WHAT?!', 'It was faster than you')); pik(Z, 'Piki piki?', 4); A.sfx.evolve(); S.shake(.6); await sleep(.5); players.forEach(p => p.act = 'idle');
  for (let h = 4; h <= 100; h += 8) { setZ(h); S.burst(mouth(), ['#8f6be0', '#ffe680'], 4, 3); await sleep(.12); } setZ(100); say2('Full health again!', 'All of it. That is so unfair.'); await sleep(2.2);
  await thunder(true);
  ban.innerHTML = '<div class="big">Everybody fainted</div><p>Piki Piki wins</p>'; await sleep(3);
}

// ---------- the evolution ----------
async function evolution() {
  clear(); const loc = storyScene(true); showAll(...wait('Uh oh', 'The show is on the TV'));
  await cutscene(async () => {
    await sleep(.6); await lines(C.AFTER_LOSS, focus); if (cutting) return;
    S.camTo(V(0, 3, 5.5), V(0, 2, -3.4), 3); cast.alert = 1; cast.panic = true; A.sfx.evolve(); const Z = cast.pikpik;
    S.effect(3 / FAST, k => { Z.rotation.y = k * k * 40; Z.scale.setScalar(1.15 + k * .7 + Math.sin(k * 90) * .12 * k); Z.userData.skin.emissive.setScalar(k); S.shake(k * .5); }); await sleep(3);
    S.flash('#fff', .8); A.sfx.boom(); S.scene().remove(Z); cast.pikpik = null; cast.birkir = place(M.birkir(), 0, .5, -3.4, 0, 1.15); S.burst(V(0, 3, -2.5), ['#ffe680', '#ea6a4e', '#5a45b5'], 50, 8, 4, .22);
    cast.roar = 1; A.sfx.scream(); S.shake(1); S.camTo(V(0, 3.4, 5), V(0, 3, -3), 4); await sleep(1.6); cast.roar = 0; await say('birkir', 'BIRKIR BIRKIR!!');
    S.camTo(V(0, 3.4, 11), V(0, 3, 0), 3); await sleep(1); cast.roar = 1; A.sfx.zap(); S.flash('#ffe680', .7); S.shake(2);
    for (const k of ['green', 'purple']) { const o = cast[k], a = o.position.clone(), s = k === 'green' ? -1 : 1; S.bolt(V(0, 4.5, -2.5), top(o)); o.fly = true; M.tint(o, '#5a4a10'); setTimeout(() => A.hostScream(k), k === 'green' ? 80 : 320);
      S.effect(2.6 / FAST, t => { const e = t * t; o.position.set(a.x + s * e * 9, a.y + t * 17, a.z - e * 45); o.rotation.z = t * 22; M.pose(o, 'flail', t * 2.6); o.scale.setScalar(1 - t * .75); }).then(() => { S.burst(o.position.clone(), ['#fff', '#ffe680'], 20, 9, 0, .5, .9); o.visible = false; A.sfx.star(); }); }
    A.sfx.fall(); const w = el('hx-banner slab', '<div class="big">"HYYYYYYYPE...!"</div>'); S.camTo(V(0, 3, 11), V(0, 8, -8), 1.5); await sleep(3.8); w.remove(); cast.roar = 0;
  });
  if (cast.pikpik) { S.scene().remove(cast.pikpik); cast.pikpik = null; } if (!cast.birkir) cast.birkir = place(M.birkir(), 0, .5, -3.4, 0, 1.15); cast.green.visible = cast.purple.visible = false; cast.roar = 0; cast.panic = true;
  await cutscene(async () => { S.camTo(V(0, 2.6, 5), V(0, 3, -3), 3); await sleep(.6); await lines(C.BIRKIR_SPEECH); });
}

// ---------- partners and team names ----------
let teams = [];
async function pairUp() {
  A.play('pair'); clear(); S.camTo(V(0, 5, 14), V(0, 3, -2), 1); cast.panic = false; teams = []; const odd = players.length % 2;
  const card = el('hx-card slab', `<h2>Choose your partner</h2><p>If your partner is not here, pick someone you know well.</p><p>You may NOT sit next to each other!</p>${odd ? '<p>You are an odd number, so one team gets three players.</p>' : ''}<div class="teams"></div>`), want = new Map();
  const free = () => players.filter(p => !p.team); players.forEach(p => p.team = null);
  const draw = () => card.querySelector('.teams').innerHTML = teams.map(t => `<div>${t.m.map(p => esc(p.name)).join(' + ')}</div>`).join('');
  const refresh = () => { draw(); const f = free(); for (const p of f) if (f.length === 1) show(p, 'pick', { title: C.CAPTIONS.left, list: teams.map((t, i) => ({ id: 't' + i, name: t.m.map(x => x.name).join(' + '), bot: true })) }); else show(p, 'pick', { title: 'Who is your partner?', mine: want.get(p)?.id, list: f.filter(x => x !== p).map(x => ({ id: x.id, name: x.name, wants: want.get(x) === p, bot: x.bot && p.bot })) }); };
  const make = m => { const t = { m, coins: 0, lives: LIVES, turn: 0 }; teams.push(t); m.forEach(p => { p.team = t; want.delete(p); show(p, ...wait('Team up!', 'You are with ' + m.filter(x => x !== p).map(x => x.name).join(' and '))); }); A.sfx.coin(); };
  await new Promise(res => {
    const end = () => { clearInterval(iv); inbox = null; tm.remove(); res(); }; let left = 90; const tm = el('timer', left);
    const join = (p, t) => { t.m.push(p); p.team = t; t.m.forEach(x => show(x, ...wait('Team of three!', t.m.map(y => y.name).join(', ')))); A.sfx.coin(); };
    const iv = setInterval(() => { left--; tm.textContent = left; if (left <= 0) { const f = shuffle(free()); while (f.length > 1) make([f.pop(), f.pop()]); if (f.length) join(f[0], pick(teams)); draw(); end(); } }, 1000 / FAST);
    inbox = (p, m) => {
      if (p.team || !m.v) return; const f = free();
      if (f.length === 1) { const t = teams[+String(m.v).slice(1)]; if (t) join(p, t); }
      else { const o = f.find(x => x.id === m.v); if (!o || o === p) return; want.set(p, o); if (want.get(o) === p || (o.bot && !p.bot)) make([p, o]); }
      if (free().length) refresh(); else { draw(); end(); }
    }; refresh();
  });
  await sleep(1.5); card.querySelector('h2').textContent = 'Name your team'; card.querySelectorAll('p').forEach(p => p.remove()); teams.forEach(t => t.m.forEach(p => show(p, 'teamname')));
  const spare = shuffle(C.TEAM_NAMES);
  await new Promise(res => {
    let left = 45; const tm = el('timer', left), end = () => { clearInterval(iv); inbox = null; tm.remove(); res(); }, iv = setInterval(() => { tm.textContent = --left; if (left <= 0) end(); }, 1000 / FAST);
    const d = () => card.querySelector('.teams').innerHTML = teams.map(t => `<div>${t.name ? '<b style="color:var(--amber)">' + esc(t.name) + '</b><br>' : ''}${t.m.map(p => esc(p.name)).join(' + ')}</div>`).join(''); d();
    inbox = (p, m) => { const v = String(m.v || '').trim().slice(0, 20); if (p.team.name || !v) return; let nm = v; for (const x of ['II', 'III', 'IV', 'V', 'VI']) if (teams.some(t => t.name?.toLowerCase() === nm.toLowerCase())) nm = v.slice(0, 16) + ' ' + x; p.team.name = nm; A.sfx.blip(); p.team.m.forEach(x => show(x, ...wait(p.team.name, 'Strong name'))); d(); if (teams.every(t => t.name)) end(); };
  });
  teams.forEach(t => t.name ||= spare.find(x => !teams.some(o => o.name === x))); await sleep(2);
}

// ---------- round 3: over the lava ----------
// The rules are explained by the hosts, live from space, one on each side of the board
async function rules() {
  S.flash('#000', 1); const R = S.pushScene(S.space()), g = place(M.hostGreen(), -5.1, 0, 0, .35), p = place(M.hostPurple(), 5.1, .2, 0, -.35);
  R.update = (dt, t) => { R.drift(t); [[g, 'green', 0], [p, 'purple', 2]].forEach(([o, k, d]) => { const on = talker === k; M.pose(o, on ? 'talk' : 'idle', t); o.position.y = .1 + Math.sin(t * 1.3 + d) * .22; o.rotation.z = Math.sin(t * .8 + d) * .09; const s = o.scale.x + ((on ? 1.18 : 1) - o.scale.x) * Math.min(1, dt * 7); o.scale.setScalar(s); }); };
  S.camTo(V(0, 3.4, 30), V(0, 1, 0), 2, true); S.camTo(V(0, 2, 10.6), V(0, 1.1, 0), 1.5); await sleep(1.8);           // drifting in from far away
  for (const [who, text, n] of C.RULES_TALK) if (n < 0) await say(who, text);            // the greeting is an ordinary subtitle
  S.camTo(V(0, 1.6, 8.6), V(0, 1.6, 0), 3); const told = C.RULES_TALK.filter(r => r[2] >= 0); A.sfx.blip();
  const c = el('hx-card slab rules', `<h2>The rules</h2><ol>${told.map(r => `<li>${esc(r[1])}</li>`).join('')}</ol>`), li = c.querySelectorAll('li'), names = el('hosts', `<span class="green">${C.HOSTS.green}</span><span class="purple">${C.HOSTS.purple}</span>`); await sleep(.5);
  for (const [who, text, n] of told) { if (cutting) break; talker = who; li.forEach((x, i) => x.classList.toggle('now', i === n)); names.className = 'hosts ' + who; await Promise.race([A.speak(text, who, FAST), new Promise(r => wake.add(r))]); await sleep(.3); }
  talker = null; li.forEach(x => x.classList.remove('now')); await sleep(1.6); c.remove(); names.remove(); S.flash('#000', 1); S.popScene();
}
const hangY = l => [-1.5, 4.7, 7.3][l], alive = () => teams.filter(t => t.lives > 0);
async function lava() {
  clear(); const out = []; let x = 0; for (const t of teams) { t.w = t.m.length * 1.25; t.x = x + t.w / 2; x += t.w + 1.1; } const W = x - 1.1; teams.forEach(t => t.x -= W / 2);
  const loc = S.setScene(S.cavern(W)), B = place(M.birkir(), 0, 1.4, -7, 0, 1.25); let roar = 0, jump = 0, fear = false, laugh = false, lift = 1, taken = false, stageX = null; const wire = M.mat('#b9b4c8');
  const dist = () => Math.max(13.2, (W / 2 + 1.6) / (S.tanV() * S.cam.aspect)), wide = (cut) => S.camTo(V(0, 5.8, dist()), V(0, 5.5, 0), 2, cut), near = (t, panel = .23) => { const d = panel > .3 ? 12.3 : 9.4, H = 2 * S.tanV() * d, c = t.ty + .4 + .18 * H - (.5 - panel) * H; S.camTo(V(t.x, Math.max(3.4, c * .9), d), V(t.x, c, 0), 2.5); }      // leaves room for the arrow between the question box and the pair
 ;
  const { Mesh, CylinderGeometry, Group } = await import('../lib/three.js');
  for (const t of teams) {
    t.y = t.ty = hangY(LIVES); t.gone = false;
    t.m.forEach((p, i) => { const g = p.rig = new Group(); fresh(p); p.obj.scale.setScalar(.8); g.add(p.obj); g.rotation.z = Math.PI; p.hx = t.x + (i - (t.m.length - 1) / 2) * 1.25; S.scene().add(g); p.rope = new Mesh(new CylinderGeometry(.04, .04, 1, 4), wire); const loop = new Mesh(new CylinderGeometry(.34, .34, .14, 7), wire); loop.position.y = .32; g.add(loop); S.scene().add(p.rope); p.nameTag = S.label(g, p.name, { h: -(p.obj.userData.height * .8 + .78) }); });
  }
  // whose turn is it? A big arrow above the pair, and everybody else goes dark
  const spot = new Group(); S.scene().add(spot); spot.visible = false; let active = null, chosen = null;      // chosen = the arrow points at this one player instead of the whole team
  S.label(spot, '', { h: 0, cls: 'arrow' }).innerHTML = '<svg viewBox="0 0 60 64"><path d="M20 4h20v28h16L30 60 4 32h16z"/></svg>';
  const setActive = (t, one = null) => { active = t; chosen = one; spot.visible = !!t; teams.forEach(m => m.m.forEach(p => { const lit = !t || (one ? p === one : m === t); p.nameTag.classList.toggle('team', !!t && lit); for (const q of p.obj.userData.mats) { q.userData.c ||= q.color.clone(); q.color.copy(q.userData.c).multiplyScalar(lit ? 1 : .32); } })); };
  loc.update = (dt, t) => {
    loc.lava(t); loc.isle.position.y = .6 - 7 * (1 - lift); const side = stageX !== null ? stageX : active ? active.x + (active.x > 0 ? -5.4 : 5.4) : 0; loc.isle.position.x += (side - loc.isle.position.x) * Math.min(1, dt * 2.5);     // Birkir's rock glides aside, so he never hides the pair
    if (active) spot.position.set(chosen ? chosen.hx : active.x, active.y + .42, 0); jump = Math.max(0, jump - dt * .75 * FAST);
    if (taken) { /* the portal has him */ } else if (jump > .12) { const d = V(0, 0, -1).applyQuaternion(S.cam.quaternion), q = S.cam.position.clone().addScaledVector(d, 3.4); q.y -= 2.95; B.position.lerp(q, Math.min(1, dt * 22)); B.scale.setScalar(1.05); } else { B.position.lerp(V(loc.isle.position.x, 1.4 - 7 * (1 - lift), -7), lift < 1 ? 1 : Math.min(1, dt * 9)); B.scale.setScalar(1.25); }
    M.animBirkir(B, t, { talk: talker === 'birkir' || laugh ? 1 : 0, roar: Math.max(roar, jump > .12 ? 1 : 0) });
    for (const m of teams) { m.y += (m.ty - m.y) * Math.min(1, dt * (m.gone ? 3.2 : 2.2)); m.m.forEach((p, i) => { const s = Math.sin(t * 1.4 + i + m.x) * .06; p.rig.position.set(p.hx + s * 2, m.y, 0); p.rig.rotation.z = Math.PI + s; p.rig.visible = m.y > -1.2; M.pose(p.obj, m.gone || m.shock ? 'flail' : fear ? 'scared' : 'hang', t); const L = Math.max(.01, 8.5 - m.y); p.rope.visible = !m.gone; p.rope.scale.y = L; p.rope.position.set(p.hx + s, m.y + L / 2, 0); }); }
  };
  wide(true); showAll(...wait('Hang in there', 'Literally'));
  // The opening flight: in between the rocks, along the terrified players, round to Birkir, and out through the roof into space
  let tour = 0; const fly = (pts, eyes, secs, ease = k => k) => {
    if (cutting) return; const a = S.curve(pts.map(q => V(...q))), b = S.curve(eyes.map(q => V(...q))), id = ++tour;
    return Promise.race([S.effect(secs / FAST, k => { if (id === tour && !cutting) S.camTo(a.getPointAt(ease(k)), b.getPointAt(ease(k)), 6, true); }), new Promise(r => wake.add(r))]);
  };
  const giggle = async (vol, secs) => { if (cutting) return; laugh = true; A.clip('birkir', C.LAVA_LAUGH, vol); await sleep(secs); laugh = false; };
  async function flight() {
    const n = players.length, all = teams.flatMap(t => t.m), L = -W / 2, says = shuffle([...C.SCARED]); fear = loc.deep.visible = true; lift = 0; A.play('doom'); S.flash('#000', 1);
    const ban = el('hx-banner slab', `<div class="big">${C.LAVA_TITLE[0]}</div><p>${C.LAVA_TITLE[1]}</p>`); setTimeout(() => giggle(.8, 1.8), 2200 / FAST);
    await fly([[-3, 1.1, 31], [2.5, 1.3, 23], [-2, 1.8, 15], [L - .6, 4.2, 7], [L + .2, 5.2, 4.3]], [[0, 3, 12], [0, 4, 4], [L * .4, 5, 0], [L + .3, 5.5, 0], [L + .6, 5.6, 0]], 7.5, k => k * (1.6 - .6 * k)); ban.remove(); if (cutting) return;
    // slowly past every face. Each player shouts something when the camera gets there
    const secs = 3 + n * .75; all.forEach((p, i) => setTimeout(() => { if (cutting || !fear) return; const b = S.label(p.rig, says[i % says.length], { h: i % 2 ? -1.2 : -.5, cls: 'bubble' }); setTimeout(() => b.remove(), 1500 / FAST); S.burst(p.rig.position.clone().add(V(0, -1.9, .5)), ['#7fd4ff', '#d8f0ff'], 5, 1.4, 7, .07, .8); if (i % 3 === 1) A.scream(); }, Math.max(0, (p.hx - L - .2) / (W - .4) * secs - .5) * 1000 / FAST));
    await fly([[L + .2, 5.2, 4.3], [-L - .2, 5.2, 4.3]], [[L + .6, 5.6, 0], [-L - .6, 5.6, 0]], secs); if (cutting) return;
    setTimeout(() => {                                   // he rises out of the lava, rock and all
      if (cutting || !fear) return; A.sfx.splash(); A.sfx.boom(); S.shake(1.2); S.burst(V(0, .5, -6), ['#ff8a2a', '#ffd23e', '#e8501c'], 50, 9, 11, .28, 1.4);
      S.effect(1.5 / FAST, k => { if (fear) { lift = 1 - (1 - k) ** 3; S.shake(.25); } }); giggle(1.5, 3);
    }, 1500 / FAST);
    await fly([[-L - .2, 5.2, 4.3], [-L + 2, 4.4, 1], [-L * .7 + 2.4, 2.4, -2.6], [2.4, 2.3, -2.2], [0, 3.3, -1.7]], [[-L - .6, 5.6, 0], [-L * .5, 4.6, -4], [0, 4, -7], [0, 4.1, -7], [0, 4.3, -7]], 5, k => k * k * (3 - 2 * k)); if (cutting) return;
    S.camTo(V(0, 3.6, -.9), V(0, 4.1, -7), .6); await lines(C.LAVA_SPEECH); if (cutting) return;
    // he lets the ropes slip, just for fun
    wide(true); laugh = true; A.clip('birkir', C.LAVA_LAUGH, 1.5); A.sfx.click(); teams.forEach(t => { t.shock = true; t.ty = 5; }); S.shake(1); showAll('wait', { title: 'AAAAAH!', text: 'He let the rope slip!', quake: 1 }); A.scream(); setTimeout(A.scream, 250); setTimeout(A.scream, 600); await sleep(1.7);
    laugh = false; teams.forEach(t => { t.shock = false; t.ty = hangY(LIVES); }); await sleep(.7); A.play(null); A.sfx.wind();
    await fly([[0, 5.8, dist()], [0, 9, dist() - 2], [0, 24, 6], [0, 48, 2]], [[0, 5.5, 0], [0, 12, 0], [0, 40, 0], [0, 80, 0]], 2.4, k => k * k);
  }
  await cutscene(flight);
  tour++; lift = 1; fear = laugh = loc.deep.visible = false; teams.forEach(t => { t.shock = false; t.ty = hangY(LIVES); }); ui.querySelector('.hx-banner')?.remove(); wide(true);
  await cutscene(rules);                    // its own scene, so skipping the flight does not skip the rules
  ui.querySelector('.hx-card')?.remove();
  const board = el('score' + (teams.length > 4 ? ' many' : '')), draw = cur => board.innerHTML = teams.map(t => `<div class="slab ${t === cur ? 'turn' : ''} ${t.lives ? '' : 'out'}"><b>${esc(t.name)}</b>${t.lives ? t.lives + (t.lives > 1 ? ' lives' : ' life') + ', ' : ''}${t.coins} coins</div>`).join(''); draw();
  const panel = html => { ui.querySelector('.quiz')?.remove(); return el('quiz slab', html); };
  async function lose(t, why) {
    t.lives--; setActive(t); jump = 1; A.sfx.scream(); S.flash('#c4283a', .5); S.shake(2); t.shock = true; const b = panel(`<h2>BIRKIR BIRKIR!!</h2><p>${why}</p>`); t.m.forEach(p => show(p, ...wait('BIRKIR BIRKIR!', t.lives ? 'You lost a life' : 'You are out'))); A.clip('birkir', 'BIRKIR BIRKIR!!', 2); await sleep(1.6);
    near(t); draw(t); if (t.lives) { t.ty = hangY(t.lives); A.scream(); setTimeout(A.scream, 350); await sleep(2); } else { b.innerHTML = `<h2>${esc(t.name)} is going down!</h2>`; await sleep(.6); t.gone = true; t.ty = -4; A.lavaScream(); await sleep(.9); A.sfx.splash(); S.burst(V(t.x, .4, 0), ['#ff8a2a', '#ffd23e', '#e8501c'], 60, 9, 12, .25, 1.4); S.shake(.8); out.unshift(t); t.m.forEach(p => show(p, ...wait('You are lava now', 'Enjoy the rest of the show'))); await sleep(2); }
    t.shock = false; b.remove(); setActive(null); wide();
  }
  const next = (t, job) => { const m = use(t.m); t[job] = (t[job] ?? rnd(m.length)) + 1; return m[t[job] % m.length]; };      // partners take turns at every job
  async function roulette(a, t) {            // a paid, t goes first. Played in Birkir's back room.
    A.play(null); A.sfx.click(); S.flash('#000', 1); board.hidden = true; ui.querySelector('.quiz')?.remove(); teams.forEach(x => x.m.forEach(p => x.lives && show(p, ...wait('Thunder Roulette'))));
    const R = S.pushScene(S.den()), live = rnd(6), D = place(M.birkir(), 0, 0, -3.3, 0, .92), cur = { t: null, act: 'idle' }, seat = new Map(); let spin = 0, dim = 1, tilt = 0;
    [[t, -1], [a, 1]].forEach(([x, s]) => { x.m.forEach((p, i) => { const o = M.person(p.look, p.face, players.indexOf(p)); place(o, s * (2.75 + (i % 2) * .25), 0, (i - (x.m.length - 1) / 2) * 1.2 + .1, -s * 1.15, .9); S.label(o, p.name, { h: 2.6 }); seat.set(p, o); }); });
    R.update = (dt, k) => {
      R.turret.rotation.y += (spin - R.turret.rotation.y) * Math.min(1, dt * 6); R.lever.rotation.x += (tilt - R.lever.rotation.x) * Math.min(1, dt * 10);
      const f = dim * (Math.sin(k * 31) * Math.sin(k * 7.3) > .82 ? .55 : 1); R.light.intensity += (70 * f - R.light.intensity) * Math.min(1, dt * 14); R.bulb.material.color.setScalar(.35 + .65 * f);
      M.animBirkir(D, k, { talk: talker === 'birkir' ? 1 : 0 }); for (const x of [t, a]) x.m.forEach(p => M.pose(seat.get(p), cur.t === x ? cur.act : 'idle', k));
    };
    const arrow = new Group(); arrow.visible = false; S.scene().add(arrow); S.label(arrow, '', { h: 0, cls: 'arrow' }).innerHTML = '<svg viewBox="0 0 60 64"><path d="M20 4h20v28h16L30 60 4 32h16z"/></svg>'; S.camTo(V(0, 4.4, 9), V(0, 2, -1), 2, true); S.camTo(V(0, 3.9, 7.4), V(0, 1.75, -.6), 1.2); A.play('den');
    const box = el('quiz slab', `<div class="sub">${esc(a.name)} against ${esc(t.name)}</div><h2>Thunder Roulette</h2><p>Six fuses. One is live. Take turns pulling the lever.</p>`), h = box.querySelector('h2'), sub = box.querySelector('p'); box.classList.add('fuses');
    await sleep(1); await comment(C.DEN); let dead;
    for (let i = 0; i < 6 && !dead; i++) {
      const x = cur.t = i % 2 ? a : t, s = i % 2 ? 1 : -1, who = next(x, 'pulls'), at = seat.get(who).position; cur.act = 'idle'; arrow.visible = true; arrow.position.set(at.x, 3.35, at.z); tilt = 0; dim = 1; S.camTo(V(-s * 2.6, 3.1, 5.4), V(s * 1.5, 1.7, -.3), 2.5); h.textContent = `${who.name}, pull the lever!`; sub.textContent = i === 5 ? 'One fuse left...' : `${6 - i} fuses left`; x.m.forEach(p => p !== who && show(p, ...wait(`${who.name} pulls the lever`, 'You take turns. Hold on tight!'))); show(who, 'lever', { left: 6 - i });
      await collect([who], 15, (p, m) => m.v ? 1 : undefined); x.m.forEach(p => show(p, ...wait('...'))); h.textContent = '...'; sub.textContent = ''; tilt = .9; spin -= Math.PI / 3; A.sfx.click(); dim = .25; S.camTo(V(-s * .6, 2.7, 3.6), V(s * .5, 1.6, 0), 1.2);
      A.sfx.heart(); await sleep(1); A.sfx.heart(); await sleep(.9); A.sfx.heart(); await sleep(.7); const c = R.caps[i].material;
      if (i === live) { dim = 2; c.color.set('#ff3b1f'); c.emissive.set('#a01800'); S.camTo(V(-s * 1.6, 3.2, 5.6), V(s * 1.6, 1.5, 0), 6); A.sfx.zap(); A.scream(); S.flash('#ffe680', .6); S.shake(1.6); cur.act = 'flail'; const from = R.orb.getWorldPosition(V(0, 0, 0)); x.m.forEach(p => S.bolt(from, top(seat.get(p)), '#bff6ff', .9)); h.textContent = 'ZAP!'; sub.textContent = `${x.name} got the live fuse`; await sleep(1); cur.act = 'fallen'; await comment(C.DEN_ZAP, who); dead = x; }
      else { c.color.set('#2a2540'); c.emissive.set('#000'); dim = 1; tilt = 0; h.textContent = 'Click. Nothing.'; cur.act = 'hype'; A.sfx.blip(); await sleep(.4); await comment(C.DEN_SAFE, who); }
    }
    A.play(null); await sleep(.4); box.remove(); S.flash('#000', 1); S.popScene(); board.hidden = false; wide(true); await sleep(.5); await lose(dead, `${esc(dead.name)} got the live fuse`);
  }
  const bags = new Map();                    // every comment is used once before any repeats
  const comment = async (list, p) => { if (alive().length < 2) return;     // the last word belongs to the finale
    if (!bags.get(list)?.length) bags.set(list, shuffle(list)); const c = bags.get(list).pop(); return say('birkir', fill(c, p?.name || ''), c, c.includes('{n}') ? p?.name : ''); };
  let deck = shuffle(C.QUESTIONS), ti = rnd(teams.length); const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').replace(/^(the|a|an)(?=.{3})/, ''), use = m => { const o = m.filter(online); return o.length ? o : m; };
  while (alive().length > 1) {
    A.play('lava'); setActive(null); let T; do T = teams[ti++ % teams.length]; while (!T.lives); const rich = alive().filter(t => t !== T), Q = pick(rich); wide();
    const mem = use(T.m), subj = mem[T.turn++ % mem.length], rest = T.m.filter(p => p !== subj), guess = pick(use(rest)), liar = next(Q, 'lies');          // the liar also decides about the roulette
    if (!deck.length) deck = shuffle(C.QUESTIONS); const q = deck.pop(), title = fill(q[0], subj.name); draw(T);
    alive().forEach(t => t.m.forEach(p => show(p, ...wait(t === T ? 'Your turn!' : 'Relax for a moment'))));
    if (Q.coins >= PRICE) {
      // everybody watches one player decide
      setActive(Q, liar); draw(Q); near(Q); A.play(null); A.sfx.click(); const ask = panel(`<div class="sub">${esc(Q.name)} has ${Q.coins} coins</div><h2>${esc(liar.name)} can start Thunder Roulette!</h2><p>Will ${esc(liar.name)} spend ${PRICE} coins and challenge ${esc(T.name)}?</p>`);
      alive().forEach(t => t.m.forEach(p => p !== liar && show(p, ...(t === T ? wait('Uh oh...', `${liar.name} is deciding if you must play Thunder Roulette`) : t === Q ? wait(`${liar.name} decides`, 'Thunder Roulette, yes or no? Shout your advice!') : wait('Roulette?', `${liar.name} is deciding. Look at the TV`)))));
      show(liar, 'choose', { title: `Spend ${PRICE} coins on Thunder Roulette against ${T.name}?`, options: ['Yes. Pull the lever!', 'No, save the coins'] });
      const beat = setInterval(() => A.sfx.heart(), 1100 / FAST), r = await collect([liar], 20, (p, m) => m.v === 0 || m.v === 1 ? m.v : undefined); clearInterval(beat); const yes = r.get(liar) === 0; show(liar, ...wait('Got it', 'Look at the TV'));
      ask.querySelector('h2').textContent = '...'; ask.querySelector('p').textContent = ''; A.sfx.heart(); await sleep(1.1);
      ask.querySelector('h2').textContent = yes ? `${liar.name} says YES!` : `${liar.name} says no`; ask.querySelector('p').textContent = yes ? `${T.name}, you have been challenged!` : `${T.name} can breathe again. The coins are saved.`; if (yes) { A.sfx.zap(); S.shake(.8); A.scream(); } else A.sfx.blip(); await sleep(yes ? 2 : 1.7);
      if (yes) { Q.coins -= PRICE; draw(T); await roulette(Q, T); if (alive().length < 2) break; if (!T.lives || !Q.lives) continue; }
      A.play('lava'); draw(T);
    }
    setActive(T); draw(T); near(T); const box = panel(`<div class="sub">A question for ${esc(T.name)}</div><h2>${esc(title)}</h2><p>${esc(subj.name)} writes the truth. ${esc(liar.name)} from ${esc(Q.name)} writes a lie. ${esc(guess.name)} will have to choose.</p>`); A.sfx.blip(); A.speak(title, 'text', FAST);
    alive().forEach(t => t.m.forEach(p => p !== subj && p !== liar && show(p, ...wait(p === guess ? 'Get ready to choose' : 'Watch the TV', title))));
    const askTruth = { kind: 'Tell the TRUTH', q: q[1], bot: q[2] }, askLie = { kind: `LIE. Fool ${guess.name}!`, q: title, bot: q[2] }; show(subj, 'write', askTruth); show(liar, 'write', askLie); let truth, lie;
    await collect([subj, liar], 75, (p, m) => {
      const v = String(m.v || '').trim().slice(0, 40); if (!v || !norm(v) && !/\S/.test(v)) return;
      const other = p === subj ? lie : truth, same = other && (norm(v) === norm(other) && (norm(v) || v === other));
      if (p === liar && same) { show(liar, 'write', { ...askLie, note: 'Too close to the truth! Write something else.' }); return; }
      if (p === subj) { truth = v; if (same) { lie = undefined; } show(p, ...wait('Truth locked', 'Keep a straight face')); if (same) { lie = pick(q[2].filter(x => norm(x) !== norm(v))); } } else { lie = v; show(p, ...wait('Lie locked', 'Keep a straight face')); }
      return v;
    });
    [subj, liar].forEach(p => show(p, ...wait('Eyes up')));
    if (!truth) { await lose(T, `${esc(subj.name)} never answered`); await comment(C.LATE, subj); continue; }
    lie ||= pick(q[2].filter(x => norm(x) !== norm(truth))); const opt = Math.random() < .5 ? [truth, lie] : [lie, truth], up = opt.map(s => s.toUpperCase());
    box.querySelector('p').textContent = `${guess.name}, which one is true?`; near(T, .39); const ans = el('ans', up.map(o => `<div>${esc(o)}</div>`).join(''), box); A.sfx.blip(); show(guess, 'choose', { title, options: up });
    const g = await collect([guess], 40, (p, m) => m.v === 0 || m.v === 1 ? m.v : undefined), v = g.get(guess); show(guess, ...wait('Locked in', 'No way back now'));
    if (v !== undefined) ans.children[v].style.outline = '.25em solid var(--amber)'; A.sfx.heart(); await sleep(1.1); A.sfx.heart(); await sleep(1.1);
    await sleep(.6);                       // no red or green: only the chosen answer keeps its outline
    if (v !== undefined && opt[v] === truth) { T.coins += REWARD; A.sfx.coin(); S.burst(V(T.x, T.y - 1, .5), ['#ffc52e', '#ffe49a'], 30, 5); draw(T); box.querySelector('p').textContent = `Correct! ${REWARD} coins for ${T.name}`; await sleep(1); await comment(C.RIGHT, guess); }
    else await lose(T, v === undefined ? `${esc(guess.name)} was too slow` : `The truth was: ${esc(truth)}`), await comment(v === undefined ? C.LATE : C.WRONG, guess);
    ui.querySelector('.quiz')?.remove();
  }
  setActive(null); ui.querySelector('.quiz')?.remove(); board.hidden = true; await finale(alive()[0]); return [...alive(), ...out];

  // One team left: Birkir runs out of questions, and the portal takes him back
  async function finale(w) {
    w.m.forEach(p => show(p, ...wait('You survived!', 'But look at the TV...'))); A.play(null); const x = stageX = w.x + (w.x > 0 ? -7 : 7), P = S.portal(3); P.position.set(x, 4.9, -11.2); P.visible = false; S.scene().add(P);
    const was = loc.update; loc.update = (dt, t) => { was(dt, t); P.userData.spin(t); };
    await cutscene(async () => {
      S.camTo(V(x, 4.4, 3.4), V(x, 4, -7), 2.2); await sleep(1.4); await say(...C.FINALE[0]); await sleep(.9); await say(...C.FINALE[1]); await sleep(.4); if (cutting) return;
      A.sfx.rip(); P.visible = true; P.scale.set(.03, .03, 1); S.camTo(V(x, 4.8, 5), V(x, 4.6, -8), 2.5); S.shake(.4);
      await S.effect(1 / FAST, k => { P.scale.set(.03 + Math.sin(k * 60) * .02, k, 1); S.shake(.2 + k * .4); }); S.flash('#fff', .6); A.sfx.boom(); S.effect(.7 / FAST, k => P.scale.set(1 + Math.sin(k * 9) * .2 * (1 - k) - (1 - k) ** 4, 1, 1), () => P.scale.set(1, 1, 1));
      await sleep(.8); await say(...C.FINALE[2]); if (cutting) return;
      taken = true; roar = 1; const a = B.position.clone(), end = P.position.clone(); A.sfx.wind(); let last = 0;
      const cry = say(...C.FINALE[3]);
      const pull = S.effect(3.2 / FAST, k => {                 // first he fights it, then he spins away
        const f = Math.max(0, (k - .42) / .58), e = f * f, w2 = Math.sin(k * 80) * .12 * (1 - f); B.position.set(a.x + w2 + Math.sin(f * 14) * 1.3 * f * (1 - f) * 2, a.y + (end.y - a.y - .3) * e + Math.sin(k * 7) * .15, a.z + (end.z + .3 - a.z) * e - Math.min(k, .42) * 1.6 * (1 - e));
        B.rotation.set(-Math.min(k, .42) * .9 * (1 - e), 0, e * 16); B.scale.setScalar(1.25 * (1 - e * .97)); S.shake(.35);
        if (k - last > .05) { last = k; S.burst(V(x + (Math.random() - .5) * 7, 1 + Math.random() * 6, -4), ['#ff8a2a', '#59d6c9', '#f3ecd8'], 3, 2, 0, .12, .5); }
      }, () => { B.visible = false; });
      await Promise.all([cry, pull]); roar = 0; S.flash('#bff6ff', .7); A.sfx.boom(); A.sfx.star(); S.burst(end, ['#ffc52e', '#8f6be0', '#fff'], 50, 9, 3, .22, 1.4);
      await S.effect(.5 / FAST, k => P.scale.set(1 - k, 1 - k * k, 1)); P.visible = false; await sleep(1.2);
      stageX = null; S.camTo(V(w.x, 5.4, 9), V(w.x, w.ty - 1, 0), 2.5); A.sfx.win(); S.burst(V(w.x, w.ty - .5, .5), S.CONF, 40, 6); await sleep(2.6);
    });
    B.visible = P.visible = false; taken = true;
  }
}

// ---------- podium ----------
async function ending(rank) {
  clear(); A.play('win'); const loc = S.setScene(S.podium(rank.length)); cast = { green: place(M.hostGreen(), -6.4, 0, 1.6, .5), purple: place(M.hostPurple(), 6.3, 0, 1.6, -.5) }; let party = 0;
  const stand = [-6.6, 6.6, -3.4];                       // number 4, 5 and 6 cheer from the stands at the back
  rank.forEach((t, r) => t.m.forEach((p, i) => {
    const c = i - (t.m.length - 1) / 2; fresh(p); if (r < 3) place(p.obj, loc.X[r] + c * .95, loc.H[r], .1, 0, .85); else place(p.obj, stand[r - 3] + c * 1.15, loc.back, -4.4, 0, .85);
    S.label(p.obj, p.name, { h: (r < 3 ? -.5 : -.42) - (i % 2) * .34, cls: 'small' });            // name under the feet
  }));
  rank.slice(0, 3).forEach((t, r) => S.label(t.m[t.m.length >> 1].obj, `${r + 1}. ${t.name}`, { h: 3, cls: 'team' }));
  loc.update = (dt, t) => { if (S.fireworks(t, 12, 7, -14)) A.sfx.firework(); if (t - party > .5 || t < party) { party = t; S.burst(V((Math.random() - .5) * 9, 8, 0), S.CONF, 12, 2, 2.4, .12, 2.6); } for (const k of ['green', 'purple']) M.pose(cast[k], cast.sick === k ? 'sneeze' : talker === k ? 'talk' : 'clap', t); rank.forEach((x, r) => x.m.forEach(p => M.pose(p.obj, r === 0 ? 'win' : r < 3 ? 'clap' : 'idle', t))); };
  S.camTo(V(0, 2.4, 6), V(0, 2.8, 0), 1.2, true); S.camTo(V(2.7, 4.1, 16.4), V(2.7, 2.7, 0), 1.3); A.sfx.win(); el('podium', '<div class="title">Happy New Year!</div>');
  el('results slab', `<h2>Results</h2><ol>${rank.map(t => `<li><b>${esc(t.name)}</b><span>${t.m.map(p => esc(p.name)).join(', ')}</span></li>`).join('')}</ol>`);
  rank.forEach((t, r) => t.m.forEach(p => show(p, ...wait(r ? `You came in as number ${r + 1}` : 'YOU WIN!', 'Happy New Year!'))));
  await sleep(3); await cutscene(async () => { cast.sick = 'purple'; A.sfx.sneeze(); await sleep(2); cast.sick = null; await lines(C.ENDING); });
  A.sfx.boom(); const b = document.createElement('button'); b.textContent = 'Play again'; ui.querySelector('.podium').append(b); window.__rank = rank.map(t => t.name); await new Promise(r => b.onclick = r);
}

export async function startTV() {
  S.init(); let last = performance.now(); const loop = n => { requestAnimationFrame(loop); const dt = Math.min(.1, (n - last) / 1000); last = n; S.frame(dt); }; requestAnimationFrame(loop);
  const loc = S.setScene(S.plaza(false)), a = place(M.hostGreen(), -5.9, 0, .6, .5, 1.25), b = place(M.hostPurple(), 5.9, 0, .6, -.5, 1.25); loc.update = (dt, t) => { loc.portal.userData.spin(t); M.pose(a, 'hype', t); M.pose(b, 'talk', t); S.fireworks(t); }; S.camTo(V(0, 2.6, 10.5), V(0, 2.6, 0), 2, true);
  const p = el('power', `<div class="title"><span>Hype hype!</span>New Year's Game</div><button>Open the room</button><p>Put this screen on your TV and turn the sound up. 4 to 12 players, one phone each.</p><form><label for="code">On a phone? Type the room code</label> <input id="code" name="room" maxlength="4" autocomplete="off"> <button class="alt">Join</button></form>`);
  if (!params.get('auto')) await new Promise(r => p.querySelector('button').onclick = r); A.unlock(); if (!params.get('auto')) document.documentElement.requestFullscreen?.().catch(() => {});
  // Browsers may block or pause sound. Any click or key wakes it up again.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!A.awake()) A.unlock(); });
  const hint = document.createElement('div'); hint.className = 'mute slab'; hint.textContent = 'Sound is off. Click the screen to turn it on.'; hint.hidden = true; document.body.append(hint); setInterval(() => { hint.hidden = A.awake(); }, 1500);
  keepAwake(); addEventListener('keydown', e => { if (e.key === 's' || e.key === 'Escape') skip(); });
  if (window.PREVIEW) netState = 'This is a preview, so phones cannot join here. Make your own avatar, add test players and watch a game.'; else hostRoom({ onReady: c => { roomCode = c; window.__room = c; if (phase === 'lobby') lobbyDraw(); }, onError: () => { netState = 'No connection, so phones cannot join yet. Trying again... You can still watch a game with test players.'; if (phase === 'lobby') lobbyDraw(); }, onMsg, onDrop });
  addEventListener('beforeunload', e => { if (phase === 'game' && players.some(p => !p.bot)) e.preventDefault(); });
  window.__g = { get players() { return players; }, get teams() { return teams; }, addBot, skip, start: () => startGame() };
  const only = params.get('from'); let n = 0;
  while (true) {
    await lobby(); const st = ['intro', 'run', 'battle', 'evolve', 'lava'].indexOf(only); const go = (i, f) => n || st <= i ? f() : null; if (st > 2 && !n) storyScene();
    const safe = f => async () => { try { await f(); } catch (e) { console.error('Round stopped, moving on:', e); inbox = null; canSkip = cutting = false; } };   // one error must never freeze the party
    await go(0, safe(intro)); await go(1, safe(redLight)); await go(1, safe(interlude)); await go(2, safe(battle)); await go(3, safe(evolution)); await pairUp(); await ending(await lava()); n++;
  }
}
