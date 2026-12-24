// Movimiento, giros, cargas y contactos (secciones). Unidades en UD.
import * as G from './geom.js';
import * as TR from './terrain.js';
import * as FT from './fort.js';
import { C, U, hasAb, movePoints, sectionsFront, isMounted, genOf, genActive, isFoe } from './core.js';

const R = (v, n = 100) => Math.round(v * n) / n;
const DEG = Math.PI / 180;

export const poseKey = (p) => `${R(p.x, 20)},${R(p.y, 20)},${Math.round(G.norm(p.a) / DEG / 5)}`;
export function inBoard(s, u, pose) {
  const t = { ...u, x: pose.x, y: pose.y, a: pose.a };
  for (const r of G.footprint(t)) for (const c of G.corners(r)) if (c.x < -0.05 || c.x > s.W + 0.05 || c.y < -0.05 || c.y > s.H + 0.05) return false;
  return true;
}
function others(s, u) { return s.units.filter(o => o !== u && o.st !== 'dead' && o.placed); }
// ¿se puede estar en esa pose sin solapar? (amigas y enemigas)
export const terrIgn = (D, s, u) => ({ forest: hasAb(D, s, u, 'montaraces'), hill: hasAb(D, s, u, 'montaneses'), ford: hasAb(D, s, u, 'anfibios') });
const sameT = (s, a, b) => !isFoe(s, a, b);
// Solape permitido: (1) dentro de una fortaleza, unidades amigas encaradas sección con sección (una sola capa por unidad); (2) temporal: ambas activadas y la segunda aún no ha movido (la IA no lo usa)
function overlapOK(s, u, o, t) {
  if (!sameT(s, u.owner, o.owner) || u.st === 'dead' || o.st === 'dead') return false;
  if (s.fort && FT.insideFort(s, t) && FT.insideFort(s, o) && !u.garr && !o.garr && Math.abs(G.norm(t.a - o.a)) < 0.2 && !(o.covers && o.covers !== u.id) && !(o.coveredBy && o.coveredBy !== u.id) && !(u.covers && u.covers !== o.id) && !(u.coveredBy && u.coveredBy !== o.id)) return true;
  if (s.phase === 'movement' && s.ask?.includes(u.owner) && u.act && o.act && u.st === 'ok' && o.st === 'ok' && !o.mode && !o.stack && !u.stack) return 'temp';
  return false;
}
export function poseFree(s, u, pose, ignore = []) {
  const t = { ...u, x: pose.x, y: pose.y, a: pose.a };
  if (TR.touches(s, pose, 'lake') || TR.riverBlocked(s, pose, u.ign) || FT.blocksPose(s, pose, 0.02, u, true)) return false;
  if (u.isArt && s.terrain && (TR.touches(s, pose, 'barricada') || TR.touches(s, pose, 'zanja') || TR.touches(s, pose, 'abrojos'))) return false;
  for (const o of others(s, u)) { if (ignore.includes(o.id)) continue; if (u.stack === 'main' && u.stackWith === o.id) continue; if (G.unitsOverlap(t, o, 0.04)) { if (overlapOK(s, u, o, t)) continue; return false; } }
  const hv = (s.terrain || []).find(q => q.t === 'villa' && q.alive !== false && pose.x >= q.x && pose.x <= q.x + q.w && pose.y >= q.y && pose.y <= q.y + q.h); // una sola unidad por mitad de villa
  if (hv) for (const o of others(s, u)) if (o.placed && o.st !== 'dead' && !(u.stackWith === o.id) && o.x >= hv.x && o.x <= hv.x + hv.w && o.y >= hv.y && o.y <= hv.y + hv.h) return false;
  return true;
}
// barrido: la unidad no puede atravesar enemigos (ni amigas en formación especial o trabadas)
export function sweepOK(D, s, u, from, to, ignore = []) {
  const n = Math.max(2, Math.ceil(G.dist(from, to) / 0.35 + Math.abs(G.norm(to.a - from.a)) / (15 * DEG) - 0.01)); // muestreo más fino y robusto al redondeo del ángulo (±0.001 rad no debe cambiar el nº de pasos y con ello la legalidad)
  // giro de ±180º: el signo de norm() es ambiguo (depende del redondeo del ángulo). Si el centro se desplaza lateralmente, el sentido lo da ese lado (pivote sobre la esquina frontal);
  // si no hay desplazamiento lateral (giro sobre el sitio), vale cualquiera de los dos sentidos: el jugador elige y basta con que uno esté libre.
  let da0 = G.norm(to.a - from.a), both = false;
  if (Math.abs(da0) > Math.PI - 0.02) { const r0 = G.right(from.a); const lat = (to.x - from.x) * r0.x + (to.y - from.y) * r0.y; if (Math.abs(lat) > 0.05) da0 = (lat > 0 ? -1 : 1) * Math.abs(da0); else both = true; }
  const run = (da) => {
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const p = { ...u, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, a: G.norm(from.a + da * t) };
      if (FT.blocksPose(s, p, 0.02, u) || TR.riverBlocked(s, p, u.ign) || TR.touches(s, p, 'lake')) return false;
      if (u.isArt && s.terrain && (TR.touches(s, p, 'barricada') || TR.touches(s, p, 'zanja') || TR.touches(s, p, 'abrojos'))) return false; // la artillería no puede pasar por zanjas, barricadas ni abrojos
      for (const o of others(s, u)) {
        if (ignore.includes(o.id) || (u.stack === 'main' && u.stackWith === o.id)) continue;
        const block = isFoe(s, o.owner, u.owner) || o.form && o.form !== 'bravura' || inLink(s, o) || u.form && u.form !== 'bravura' || (o.st === 'flee' && C(D, o).ele);
        if (block && G.unitsOverlap(p, o, 0.06)) return false;
      }
    }
    return true;
  };
  return both ? (run(Math.abs(da0)) || run(-Math.abs(da0))) : run(da0);
}
export const inLink = (s, o) => s.links.some(l => l.a === o.id || l.b === o.id);
export const linksOf = (s, u) => s.links.filter(l => l.a === u.id || l.b === u.id);

