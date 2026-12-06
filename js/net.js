// Conexión directa entre navegadores (WebRTC) sin servidor de partida.
// Se intercambia una sola vez un código de oferta y otro de respuesta; después los mensajes viajan por un canal de datos P2P.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

async function gz(txt) {
  if (window.CompressionStream) { const cs = new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip')); const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let bin = ''; buf.forEach(b => bin += String.fromCharCode(b)); return 'Z' + btoa(bin); }
  return 'R' + btoa(unescape(encodeURIComponent(txt)));
}
async function ungz(code) {
  if (code[0] === 'R') return decodeURIComponent(escape(atob(code.slice(1))));
  const buf = Uint8Array.from(atob(code.slice(1)), c => c.charCodeAt(0)); const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')); return await new Response(ds).text();
}
export const packDesc = async (d) => 'ONUSRTC:' + await gz(JSON.stringify({ type: d.type, sdp: d.sdp }));
export const unpackDesc = async (c) => { c = c.trim(); if (!c.startsWith('ONUSRTC:')) throw new Error('Código no válido'); return JSON.parse(await ungz(c.slice(8))); };
export { gz as pack, ungz as unpack };

function gathered(pc, ms = 5000) {
  return new Promise((res) => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
}

export class Link {
  constructor() { this.pc = null; this.dc = null; this.up = false; this.onopen = null; this.onclose = null; this.onmsg = null; this.parts = {}; this.mid = 0; }
  _pc() {
    this.pc = new RTCPeerConnection({ iceServers: ICE });
    this.pc.onconnectionstatechange = () => { const st = this.pc.connectionState; if ((st === 'failed' || st === 'disconnected' || st === 'closed') && this.up) { this.up = false; this.onclose && this.onclose(); } };
    return this.pc;
  }
  _chan(dc) {
    this.dc = dc;
    dc.onopen = () => { this.up = true; this.onopen && this.onopen(); };
    dc.onclose = () => { if (this.up) { this.up = false; this.onclose && this.onclose(); } };
    dc.onmessage = (e) => this._recv(e.data);
  }
  async host() { const pc = this._pc(); this._chan(pc.createDataChannel('onus', { ordered: true })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); return packDesc(pc.localDescription); }
  async acceptAnswer(code) { await this.pc.setRemoteDescription(await unpackDesc(code)); }
  async join(offerCode) { const pc = this._pc(); pc.ondatachannel = (e) => this._chan(e.channel); await pc.setRemoteDescription(await unpackDesc(offerCode)); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); return packDesc(pc.localDescription); }
  send(obj) {
    if (!this.up || this.dc.readyState !== 'open') return false;
    const txt = JSON.stringify(obj), id = ++this.mid, SZ = 12000, n = Math.ceil(txt.length / SZ) || 1;
    for (let k = 0; k < n; k++) this.dc.send(JSON.stringify({ i: id, n, k, d: txt.slice(k * SZ, (k + 1) * SZ) }));
    return true;
  }
  _recv(raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const p = this.parts[m.i] || (this.parts[m.i] = { n: m.n, got: 0, a: [] }); p.a[m.k] = m.d; p.got++;
    if (p.got >= p.n) { delete this.parts[m.i]; try { this.onmsg && this.onmsg(JSON.parse(p.a.join(''))); } catch (e) { console.error(e); } }
  }
  close() { try { this.up = false; this.dc && this.dc.close(); this.pc && this.pc.close(); } catch { } }
}
// Resumen del estado para detectar desincronización entre los dos navegadores
export function hashState(s) {
  let h = (s.turn * 31 + (s.rng >>> 0)) >>> 0; for (const u of s.units) { h = (Math.imul(h ^ Math.round(u.x * 100), 16777619) + Math.round(u.y * 100) * 7 + Math.round((u.a || 0) * 100) * 13 + (u.wounds | 0) * 17) >>> 0; }
  for (const c of String(s.phase) + s.active) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h;
}
