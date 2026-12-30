// Sound effects, music and voices. Everything is generated in the browser.
import { CLIPS, NAMES } from './voices.js';
let ac, master, bus, out, noiseBuf, music = null, timer; const buf = {}; let talking = null;
export const awake = () => ac?.state === 'running';
export function unlock() {
  if (ac) return ac.resume().catch(() => {});
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .5; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .12; master.connect(lim).connect(ac.destination);     // keeps loud moments from crackling
    out = master; bus = ac.createGain(); bus.connect(master); loadAll(); ac.resume().catch(() => {});
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    speechSynthesis?.getVoices();
  } catch (e) { ac = null; }
}
function tone(f, at, dur, type = 'square', vol = .15, to = f) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
function noise(at, dur, vol = .2, freq = 2000, type = 'lowpass') {
  if (!ac) return; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime + at;
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .15), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
}
export const sfx = {
  blip: () => tone(660, 0, .08, 'square', .1, 990),
  join: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .14, 'square', .12)),
  zap: () => { noise(0, .7, .55, 7000); tone(1400, 0, .35, 'sawtooth', .25, 60); tone(90, .05, .8, 'sawtooth', .3, 30); },
  hit: () => { noise(0, .15, .3, 2500); tone(220, 0, .15, 'square', .18, 70); },
  turn: () => { tone(980, 0, .1, 'square', .2); tone(980, .13, .25, 'square', .2, 700); },
  coin: () => { tone(988, 0, .08, 'square', .15); tone(1319, .08, .35, 'square', .15); },
  scream: () => { noise(0, 1, .7, 5000, 'bandpass'); tone(700, 0, .9, 'sawtooth', .35, 110); tone(740, 0, .9, 'square', .25, 90); },
  fall: () => tone(900, 0, 1.1, 'triangle', .3, 90),
  splash: () => { noise(0, 1.1, .6, 1200); tone(120, 0, .8, 'sine', .4, 30); },
  click: () => { noise(0, .05, .4, 5000, 'highpass'); tone(180, 0, .05, 'square', .2); },
  tick: () => tone(1200, 0, .04, 'square', .07),
  heart: () => { tone(60, 0, .15, 'sine', .7, 40); tone(55, .22, .18, 'sine', .6, 35); },
  evolve: () => { for (let i = 0; i < 24; i++) tone(200 + i * 45, i * .12, .16, i % 2 ? 'square' : 'triangle', .12, 260 + i * 60); },
  star: () => [1568, 2093, 2637].forEach((f, i) => tone(f, i * .09, .5, 'triangle', .15)),
  win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone(f, [0, .12, .24, .36, .6, .84, .96, 1.1][i], .3, 'square', .14)),
  sneeze: () => { tone(500, 0, .25, 'triangle', .15, 800); noise(.3, .35, .5, 4000, 'highpass'); },
  siren: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 930, i * .16, .15, 'sawtooth', .2); },
  heartFast: () => { tone(70, 0, .12, 'sine', .8, 45); tone(62, .16, .14, 'sine', .7, 38); },
  tense: () => { tone(98, 0, 3.6, 'sawtooth', .07, 104); tone(147, 0, 3.6, 'sawtooth', .05, 160); tone(1480, 0, 3.4, 'triangle', .035, 1600); },
  rip: () => { noise(0, 2.4, .5, 300); noise(.5, 1.6, .3, 6000, 'bandpass'); tone(40, 0, 2.2, 'sawtooth', .35, 190); tone(900, 1.1, .9, 'sawtooth', .12, 120); },
  firework: () => { const v = .5 + Math.random() * .5, d = .45 + Math.random() * .3; tone(500, 0, d, 'sine', .035 * v, 1900); noise(d, .7, .3 * v, 750); tone(75, d, .4, 'sine', .3 * v, 30); for (let i = 0; i < 9; i++) noise(d + .25 + Math.random() * .8, .04, .09 * v, 7000, 'highpass'); },
  wind: () => { noise(0, 3.4, .5, 1400, 'bandpass'); noise(.3, 3, .35, 700); tone(180, 0, 3.2, 'sine', .12, 900); },
  fire: () => { noise(0, .6, .45, 900); noise(.05, .5, .2, 2600, 'bandpass'); tone(160, 0, .55, 'sawtooth', .16, 60); },
  water: () => { noise(0, .55, .32, 5200, 'bandpass'); noise(.35, .4, .4, 1500); for (let i = 0; i < 5; i++) tone(500 + i * 170, .05 + i * .07, .09, 'sine', .12, 900 + i * 180); },
  boom: () => { noise(0, .8, .3, 900); noise(.15, .6, .12, 6000, 'highpass'); },
};
const SONGS = { // [bpm, bass line, lead line, drums]
  lobby: [122, [36, 0, 36, 48, 39, 0, 39, 51, 41, 0, 41, 53, 34, 0, 46, 34], [72, 0, 75, 0, 77, 75, 0, 72, 0, 70, 0, 72, 75, 0, 0, 0], 1],
  run: [152, [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 38, 38, 50, 38], [76, 0, 79, 76, 0, 83, 0, 79, 81, 0, 79, 76, 74, 0, 71, 0], 1],
  battle: [168, [33, 33, 45, 33, 33, 45, 33, 36, 31, 31, 43, 31, 32, 44, 32, 35], [69, 72, 76, 72, 69, 72, 77, 72, 67, 71, 74, 71, 68, 71, 76, 80], 1],
  pair: [84, [28, 0, 0, 28, 0, 0, 29, 0, 28, 0, 0, 28, 0, 34, 0, 0], [0, 0, 64, 0, 0, 65, 0, 0, 0, 0, 64, 0, 70, 0, 0, 0], 0],
  lava: [54, [21, 0, 0, 0, 0, 0, 21, 0, 22, 0, 0, 0, 0, 0, 20, 0], [0, 0, 0, 0, 57, 0, 0, 0, 0, 0, 63, 0, 0, 0, 58, 0], 0, 1],
  doom: [60, [], [], 0, 2],                                // the flight through the lava world
  den: [66, [26, 0, 0, 0, 0, 0, 27, 0, 26, 0, 0, 0, 0, 0, 32, 0], [0, 0, 0, 62, 0, 0, 0, 0, 0, 0, 63, 0, 0, 68, 0, 0], 0],
  win: [134, [41, 41, 53, 41, 46, 46, 58, 46, 48, 48, 60, 48, 41, 53, 41, 41], [77, 0, 81, 84, 82, 0, 81, 77, 79, 0, 76, 79, 77, 0, 0, 0], 1],
};
export function play(name) {
  if (music === name) return; music = name; clearInterval(timer); if (!name || !ac) return;
  const [bpm, bass, lead, drums, gloom] = SONGS[name], st = 60 / bpm / 2; let i = 0, next = ac.currentTime + .05; const hz = n => 440 * 2 ** ((n - 69) / 12);
  timer = setInterval(() => {
    if (next < ac.currentTime - 1) next = ac.currentTime;
    out = bus;
    while (next < ac.currentTime + .15) {
      const at = Math.max(0, next - ac.currentTime), k = i % 16;
      if (bass[k]) tone(hz(bass[k]), at, st * .9, 'triangle', .26);
      if (lead[k] && (i >> 4) % 4 > 0) tone(hz(lead[k]), at, st * 1.2, 'square', .035);
      if (gloom === 2) {                                    // horror: heartbeat, a sour drone, a broken music box and strings that creep upwards
        if (k % 8 === 0) { tone(36.7, at, 4.6, 'sawtooth', .16, 35); tone(55, at, 4.6, 'triangle', .2, 54); tone(58.3, at, 4.6, 'triangle', .16, 58.3); noise(at, 4, .12, 300); }
        if (k % 2 === 0) { tone(62, at, .16, 'sine', .55, 40); tone(54, at + .24, .2, 'sine', .42, 34); }
        const box = [0, 988, 0, 932, 0, 1175, 1109, 0, 0, 988, 0, 740, 0, 698, 0, 0][k]; if (box) { const f = box * (i % 32 > 15 ? .5 : 1); tone(f, at, 1.5, 'sine', .085, f * .985); tone(f * 2.01, at, .7, 'triangle', .03, f * 1.98); }
        if (k === 4 || k === 12) for (const f of [311, 330, 466]) tone(f, at, 3.4, 'sawtooth', .022, f * 1.12);
        if (k === 14) { noise(at, 1.6, .2, 900, 'bandpass'); tone(41, at, 1.8, 'sine', .5, 24); }
      } else if (gloom) {                                          // slow, dark cave: drone, far bell, rumbling lava
        if (k === 0) { tone(55, at, st * 17, 'sawtooth', .07, 53); tone(82.4, at, st * 17, 'triangle', .13, 77.8); tone(110.6, at, st * 17, 'triangle', .08, 104); noise(at, st * 15, .11, 260); }
        if (k === 8 && i % 32 > 16) { tone(311, at, 3.2, 'sine', .1, 308); tone(440, at + .02, 2.4, 'sine', .05, 436); }
        if (k === 12) tone(41, at, 1.6, 'sine', .45, 28);
      }
      if (drums) { if (k % 4 === 0) tone(130, at, .12, 'sine', .4, 40); if (k % 8 === 4) noise(at, .11, .13, 4000); noise(at, .03, .035, 9000, 'highpass'); }
      next += st; i++;
    }
    out = master;
  }, 40);
}
// ---------- recorded voices and screams (files in the sound folder) ----------
const FILES = [...Object.values(CLIPS), 's_1.mp3', 's_2.mp3', 's_3.mp3', 's_fall.mp3', 's_niels.mp3', 's_albert.mp3'];
async function load(f) {
  try {
    let data; const inline = window.SOUND?.[f];                                  // the one-file preview carries its sounds inside
    if (inline) data = Uint8Array.from(atob(inline), c => c.charCodeAt(0)).buffer; else if (window.SOUND) return; else { const r = await fetch('sound/' + f); if (!r.ok) return; data = await r.arrayBuffer(); }
    buf[f] = await ac.decodeAudioData(data);
  } catch { /* no file: a replacement is used */ }
}
async function loadAll() { await Promise.all(FILES.map(load)); for (const e of ['mp3', 'wav', 'ogg']) if (!buf.wilhelm) { await load('wilhelm.' + e); buf.wilhelm = buf['wilhelm.' + e]; } }
function sample(f, vol = 1.5, rate = 1) { if (!awake() || !buf[f]) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[f]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(master); s.start(); return s; }
export const scream = () => sample('s_' + (1 + Math.random() * 3 | 0) + '.mp3', 1.7, .9 + Math.random() * .3);
export const hostScream = w => sample(w === 'green' ? 's_niels.mp3' : 's_albert.mp3', 1.7);
export const lavaScream = () => sample('wilhelm', 2) || sample('s_fall.mp3', 1.8);   // put sound/wilhelm.mp3 in place and it is used
const LOUD = { pikpik: 3.1 };                         // Piki Piki has a thin, high voice, so it needs extra volume
export function clip(who, text, vol = LOUD[who]) {    // short shout. The music steps back while it plays
  const s = sample(CLIPS[who + '|' + text], vol); if (!s) return null;
  bus.gain.setTargetAtTime(.12, ac.currentTime, .03); s.onended = () => { if (!talking) bus.gain.setTargetAtTime(1, ac.currentTime, .15); }; return s;
}