// ---------- Pivote y avance ----------
// pivota 'ang' (rad, >0) hacia el lado 'side' ('L'|'R') sobre la esquina frontal opuesta
export function pivot(p, side, ang) {
  const f = G.fwd(p.a), r = G.right(p.a);
  const sign = side === 'R' ? 1 : -1; // R: el frente gira a la derecha => esquina de giro frontal izquierda... (en pantalla con y abajo)
  const cx = p.x + f.x * G.UNIT_D / 2 - r.x * sign * G.UNIT_W / 2, cy = p.y + f.y * G.UNIT_D / 2 - r.y * sign * G.UNIT_W / 2;
  const th = sign * ang; const c = Math.cos(th), sn = Math.sin(th); const dx = p.x - cx, dy = p.y - cy;
  return { x: cx + dx * c - dy * sn, y: cy + dx * sn + dy * c, a: G.norm(p.a + th) };
}
const adv = (p, d) => G.advance(p, d);

// ---------- Opciones de movimiento (sin carga) ----------
// mode: 'normal' | 'reduced' | 'forced'.  budget en UD
export function moveOptions(D, s, u, budget, opts = {}) {
  u.ign = terrIgn(D, s, u); // Montaraces / Montañeses / Anfibios
  if (u.garr || u.climb) return [];
  const out = new Map(); const add = (pose, cost, label, extra, segs) => {
    let fac = TR.moveFactor(s, G.poseOf(u), pose, u.ign); if (fac < 2 && s.fort && (FT.gateTouch(s, G.poseOf(u), u) || FT.gateTouch(s, pose, u))) fac = 2; // salir/entrar por puerta: movimiento limitado
    const da = Math.abs(G.norm(pose.a - u.a)); const here = G.poseOf(u);
    // vado: no se puede girar dentro de él; terreno difícil (bosque, vado, villa, abrojos): giros de hasta 45º, que siguen costando 1 UD
    if (da > 1e-3 && !u.ign?.ford && (TR.touches(s, here, 'ford') || TR.touches(s, pose, 'ford'))) return;
    const dT = TR.isDifficultAt(s, here, u.ign) || TR.isDifficultAt(s, pose, u.ign);
    if (dT && da > 45 * DEG + 1e-3 && ['forest', 'villa', 'abrojos'].filter(k => !(k === 'forest' && u.ign?.forest)).some(k => TR.touches(s, here, k) || TR.touches(s, pose, k))) return;
    if (segs) for (const [a0, b0] of segs) cost += TR.difficultLen(s, a0, b0, u.ign); // solo el tramo dentro del terreno difícil cuesta el doble
    if (fac > 1 && dT) { const tc = Math.min(cost, Math.ceil(da / (90 * DEG) - 5e-3)); cost = (cost - tc) * fac + tc; } else cost *= fac;
    if (cost > budget + 1e-9) return; const k = poseKey(pose); const prev = out.get(k);
    if (prev && prev.cost <= cost) return;
    out.set(k, { pose: { x: R(pose.x), y: R(pose.y), a: R(G.norm(pose.a), 1000) }, cost: R(cost, 100), label, ...(extra || {}) });
  };
  const start = G.poseOf(u);
  const valid = (p) => inBoard(s, u, p) && poseFree(s, u, p) && sweepOK(D, s, u, start, p);
  const step = 0.5;
  const maxd = Math.floor(budget / step) * step;
  const angs = [30, 45, 60, 90, 135, 180].map(a => a * DEG);
  const unitsTurn = (a) => Math.ceil(a / (90 * DEG) - 5e-3);
  const cand = []; // [pose, coste base, etiqueta, tramos rectos]
  // avance recto
  for (let d = step; d <= maxd + 1e-9; d += step) cand.push([adv(start, d), d, 'avance', [[start, adv(start, d)]]]);
  // pivotar y avanzar / avanzar y pivotar
  for (const side of ['L', 'R']) for (const an of angs) {
    const t = unitsTurn(an); if (t > budget) continue;
    // pivote sobre esquina cuantas veces (varios giros del mismo lado)
    let p1 = start; let ok = true;
    const rot = (p) => { let q = p; let rem = an; while (rem > 1e-9) { const k = Math.min(rem, 90 * DEG); q = pivot(q, side, k); rem -= k; } return q; };
    const pp = rot(start);
    cand.push([pp, t, 'giro']);
    for (let d = step; d + t <= budget + 1e-9; d += step) cand.push([adv(pp, d), t + d, 'giro+avance', [[pp, adv(pp, d)]]]);
    for (let d1 = step; d1 + t <= budget + 1e-9; d1 += step) { const q = adv(start, d1); const q2 = rot(q); cand.push([q2, d1 + t, 'avance+giro', [[start, q]]]); for (let d2 = step; d1 + t + d2 <= budget + 1e-9; d2 += step) cand.push([adv(q2, d2), d1 + t + d2, 'avance+giro+avance', [[start, q], [q2, adv(q2, d2)]]]); }
  }
  for (const [p, c, l, sg] of cand) { if (c > budget + 1e-9) continue; if (!inBoard(s, u, p)) continue; if (!poseFree(s, u, p)) continue; if (!sweepOK(D, s, u, start, p)) continue; add(p, c, l, undefined, sg); }
  return [...out.values()];
}
// Movimiento reducido en todas direcciones (mantiene orientación) y giro libre (sobre el centro)
export function freeOptions(D, s, u, budget, opts = {}) {
  u.ign = terrIgn(D, s, u); // Montaraces / Montañeses / Anfibios
  const out = new Map(); const start = G.poseOf(u);
  const add = (pose, cost, label, sg) => { if (sg) cost += TR.difficultLen(s, sg[0], sg[1], u.ign); cost *= TR.moveFactor(s, G.poseOf(u), pose, u.ign); if (cost > budget + 1e-9) return; const k = poseKey(pose); const prev = out.get(k); if (prev && prev.cost <= cost) return; out.set(k, { pose: { x: R(pose.x), y: R(pose.y), a: R(G.norm(pose.a), 1000) }, cost: R(cost), label }); };
  const rotTurns = opts.rotCost ?? 0; // coste del giro libre (hostigadores 1, romboidales 0)
  const f = G.fwd(u.a), r = G.right(u.a);
  const dirs = []; for (let k = 0; k < 8; k++) { const th = k * 45 * DEG; dirs.push([f.x * Math.cos(th) + r.x * Math.sin(th), f.y * Math.cos(th) + r.y * Math.sin(th), k]); }
  for (const [dx, dy, k] of dirs) for (let d = 0.5; d <= budget + 1e-9; d += 0.5) { const p = { x: u.x + dx * d, y: u.y + dy * d, a: u.a }; add(p, d, 'lateral', [start, p]); }
  const rots = [-180, -150, -120, -90, -60, -45, -30, 30, 45, 60, 90, 120, 150, 180].map(a => a * DEG);
  for (const th of rots) {
    const p0 = { x: u.x, y: u.y, a: G.norm(u.a + th) }; add(p0, rotTurns, 'giro libre');
    for (let d = 0.5; d + rotTurns <= budget + 1e-9; d += 0.5) add(adv(p0, d), rotTurns + d, 'giro libre+avance', [p0, adv(p0, d)]);
  }
  const res = []; for (const o of out.values()) { if (!inBoard(s, u, o.pose) || !poseFree(s, u, o.pose) || !sweepOK(D, s, u, start, o.pose)) continue; res.push(o); }
  return res;
}

