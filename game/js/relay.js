// Plan B when a phone cannot reach the TV directly (guest wifi, iPhones on a strict router, mobile data): messages travel through public
// MQTT message servers instead. Everything is encrypted between phone and TV (ECDH + AES-GCM), so the servers only see noise.
const params = new URLSearchParams(location.search), own = params.get('mqtt');            // ?mqtt=ws://host:port = own server (for testing)
const HUBS = own ? [own] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), base = code => `hype-ny-game/${code}/`;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const rid = () => b64(crypto.getRandomValues(new Uint8Array(12))).replace(/[^a-z0-9]/gi, 'x');

// The smallest possible MQTT 3.1.1 client: connect, subscribe to one topic, publish, stay alive
function hub(url, topic, onText) {
  let ws, up = false, dead = false, beat, buf = new Uint8Array(0), heard = 0;
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const pack = (type, ...parts) => { let n = parts.reduce((a, p) => a + p.length, 0); const head = [type], out = []; do { let d = n % 128; n = n / 128 | 0; head.push(n ? d | 128 : d); } while (n); let len = head.length; parts.forEach(p => len += p.length); const u = new Uint8Array(len); let at = 0; for (const p of [head, ...parts]) { u.set(p, at); at += p.length; } return u; };
  const open = () => {
    if (dead) return; up = false; buf = new Uint8Array(0); let mine; try { mine = ws = new WebSocket(url, 'mqtt'); } catch { return setTimeout(open, 4000); }
    ws.binaryType = 'arraybuffer'; heard = Date.now(); clearInterval(beat);
    beat = setInterval(() => { if (Date.now() - heard > 25000) { try { mine.close(); } catch {} } else if (up && mine.readyState === 1) mine.send(new Uint8Array([192, 0])); }, 10000);
    ws.onopen = () => mine.send(pack(16, str('MQTT'), [4, 2, 0, 30], str('hny' + rid())));
    ws.onmessage = e => {
      heard = Date.now(); const a = new Uint8Array(e.data), j = new Uint8Array(buf.length + a.length); j.set(buf); j.set(a, buf.length); buf = j;
      for (;;) {
        let n = 0, m = 1, i = 1, d; if (buf.length < 2) return; do { if (i >= buf.length) return; d = buf[i++]; n += (d & 127) * m; m *= 128; } while (d & 128);
        if (buf.length < i + n) return; const type = buf[0] >> 4, body = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { if (body[1]) return mine.close(); mine.send(pack(130, [0, 1], str(topic), [0])); }
        if (type === 9) up = true;
        if (type === 3) { const t = body[0] << 8 | body[1]; try { onText(dec.decode(body.subarray(2 + t))); } catch {} }
      }
    };
    ws.onclose = () => { if (mine !== ws) return; up = false; clearInterval(beat); if (!dead) setTimeout(open, 2500); };
  };
  open();
  return { ready: () => up, pub: (to, text) => { if (up && ws.readyState === 1) ws.send(pack(48, str(to), enc.encode(text))); }, stop: () => { dead = true; clearInterval(beat); try { ws.close(); } catch {} } };
}

const pair = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
const pub = async k => b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
const secret = async (k, other) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(other), { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

// Looks like a PeerJS connection to the rest of the game: open, send, close, on
function link(key, out) {
  const on = {}, fire = (n, x) => (on[n] || []).forEach(f => f(x)); let tail = Promise.resolve(), inbox = Promise.resolve(), was = '', at = 0;
  return { open: true, relay: true, on: (n, f) => { (on[n] ||= []).push(f); },
    send(m) { if (!this.open) return; const s = JSON.stringify(m); if (m.t !== 'ping' && m.t !== 'pong') { if (s === was && Date.now() - at < 350) return; was = s; at = Date.now(); }     // the run repeats "still holding" many times a second
      tail = tail.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(s))); out(b64(iv) + '.' + b64(c)); }).catch(() => {}); },
    take(text) { inbox = inbox.then(async () => { const [iv, c] = text.split('.').map(un64), m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, c))); if (this.open) fire('data', m); }).catch(() => {}); },
    close() { if (!this.open) return; this.open = false; fire('close'); } };
}

export async function relayHost(code, onConn) {
  const me = await pair(), mine = await pub(me), links = new Map(), top = base(code);
  const hubs = HUBS.map(url => { const h = hub(url, top + 'tv', async text => {
    const m = JSON.parse(text); if (typeof m.i !== 'string' || m.i.length > 40) return;
    if (m.k) {                                                       // a phone knocks
      let l = links.get(m.i); if (!l) { if (links.size > 200) return; l = { hub: h }; links.set(m.i, l); l.made = secret(me, m.k).then(key => { l.c = link(key, d => l.hub.pub(top + m.i, JSON.stringify({ d }))); l.c.on('close', () => setTimeout(() => links.delete(m.i), 20000)); onConn(l.c); }).catch(() => links.delete(m.i)); }
      if (l.hub !== h) return; await l.made; if (l.c?.open) h.pub(top + m.i, JSON.stringify({ k: mine }));
    } else if (m.d) links.get(m.i)?.c?.take(m.d);
  }); return h; });
  return () => hubs.forEach(h => h.stop());
}

// Knocks on every server until the TV answers. The first answer wins.
export function relayJoin(code, onConn) {
  const id = rid(), top = base(code); let conn, hubs = [], over = false, iv;
  const stop = () => { over = true; clearInterval(iv); hubs.forEach(h => h.stop()); };
  (async () => {
    const me = await pair(), k = await pub(me); if (over) return; let busy = false;
    hubs = HUBS.map(url => { const h = hub(url, top + id, async text => {
      const m = JSON.parse(text); if (m.d) return conn?.hub === h && conn.take(m.d); if (!m.k || conn || busy || over) return; busy = true;
      try { const key = await secret(me, m.k); if (over) return; conn = link(key, d => h.pub(top + 'tv', JSON.stringify({ i: id, d }))); conn.hub = h; clearInterval(iv); conn.on('close', stop); hubs.forEach(x => x !== h && x.stop()); onConn(conn); } finally { busy = false; }
    }); return h; });
    const knock = () => hubs.forEach(h => h.ready() && h.pub(top + 'tv', JSON.stringify({ i: id, k }))); iv = setInterval(knock, 700);
  })().catch(() => {});
  return { stop };
}