// ---------- names, spoken in Birkir's voice ----------
// Common names are recorded (sound/names). Any other name is made on the spot by a small built-in speech synthesizer.
export const nameKey = n => n.trim().split(/[\s-]+/)[0].toLowerCase().replace(/[^\p{L}]/gu, ''), ascii = k => k.replace(/ø|ö/g, 'oe').replace(/æ|ä/g, 'ae').replace(/å/g, 'aa').normalize('NFD').replace(/[^a-z]/g, '');
const asked = {};
export function prepareName(n) {
  const k = nameKey(n); if (!k || !ac || asked[k]) return asked[k]; const f = 'names/' + ascii(k) + '.mp3';
  return asked[k] = (async () => {
    if (NAMES.includes(ascii(k))) await load(f); if (buf[f]) return buf['n:' + k] = buf[f];
    if (window.PREVIEW) return; const { synth } = await import('../lib/synth.js');
    const dry = await ac.decodeAudioData(synth(k.replace(/ø|ö/g, 'ur').replace(/æ|ä/g, 'eh').replace(/å/g, 'aw')));
    const o = new OfflineAudioContext(1, Math.ceil(24000 * (dry.duration / .6 + .4)), 24000);     // two deep layers + growl, like his other lines
    for (const [rate, vol] of [[.82, 1], [.62, .6]]) { const s = o.createBufferSource(), g = o.createGain(); s.buffer = dry; s.playbackRate.value = rate; g.gain.value = vol * 2.2; if (rate < .7) { const l = o.createOscillator(), d = o.createGain(); l.frequency.value = 27; d.gain.value = .8; l.connect(d).connect(g.gain); l.start(); } const w = o.createWaveShaper(); w.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2) * .6); s.connect(g).connect(w).connect(o.destination); s.start(); }
    buf['n:' + k] = await o.startRendering();
  })().catch(e => console.warn('Name not spoken:', e.message));
}
// Plays [line, name, line] back to back. Returns the total length, or 0 if it could not.
function sayParts(who, key, name) {
  const [a, b] = key.split('{n}'), nb = buf['n:' + nameKey(name)], A = buf[CLIPS[who + '|' + a]], B = b && CLIPS[who + '|' + b] ? buf[CLIPS[who + '|' + b]] : null; if (!nb || a && !A) return 0;
  let at = ac.currentTime + .03; const t0 = at, all = [];
  const put = (x, vol, tail) => { if (!x) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = x; g.gain.value = vol; s.connect(g).connect(master); s.start(at); all.push(s); at += Math.max(.2, x.duration - tail); };
  put(A, 1.5, .33); put(nb, 1.9, .22); put(B, 1.5, 0); talking = { stop: () => all.forEach(s => { try { s.stop(); } catch {} }) }; window.__said = (window.__said || []).concat(nameKey(name)); return at - t0;
}