// ---------- Geometría de lados y contacto ----------
export const SIDES = {
  front: { n: (e) => G.fwd(e.a), t: (e) => G.right(e.a), start: 'left', end: 'right' },
  back: { n: (e) => neg(G.fwd(e.a)), t: (e) => neg(G.right(e.a)), start: 'right', end: 'left' },
  left: { n: (e) => neg(G.right(e.a)), t: (e) => G.fwd(e.a), start: 'back', end: 'front' },
  right: { n: (e) => G.right(e.a), t: (e) => G.fwd(e.a), start: 'back', end: 'front' },
};
const neg = (v) => ({ x: -v.x, y: -v.y });
export const SIDE_NAMES = ['front', 'back', 'left', 'right'];
export function slotsOf(e, side) { return side === 'front' ? 4 + e.ext.l + e.ext.r : side === 'back' ? 4 : 2; }
export function slotW(side) { return side === 'left' || side === 'right' ? G.UNIT_D / 2 : G.SEC_W; }
function sideCenter(e, side) {
  const n = SIDES[side].n(e); const half = side === 'front' || side === 'back' ? G.UNIT_D / 2 : G.UNIT_W / 2;
  let c = { x: e.x + n.x * half, y: e.y + n.y * half };
  if (side === 'front') { const sh = (e.ext.r - e.ext.l) * G.SEC_W / 2; const r = G.right(e.a); c = { x: c.x + r.x * sh, y: c.y + r.y * sh }; }
  return c;
}
// calcula la pose de contacto de 'att' contra el lado 'side' de 'def' con desplazamiento 'off' (en secciones)
export function contactPose(att, def, side, off) {
  const sd = SIDES[side]; const n = sd.n(def), t = sd.t(def);
  const S = sectionsFront(att), m = slotsOf(def, side), w = slotW(side);
  const a = Math.atan2(-n.y, -n.x);
  const latLine = ((off + (S - 1) / 2) - (m - 1) / 2) * w;
  const sa = G.right(a); const ownShift = (att.ext.r - att.ext.l) * G.SEC_W / 2; const tdot = sa.x * t.x + sa.y * t.y;
  const lat = latLine - tdot * ownShift;
  const c = sideCenter(def, side);
  const pos = { x: c.x + n.x * (G.UNIT_D / 2 + 0.005) + t.x * lat, y: c.y + n.y * (G.UNIT_D / 2 + 0.005) + t.y * lat, a };
  let inC = 0, ls = 0, le = 0;
  for (let i = 0; i < S; i++) { const p = i + off; if (p < 0) ls++; else if (p >= m) le++; else inC++; }
  return { pose: pos, contact: inC, leftStart: ls, leftEnd: le, S, m };
}
const capOf = (e, side) => side === 'front' ? 4 + e.ext.l + e.ext.r : side === 'back' ? 4 : 2;
// marcadores de envolver: rectángulos sobre el lado adyacente
export function wrapRects(def, side, endKey, count) {
  const adj = SIDES[side][endKey]; const out = []; if (!count) return out;
  const n2 = SIDES[adj].n(def); const dir = endKey === 'start' ? -1 : 1; const t = SIDES[side].t(def);
  // esquina del defensor entre ambos lados
  const cs = sideCenter(def, side); const half = slotsOf(def, side) * slotW(side) / 2;
  const corner = { x: cs.x + t.x * dir * half - n2.x * 0 , y: cs.y + t.y * dir * half };
  // el lado adyacente se recorre alejándose de la esquina
  const w2 = slotW(adj); const a = Math.atan2(-n2.y, -n2.x);
  const tAdj = SIDES[adj].t(def); const sgn = (tAdj.x * (corner.x - def.x) + tAdj.y * (corner.y - def.y)) >= 0 ? -1 : 1; // hacia el interior del lado adyacente
  for (let k = 0; k < count; k++) out.push({ x: corner.x + tAdj.x * sgn * (k + 0.5) * w2 + n2.x * (G.UNIT_D / 4), y: corner.y + tAdj.y * sgn * (k + 0.5) * w2 + n2.y * (G.UNIT_D / 4), a, w: w2, d: G.UNIT_D / 2 });
  return out;
}

