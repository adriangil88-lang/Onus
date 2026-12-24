// Accidentes del terreno (expansión "Terrenos y fortalezas"): bosque, colina, lago.
// s.terrain = [{t:'forest'|'hill'|'lake', x,y,w,h}] (rectángulos alineados, UD). Se genera simétrico y determinista por semilla.
import * as G from './geom.js';
export const TNAME = { forest: 'Bosque', hill: 'Colina', lake: 'Lago', villa: 'Villa', river: 'Río', barricada: 'Barricada', zanja: 'Zanja', ford: 'Vado', bridge: 'Puente' };
export function genTerrain(s, seed, level = 1, river = false, defenses = false) {
  let a = (seed ^ 0x9e3779b9) >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const W = s.W, H = s.H, out = [], types = ['forest', 'forest', 'hill', 'hill', 'lake', 'villa', 'mountain'];
  const n = Math.max(2, Math.round(W / 5)) * level;
  if (river) { const ry = H / 2 - 0.6; out.push({ t: 'river', x: 0, y: ry, w: W, h: 1.2 }); const fx = +(1 + r() * (W - 6)).toFixed(1); let bx = +(W - fx - 2.4).toFixed(1); if (Math.abs(bx - fx) < 3) bx = fx < W / 2 ? +(W - 3.5).toFixed(1) : 1; const stone = r() < 0.5; if (river >= 2) { const mk = (x) => { const st2 = r() < 0.5; return { t: 'bridge', id: 'bridge' + x, x, y: ry, w: 2.4, h: 1.2, mat: st2 ? 'piedra' : 'madera', dur: st2 ? 8 : 7, res: st2 ? 8 : 7, dmg: 0, alive: true }; }; const b1 = +(W * 0.2).toFixed(1), b2 = +(W * 0.8 - 2.4).toFixed(1); if (river === 3) out.push({ t: 'ford', x: 0, y: ry, w: b1, h: 1.2 }, { t: 'ford', x: +(b1 + 2.4).toFixed(1), y: ry, w: +(b2 - b1 - 2.4).toFixed(1), h: 1.2 }, { t: 'ford', x: +(b2 + 2.4).toFixed(1), y: ry, w: +(W - b2 - 2.4).toFixed(1), h: 1.2 }, mk(b1), mk(b2)); else out.push({ t: 'ford', x: +(W / 2 - 1.2).toFixed(1), y: ry, w: 2.4, h: 1.2 }, mk(b1), mk(b2)); } else out.push({ t: 'ford', x: fx, y: ry, w: 2.4, h: 1.2 }, { t: 'bridge', id: 'bridge', x: bx, y: ry, w: 2.4, h: 1.2, mat: stone ? 'piedra' : 'madera', dur: stone ? 8 : 7, res: stone ? 8 : 7, dmg: 0, alive: true }); }
  const clash0 = (p) => out.some(q => p.x < q.x + q.w + 0.5 && q.x < p.x + p.w + 0.5 && p.y < q.y + q.h + 0.5 && q.y < p.y + p.h + 0.5);
  const clash = clash0;
  if (defenses) for (let i = 0, tries = 0; i < 3 && tries < 60; tries++) { const k = r(); const t = k < 0.35 ? 'barricada' : k < 0.7 ? 'zanja' : 'abrojos'; const w = t === 'abrojos' ? 1.6 + r() * 0.8 : 2.6 + r() * 1.4; const p = { t, x: +(0.5 + r() * (W - w - 1)).toFixed(1), y: +(5.8 + r() * (H / 2 - 5.8 - 0.8)).toFixed(1), w: +w.toFixed(1), h: t === 'abrojos' ? 0.9 : 0.5 }; const m = { t, x: +(W - p.x - p.w).toFixed(1), y: +(H - p.y - p.h).toFixed(1), w: p.w, h: p.h }; if (clash(p) || clash(m) || (p.x < m.x + m.w + .5 && m.x < p.x + p.w + .5 && p.y < m.y + m.h + .5 && m.y < p.y + p.h + .5)) continue; out.push(p, m); i++; }
  for (let i = 0, tries = 0; i < n && tries < 80; tries++) {
    const t = types[Math.floor(r() * types.length)]; const w = t === 'lake' || t === 'mountain' ? 2.5 + r() * 1.5 : t === 'villa' ? 3 : 2.5 + r() * 2.5, h = t === 'lake' || t === 'mountain' ? 2 + r() : t === 'villa' ? 2.6 : 1.5 + r() * 1.5;
    const x = 0.5 + r() * (W - w - 1), y = 5.6 + r() * (H / 2 - 5.6 - h + 0.2); if (y + h > H / 2 - 0.1 && r() < 0.5) continue;
    const p = { t, x: +x.toFixed(1), y: +y.toFixed(1), w: +w.toFixed(1), h: +h.toFixed(1) }, m = { t, x: +(W - p.x - p.w).toFixed(1), y: +(H - p.y - p.h).toFixed(1), w: p.w, h: p.h };
    if (clash(p) || clash(m) || (p.x < m.x + m.w + .5 && m.x < p.x + p.w + .5 && p.y < m.y + m.h + .5 && m.y < p.y + p.h + .5)) continue;
    out.push(p, m); i++;
  }
  return out;
}
const EPS_T = 1e-6; // el redondeo del ángulo (1.571 vs π/2) y el ruido de coma flotante no deben decidir un empate de borde: un campo y su reflejo deben dar lo mismo
const inR = (q, p) => p.x >= q.x - EPS_T && p.x <= q.x + q.w + EPS_T && p.y >= q.y - EPS_T && p.y <= q.y + q.h + EPS_T; // borde incluido (terreno que se toca: bosque, colina…)
const inRx = (q, p) => p.x > q.x + EPS_T && p.x < q.x + q.w - EPS_T && p.y > q.y + EPS_T && p.y < q.y + q.h - EPS_T; // borde excluido (río y lago bloquean: rozar el borde no es estar dentro)
export function terrainAt(s, p) { if (!s.terrain) return null; for (const q of s.terrain) if (q.alive !== false && inR(q, p)) return q.t; return null; }
// Villa = estructura de madera con dos mitades (Dureza 7 / Resistencia 7 cada una): se convierten en dos piezas dañables e incendiables
export function splitVillas(s) {
  if (!s.terrain) return; const out = []; let n = 0;
  for (const q of s.terrain) {
    if (q.t !== 'villa' || q.half) { out.push(q); continue; }
    const h = (x, y, w, hh) => ({ t: 'villa', half: true, id: 'villa' + (++n), x: +x.toFixed(2), y: +y.toFixed(2), w: +w.toFixed(2), h: +hh.toFixed(2), mat: 'madera', dur: 7, res: 7, dmg: 0, alive: true, neutral: true });
    if (q.w >= q.h) out.push(h(q.x, q.y, q.w / 2, q.h), h(q.x + q.w / 2, q.y, q.w / 2, q.h)); else out.push(h(q.x, q.y, q.w, q.h / 2), h(q.x, q.y + q.h / 2, q.w, q.h / 2));
  }
  s.terrain = out;
}
// ¿el cuerpo de la unidad (muestreo 3x3) toca un terreno de ese tipo?
export function touches(s, pose, type) {
  if (!s.terrain) return false; const f = G.fwd(pose.a), r = G.right(pose.a);
  for (const q of s.terrain) { if ((type === 'lake' ? (q.t !== 'lake' && q.t !== 'mountain') : q.t !== type) || q.alive === false) continue;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const p = { x: pose.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: pose.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 }; if ((type === 'lake' ? inRx : inR)(q, p)) return true; }
    if (rectsOverlapExact(pose, q, f, r)) return true; } // intersección exacta: el vértice de un lago/bosque puede entrar en una carta girada sin que ninguno de los 9 puntos de muestreo caiga dentro
  return false;
}
// intersección exacta (SAT) entre la carta (pose) y el rectángulo del terreno; el roce de bordes no cuenta
function rectsOverlapExact(pose, q, f, r) {
  const hw = G.UNIT_W / 2, hd = G.UNIT_D / 2; const ex = Math.abs(f.x) * hd + Math.abs(r.x) * hw, ey = Math.abs(f.y) * hd + Math.abs(r.y) * hw; // semiextensión del AABB de la carta
  if (pose.x + ex <= q.x + 1e-4 || pose.x - ex >= q.x + q.w - 1e-4 || pose.y + ey <= q.y + 1e-4 || pose.y - ey >= q.y + q.h - 1e-4) return false;
  const cx = q.x + q.w / 2, cy = q.y + q.h / 2, dx = cx - pose.x, dy = cy - pose.y;
  for (const ax of [f, r]) { const ra = ax === f ? hd : hw; const rb = Math.abs(ax.x) * q.w / 2 + Math.abs(ax.y) * q.h / 2; if (Math.abs(dx * ax.x + dy * ax.y) >= ra + rb - 1e-4) return false; }
  return true;
}
// río: bloquea salvo en vados/puentes (todos los puntos de la huella dentro del río deben estar en un cruce)
export function riverBlocked(s, pose, ign) {
  if (ign?.ford) return false; // Anfibios: los ríos son vados
  if (!s.terrain || !s.terrain.some(q => q.t === 'river')) return false; const f = G.fwd(pose.a), r = G.right(pose.a);
  for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) { const p = { x: pose.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: pose.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 };
    if (s.terrain.some(q => q.t === 'river' && inRx(q, p)) && !s.terrain.some(q => (q.t === 'ford' || (q.t === 'bridge' && q.alive !== false)) && inR(q, p))) return true; }
  return false;
}
export const inForest = (s, u) => terrainAt(s, u) === 'forest';
export const onHill = (s, u) => terrainAt(s, u) === 'hill';
// Movimiento limitado (la mitad del movimiento = coste x2): atravesar zanjas, barricadas o puentes, o subir una colina (terrain p.5, p.9, p.21)
// ¿el barrido recto from->to (con giro interpolado) toca alguna defensa de los tipos dados en algún punto?
export function crossesDefense(s, from, to, kinds) {
  if (!s.terrain || !s.terrain.some(q => kinds.includes(q.t))) return false;
  const L = Math.hypot(to.x - from.x, to.y - from.y); const da = Math.abs(((to.a - from.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); const n = Math.max(2, Math.ceil(L / 0.1 + da / 0.15));
  let da0 = ((to.a - from.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  for (let i = 1; i < n; i++) { const t = i / n; const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, a: from.a + da0 * t }; if (kinds.some(k => touches(s, p, k))) return true; }
  return false;
}
export const villaCenter = (s, p) => !!s.terrain && s.terrain.some(q => q.t === 'villa' && q.alive !== false && inR(q, p));
export function moveFactor(s, from, to, ign) {
  if (!s.terrain) return 1; ign = ign || {};
  if (touches(s, from, 'barricada') || touches(s, to, 'barricada') || touches(s, from, 'zanja') || touches(s, to, 'zanja')) return 2;
  if (crossesDefense(s, from, to, ['barricada', 'zanja'])) return 2; // cruzarlas aunque sea parcialmente en cualquier punto del recorrido (defensas finas saltadas entre pose inicial y final)
  if (touches(s, from, 'bridge') || touches(s, to, 'bridge')) return 2;
  if (villaCenter(s, from) || villaCenter(s, to)) return 2; // villa: tanto para entrar como para salir se emplea movimiento limitado (terrenos p.11)
  if (!ign.hill && terrainAt(s, to) === 'hill' && terrainAt(s, from) !== 'hill') return 2; // Montañeses: sin penalización en terreno inclinado
  return 1;
}

// Terreno difícil (bosques, vados, villas, abrojos): solo cuesta el doble la parte del movimiento en que la unidad está dentro (terrain p.5: «aunque sean parciales»)
export const DIFFICULT = ['forest', 'ford', 'villa', 'abrojos'];
export function isDifficultAt(s, pose, ign) { ign = ign || {}; return DIFFICULT.some(k => !(k === 'forest' && ign.forest) && !(k === 'ford' && ign.ford) && !(k === 'villa' && ign.noVilla) && touches(s, pose, k)); }
export function difficultLen(s, a, b, ign0) { const ign = (villaCenter(s, a) || villaCenter(s, b)) ? { ...(ign0 || {}), noVilla: true } : ign0; // ocupar la villa (entrar/salir) es movimiento limitado, no terreno difícil
  // longitud (UD) del tramo recto a->b en la que la unidad toca terreno difícil
  if (!s.terrain || !s.terrain.length) return 0; const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-9) return 0; const n = Math.max(1, Math.ceil(L / 0.02)); let inside = 0; // muestreo fino: con 0.05 el coste por terreno difícil diferia hasta 0.02 UD entre un campo y su reflejo
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: a.a }; if (isDifficultAt(s, p, ign)) inside += L / n; }
  return inside;
}
// profundidad (UD) de bosque que atraviesa el segmento a->b
export function forestDepth(s, a, b) {
  if (!s.terrain) return 0; const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-6) return 0; const n = Math.ceil(L / 0.1); let d = 0;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; if (terrainAt(s, p) === 'forest') d += L / n; }
  return d;
}
export const inVilla = (s, u) => terrainAt(s, u) === 'villa';