// Says a line. key = the line as written in content.js (before a name is filled in).
const PITCH = { green: [.8, 1.1], purple: [1.8, 1.35], pikpik: [2, 1.3], birkir: [.1, .8], text: [1, 1] };
export function speak(text, who, fast = 1, key = text, name = '') {
  const est = Math.max(1.4, text.length * .068) / fast;
  return new Promise(done => {
    let over = false; const res = () => { if (!over) { over = true; done(); } };
    setTimeout(res, est * 2000 + 6000);                 // the show ALWAYS goes on, even if the browser never plays the sound
    if (name && fast === 1 && awake()) { hush(); const len = sayParts(who, key, name); if (len) { const me = talking; bus.gain.setTargetAtTime(.35, ac.currentTime, .05); setTimeout(() => { if (talking === me) { talking = null; bus.gain.setTargetAtTime(1, ac.currentTime, .2); } res(); }, len * 1000 + 250); return; } }
    const f = CLIPS[who + '|' + key];
    if (fast === 1 && awake() && buf[f]) {
      hush(); const s = talking = sample(f, LOUD[who]); bus.gain.setTargetAtTime(.35, ac.currentTime, .05);
      s.onended = () => { if (talking === s) { talking = null; bus.gain.setTargetAtTime(1, ac.currentTime, .2); } setTimeout(res, 250); }; setTimeout(res, buf[f].duration * 1000 + 1200); return;
    }
    const start = performance.now(); let ended = false;
    const finish = () => { if (ended) return; ended = true; setTimeout(res, Math.max(150, est * 1000 - (performance.now() - start))); };
    const en = window.speechSynthesis ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : [];
    if (fast > 1 || !en.length || !awake()) return setTimeout(res, est * 1000);
    const [p, r] = PITCH[who] || PITCH.text, u = new SpeechSynthesisUtterance(text.toLowerCase());
    u.voice = en[0]; u.lang = u.voice.lang; u.pitch = p; u.rate = r; u.onend = u.onerror = () => { bus.gain.setTargetAtTime(1, ac.currentTime, .2); finish(); }; bus.gain.setTargetAtTime(.35, ac.currentTime, .05);
    speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(finish, est * 2000 + 2500);
  });
}
export const hush = () => { try { talking?.stop(); } catch {} window.speechSynthesis?.cancel(); };