// ---------- Cargas ----------
export function chargeOptions(D, s, u, budget, opts = {}) {
  u.ign = terrIgn(D, s, u); // Montaraces / Montañeses / Anfibios
  if (hasAb(D, s, u, 'atletas')) budget += 1; // Atletas: +1 F (movimiento) al cargar
  const res = []; const start = G.poseOf(u);
  const enemies = s.units.filter(e => isFoe(s, e.owner, u.owner) && e.st !== 'dead' && e.placed);
  for (const e of enemies) {
    if (e.stack === 'aux' || e.coveredBy) continue;
    const cd = G.dist(start, e); if (cd - 3.5 > budget + 2) continue;
    for (const side of SIDE_NAMES) {
      const m = slotsOf(e, side), S = sectionsFront(u);
      for (let off = -(S - 1); off <= m - 1; off++) {
        const cp = contactPose(u, e, side, off);
        if (cp.contact < 1) continue;
        // se exige un contacto razonable: al menos 1 sección; limitamos offsets que dejan muy pocos contactos salvo envolver
        const pose = cp.pose;
        let turn = Math.abs(G.norm(pose.a - u.a)); const turns = Math.ceil(turn / (90 * DEG) - 5e-3);
        let cost = turns + G.dist(start, pose) + TR.difficultLen(s, start, pose, u.ign); // el terreno difícil cuesta el doble también al cargar (terrain p.5: «no impide cargar»)
        { const fl = TR.moveFactor(s, start, pose, u.ign); if (fl > 1) cost = (cost - turns) * fl + turns; }
        if (cost > budget + 1e-9) continue;
        // debe acercarse "desde fuera" del lado atacado
        const nn = SIDES[side].n(e); const rel = { x: start.x - e.x, y: start.y - e.y };
        const distCenter = rel.x * nn.x + rel.y * nn.y; const halfSide = (side === 'front' || side === 'back') ? G.UNIT_D / 2 : G.UNIT_W / 2;
        if (distCenter < halfSide - 0.6) continue;
        if (!inBoard(s, u, pose)) continue;
        if (!poseFree(s, u, pose, [e.id])) continue;
        if (!sweepOK(D, s, u, start, pose, [e.id])) continue;
        // envolver
        const wrapS = Math.min(cp.leftStart, capOf(e, SIDES[side].start)), wrapE = Math.min(cp.leftEnd, capOf(e, SIDES[side].end));
        const touch = { front: 0, back: 0, left: 0, right: 0 }; touch[side] += cp.contact;
        const variants = [{ wrap: false, ws: 0, we: 0 }];
        if (wrapS + wrapE > 0) variants.push({ wrap: true, ws: wrapS, we: wrapE });
        for (const v of variants) {
          // ¿hay espacio para los marcadores?
          if (v.wrap) {
            let okw = true; const rects = [...wrapRects(e, side, 'start', v.ws), ...wrapRects(e, side, 'end', v.we)];
            for (const r of rects) { for (const o of others(s, u)) { if (o === e) continue; if (G.unitsOverlap({ ...r, ext: { l: 0, r: 0 } }, o, 0.05)) okw = false; } }
            if (!okw) continue;
          }
          const tt = { ...touch }; if (v.wrap) { if (v.ws) tt[SIDES[side].start] += v.ws; if (v.we) tt[SIDES[side].end] += v.we; }
          const dice = cp.contact + (v.wrap ? v.ws + v.we : 0);
          res.push({ kind: 'charge', target: e.id, side, off, wrap: v.wrap, pose: { x: R(pose.x), y: R(pose.y), a: R(G.norm(pose.a), 1000) }, cost: R(cost), touch: tt, dice, contact: cp.contact, id: `c:${e.id}:${side}:${off}:${v.wrap ? 1 : 0}` });
        }
      }
    }
  }
  // limitar: si no hay variantes de envolver redundantes, conservarlas todas
  return res;
}