// Zanjas y barricadas: +1/+1 C en melé a la unidad pegada a ellas (<0.35 UD); cruzarlas = movimiento limitado (coste x2); la artillería no puede cruzarlas
export function nearDefense(s, u) {
  if (!s.terrain) return false; const f = G.fwd(u.a), r = G.right(u.a);
  for (const q of s.terrain) { if (q.t !== 'barricada' && q.t !== 'zanja') continue; const e = { x: q.x - 0.35, y: q.y - 0.35, w: q.w + 0.7, h: q.h + 0.7 };
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const p = { x: u.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: u.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 }; if (inR(e, p)) return true; } }
  return false;
}

// Zanja o barricada entre el atacante y el defensor (terrain p.21-22): pegada al defensor (<0.35 UD) y cruzada por la línea que une ambos
export function obstacleBetween(s, u, vs) {
  if (!s.terrain || !vs) return null; let res = null;
  for (const q of s.terrain) { if (q.t !== 'barricada' && q.t !== 'zanja') continue; const e = { x: q.x - 0.35, y: q.y - 0.35, w: q.w + 0.7, h: q.h + 0.7 };
    if (!inR(e, { x: u.x, y: u.y }) && !nearDefense({ terrain: [q] }, u)) continue;
    let cross = false; for (let i = 0; i <= 40 && !cross; i++) { const t = i / 40; if (inR(q, { x: vs.x + (u.x - vs.x) * t, y: vs.y + (u.y - vs.y) * t })) cross = true; }
    if (cross && (q.t === 'zanja' || !res)) res = q.t; }
  return res;
}
// Montañas: bloquean la línea de visión (el segmento a-b atraviesa su contorno)
export function mountainBlocks(s, a, b) {
  if (!s.terrain) return false; const ms = s.terrain.filter(q => q.t === 'mountain'); if (!ms.length) return false; const L = Math.hypot(b.x - a.x, b.y - a.y); const n = Math.max(4, Math.ceil(L / 0.1));
  for (let i = 1; i < n; i++) { const t = i / n; const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; if (ms.some(q => inR(q, p))) return true; }
  return false;
}
// Abrojos: secciones (4 franjas del frente) que tocan una ficha a lo largo del recorrido o al terminar
export function abrojosSections(s, from, to, u) {
  const ab = (s.terrain || []).filter(q => q.t === 'abrojos'); if (!ab.length) return 0; const hit = new Set();
  const n = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.1));
  for (let i = 0; i <= n; i++) { const t = i / n; const da = G.norm(to.a - from.a); const pose = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, a: G.norm(from.a + da * t) }; const r = G.right(pose.a), f = G.fwd(pose.a);
    for (let k = 0; k < 4; k++) for (const j of [-1, -0.5, 0, 0.5, 1]) for (const e of [-0.5, 0, 0.5]) { const off = (k - 1.5 + e) * G.UNIT_W / 4; const p = { x: pose.x + r.x * off + f.x * j * G.UNIT_D / 2, y: pose.y + r.y * off + f.y * j * G.UNIT_D / 2 }; if (ab.some(q => inR({ x: q.x - 0.1, y: q.y - 0.1, w: q.w + 0.2, h: q.h + 0.2 }, p))) hit.add(k); } }
  return hit.size;
}

// Abrojos en contacto (o bajo la unidad): ficha que puede retirarse
export function abrojosNear(s, u) {
  const f = G.fwd(u.a), r = G.right(u.a);
  for (const q of s.terrain || []) { if (q.t !== 'abrojos') continue; const e = { x: q.x - 0.4, y: q.y - 0.4, w: q.w + 0.8, h: q.h + 0.8 };
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const p = { x: u.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: u.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 }; if (inR(e, p)) return q; } }
  return null;
}
