// Render del tablero en canvas. Coordenadas del mundo en UD.
import * as E from './engine.js';
const { Core, T, K, M, G } = E;
import { C, U } from './core.js';

export const COLORS = [{ main: '#c9a24a', dark: '#6d5316', light: '#f1d58a', name: 'Oro' }, { main: '#b9433a', dark: '#5c1b16', light: '#f0a49c', name: 'Carmesí' }, { main: '#a8793a', dark: '#4e3516', light: '#e2bf86', name: 'Bronce' }, { main: '#a33e72', dark: '#4d1a36', light: '#e6a3c4', name: 'Magenta' }, { main: '#d6b84a', dark: '#6b5a1c', light: '#f7e9a0', name: 'Ámbar' }, { main: '#d8662f', dark: '#6a2c10', light: '#f4b08a', name: 'Naranja' }];
const imgCache = new Map();
export function unitImg(id, onload) {
  let e = imgCache.get(id); if (e) return e.ok ? e.img : null;
  const img = new Image(); e = { img, ok: false }; imgCache.set(id, e); img.onload = () => { e.ok = true; onload && onload(); }; img.onerror = () => { e.err = true; }; img.src = `img/u/${id}.webp`; return null;
}
export const DEG = Math.PI / 180;

const D3c = 45; // distancia de la cámara 3D (UD)
export class View {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.mode3d = false; this.yaw = 0; this.roll = 0; this.pitch = 66; this.zoom = 1; this.px = 0; this.py = 0; this.flip = false; this.W = 14; this.H = 18; this.dpr = 1; this.w = 0; this.h = 0; }
  resize() { const r = this.c.getBoundingClientRect(); this.dpr = Math.min(2.5, window.devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.c.width = Math.round(r.width * this.dpr); this.c.height = Math.round(r.height * this.dpr); this.fit(); }
  fit() { if (this.mode3d) return this.fit3(); const m = 1.2; this.base = Math.min(this.w / (this.W + m), this.h / (this.H + m)); this.zoom = 1; this.px = 0; this.py = 0; }
  get k() { return this.base * this.zoom; }
  // mundo → pantalla
  toScreen(p) { if (this.mode3d) return this.proj(p); let x = p.x - this.W / 2, y = p.y - this.H / 2; if (this.flip) { x = -x; y = -y; } return { x: this.w / 2 + this.px + x * this.k, y: this.h / 2 + this.py + y * this.k }; }
  toWorld(sx, sy) { if (this.mode3d) return this.unproj(sx, sy); let x = (sx - this.w / 2 - this.px) / this.k, y = (sy - this.h / 2 - this.py) / this.k; if (this.flip) { x = -x; y = -y; } return { x: x + this.W / 2, y: y + this.H / 2 }; }
  // ---- cámara 3D: el tablero es el plano z=0 visto desde arriba con inclinación `pitch` y giro `yaw` ----
  ground(p) { let x = p.x - this.W / 2, y = p.y - this.H / 2; if (this.flip) { x = -x; y = -y; } const c = Math.cos(this.yaw * DEG), s = Math.sin(this.yaw * DEG); return { x: x * c - y * s, y: x * s + y * c }; }
  proj(p, z = 0) { const g = this.ground(p), ph = this.pitch * DEG; const D3 = this.D3 || D3c; const rr = (this.roll || 0) * DEG, cr = Math.cos(rr), sr = Math.sin(rr); const gx = g.x * cr + z * sr, zz = -g.x * sr + z * cr; const zc = D3 - g.y * Math.cos(ph) - zz * Math.sin(ph); const sc = this.k * D3 / zc; return { x: this.w / 2 + this.px + gx * sc, y: this.h / 2 + this.py + (g.y * Math.sin(ph) - zz * Math.cos(ph)) * sc, s: sc, d: g.y }; }
  unproj(sx, sy) { const D3 = this.D3 || D3c, ph = this.pitch * DEG, F = this.k * D3; const ax = sx - this.w / 2 - this.px, ay = sy - this.h / 2 - this.py; const rr = (this.roll || 0) * DEG, c = Math.cos(rr), s = Math.sin(rr), cp = Math.cos(ph), sp = Math.sin(ph);
    // plano z=0 con balanceo: sistema lineal 2x2 en (gx, gy)
    const a11 = ax * s * sp - F * c, a12 = -ax * cp, b1 = -ax * D3, a21 = ay * s * sp - F * s * cp, a22 = -ay * cp - F * sp, b2 = -ay * D3; let det = a11 * a22 - a12 * a21; if (Math.abs(det) < 1e-6) det = 1e-6;
    let gx = (b1 * a22 - a12 * b2) / det, gy = (a11 * b2 - b1 * a21) / det; gy = Math.max(-60, Math.min(60, gy)); gx = Math.max(-80, Math.min(80, gx));
    const cyw = Math.cos(this.yaw * DEG), syw = Math.sin(this.yaw * DEG); let x = gx * cyw + gy * syw, y = -gx * syw + gy * cyw; if (this.flip) { x = -x; y = -y; } return { x: x + this.W / 2, y: y + this.H / 2 }; }
  fit3() { this.zoom = 1; this.base = 1; this.px = 0; this.py = 0; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y, z] of [[0, 0, 0], [this.W, 0, 0], [0, this.H, 0], [this.W, this.H, 0], [0, 0, 0.3], [this.W, 0, 0.3], [0, this.H, 0.3], [this.W, this.H, 0.3]]) { const q = this.proj({ x, y }, z); a = Math.min(a, q.x - this.w / 2); b = Math.max(b, q.x - this.w / 2); c = Math.min(c, q.y - this.h / 2); d = Math.max(d, q.y - this.h / 2); }
    const base = Math.min((this.w - 14) / (b - a), (this.h - 14) / (d - c)); this.base = base; this.px = -(a + b) / 2 * base; this.py = -(c + d) / 2 * base; }
  setYaw(d) { this.yaw = ((d % 360) + 360) % 360; const c = Math.abs(Math.cos(this.yaw * DEG)), s = Math.abs(Math.sin(this.yaw * DEG)); this.D3 = 2.86 * (this.H * c + this.W * s); }
  clampPan() { const lim = (this.k * Math.max(this.W, this.H)) * 0.6; this.px = Math.max(-lim, Math.min(lim, this.px)); this.py = Math.max(-lim, Math.min(lim, this.py)); }
  zoomAt(sx, sy, f) { const before = this.toWorld(sx, sy); this.zoom = Math.max(0.8, Math.min(5, this.zoom * f)); const after = this.toScreen(before); this.px += sx - after.x; this.py += sy - after.y; this.clampPan(); }
}

