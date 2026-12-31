// TV <-> phone connection (WebRTC through PeerJS). Selfies go straight to the TV and are never stored.
import { Peer } from '../lib/peer.js';
import { relayHost, relayJoin } from './relay.js';
const params = new URLSearchParams(location.search), ps = params.get('ps');   // ?ps=host:port = own PeerJS server (for testing)
const opts = ps ? { host: ps.split(':')[0], port: +ps.split(':')[1], path: '/', secure: false } : {};
const PRE = 'hype-new-year-game-';
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');

// The TV answers on two addresses, A and B (and C in an emergency). A phone that loses one tries the next. An address nobody uses is renewed
// every half minute, so there is always a fresh way back in, even if the meeting service has silently forgotten the TV.
export function hostRoom({ onReady, onError, onMsg, onDrop }) {
  let code = newCode(), known = false; const slots = [{}, {}];
  const take = (c, conns) => {
    c.seen = Date.now(); conns.add(c); let gone = false;
    const drop = () => { if (gone) return; gone = true; clearInterval(iv); conns.delete(c); onDrop(c); try { c.close(); } catch {} }, iv = setInterval(() => { if (Date.now() - c.seen > 8000) drop(); }, 1500);
    c.on('data', m => { c.seen = Date.now(); c.live = true; if (m?.t === 'ping') c.send({ t: 'pong' }); else if (m && typeof m === 'object') onMsg(c, m); }); c.on('close', drop); c.on('error', drop);
  };
  const start = (i, spare) => {                                   // spare = address C, used if the service says that A or B is still taken
    const s = slots[i], peer = s.peer = new Peer(PRE + code + (spare ? '-c' : i ? '-b' : ''), opts); s.spare = spare; s.born = Date.now(); s.conns = new Set(); s.open = false; clearTimeout(s.t);
    const again = ms => { if (s.peer !== peer) return; clearTimeout(s.t); s.t = setTimeout(() => { if (s.peer !== peer) return; if ([...s.conns].some(c => c.live) && !peer.destroyed) { if (peer.disconnected) peer.reconnect(); again(4000); } else { peer.destroy(); start(i); } }, ms); };
    peer.on('open', () => { s.open = true; clearTimeout(s.t); if (!i && !known) { known = true; onReady(code); start(1); relayHost(code, c => take(c, new Set())).catch(() => {}); } });
    peer.on('connection', c => take(c, s.conns));
    peer.on('disconnected', () => { s.open = false; again(1000); });
    peer.on('error', e => { if (e.type === 'unavailable-id' && !known) { code = newCode(); peer.destroy(); return start(0); } if (!known) onError(e); if (e.type === 'unavailable-id' && known && !spare && !slots[1 - i].spare) { peer.destroy(); return start(i, true); } if (['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id'].includes(e.type)) again(known ? 2500 : 5000); });
    peer.on('close', () => again(1500));
  };
  start(0);
  setInterval(() => { if (!known) return; const now = Date.now(), idle = slots.findIndex(s => s.peer && ![...s.conns].some(c => c.live) && now - s.born > 30000); if (idle >= 0 && now - slots[1 - idle].born > 10000) { slots[idle].peer.destroy(); start(idle); } }, 5000);
}

export function joinRoom(code, { onOpen, onMsg, onState }) {
  let relay, conn, peer, last = 0, began = 0, dead = false, timer, late, viaRelay = params.has('relay'), misses = 0, ever = false;
  const alive = () => conn?.open && Date.now() - last < 5000;
  // The direct way gets a short head start. If it has not opened by then, the relay knocks too, and keeps knocking until something answers.
  const plan = () => { clearTimeout(late); if (!relay) late = setTimeout(() => { if (dead || relay || conn?.open) return; relay = relayJoin(code, c => {
    if (dead || conn?.open) { relay = null; return c.close(); } const old = peer; peer = null; conn = c; clearTimeout(timer); try { old?.destroy(); } catch {} last = Date.now(); ever = viaRelay = true; misses = 0;
    c.on('data', m => { if (c !== conn) return; last = Date.now(); if (m.t !== 'pong') onMsg(m); }); onState('open'); onOpen();
  }); }, viaRelay ? 0 : 2500); };
  const go = () => {
    if (dead) return; clearTimeout(timer); const old = peer; peer = null; try { old?.destroy(); } catch {} if (conn?.relay) { const c = conn; conn = null; c.close(); relay = null; }
    plan();
    onState(!ever && misses > 1 ? 'noroom' : 'connecting'); began = Date.now(); conn = null; const mine = peer = new Peer(opts); let gone = 0;
    const retry = miss => { if (mine !== peer || dead) return; if (miss) misses++; conn = null; onState(!ever && misses > 1 ? 'noroom' : 'lost'); clearTimeout(timer); timer = setTimeout(go, 400); };
    mine.on('open', () => {                               // knock on all the TV's addresses at once: the first one to answer wins
      const all = ['', '-b', '-c'].map(x => mine.connect(PRE + code + x, { reliable: true })).filter(Boolean); if (!all.length) return retry();
      for (const c of all) {
        c.on('open', () => { if (mine !== peer || conn) { try { c.close(); } catch {} return; } conn = c; clearTimeout(late); relay?.stop(); relay = null; last = Date.now(); ever = true; misses = 0; onState('open'); onOpen(); });
        c.on('data', m => { if (c !== conn) return; last = Date.now(); if (m.t !== 'pong') onMsg(m); });
        c.on('close', () => { if (c === conn) retry(); }); c.on('error', () => { if (c === conn) retry(); });
      }
    });
    mine.on('error', e => { if (e.type === 'peer-unavailable') { if (!conn && ++gone > 2) retry(true); } else if (!conn) retry(); });
  };
  go();
  setInterval(() => { if (dead || document.hidden) return; if (conn?.open) { conn.send({ t: 'ping' }); if (Date.now() - last > 5000) go(); } else if (Date.now() - began > 7000) go(); }, 1000);
  // Screen on again: do not trust the old connection. Ask, and start over if the TV does not answer at once.
  const back = () => { if (dead || document.hidden) return; if (!conn?.open) { if (Date.now() - began > 1500) { relay?.stop(); relay = null; go(); } return; } const t = Date.now(); try { conn.send({ t: 'ping' }); } catch {} setTimeout(() => { if (last < t && !document.hidden) go(); }, 1200); };
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); addEventListener('online', back); addEventListener('focus', back);
  return { send: m => { if (conn?.open) conn.send(m); }, retry: go, alive, stop: () => { dead = true; clearTimeout(late); relay?.stop(); peer?.destroy(); } };
}

// Keeps the screen on. The permission is lost every time the page is hidden (camera, lock, other app), so ask again and again.
export function keepAwake() {
  let lock = null, asking = false; const ask = async () => { if (asking || document.hidden || (lock && !lock.released) || !navigator.wakeLock) return; asking = true; try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; } asking = false; };
  ask(); for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(e, ask, true); document.addEventListener('visibilitychange', ask); setInterval(ask, 4000);
}
