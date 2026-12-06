// Decisiones de colocación de la IA (terreno, despliegue, general, unidades que aparecen) guiadas por PESOS APRENDIBLES.
// Los pesos (PLACE_W) forman parte del vector W de la IA: el self-play (test/train.mjs, selflearn.mjs) y la adaptación en el navegador los ajustan igual que al resto.
// Todos los pesos son positivos (el aprendizaje los mueve en escala logarítmica); una preferencia con signo se expresa como razón entre dos pesos.
import { C, U, isFoe, sideOf } from './core.js';
import * as TT from './turn.js';

export const PLACE_W = {
  // terreno: adelante/atrás, centro/flanco y qué elemento prefiere colocar; tMore = cuántos elementos "hasta N" coloca
  tFwd: 1, tBack: 1, tCtr: 1, tFlk: 1, tMore: 3, tkForest: 1, tkHill: 1, tkLake: 1, tkVilla: 1, tkBarr: 1, tkZanja: 1, tkAtal: 1,
  // despliegue: caballería al flanco o al centro, pesada al centro o al flanco, proyectiles detrás o delante, fondo de la primera línea, inclinación a un ala
  dEdgeCav: 2, dCtrCav: 1, dCtrHeavy: 2, dEdgeHeavy: 1, dShoBack: 2, dShoFront: 1, dFront: 3, dBackRow: 1, dWingL: 1, dWingR: 1,
  // elección de la unidad del General
  gLife: 1, gDef: 1, gMount: 1, gCtr: 0.3, gRear: 0.3,
  // unidades que aparecen (refuerzos, emboscadas, despliegue tardío)
  dStack: 1.5, dSplit: 1,
  eNear: 2, eFar: 1, eCtr: 1, eFlk: 1,
  // recuperación de una unidad en huida: encararse al enemigo más cercano o conservar la orientación; matar elefantes si igualan la moral
  rFoe: 2, rKeep: 1, eKill: 0.5,
};
const TK = { forest: 'tkForest', hill: 'tkHill', lake: 'tkLake', villa: 'tkVilla', barricada: 'tkBarr', zanja: 'tkZanja', atalaya: 'tkAtal' };
const lr = (a, b) => Math.log(Math.max(1e-6, a) / Math.max(1e-6, b)); // log-razón: >0 si a pesa más que b