let boardPattern = null;
let redrawCb = null; export const setRedraw = (f) => { redrawCb = f; };
const TEX = {}; const texOf = (k) => { if (!TEX[k]) { const im = new Image(); im.onload = () => { im.ok = true; redrawCb && redrawCb(); }; im.src = `assets/terrain/${k}.${(k === 'forest' || k === 'hill' || k === 'villa' || k === 'mat') ? 'jpg' : 'png'}`; TEX[k] = im; } return TEX[k]; };
function makeBoardTexture(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#7b8a52'; g.fillRect(0, 0, 256, 256);
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256; const t = r(); g.fillStyle = t < 0.5 ? 'rgba(60,80,30,0.10)' : t < 0.8 ? 'rgba(190,190,110,0.08)' : 'rgba(90,70,30,0.06)'; g.fillRect(x, y, 1 + r() * 3, 1 + r() * 3); }
  return ctx.createPattern(c, 'repeat');
}

export function drawBoard(v, s, ui) {
  const ctx = v.ctx; const dpr = v.dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.w, v.h);
  // fondo
  const bg = ctx.createLinearGradient(0, 0, 0, v.h); bg.addColorStop(0, '#1b1712'); bg.addColorStop(1, '#0f0d0a'); ctx.fillStyle = bg; ctx.fillRect(0, 0, v.w, v.h);
  const tl = v.toScreen({ x: 0, y: 0 }), br = v.toScreen({ x: s.W, y: s.H }); const x0 = Math.min(tl.x, br.x), y0 = Math.min(tl.y, br.y), ww = Math.abs(br.x - tl.x), hh = Math.abs(br.y - tl.y);
  if (!boardPattern) boardPattern = makeBoardTexture(ctx);
  ctx.save(); const mat = texOf('mat'); if (mat.ok) { ctx.save(); ctx.translate(x0 + ww / 2, y0 + hh / 2); if (v.flip) ctx.rotate(Math.PI); ctx.drawImage(mat, -ww / 2, -hh / 2, ww, hh); ctx.restore(); } else { ctx.fillStyle = boardPattern; ctx.fillRect(x0, y0, ww, hh); }
  const gr = ctx.createRadialGradient(x0 + ww / 2, y0 + hh / 2, hh * 0.1, x0 + ww / 2, y0 + hh / 2, hh * 0.8); gr.addColorStop(0, 'rgba(255,240,180,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); ctx.fillStyle = gr; ctx.fillRect(x0, y0, ww, hh);
  // zonas de despliegue
  for (let o = 0; o < s.players.length; o++) for (let zk = 0; zk < (s.cfg.zoneSet?.[o]?.length || 1); zk++) { const z = T.zoneOf(s, o, zk); const tm = s.side ? s.side[o] : (s.team ? s.team[o] : o); const a = v.toScreen({ x: z.x0 ?? 0, y: z.y0 }), b = v.toScreen({ x: z.x1 ?? s.W, y: z.y1 }); ctx.fillStyle = tm ? 'rgba(185,67,58,0.10)' : 'rgba(201,162,74,0.10)'; ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); if (ui.showZones) { ctx.setLineDash([6, 6]); ctx.strokeStyle = tm ? 'rgba(185,67,58,0.55)' : 'rgba(201,162,74,0.55)'; ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); ctx.setLineDash([]); } }
  // terreno
  for (const q of s.terrain || []) { if (q.t !== 'river' && q.t !== 'ford' && q.t !== 'bridge') continue; if (v.t3 && q.t === 'river') continue; if (q.t === 'bridge' && q.alive === false) continue; const a = v.toScreen({ x: q.x, y: q.y }), b = v.toScreen({ x: q.x + q.w, y: q.y + q.h }); const X = Math.min(a.x, b.x), Y = Math.min(a.y, b.y), Wd = Math.abs(b.x - a.x), Hd = Math.abs(b.y - a.y);
    if (q.t === 'river') { ctx.fillStyle = 'rgba(60,150,210,.85)'; ctx.fillRect(X, Y + Hd * 0.12, Wd, Hd * 0.76); const tx = texOf('river'); if (tx.ok) { const tw = Hd * 1.45 * (tx.width / tx.height); for (let x = X; x < X + Wd; x += tw * 0.9) { ctx.save(); ctx.beginPath(); ctx.rect(X, Y, Wd, Hd); ctx.clip(); ctx.drawImage(tx, x, Y - Hd * 0.2, tw, Hd * 1.4); ctx.restore(); } } }
    else { const tx = texOf(q.t); if (tx.ok) { ctx.drawImage(tx, X, Y - Hd * 0.15, Wd, Hd * 1.3); } else { ctx.fillStyle = q.t === 'ford' ? 'rgba(180,170,140,.7)' : 'rgba(120,80,40,.9)'; ctx.fillRect(X, Y, Wd, Hd); } } }
  for (const q of s.terrain || []) { if (q.t !== 'barricada' && q.t !== 'zanja' && q.t !== 'abrojos') continue; const a = v.toScreen({ x: q.x, y: q.y }), b = v.toScreen({ x: q.x + q.w, y: q.y + q.h }); const X = Math.min(a.x, b.x), Y = Math.min(a.y, b.y), Wd = Math.abs(b.x - a.x), Hd = Math.abs(b.y - a.y); const tx = texOf(q.t); if (tx.ok) ctx.drawImage(tx, X, Y - Hd * 0.35, Wd, Hd * 1.7); else { ctx.fillStyle = q.t === 'zanja' ? '#3a2a14' : q.t === 'abrojos' ? '#6f6f78' : '#7a5a2a'; ctx.fillRect(X, Y, Wd, Hd); } }
  for (const q of s.terrain || []) { if (q.t !== 'muralla') continue; const a = v.toScreen({ x: q.x, y: q.y }), b = v.toScreen({ x: q.x + q.w, y: q.y + q.h }); const X = Math.min(a.x, b.x), Y = Math.min(a.y, b.y), Wd = Math.abs(b.x - a.x), Hd = Math.abs(b.y - a.y), gw = Wd * 0.1, gx = X + Wd * (q.gate / q.w) - gw / 2; ctx.fillStyle = '#8b7355'; ctx.fillRect(X, Y, gx - X, Hd); ctx.fillRect(gx + gw, Y, X + Wd - gx - gw, Hd); ctx.fillStyle = '#3a2a14'; ctx.fillRect(gx, Y, gw, Hd); }
  for (const q of s.terrain || []) { if (q.t === 'villa' && q.alive === false) continue; if (q.t === 'muralla' || q.t === 'river' || q.t === 'ford' || q.t === 'bridge' || q.t === 'barricada' || q.t === 'zanja' || q.t === 'abrojos') continue; if (v.t3 && q.t !== 'lake') continue; const a = v.toScreen({ x: q.x, y: q.y }), b = v.toScreen({ x: q.x + q.w, y: q.y + q.h }); const X = Math.min(a.x, b.x), Y = Math.min(a.y, b.y), Wd = Math.abs(b.x - a.x), Hd = Math.abs(b.y - a.y);
    ctx.save(); const rr = Math.min(Wd, Hd) * 0.25; ctx.beginPath(); ctx.roundRect(X, Y, Wd, Hd, rr);
    if (!v.t3) ctx.fillStyle = q.t === 'forest' ? 'rgba(46,92,48,.55)' : q.t === 'mountain' ? 'rgba(110,105,100,.85)' : q.t === 'villa' ? 'rgba(150,110,70,.6)' : q.t === 'hill' ? 'rgba(160,125,70,.45)' : 'rgba(40,90,150,.65)'; if (!v.t3) { ctx.fill(); ctx.strokeStyle = q.t === 'forest' ? '#2f6b34' : q.t === 'hill' ? '#b08a4a' : '#3f86c8'; ctx.lineWidth = 2; ctx.stroke(); } ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.strokeStyle = 'rgba(255,255,255,.18)'; const k = v.k; const tx = texOf(q.t);
    if (tx.ok) { ctx.globalAlpha = v.t3 ? 1 : 0.92; ctx.drawImage(tx, X, Y, Wd, Hd); ctx.globalAlpha = 1; ctx.restore(); if (!v.t3) { ctx.save(); ctx.beginPath(); ctx.roundRect(X, Y, Wd, Hd, rr); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } continue; }
    if (q.t === 'forest') { for (let i = 0.4; i < q.w; i += 0.8) for (let j = 0.4; j < q.h; j += 0.8) { const p = v.toScreen({ x: q.x + i + (j % 1.6 < .8 ? 0 : .4), y: q.y + j }); ctx.beginPath(); ctx.arc(p.x, p.y, k * 0.22, 0, 7); ctx.fillStyle = 'rgba(20,70,25,.6)'; ctx.fill(); } }
    else if (q.t === 'hill') { for (let f = 0.25; f < 1; f += 0.25) { ctx.beginPath(); ctx.roundRect(X + Wd * (1 - f) / 2, Y + Hd * (1 - f) / 2, Wd * f, Hd * f, rr * f); ctx.stroke(); } }
    else { ctx.lineWidth = 1.5; for (let j = 0.5; j < q.h; j += 0.6) { const p = v.toScreen({ x: q.x, y: q.y + j }); ctx.beginPath(); for (let i = 0; i <= Wd; i += 8) ctx.lineTo(X + i, p.y + Math.sin(i / 10) * 3); ctx.stroke(); } }
    ctx.restore(); }
  // fortaleza
  for (const rm of s.rams || []) { const p = v.toScreen({ x: rm.x, y: rm.y }); const rt = texOf('ram'); if (rt.ok) { const rw = v.k * 0.55, rh = rw * rt.height / rt.width; ctx.save(); ctx.translate(p.x, p.y); if (!v.flip) ctx.rotate(Math.PI); ctx.drawImage(rt, -rw / 2, -rh / 2, rw, rh); ctx.restore(); } else { ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🐏', p.x, p.y); } }
  for (const q of s.fort || []) { const a = v.toScreen({ x: q.x, y: q.y }), b = v.toScreen({ x: q.x + q.w, y: q.y + q.h }); const X = Math.min(a.x, b.x), Y = Math.min(a.y, b.y), Wd = Math.abs(b.x - a.x), Hd = Math.abs(b.y - a.y); ctx.save();
    if (!q.alive) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#4a3a28'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(X + Wd * (i + 0.5) / 5, Y + Hd / 2 + ((i * 7) % 3 - 1) * Hd * 0.15, Math.max(2, Hd * 0.22), 0, 7); ctx.fill(); } ctx.restore(); continue; }
    const key = q.t === 'siege' ? 'siege' : (q.t === 'tower' ? 'tower_' : 'wall_') + q.mat; const tx = texOf(key);
    if (q.t === 'gate') { ctx.fillStyle = '#5b3a1a'; ctx.fillRect(X, Y, Wd, Hd); ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2; ctx.strokeRect(X, Y, Wd, Hd); ctx.strokeStyle = '#8a5a2a'; ctx.beginPath(); for (let i = 1; i < 6; i++) { ctx.moveTo(X + Wd * i / 6, Y); ctx.lineTo(X + Wd * i / 6, Y + Hd); } ctx.stroke(); }
    else if (tx.ok) { if (q.t === 'tower' || q.t === 'siege') ctx.drawImage(tx, X, Y, Wd, Hd); else { const ih = Wd * (tx.height / tx.width); ctx.drawImage(tx, X, Y + Hd / 2 - ih * 0.27, Wd, ih); } }
    else { ctx.fillStyle = q.mat === 'piedra' ? '#8a8478' : '#8a6a3a'; ctx.fillRect(X, Y, Wd, Hd); }
    if (q.fire || q.fireNew) { ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔥', X + Wd / 2, Y - 2); }
    if (q.dmg > 0) { ctx.fillStyle = 'rgba(200,40,30,.85)'; ctx.fillRect(X, Y + Hd + 2, Wd * Math.min(1, q.dmg / q.res), 3); }
    ctx.restore(); }
  // cuadrícula de UD tenue
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x <= s.W; x++) { const a = v.toScreen({ x, y: 0 }), b = v.toScreen({ x, y: s.H }); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  for (let y = 0; y <= s.H; y++) { const a = v.toScreen({ x: 0, y }), b = v.toScreen({ x: s.W, y }); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3a2e1a'; ctx.strokeRect(x0, y0, ww, hh); ctx.restore();
}


export function drawUnit(v, s, D, u, o = {}) {
  const ctx = v.ctx; const k = v.k; const c = C(D, u); const col = COLORS[u.owner];
  const pose = o.pose || u; const alpha = o.alpha ?? 1;
  ctx.save(); ctx.globalAlpha = alpha;
  const sc = v.toScreen(pose); ctx.translate(sc.x, sc.y); ctx.rotate(pose.a + Math.PI / 2 + (v.flip ? Math.PI : 0));
  const w = Core.makeUnit ? G.UNIT_W * k : 0, d = G.UNIT_D * k; const rw = w, rd = d;
  const rr = Math.max(2, k * 0.07);
  // sombra
  if (!o.ghost) { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = k * 0.25; ctx.shadowOffsetY = k * 0.06; }
  ctx.beginPath(); ctx.roundRect(-rw / 2, -rd / 2, rw, rd, rr); ctx.fillStyle = '#2a2218'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip();
  if (o.hidden) { ctx.fillStyle = col.dark; ctx.fillRect(-rw / 2, -rd / 2, rw, rd); ctx.fillStyle = col.main; ctx.font = `bold ${Math.max(8, k * 0.55)}px Georgia,serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 0); }
  else { const img = unitImg(u.card, o.onload); if (img) { ctx.drawImage(img, -rw / 2, -rd / 2, rw, rd * 0.78); } else { ctx.fillStyle = col.dark; ctx.fillRect(-rw / 2, -rd / 2, rw, rd * 0.78); }
    // franja inferior de nombre
    const bh = rd * 0.22; ctx.fillStyle = 'rgba(20,15,10,0.92)'; ctx.fillRect(-rw / 2, rd / 2 - bh, rw, bh);
    if (k > 22) { ctx.save(); const up = Math.cos(pose.a + Math.PI / 2 + (v.flip ? Math.PI : 0)) < -0.01; ctx.translate(0, rd / 2 - bh / 2); if (up) ctx.rotate(Math.PI); ctx.fillStyle = col.light; ctx.font = `600 ${Math.max(7, k * 0.17)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.name, 0, 0, rw * 0.95); ctx.restore(); }
  }
  ctx.restore();
  // estados
  if (u.st === 'broken') { ctx.fillStyle = 'rgba(160,80,20,0.40)'; ctx.beginPath(); ctx.roundRect(-rw / 2, -rd / 2, rw, rd, rr); ctx.fill(); }
  if (u.st === 'flee') { ctx.fillStyle = 'rgba(40,40,40,0.55)'; ctx.beginPath(); ctx.roundRect(-rw / 2, -rd / 2, rw, rd, rr); ctx.fill(); }
  // borde: frente destacado
  ctx.lineWidth = Math.max(1.5, k * 0.06); ctx.strokeStyle = col.main; ctx.beginPath(); ctx.roundRect(-rw / 2, -rd / 2, rw, rd, rr); ctx.stroke();
  ctx.lineWidth = Math.max(2.5, k * 0.12); ctx.strokeStyle = col.light; ctx.beginPath(); ctx.moveTo(-rw / 2 + rr, -rd / 2); ctx.lineTo(rw / 2 - rr, -rd / 2); ctx.stroke();
  // secciones frontales ampliadas
  if (!o.ghost) for (const side of ['l', 'r']) if (u.ext[side]) { const sx = (side === 'l' ? -1 : 1) * (rw / 2 + G.SEC_W * k / 2); const sh = G.SEC_S * k; ctx.fillStyle = col.dark; ctx.strokeStyle = col.light; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(sx - G.SEC_W * k / 2, -rd / 2, G.SEC_W * k, sh, 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  // símbolos (sin rotar)
  if (o.ghost) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sc.x, sc.y);
  const fs = Math.max(8, k * 0.3);
  // heridas (pips)
  const life = c.life; const px = Math.max(2, k * 0.085); const total = Math.min(life, 12);
  const cx0 = -(total * (px * 2.4)) / 2 + px; const cy0 = k * 0.0;
  if (k > 18) { for (let i = 0; i < total; i++) { ctx.beginPath(); ctx.arc(cx0 + i * px * 2.4, -G.UNIT_D * k / 2 + px * 2.2 + (v.flip ? 0 : 0), px, 0, 7); ctx.fillStyle = i < u.wounds ? '#e03a2c' : 'rgba(255,255,255,0.78)'; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke(); } }
  const badge = (txt, dx, dy, bg, fg = '#fff') => { const r = Math.max(5, k * 0.22); ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = fg; ctx.font = `bold ${Math.max(7, k * 0.26)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, dx, dy + 0.5); };
  const bw = G.UNIT_W * k / 2;
  let bi = 0; const place = () => ({ x: -bw + k * 0.3 + (bi++) * k * 0.46, y: G.UNIT_D * k / 2 - k * 0.1 - k * 0.1 });
  if (u.gen && !o.hidden) { const p = place(); badge('★', p.x, p.y - k * 0.1, '#c79a1e', '#2a1c00'); }
  if (u.st === 'broken') { const p = place(); badge('!', p.x, p.y - k * 0.1, '#d6791c'); }
  if (u.st === 'flee') { const p = place(); badge('»', p.x, p.y - k * 0.1, '#555'); }
  if (u.forced) { const p = place(); badge('×2', p.x, p.y - k * 0.1, '#7a2fa0'); }
  if (u.form) { const p = place(); badge({ muro: 'M', falange: 'F', cuadro: 'C', punta: 'P', romb: 'R' }[u.form] || '·', p.x, p.y - k * 0.1, '#2d5fa8'); }
  if (u.brav) { const p = place(); badge('B', p.x, p.y - k * 0.1, '#2d5fa8'); }
  if (u.hero) { const p = place(); badge('H', p.x, p.y - k * 0.1, '#2a8f4c'); }
  if (u.ram) { const p = place(); badge('🐏', p.x, p.y - k * 0.1, '#6a3a1a'); }
  if (u.garr) { const p = place(); badge('🏰', p.x, p.y - k * 0.1, '#3a4a6a'); }
  if (u.climb) { const p = place(); badge('⇧' + u.climb.lvl, p.x, p.y - k * 0.1, '#b36a1a'); }
  if (u.noOff) { const p = place(); badge('∅', p.x, p.y - k * 0.1, '#8a2a2a'); }
  if (u.vet) { const p = place(); badge(u.vet > 1 ? 'É' : 'V', p.x, p.y - k * 0.1, '#6a6a1a'); }
  if (u.act && u.owner === s.active && ['movement', 'shooting', 'skirmish', 'activation', 'combat'].includes(s.phase)) { ctx.beginPath(); ctx.arc(bw - k * 0.18, -G.UNIT_D * k / 2 + k * 0.22, Math.max(3, k * 0.13), 0, 7); ctx.fillStyle = '#3dd16f'; ctx.fill(); ctx.strokeStyle = '#06310f'; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
}

export function drawSelection(v, u, color = '#fff', extra = 0.1) {
  const ctx = v.ctx; ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.shadowColor = color; ctx.shadowBlur = 12;
  for (const r of G.footprint(u)) { const c = G.corners({ ...r, w: (r.w ?? G.UNIT_W) + extra, d: (r.d ?? G.UNIT_D) + extra }).map(p => v.toScreen(p)); ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y); ctx.closePath(); ctx.stroke(); }
  ctx.restore();
}
export function drawGhost(v, D, u, pose, color, fillA = 0.28, label) {
  const ctx = v.ctx; ctx.save(); const t = { ...u, x: pose.x, y: pose.y, a: pose.a };
  for (const r of G.footprint(t)) { const c = G.corners(r).map(p => v.toScreen(p)); ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y); ctx.closePath(); ctx.fillStyle = color + Math.round(fillA * 255).toString(16).padStart(2, '0'); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke(); }
  // flecha de frente
  const f = G.fwd(pose.a); const a = v.toScreen({ x: pose.x + f.x * 0.2, y: pose.y + f.y * 0.2 }), b = v.toScreen({ x: pose.x + f.x * 0.9, y: pose.y + f.y * 0.9 });
  ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  const ang = Math.atan2(b.y - a.y, b.x - a.x); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 9 * Math.cos(ang - 0.5), b.y - 9 * Math.sin(ang - 0.5)); ctx.lineTo(b.x - 9 * Math.cos(ang + 0.5), b.y - 9 * Math.sin(ang + 0.5)); ctx.closePath(); ctx.fill();
  if (label) { const p = v.toScreen(pose); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.strokeText(label, p.x, p.y + 4); ctx.fillText(label, p.x, p.y + 4); }
  ctx.restore();
}
export function arrow(v, a, b, color, width = 3, dash = null, head = 10) {
  const ctx = v.ctx; const p = v.toScreen(a), q = v.toScreen(b); ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]);
  const ang = Math.atan2(q.y - p.y, q.x - p.x); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - head * Math.cos(ang - 0.45), q.y - head * Math.sin(ang - 0.45)); ctx.lineTo(q.x - head * Math.cos(ang + 0.45), q.y - head * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill(); ctx.restore();
}
export function icon(v, p, txt, bg, fg = '#fff', r = 11) { const ctx = v.ctx; const q = v.toScreen(p); ctx.save(); ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.fillStyle = fg; ctx.font = `bold ${r + 1}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, q.x, q.y + 1); ctx.restore(); }

// Marcas del turno anterior del rival (estilo Imperial Struggle: acciones sombreadas)
export function drawLastTurn(v, s, D, who, alpha = 0.9, mine = null) {
  const all = s.prevMarksBy && Object.keys(s.prevMarksBy).length ? Object.values(s.prevMarksBy) : (s.prevMarks ? [s.prevMarks] : []);
  for (const m of all) { if (!m || m.player === who || (mine && mine.includes(m.player))) continue; drawMarks(v, s, D, m); }
}
function drawMarks(v, s, D, m) {
  const col = COLORS[m.player % COLORS.length].main;
  for (const [id, mv] of Object.entries(m.moves || {})) { const u = U(s, id); if (!u) continue; if (mv.kind === 'flee') { arrow(v, mv.from, mv.to, '#bbbbbb', 3, [6, 5]); continue; }
    if (G.dist(mv.from, mv.to) > 0.2) arrow(v, mv.from, mv.to, col + 'cc', 3, [8, 6]); if (u.st !== 'dead') drawGhost(v, D, u, mv.from, col, 0.12); }
  for (const sh of (m.shots || [])) { const a = U(s, sh.atk), d = U(s, sh.def); if (!a || !d) continue; arrow(v, G.frontCenter(a), G.nearestPointOnRect(G.frontCenter(a), d), '#ff8f2a', 2.5, [3, 5], 8); icon(v, d, '➶', '#c25a00'); }
  for (const f of (m.fights || [])) { const a = U(s, f.atk), d = U(s, f.def); if (!a || !d) continue; icon(v, { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }, '⚔', '#8a1d1d', '#fff', 12); }
  for (const k of (m.kills || [])) icon(v, k, '✖', '#222', '#ff5a4a', 10);
}

// Resaltado en vivo de lo que hace el rival en su turno: halo de unidades, origen, trayectoria y etiqueta de la acción
export function drawLiveTurn(v, s, D, flash, now) {
  const who = s.active; const col = COLORS[who % COLORS.length].light; const multi = s.players.length > 2; const pn = multi ? (s.players[who].name || 'IA') + ': ' : ''; const ring = (u, c, a, ex) => { v.ctx.save(); v.ctx.globalAlpha = a; drawSelection(v, u, c, ex); v.ctx.restore(); };
  const touched = new Set();
  for (const [id, mv] of Object.entries(s.lastMoves || {})) { const u = U(s, id); if (!u || u.owner !== who && !(s.team && s.team[u.owner] === s.team[who])) continue; touched.add(id);
    if (G.dist(mv.from, mv.to) > 0.2) { arrow(v, mv.from, mv.to, col, 4, null, 12); if (u.st !== 'dead') drawGhost(v, D, u, mv.from, col, 0.14); icon(v, mv.from, '●', COLORS[who % COLORS.length].dark, col, 6); } }
  for (const sh of (s.markers?.shots || [])) { const a = U(s, sh.atk), d = U(s, sh.def); if (!a || !d) continue; touched.add(a.id); touched.add(d.id); arrow(v, G.frontCenter(a), G.nearestPointOnRect(G.frontCenter(a), d), '#ff8f2a', 3, null, 10); icon(v, d, '➶', '#c25a00'); }
  for (const f of (s.markers?.fights || [])) { const a = U(s, f.atk), d = U(s, f.def); if (!a || !d) continue; touched.add(a.id); touched.add(d.id); icon(v, { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }, '⚔', '#8a1d1d', '#fff', 12); }
  for (const id of touched) { const u = U(s, id); if (u && u.st !== 'dead') ring(u, col, 0.55, 0.12); }
  let live = false;
  for (const [id, f] of Object.entries(flash)) { const u = U(s, id); const t = (now - f.t0) / 2600; if (!u || t >= 1) { delete flash[id]; continue; } live = true;
    const pulse = 0.5 + 0.5 * Math.sin(now / 120); ring(u, f.bad ? '#ff5a4a' : '#fff6c8', 0.5 + 0.5 * pulse * (1 - t), 0.2 + 0.25 * pulse);
    const q = v.toScreen({ x: u.x, y: u.y }); const ctx = v.ctx; ctx.save(); ctx.globalAlpha = Math.min(1, (1 - t) * 2); ctx.font = 'bold 12px system-ui'; const lab = (multi ? (s.players[u.owner].name || 'IA') + ': ' : '') + f.label; const w = ctx.measureText(lab).width + 12; const bx = q.x - w / 2, by = q.y - 46;
    ctx.fillStyle = 'rgba(20,16,10,.9)'; ctx.strokeStyle = COLORS[u.owner % COLORS.length].light; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(bx, by, w, 20, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = COLORS[u.owner % COLORS.length].light; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, q.x, by + 10); ctx.restore(); }
  return live;
}

export function drawLinks(v, s, D) {
  for (const l of s.links) { const a = U(s, l.a), b = U(s, l.b); if (!a || !b) continue; const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const ctx = v.ctx; const p = v.toScreen(mid); ctx.save(); ctx.font = `${Math.max(12, v.k * 0.7)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText('⚔', p.x, p.y); ctx.restore(); }
}

// =====================  VISTA 3D  =====================
// El mapa 2D completo (tablero, terreno, rastros, selección…) se dibuja en un lienzo plano y se proyecta como suelo;
// encima se levantan las unidades (fichas verticales), el bosque, las murallas y las torres.
export function flatFor(v) {
  const f = v._flat || (v._flat = new View(document.createElement('canvas'))); const k0 = 64, m = 1.4; const w = Math.round((v.W + 2 * m) * k0), h = Math.round((v.H + 2 * m) * k0);
  if (f.c.width !== w || f.c.height !== h) { f.c.width = w; f.c.height = h; }
  f.dpr = 1; f.w = w; f.h = h; f.W = v.W; f.H = v.H; f.base = k0; f.zoom = 1; f.px = 0; f.py = 0; f.flip = v.flip; f.mode3d = false; f.t3 = false; f.m = m; return f;
}
function tri(ctx, dpr, tex, t0, t1, t2, s0, s1, s2) {
  const det = (t1.x - t0.x) * (t2.y - t0.y) - (t2.x - t0.x) * (t1.y - t0.y); if (Math.abs(det) < 1e-9) return;
  const a = ((s1.x - s0.x) * (t2.y - t0.y) - (s2.x - s0.x) * (t1.y - t0.y)) / det, c = ((s2.x - s0.x) * (t1.x - t0.x) - (s1.x - s0.x) * (t2.x - t0.x)) / det;
  const b = ((s1.y - s0.y) * (t2.y - t0.y) - (s2.y - s0.y) * (t1.y - t0.y)) / det, d = ((s2.y - s0.y) * (t1.x - t0.x) - (s1.y - s0.y) * (t2.x - t0.x)) / det;
  const e = s0.x - a * t0.x - c * t0.y, f = s0.y - b * t0.x - d * t0.y;
  const cx = (s0.x + s1.x + s2.x) / 3, cy = (s0.y + s1.y + s2.y) / 3; const grow = (p) => { const dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1; return { x: p.x + dx / l * 0.7, y: p.y + dy / l * 0.7 }; };
  const g0 = grow(s0), g1 = grow(s1), g2 = grow(s2);
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y); ctx.closePath(); ctx.clip();
  ctx.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, e * dpr, f * dpr);
  const x0 = Math.max(0, Math.floor(Math.min(t0.x, t1.x, t2.x) - 1)), y0 = Math.max(0, Math.floor(Math.min(t0.y, t1.y, t2.y) - 1)), x1 = Math.min(tex.width, Math.ceil(Math.max(t0.x, t1.x, t2.x) + 1)), y1 = Math.min(tex.height, Math.ceil(Math.max(t0.y, t1.y, t2.y) + 1));
  if (x1 > x0 && y1 > y0) ctx.drawImage(tex, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}
function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function poly(ctx, pts, fill, stroke, lw = 1) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } }

function obox(v, ctx, c4, z0, z1, top, side, opt = {}) { // prisma sobre 4 esquinas del mundo
  const lo = c4.map(p => v.proj(p, z0)), hi = c4.map(p => v.proj(p, z1)); const cx = c4.reduce((a, p) => a + p.x, 0) / 4, cy = c4.reduce((a, p) => a + p.y, 0) / 4;
  const faces = [0, 1, 2, 3].map(i => ({ i, d: (lo[i].d + lo[(i + 1) % 4].d) / 2 })).sort((a, b) => a.d - b.d);
  for (const f of faces) { const i = f.i, j = (i + 1) % 4; const a = c4[i], b = c4[j]; let nx = b.y - a.y, ny = -(b.x - a.x); if (nx * ((a.x + b.x) / 2 - cx) + ny * ((a.y + b.y) / 2 - cy) < 0) { nx = -nx; ny = -ny; } const nl = Math.hypot(nx, ny) || 1; const sh = Math.max(0, Math.min(0.4, 0.2 - (nx * -0.5 + ny * -0.7) / nl * 0.2));
    poly(ctx, [lo[i], lo[j], hi[j], hi[i]], side, 'rgba(0,0,0,.35)', 0.8); poly(ctx, [lo[i], lo[j], hi[j], hi[i]], 'rgba(0,0,0,' + sh + ')');
    if (opt.courses) { ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 0.8; for (let k = 1; k < opt.courses; k++) { const fz = k / opt.courses; ctx.beginPath(); ctx.moveTo(lo[i].x + (hi[i].x - lo[i].x) * fz, lo[i].y + (hi[i].y - lo[i].y) * fz); ctx.lineTo(lo[j].x + (hi[j].x - lo[j].x) * fz, lo[j].y + (hi[j].y - lo[j].y) * fz); ctx.stroke(); } } }
  poly(ctx, hi, top, 'rgba(0,0,0,.4)', 0.8); return hi;
}
function bridge(v, ctx, q) { const lng = q.w >= q.h; const c = [{ x: q.x, y: q.y }, { x: q.x + q.w, y: q.y }, { x: q.x + q.w, y: q.y + q.h }, { x: q.x, y: q.y + q.h }]; obox(v, ctx, c, 0, 0.14, '#a07c4a', '#6b4d2a', { courses: 2 });
  const rail = (x, y, w, h) => obox(v, ctx, [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], 0.14, 0.34, '#8a6a3a', '#5a3f22'); const t = 0.1; if (lng) { rail(q.x, q.y, q.w, t); rail(q.x, q.y + q.h - t, q.w, t); } else { rail(q.x, q.y, t, q.h); rail(q.x + q.w - t, q.y, t, q.h); } }
function ram(v, ctx, p, a, z0) { const f = { x: Math.cos(a), y: Math.sin(a) }, r = { x: -f.y, y: f.x }; const L = 0.55, Wd = 0.17; const c = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([l, w]) => ({ x: p.x + f.x * l + r.x * w, y: p.y + f.y * l + r.y * w })); obox(v, ctx, c, z0 + 0.12, z0 + 0.3, '#8a6a3a', '#5a3f22'); const hc = [[L, -Wd * 1.2], [L + 0.18, -Wd * 1.2], [L + 0.18, Wd * 1.2], [L, Wd * 1.2]].map(([l, w]) => ({ x: p.x + f.x * l + r.x * w, y: p.y + f.y * l + r.y * w })); obox(v, ctx, hc, z0 + 0.1, z0 + 0.34, '#9aa0aa', '#6a707a');
  for (const l of [-0.35, 0.35]) { const b = v.proj({ x: p.x + f.x * l, y: p.y + f.y * l }, z0 + 0.1); ctx.fillStyle = '#3a2a16'; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.s * 0.1, b.s * 0.12, 0, 0, 7); ctx.fill(); } }
const ELEV = (s, x, y) => { let z = 0; for (const q of s.terrain || []) { if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { if (q.t === 'hill') z = Math.max(z, 0.38); else if (q.t === 'bridge' && q.alive !== false) z = Math.max(z, 0.14); } } return z; };

// ---------- Estilo «mesa de Tabletop Simulator»: suelo de hierba, mesa de madera, relieve texturizado con el tapete ----------
let _grass = null;
export function compose3D(v, flat, s, D, stands, opt = {}) { // perspectiva: el mapa 2D original proyectado como suelo + fichas con su arte original
  const ctx = v.ctx, dpr = v.dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.w, v.h);
  const bg = ctx.createLinearGradient(0, 0, 0, v.h); bg.addColorStop(0, '#2a2218'); bg.addColorStop(1, '#14110c'); ctx.fillStyle = bg; ctx.fillRect(0, 0, v.w, v.h);
  const x1 = s.W, y1 = s.H, NX = opt.fast ? 4 : 8, NY = opt.fast ? 16 : 36; const vert = [];
  for (let j = 0; j <= NY; j++) { const row = []; for (let i = 0; i <= NX; i++) { const wp = { x: x1 * i / NX, y: y1 * j / NY }; row.push({ s: v.proj(wp), t: flat.toScreen(wp) }); } vert.push(row); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = vert[j][i], b = vert[j][i + 1], c = vert[j + 1][i], d = vert[j + 1][i + 1]; tri(ctx, dpr, flat.c, a.t, b.t, c.t, a.s, b.s, c.s); tri(ctx, dpr, flat.c, b.t, d.t, c.t, b.s, d.s, c.s); }
  v._stand = []; const items = stands.map(st => ({ d: v.ground(st.pose).y, f: () => tile(v, ctx, s, D, st, opt) }));
  items.sort((a, b) => a.d - b.d); for (const it of items) it.f();
}

const rrPts = (q, inset, rad, n = 4) => { const x0 = q.x + inset, y0 = q.y + inset, x1 = q.x + q.w - inset, y1 = q.y + q.h - inset; const r = Math.max(0.05, Math.min(rad, (x1 - x0) / 2, (y1 - y0) / 2)); const out = []; const cs = [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]; for (const [cx, cy, a0] of cs) for (let k = 0; k <= n; k++) { const a = a0 + (Math.PI / 2) * k / n; out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } return out; };
function lake(v, ctx, q) {
  const shore = rrPts(q, -0.1, 0.9, 5).map(p => v.proj(p, 0.012)); poly(ctx, shore, 'rgba(204,184,132,.85)');
  const w = rrPts(q, 0.06, 0.85, 5).map(p => v.proj(p, 0.02)); const y0 = Math.min(...w.map(p => p.y)), y1 = Math.max(...w.map(p => p.y)); const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#4b9bd0'); g.addColorStop(0.5, '#2a6fa8'); g.addColorStop(1, '#1c4f86'); poly(ctx, w, g, 'rgba(15,45,80,.7)', 1);
  poly(ctx, rrPts(q, 0.5, 0.7, 5).map(p => v.proj(p, 0.025)), 'rgba(8,30,70,.28)');
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; const n = Math.max(2, Math.round(q.h / 0.7)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x0 = q.x + q.w * (0.2 + 0.25 * hash(i, q.x)), x1 = x0 + q.w * 0.3; const a = v.proj({ x: x0, y: q.y + q.h * f }, 0.03), b = v.proj({ x: x1, y: q.y + q.h * f }, 0.03); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, a.y - 2.5, b.x, b.y); ctx.stroke(); }
  const gl = ctx.createLinearGradient(0, y0, 0, y0 + (y1 - y0) * 0.5); gl.addColorStop(0, 'rgba(255,200,150,.30)'); gl.addColorStop(1, 'rgba(255,200,150,0)'); poly(ctx, w, gl);
}

export function standAt(v, sx, sy) { const l = v._stand || []; for (let i = l.length - 1; i >= 0; i--) { const r = l[i]; if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) return r; } return null; }

// Ficha plana con grosor, como las fichas (Custom_Tile) del mod de Tabletop Simulator
const TH = 0.13; let spriteView = null;
function tileSprite(s, D, st) {
  const k0 = 60, m = 0.7, sw = Math.round((G.UNIT_W + 2 * m) * k0), sh = Math.round((G.UNIT_D + 2 * m) * k0);
  if (!spriteView) spriteView = new View(document.createElement('canvas')); const sv = spriteView; if (sv.c.width !== sw || sv.c.height !== sh) { sv.c.width = sw; sv.c.height = sh; }
  sv.dpr = 1; sv.w = sw; sv.h = sh; sv.W = 0; sv.H = 0; sv.base = k0; sv.zoom = 1; sv.px = 0; sv.py = 0; sv.flip = false; sv.mode3d = false; sv.ctx.setTransform(1, 0, 0, 1, 0, 0); sv.ctx.clearRect(0, 0, sw, sh);
  drawUnit(sv, s, D, st.u, { pose: { x: 0, y: 0, a: -Math.PI / 2 }, hidden: st.hid, onload: st.onload }); return { c: sv.c, sw, sh, k0 };
}
function tile(v, ctx, s, D, st, opt) {
  const u = st.u, pose = st.pose, col = COLORS[u.owner]; const fx = Math.cos(pose.a), fy = Math.sin(pose.a), rx = -fy, ry = fx;
  const W = G.UNIT_W, Dp = G.UNIT_D; const wp = (lx, ly) => ({ x: pose.x + rx * lx + fx * ly, y: pose.y + ry * lx + fy * ly });
  const c4 = [[-W / 2, Dp / 2], [W / 2, Dp / 2], [W / 2, -Dp / 2], [-W / 2, -Dp / 2]].map(([a, b]) => wp(a, b));
  const e0 = ELEV(s, pose.x, pose.y); const hl = st.hl ? 0.22 : 0; const z0 = e0 + hl, z = z0 + TH; // (hl: ficha levantada; e0: ladera o puente)
  // sombra proyectada (luz desde arriba a la izquierda)
  const sh = c4.map(p => v.proj({ x: p.x + 0.12 + z * 0.6, y: p.y + 0.16 + z * 0.8 }, e0)); poly(ctx, sh, 'rgba(0,0,0,.34)');
  // cantos
  const lo = c4.map(p => v.proj(p, z0)), hi = c4.map(p => v.proj(p, z)); const faces = [0, 1, 2, 3].map(i => ({ i, d: (lo[i].d + lo[(i + 1) % 4].d) / 2 })).sort((a, b) => a.d - b.d);
  for (const f of faces) { const i = f.i, j = (i + 1) % 4; poly(ctx, [lo[i], lo[j], hi[j], hi[i]], i === 0 ? col.main : '#cdb98e', 'rgba(0,0,0,.45)', 0.7); }
  // cara superior: el arte de la unidad proyectado sobre la ficha
  const sp = tileSprite(s, D, st); const N = 3; const V = [];
  for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= N; i++) { const lx = -(sp.sw / 2) / sp.k0 + (sp.sw / sp.k0) * i / N, ly = (sp.sh / 2) / sp.k0 - (sp.sh / sp.k0) * j / N; row.push({ s: v.proj(wp(lx, ly), z), t: { x: sp.sw * i / N, y: sp.sh * j / N } }); } V.push(row); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i], d = V[j + 1][i + 1]; tri(ctx, v.dpr, sp.c, a.t, b.t, c.t, a.s, b.s, c.s); tri(ctx, v.dpr, sp.c, b.t, d.t, c.t, b.s, d.s, c.s); }
  if (u.ram) ram(v, ctx, wp(0, Dp / 2 + 0.25), pose.a, z);
  const q = lo.concat(hi), xs = q.map(p => p.x), ys = q.map(p => p.y); const x0 = Math.min(...xs), y0 = Math.min(...ys);
  v._stand.push({ id: u.id, x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0, wx: pose.x, wy: pose.y });
}