// ---------- Contacto / links ----------
export function addLink(s, aId, bId, touchOnB, touchOnA, extra = {}) {
  let l = s.links.find(l => (l.a === aId && l.b === bId) || (l.a === bId && l.b === aId));
  if (!l) { l = { a: aId, b: bId, tb: { front: 0, back: 0, left: 0, right: 0 }, ta: { front: 0, back: 0, left: 0, right: 0 }, na: 0, nb: 0, init: aId, fresh: true, ...extra }; s.links.push(l); }
  // tb: lados de b tocados por secciones frontales de a ; ta: lados de a tocados por b
  const flip = l.a === aId;
  const dst = flip ? l.tb : l.ta; const src = flip ? l.ta : l.tb;
  for (const k of SIDE_NAMES) { dst[k] = Math.max(dst[k], touchOnB?.[k] || 0); src[k] = Math.max(src[k], touchOnA?.[k] || 0); }
  l.na = Object.values(l.tb).reduce((a, b) => a + b, 0); // secciones de a en contacto
  l.nb = Object.values(l.ta).reduce((a, b) => a + b, 0);
  // Puente: el ancho permite como máximo 2 secciones en contacto
  if (s.terrain?.some(q => q.t === 'bridge')) { const ua = s.units.find(x => x.id === l.a), ub = s.units.find(x => x.id === l.b); if (ua && ub && (TR.touches(s, ua, 'bridge') || TR.touches(s, ub, 'bridge'))) {
    const cap = (t) => { let n = Object.values(t).reduce((a, b) => a + b, 0); while (n > 2 && t.front > 1) { t.front--; n--; } while (n > 2) { const k = SIDE_NAMES.find(z => t[z] > 0 && z !== 'front') || 'front'; t[k]--; n--; } };
    cap(l.tb); cap(l.ta); l.na = Object.values(l.tb).reduce((a, b) => a + b, 0); l.nb = Object.values(l.ta).reduce((a, b) => a + b, 0); } }
  return l;
}
// lados tocados SOBRE la unidad x en el link l
export const touchedOn = (l, id) => id === l.b ? l.tb : l.ta;
export const dropLink = (s, l) => { s.links = s.links.filter(x => x !== l); };
export function unitLinks(s, id) { return s.links.filter(l => l.a === id || l.b === id); }
export const other = (l, id) => l.a === id ? l.b : l.a;
export function isBlocked(s, u) {
  const ls = unitLinks(s, u.id); if (!ls.length) return false;
  for (const l of ls) { const t = touchedOn(l, u.id); if (t.left || t.right || t.back) return true; }
  return false;
}
// colisión de la huella de u con la de e, distancia mínima
export const minDist = (a, b) => G.distUnitToUnit(a, b);

// Persecución: tras Embestir solo hay movimiento adicional (sin cargar); tras «Ataque en profundidad» se puede cargar
export function pursueOptions(D, s, u, budget) {
  if (u.pursuitMove) return moveOptions(D, s, u, budget).map((o, i) => ({ ...o, id: 'pm' + i, kind: 'move', pm: true }));
  return chargeOptions(D, s, u, budget);
}