// ruido determinista que NO toca el RNG de la partida (la IA corre solo en un extremo en juego en línea)
export function hn(s, k) { let t = (((s.rng | 0) ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function softPick(s, items, T, salt) { // muestreo softmax sobre {sc}
  let mx = -1e9; for (const i of items) if (i.sc > mx) mx = i.sc; let tot = 0; const w = items.map(i => { const e = Math.exp((i.sc - mx) / T); tot += e; return e; });
  let r = hn(s, salt) * tot; for (let k = 0; k < items.length; k++) { r -= w[k]; if (r <= 0) return items[k]; } return items[items.length - 1];
}
const temp = (lv) => 0.1 + 0.3 * (lv?.noise ?? 0.6);

// ---- terreno ----
export function terrChoose(D, s, W, lv) {
  const p = s.pending, who = p.who; const total = p.placed + p.left;
  if (p.upTo) { const fr = W.tMore / (W.tMore + 1); if (p.placed >= Math.max(0, Math.round(fr * total))) return { t: 'terrDone' }; }
  const side = sideOf(s, who); const bw = lr(W.tFwd, W.tBack), lw = lr(W.tCtr, W.tFlk);
  const items = [];
  for (const kind of p.kinds) {
    const kt = Math.log(W[TK[kind]] || 1);
    for (let y = p.reg.y0; y <= p.reg.y1; y += 0.5) for (let x = 0; x <= s.W; x += 0.5) {
      if (!TT.terrValid(s, kind, x, y, p.reg)) continue;
      const fwd = side === 0 ? (s.H - y) / s.H : y / s.H, lat = Math.abs(x - s.W / 2) / (s.W / 2);
      items.push({ kind, x, y, sc: kt + bw * (fwd - 0.5) * 2 + lw * (0.5 - lat) * 2 });
    }
  }
  if (!items.length) return p.upTo || p.placed ? { t: 'terrDone' } : { t: 'terrPlace', kind: p.kinds[0], auto: true };
  const c = softPick(s, items, temp(lv), 11 + p.placed); return { t: 'terrPlace', kind: c.kind, x: c.x, y: c.y };
}

// ---- despliegue: parámetros del plan que usa T.autoDeploy ----
export function deployPlan(s, o, W, lv) {
  const nz = (k) => (hn(s, 100 + o * 7 + k) - 0.5) * 0.5 * (lv?.noise ?? 0.6);
  const plan = {
    cavEdge: Math.tanh(lr(W.dEdgeCav, W.dCtrCav) + nz(1)), heavyCtr: Math.tanh(lr(W.dCtrHeavy, W.dEdgeHeavy) + nz(2)),
    shoBack: Math.tanh(lr(W.dShoBack, W.dShoFront) + nz(3)), depth: Math.min(1, Math.max(0.3, W.dFront / (W.dFront + W.dBackRow) / 0.6 + nz(4) * 0.2)),
    wing: Math.tanh(lr(W.dWingL, W.dWingR) + nz(5)), stack: lr(W.dStack, W.dSplit) + nz(6),
  };
  return plan;
}

// ---- General ----
export function generalChoose(D, s, who, W, mine) {
  const side = sideOf(s, who); let best = null, bv = -1e9;
  for (const u of mine) {
    const c = C(D, u); const lat = Math.abs(u.x - s.W / 2) / (s.W / 2); const rear = side === 0 ? u.y / s.H : 1 - u.y / s.H;
    const v = c.life * 2 * W.gLife + c.def[1] * W.gDef - (c.mounted ? 3 : 0) * W.gMount + 3 * (1 - lat) * W.gCtr + 2 * rear * W.gRear;
    if (v > bv) { bv = v; best = u; }
  }
  return best;
}

// ---- unidades que aparecen ----
export function evChoose(D, s, W, lv, it, cands) {
  if (!cands.length) return null; const dw = lr(W.eNear, W.eFar), cw = lr(W.eCtr, W.eFlk);
  const items = cands.map(c => { const lat = Math.abs(c.x - s.W / 2) / (s.W / 2); return { c, sc: -dw * Math.min(c.d, 12) / 12 * 2 + cw * (0.5 - lat) * 2 }; });
  return softPick(s, items, temp(lv) * 0.6, 31 + it.u).c;
}

// ---- recuperación: orientación y, con elefantes, si los conductores los matan ----
import * as M from './moves.js';
export function faceChoose(D, s, W, lv, p) {
  const u = U(s, p.u); const c = C(D, u);
  if (p.ele) { const near = s.units.filter(x => x !== u && x.placed && x.st !== 'dead' && !isFoe(s, x.owner, u.owner) && Math.hypot(x.x - u.x, x.y - u.y) < 4).length; const risk = (u.wounds + 1) / Math.max(1, c.life) * near; if (risk * W.eKill > 1.2) return { t: 'face', u: u.id, kill: true }; }
  if (!p.face || lr(W.rFoe, W.rKeep) <= 0) return { t: 'face', u: u.id };
  let best = null, bd = 1e9; for (const f of s.units) { if (f.st === 'dead' || !f.placed || !isFoe(s, f.owner, u.owner)) continue; const d = Math.hypot(f.x - u.x, f.y - u.y); if (d < bd) { bd = d; best = f; } }
  if (!best) return { t: 'face', u: u.id };
  const want = Math.round(Math.atan2(best.y - u.y, best.x - u.x) / (Math.PI / 12)) * (Math.PI / 12);
  for (const da of [0, 1, -1, 2, -2, 3, -3]) { const a = want + da * Math.PI / 12; const pose = { x: u.x, y: u.y, a }; if (M.inBoard(s, u, pose) && M.poseFree(s, u, pose)) return { t: 'face', u: u.id, a }; }
  return { t: 'face', u: u.id };
}
