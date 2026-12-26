// TV <-> phone connection (WebRTC through PeerJS). Selfies go straight to the TV and are never stored.
import { Peer } from '../lib/peer.js';
const params = new URLSearchParams(location.search), ps = params.get('ps');   // ?ps=host:port = own PeerJS server (for testing)
const opts = ps ? { host: ps.split(':')[0], port: +ps.split(':')[1], path: '/', secure: false } : {};
const PRE = 'hype-new-year-game-';
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');

export function hostRoom({ onReady, onError, onMsg, onDrop }) {
  let code = newCode(), peer, opened = false;
  const start = () => {
    peer = new Peer(PRE + code, opts);
    peer.on('open', () => { opened = true; onReady(code); });
    peer.on('connection', c => {
      c.seen = Date.now();
      c.on('data', m => { c.seen = Date.now(); if (m?.t === 'ping') c.send({ t: 'pong' }); else if (m && typeof m === 'object') onMsg(c, m); });
      c.on('close', () => onDrop(c)); c.on('error', () => onDrop(c));
      const iv = setInterval(() => { if (Date.now() - c.seen > 10000) { clearInterval(iv); c.close(); onDrop(c); } }, 3000);
    });
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && opened) peer.reconnect(); }, 2000));
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && !opened) { code = newCode(); peer.destroy(); start(); }
      else if (!opened) { onError(e); peer.destroy(); setTimeout(start, 5000); }
    });
  };
  start();
}

export function joinRoom(code, { onOpen, onMsg, onState }) {
  let conn, peer, last = 0, dead = false, timer;
  const go = () => {
    if (dead) return; clearTimeout(timer); try { peer?.destroy(); } catch {}
    onState('connecting'); last = Date.now(); const mine = peer = new Peer(opts);
    const retry = why => { if (mine !== peer || dead) return; onState(why); clearTimeout(timer); timer = setTimeout(go, 700); };
    peer.on('open', () => {
      const c = conn = mine.connect(PRE + code, { reliable: true });
      c.on('open', () => { last = Date.now(); onState('open'); onOpen(); });
      c.on('data', m => { last = Date.now(); if (m.t !== 'pong') onMsg(m); });
      c.on('close', () => retry('lost'));
    });
    peer.on('error', e => retry(e.type === 'peer-unavailable' ? 'noroom' : 'lost'));
  };
  go();
  setInterval(() => { if (conn?.open) conn.send({ t: 'ping' }); if (Date.now() - last > (conn?.open ? 6000 : 15000)) go(); }, 1500);     // notices a dead connection quickly
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !conn?.open) go(); });
  return { send: m => { if (conn?.open) conn.send(m); }, stop: () => { dead = true; peer?.destroy(); } };
}
