// Flujo de partida: despliegue, fases, órdenes, movimiento, disparo, combate, fin de turno, victoria.
import * as G from './geom.js';
import * as M from './moves.js';
import * as K from './combat.js';
import { ensureChief, shootHigher, C, U, d6, rnd, shuffle, log, hasAb, isMounted, isInf, genOf, genUnit, genActive, genDown, leadership, movePoints, createGame, makeUnit, sectionsFront, canForm, inRadius, alive, isFoe, sameTeam, teamOf, sideOf, sideOwners, loseTeam, teamOwners, faceAngle, foesOf } from './core.js';

const DEG = Math.PI / 180;
export const PHASES = ['activation', 'movement', 'shooting', 'skirmish', 'combat', 'flight', 'end'];
export const PHASE_NAME = { setup: 'Preparación', deploy: 'Despliegue', general: 'General', activation: 'Activación', movement: 'Movimiento', shooting: 'Disparo', skirmish: 'Hostigadores', combat: 'Combate', flight: 'Huida', end: 'Fin de turno', over: 'Fin de la partida' };

// ================== PREPARACIÓN ==================
// Zona de despliegue: banda horizontal del bando; con varios jugadores aliados, cada uno recibe un tramo (flanco/centro)
export function zoneOf(s, o, zk) {
  const zs = s.cfg.zoneSet?.[o]; if (zs && zs.length) { const r = zs[zk ?? s.zoneIdx?.[o] ?? 0] || zs[0]; return { y0: r.y0, y1: r.y1, x0: r.x0 ?? 0, x1: Math.min(r.x1 ?? s.W, s.W) }; }
  if (s.fort && s.fort.length && s.fortCfg?.zones) { const zz = s.fortCfg.zones[sideOf(s, o) === s.fort[0].owner ? 'def' : 'atk']; if (zz) return { ...zz }; }
  const t = sideOf(s, o), y = t === 0 ? { y0: s.H - 2 - 3, y1: s.H - 2 } : { y0: 2, y1: 5 };
  const mates = sideOwners(s, t); const k = mates.indexOf(o), n = mates.length; const w = s.W / n;
  const r = { ...y, x0: n > 1 ? +(k * w).toFixed(3) : 0, x1: n > 1 ? +((k + 1) * w).toFixed(3) : s.W };
  const tr = s.cfg.zoneTrim?.[o]; if (tr) { r.x0 += tr[0] || 0; r.x1 -= tr[1] || 0; } return r;
}
// Orden de despliegue alterno entre bandos (A1,B1,A2,B2...)
export function deployOrder(s) { const t0 = sideOwners(s, 0), t1 = sideOwners(s, 1); const out = []; for (let i = 0; i < Math.max(t0.length, t1.length); i++) { if (t0[i] !== undefined) out.push(t0[i]); if (t1[i] !== undefined) out.push(t1[i]); } return out; }
function nextDeployer(s, from) { if (s.cfg.deploySeq != null) { if (s.deployLeft[from].length) return from; const f = s.cfg.deploySeq; const o2 = s.players.map((_, i) => i).filter(i => s.deployLeft[i].length); return o2.includes(f) ? f : (o2[0] ?? from); } const ord = deployOrder(s); const i = ord.indexOf(from); for (let k = 1; k <= ord.length; k++) { const o = ord[(i + k) % ord.length]; if (s.deployLeft[o].length) return o; } return from; }
const NP0 = s => s.players.length;
export function startSetup(D, s) {
  // free units de generales (simplificado): ver applyFreeUnits
  const NP = s.players.length;
  for (let o = 0; o < NP; o++) applyFreeUnits(D, s, o);
  for (let o = 0; o < NP; o++) { const gl = [s.players[o].gen, ...(s.players[o].gens2 || [])].map(g => D.gens[g]); if (gl.some(g => g?.fx === 'skirmisher_late_deploy')) { s.deployLate = s.deployLate || {}; const hs = s.deployLeft[o].filter(id => D.units[U(s, id).card].abil.has('hostigadores')); s.deployLate[o] = hs; for (const id of hs) U(s, id).lateSk = true; s.deployLeft[o] = s.deployLeft[o].filter(id => !hs.includes(id)); } }
  for (let o = 0; o < NP; o++) { const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus); s.players[o].hand = []; /* p.11: tantas cartas como Liderazgo; el General aún no está colocado y no cuenta como «caído» */ for (let i = 0; i < n; i++) { const c = K.drawCard(D, s); if (c != null) s.players[o].hand.push(c); } }
  for (const e of s.cfg.events || []) if (e.t === 'reserve' && e.n) { const l = s.deployLeft[e.owner]; const k = Math.min(e.n, Math.max(0, l.length - 1)); for (let i = 0; i < k; i++) { let j = l.length - 1; if (e.noEle) { while (j > 0 && D.units[U(s, l[j]).card].ele) j--; if (D.units[U(s, l[j]).card].ele) break; } const id = l.splice(j, 1)[0]; U(s, id).reserve = true; } }
  for (const e of s.cfg.events || []) if (e.t === 'late') { const l = s.deployLeft[e.owner]; for (const id of l.slice()) { const u = U(s, id), c = D.units[u.card]; const first = c.mounted || c.ele || (c.abilities || []).includes('hostigadores'); if (!first) { u.reserve = true; u.late = true; l.splice(l.indexOf(id), 1); } } if (!l.length) { const held = s.units.filter(u => u.owner === e.owner && u.late); const u = held.sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; if (u) { u.reserve = false; u.late = false; l.push(u.id); } } }
  if (s.cfg.march != null) { marchDeploy(D, s, s.cfg.march); log(s, `${s.players[s.cfg.march].name} despliega en columna de marcha junto al lago (boca abajo)`, {}); }
  if (s.cfg.hist) { for (let o = 0; o < NP; o++) if (s.cfg.hist[o]) { histDeploy(D, s, o); log(s, `Despliegue histórico del libro: ${s.players[o].name} se coloca de izquierda a derecha`, {}); } }
  // despliegue: empieza el que tiene más unidades
  const mx = Math.max(...s.deployLeft.map(l => l.length)); const cand = s.deployLeft.map((l, i) => i).filter(i => s.deployLeft[i].length === mx);
  const first = cand.length === 1 ? cand[0] : cand[Math.floor(rnd(s) * cand.length)];
  const first2 = s.cfg.deploySeq != null ? s.cfg.deploySeq : first; s.phase = 'deploy'; s.deployTurn = first2; s.lastPlacer = first2;
  log(s, `Despliegue: empieza ${s.players[first].name}`);
  skipDeploy(s); if (s.cfg.placeTerrain && s.cfg.placeTerrain.length) terrStart(D, s);
  return s;
}
function applyFreeUnits(D, s, o) {
  const g = genOf(D, s, o); const fx = g.fx || ''; const m = fx.match(/free_units:([a-z\-]+):(\d+)/);
  const pts = s.cfg.points || 1000;
  if (!m) return;
  const [_, what, qty] = m; let count = 0;
  const q = Number(qty);
  const mk = (cardId) => { const idx = s.units.filter(u => u.owner === o).length + 1; const u = { ...(s.units.find(x => x.owner === o)), id: `${'abcdef'[o]}${idx}`, card: cardId, wounds: 0, st: 'ok', form: null, ext: { l: 0, r: 0 }, gen: false, placed: false, free: true }; s.units.push(u); s.deployLeft[o].push(u.id); };
  if (what === 'equites-maurorum') { count = Math.floor(pts / q); for (let i = 0; i < count; i++) mk('auxiliares-romanos-equites-maurorum'); }
  else if (what === 'bosforanos') { count = Math.floor(pts / q); for (let i = 0; i < count; i++) mk('mercenarios-bosforanos'); }
  else if (what === 'civiles') { count = Math.floor(pts / q); for (let i = 0; i < count; i++) mk(s.players[o].faction === 'Cartagineses' ? 'cartagineses-civiles-armados' : 'mercenarios-civiles-armados'); }
  else if (what === 'auxiliares') { count = Math.floor(pts / q); const pool = D.list.filter(u => u.faction === 'Auxiliares Romanos'); for (let i = 0; i < count; i++) mk(pool[Math.floor(rnd(s) * pool.length)].id); }
  else if (what === 'celtas') { const pool = D.list.filter(u => u.faction === 'Celtas'); let tot = 0; const target = pts * q / 100; while (tot <= target && pool.length) { const c = pool[Math.floor(rnd(s) * pool.length)]; mk(c.id); tot += c.cost; } }
  if (count || what === 'celtas') log(s, `${g.name}: ejército gratuito adicional`);
}
// Shimon ben Koseba: sus unidades Hostigadoras despliegan después de que el contrario (y el resto) hayan desplegado, y pueden colocarse 1 UD más cerca del enemigo
export function releaseLate(s) {
  if (s.phase !== 'deploy' || !s.deployLate || !s.deployLeft.every(l => !l.length)) return false; const os = Object.keys(s.deployLate).map(Number).filter(o => s.deployLate[o].length); if (!os.length) return false;
  for (const o of os) { s.deployLeft[o] = s.deployLate[o].slice(); s.deployLate[o] = []; log(s, `${s.players[o].name}: despliegan ahora sus unidades Hostigadoras (Shimon ben Koseba), pudiendo acercarse 1 UD al enemigo`, {}); } s.deployTurn = os[0]; return true;
}
function skipDeploy(s) {
  if (s.phase !== 'deploy') return; releaseLate(s);
  if (s.deployLeft.every(l => !l.length)) { s.phase = 'general'; s.genTurn = s.lastPlacer; s.genPlaced = s.players.map(() => false); return; }
  if (!s.deployLeft[s.deployTurn].length) s.deployTurn = nextDeployer(s, s.deployTurn);
}
export function unitZoneIdx(s, u) { const z = s.cfg.unitZone?.[u.owner]; if (!z) return null; for (const k in z) if (u.card.includes(k)) return z[k]; return null; }
export function deployValid(D, s, uid, x, y, a) {
  const u = U(s, uid); const nz = s.cfg.zoneSet?.[u.owner]?.length || 1; let okz = false; const uz = unitZoneIdx(s, u); for (let k = 0; k < nz && !okz; k++) { if (uz != null && k !== uz) continue; const z = zoneOf(s, u.owner, k); const ex = u.lateSk ? 1 : 0, sd = sideOf(s, u.owner); { const aa = a ?? u.a, f = G.fwd(aa), r = G.right(aa), ax = Math.abs(f.x) * G.UNIT_D / 2 + Math.abs(r.x) * G.UNIT_W / 2, ay = Math.abs(f.y) * G.UNIT_D / 2 + Math.abs(r.y) * G.UNIT_W / 2; okz = !(y - ay < z.y0 - (sd === 0 ? ex : 0) - 1e-6 || y + ay > z.y1 + (sd === 1 ? ex : 0) + 1e-6 || x - ax < z.x0 - 1e-6 || x + ax > z.x1 + 1e-6); } } /* libro p.11: la carta se coloca entera dentro de la zona de despliegue */ if (!okz) return false;
  const t = { ...u, x, y, a: a ?? u.a }; if (!M.inBoard(s, t, t)) return false;
  for (const o of s.units) { if (o === u || !o.placed || o.st === 'dead') continue; if (G.unitsOverlap(t, o, 0.04)) return false; }
  return true;
}
function deployValid2(D, s, u, x, y, a, z, zx0, zx1) { // igual que deployValid pero con la franja completa del bando
  if (y < z.y0 + 0.4 || y > z.y1 - 0.4 || x < zx0 + 0.3 || x > zx1 - 0.3) return false; const t = { ...u, x, y, a }; if (!M.inBoard(s, t, t)) return false;
  for (const o of s.units) { if (o === u || !o.placed || o.st === 'dead') continue; if (G.unitsOverlap(t, o, 0.04)) return false; } return true;
}
// Fortalezas: los defensores del interior que no están en torres ni murallas empiezan bocabajo (ocultos) hasta recibir un impacto, subir a muralla/torre o mover más de 1 UD
function hideInFort(D, s) {
  const own = s.fort?.[0]?.owner; if (own == null || s.fortCfg?.box) return; const wall = s.fort.find(q => q.t === 'wall' || q.t === 'gate'); if (!wall) return;
  for (const u of s.units) { if (!u.placed || u.st === 'dead' || u.garr || teamOf(s, u.owner) !== own) continue; const inside = own ? u.y < wall.y : u.y > wall.y + wall.h; if (!inside) continue; u.hidden = true; u.fortHid = true; }
}
export function fortReveal(s) { for (const u of s.units) if (u.fortHid && u.hidden && (u.garr || u.climb || (u.moved || 0) > 1.001 || u.st === 'dead')) { u.hidden = false; u.fortHid = false; } }
// ---- solapamiento ----
// Dentro de la fortaleza las unidades amigas pueden solaparse (el jugador elige cuál queda encima); fuera, solo temporalmente si ambas están activadas
function overlapFix(D, s, u) {
  if (u.covers) { const b = U(s, u.covers); if (b) b.coveredBy = null; u.covers = null; }
  if (u.coveredBy) { const t = U(s, u.coveredBy); if (t) t.covers = null; u.coveredBy = null; }
  u.tempOver = null;
  for (const o of s.units) {
    if (o === u || o.st === 'dead' || !o.placed || o.stackWith === u.id || !G.unitsOverlap(u, o, 0.04)) continue;
    if (s.fort && F.insideFort(s, u) && F.insideFort(s, o) && !isFoe(s, u.owner, o.owner)) {
      const an = K.ask(s, u.owner, 'top', { u: u.id, o: o.id }); let top;
      if (an != null) top = U(s, an) === o ? o : u; else { const W = s._W || {}; const sc = (x) => C(D, x).def[1] * 2 + C(D, x).life; top = K.pick(s, W.topStrong || 1.5, W.topMover || 1, (sc(o) - sc(u)) * 0.25) ? o : u; }
      const bot = top === u ? o : u; top.covers = bot.id; bot.coveredBy = top.id; log(s, `${C(D, top).name} queda encima de ${C(D, bot).name} (solapadas en la fortaleza)`, {}); break;
    } else if (!isFoe(s, u.owner, o.owner) && s.ask?.includes(u.owner)) { u.tempOver = o.id; log(s, `${C(D, u).name} se solapa temporalmente con ${C(D, o).name}: debe mover fuera antes de acabar la fase`, {}); break; }
  }
}
// ---- unidades complementarias ----
export function stackPartner(D, s, u) { // la complementaria de u (misma facción, principal=mayor coste) sin colocar aún
  if (!C(D, u).abil.has('complementarias')) return null; const pre = u.card.split('-')[0];
  return s.units.find(q => q !== u && q.owner === u.owner && !q.placed && q.st !== 'dead' && q.card.startsWith(pre + '-') && C(D, q).abil.has('complementarias') && q.card !== u.card) || null;
}
function stackPair(D, s, a, b, x, y, ang) { const aux = C(D, a).abil.has('hostigadores') ? a : b, main = aux === a ? b : a; for (const q of [a, b]) { q.x = x; q.y = y; q.a = ang; q.placed = true; q.hidden = true; } main.stack = 'main'; aux.stack = 'aux'; main.stackWith = aux.id; aux.stackWith = main.id; }
export function unstack(s, u) { const q = u.stackWith && U(s, u.stackWith); u.stack = null; u.stackWith = null; if (q) { q.stack = null; q.stackWith = null; } }
function stackMoved(D, s, u, pose) { // principal arrastra a su auxiliar; si se mueve la auxiliar, se separan para siempre
  if (!u.stack) return; const q = U(s, u.stackWith); if (!q) { u.stack = null; return; }
  if (u.stack === 'main') { q.x = pose.x; q.y = pose.y; q.a = pose.a; } else { unstack(s, u); log(s, `${C(D, u).name} se separa de su principal (irreversible)`, {}); }
}
export function deployUnit(D, s, uid, x, y, a, form, stack) {
  const u = U(s, uid); if (s.phase !== 'deploy' || u.owner !== s.deployTurn || u.placed) throw new Error('despliegue ilegal');
  if (!deployValid(D, s, uid, x, y, a)) throw new Error('posición no válida');
  u.x = x; u.y = y; u.a = s.cfg.zoneSet?.[u.owner]?.length > 1 ? (y < s.H / 2 ? Math.PI / 2 : -Math.PI / 2) : (a ?? u.a); u.placed = true; u.hidden = true; if (form && canForm(D, s, u, form)) u.form = form;
  s.deployLeft[u.owner] = s.deployLeft[u.owner].filter(i => i !== uid); s.lastPlacer = u.owner;
  if (stack) { const q = stackPartner(D, s, u); if (q) { stackPair(D, s, u, q, u.x, u.y, u.a); s.deployLeft[u.owner] = s.deployLeft[u.owner].filter(i => i !== q.id); } }
  s.deployTurn = nextDeployer(s, u.owner); skipDeploy(s); if (s.phase !== 'deploy') s.units.forEach(x => x.hidden = !!s.cfg.opts?.fog);
  return s;
}
export function autoDeploy(D, s, o, plan) {
  const zs = s.cfg.zoneSet?.[o]; if (!zs || zs.length < 2) return autoDeploy1(D, s, o, plan);
  const all0 = s.deployLeft[o].slice(); const fixed = all0.filter(i => unitZoneIdx(s, U(s, i)) != null); const all = all0.filter(i => !fixed.includes(i)); const per = Math.ceil(all.length / zs.length); s.zoneIdx = s.zoneIdx || {}; let left = [];
  for (let k = 0; k < zs.length; k++) { s.zoneIdx[o] = k; s.deployLeft[o] = all.slice(k * per, (k + 1) * per).concat(fixed.filter(i => unitZoneIdx(s, U(s, i)) === k)); autoDeploy1(D, s, o, plan); left = left.concat(s.deployLeft[o]); }
  s.zoneIdx[o] = 0; s.deployLeft[o] = left; if (left.length) autoDeploy1(D, s, o, plan);
  for (const u of s.units) if (u.owner === o && u.placed && !u.form) u.a = u.y < s.H / 2 ? Math.PI / 2 : -Math.PI / 2; return s;
}

// Trasimeno: columna de marcha (2+ filas de unidades) pegada al margen derecho del bando emboscado
export function marchDeploy(D, s, o) {
  const g = s.cfg.marchGeo; if (!g) return; const a = faceAngle(s, o); const ids = s.deployLeft[o].slice(); const H = s.H;
  ids.forEach((id, k) => { const u = U(s, id); const row = Math.floor(k / g.files), file = k % g.files; const y = g.bottom ? (H - 2) - 0.64 - row * 1.4 : 2 + 0.64 + row * 1.4; const x = g.bottom ? g.colX1 - 1.05 - file * 2.1 : g.colX0 + 1.05 + file * 2.1; u.x = x; u.y = y; u.a = a; u.placed = true; u.hidden = true; s.deployLeft[o] = s.deployLeft[o].filter(q => q !== id); s.lastPlacer = o; });
}

// Despliegue histórico del libro: lista [{card, n, row:'f'|'b', al:'L'|'C'|'R'}] de izquierda a derecha según el propio bando.
export function histDeploy(D, s, o) {
  const list = s.cfg.hist[o]; const pool = s.deployLeft[o].map(i => U(s, i)); const used = new Set(); const F = [], B = { L: [], C: [], R: [] };
  for (const e of list) for (let k = 0; k < (e.n || 1); k++) { const u = pool.find(x => x.card === e.card && !used.has(x.id)); if (!u) continue; used.add(u.id); if (e.row === 'b') B[e.al || 'C'].push(u); else F.push(u); }
  const z = zoneOf(s, o); const rows = [z.y0 + 0.64 + 0.05, z.y0 + 0.64 + 1.4]; const fy = sideOf(s, o) === 0 ? rows[0] : rows[1], by = sideOf(s, o) === 0 ? rows[1] : rows[0];
  const a = faceAngle(s, o); const asc = G.right(a).x > 0; const span = z.x1 - z.x0; const n = Math.max(1, Math.floor((span - 0.2) / 2.1)); const x0 = z.x0 + (span - (n * 2.1 - 0.1)) / 2 + 1;
  const xAt = (i) => asc ? x0 + i * 2.1 : x0 + (n - 1 - i) * 2.1;
  const put = (u, i, y) => { const x = xAt(i); if (!deployValid(D, s, u.id, x, y, a)) return false; u.x = x; u.y = y; u.a = a; u.placed = true; u.hidden = true; s.deployLeft[o] = s.deployLeft[o].filter(q => q !== u.id); s.lastPlacer = o; return true; };
  const front = F.slice(0, n), over = F.slice(n); const off = Math.floor((n - front.length) / 2);
  front.forEach((u, i) => put(u, off + i, fy));
  const bL = B.L, bR = B.R.concat(over.length ? over : []), bC = B.C;
  bL.forEach((u, i) => put(u, i, by)); bR.forEach((u, i) => put(u, n - 1 - (bR.length - 1 - i), by));
  const free = []; for (let i = bL.length; i < n - bR.length; i++) free.push(i); const o2 = Math.floor((free.length - bC.length) / 2);
  bC.forEach((u, i) => put(u, free[Math.max(0, o2) + i] ?? free[free.length - 1], by));
  if (s.deployLeft[o].length) autoDeploy1(D, s, o);
}
function autoDeploy1(D, s, o, plan) {
  plan = plan || { cavEdge: 1, heavyCtr: 1, shoBack: 1, depth: 1, wing: 0, stack: 1 };
  const z = zoneOf(s, o); let list = s.deployLeft[o].slice().map(i => U(s, i));
  // complementarias: el plan decide (aprendible) si empiezan apiladas; la auxiliar no ocupa hueco propio
  const stk = (plan.stack ?? 1) > 0; const auxOf = new Map(); if (stk) { for (const u of list) { if (u.placed || !C(D, u).abil.has('complementarias') || C(D, u).abil.has('hostigadores')) continue; const q = stackPartner(D, s, u); if (q && list.includes(q) && !auxOf.has(q.id)) auxOf.set(u.id, q); } list = list.filter(u => ![...auxOf.values()].includes(u)); }
  // reparte: caballería a los flancos, proyectiles detrás, infantería al centro
  const kind = (u) => { const c = C(D, u); return c.mounted || c.ele ? 'cav' : c.shooter ? 'sho' : 'inf'; };
  const inf = list.filter(u => kind(u) === 'inf').sort((a, b) => C(D, b).cost - C(D, a).cost), sho = list.filter(u => kind(u) === 'sho'), cav = list.filter(u => kind(u) === 'cav');
  const rows = [z.y0 + 0.64 + 0.05, z.y0 + 0.64 + 1.4]; // dos filas de fondo dentro de la zona de 3 UD
  const front = sideOf(s, o) === 0 ? rows[0] : rows[1], back = sideOf(s, o) === 0 ? rows[1] : rows[0];
  const W = s.W; const place = (u, x, y) => { u.x = x; u.y = y; u.a = faceAngle(s, o); u.placed = true; u.hidden = true; s.deployLeft[o] = s.deployLeft[o].filter(i => i !== u.id); s.lastPlacer = o; const q = auxOf.get(u.id); if (q && !q.placed) { stackPair(D, s, u, q, x, y, u.a); s.deployLeft[o] = s.deployLeft[o].filter(i => i !== q.id); } };
  const slots = (row) => { const span = z.x1 - z.x0; const n = Math.max(1, Math.floor((span - 0.2) / 2.1)); const arr = []; for (let i = 0; i < n; i++) arr.push(z.x0 + (span - (n * 2.1 - 0.1)) / 2 + 1 + i * 2.1); return arr; };
  const fr = slots(front), bk = slots(back); const used = { f: new Set(), b: new Set() };
  // orden de huecos: pref>0 → centro primero (|pref| = intensidad), pref<0 → bordes primero; plan.wing inclina hacia un ala (aprendible)
  const slotOrder = (n, pref) => { const c = (n - 1) / 2, m = Math.max(c, 1); return [...Array(n).keys()].sort((a, b) => (Math.abs(a - c) / m * pref - plan.wing * (a - c) / m * 0.7) - (Math.abs(b - c) / m * pref - plan.wing * (b - c) / m * 0.7)); };
  const frontCap = Math.max(1, Math.round(fr.length * plan.depth)); let infFront = 0;
  const takeFront = (u, pref) => { for (const i of slotOrder(fr.length, pref)) if (!used.f.has(i) && deployValid(D, s, u.id, fr[i], front, faceAngle(s, o))) { used.f.add(i); place(u, fr[i], front); return true; } return false; };
  const takeBack = (u, pref) => { for (const i of slotOrder(bk.length, pref)) if (!used.b.has(i) && deployValid(D, s, u.id, bk[i], back, faceAngle(s, o))) { used.b.add(i); place(u, bk[i], back); return true; } return false; };
  for (const u of cav) { if (!takeFront(u, -plan.cavEdge)) takeBack(u, -plan.cavEdge); }
  for (const u of inf) { const ok = infFront < frontCap && takeFront(u, plan.heavyCtr); if (ok) infFront++; else if (!takeBack(u, plan.heavyCtr)) takeFront(u, plan.heavyCtr); }
  for (const u of sho) { if (plan.shoBack >= 0) { if (!takeBack(u, 1)) takeFront(u, 1); } else if (!takeFront(u, 1)) takeBack(u, 1); }
  // lo que no cupo: apilar en hueco libre buscando
  for (const u of s.deployLeft[o].map(i => U(s, i))) { outer: for (let yy = z.y0 + 0.7; yy <= z.y1 - 0.7; yy += 0.35) for (let xx = z.x0 + 1.1; xx <= z.x1 - 1.1; xx += 0.25) { if (deployValid(D, s, u.id, xx, yy, faceAngle(s, o))) { place(u, xx, yy); break outer; } } }
  // si la zona propia está llena (varios generales por bando), se usa el resto de la zona del bando
  const t = sideOf(s, o); const zs = sideOwners(s, t).map(m => zoneOf(s, m)); const zx0 = Math.min(...zs.map(q => q.x0)), zx1 = Math.max(...zs.map(q => q.x1));
  for (const u of s.deployLeft[o].map(i => U(s, i))) { outer2: for (let yy = z.y0 + 0.7; yy <= z.y1 - 0.7; yy += 0.35) for (let xx = zx0 + 1.1; xx <= zx1 - 1.1; xx += 0.25) { if (deployValid2(D, s, u, xx, yy, faceAngle(s, o), z, zx0, zx1)) { place(u, xx, yy); break outer2; } } }
  // último recurso: si la franja de despliegue está llena, se usa el hueco libre más cercano de su propio lado (hacia el centro y por detrás de la franja)
  for (const u of s.deployLeft[o].map(i => U(s, i))) { const dir = sideOf(s, o) === 0 ? -1 : 1; const base = sideOf(s, o) === 0 ? z.y0 : z.y1; const rows = [];
    for (let k = 0; k < 40; k++) { const yy = base + dir * (0.7 + k * 0.35); if (Math.abs(yy - s.H / 2) < 0.8) break; rows.push(yy); }
    for (let k = 0; k < 14; k++) { const yy = (dir < 0 ? z.y1 : z.y0) - dir * (0.7 + k * 0.35); if (yy > 0.7 && yy < s.H - 0.7) rows.push(yy); }
    let done = false; for (const yy of rows) { if (done) break; for (let xx = 1.1; xx <= s.W - 1.1; xx += 0.25) { const tt = { ...u, x: xx, y: yy, a: faceAngle(s, o) }; if (!M.inBoard(s, tt, tt)) continue; if (s.units.some(q => q !== u && q.placed && q.st !== 'dead' && G.unitsOverlap(tt, q, 0.04))) continue; place(u, xx, yy); done = true; break; } } }
  return s;
}
// Scathach: al inicio de la batalla, por cada 500 puntos de ejército asigna 1 Héroe a 1 unidad a su elección (humano: ventana; IA: puntuación aprendida)
function assignHeroes500(D, s) {
  for (let o = 0; o < s.players.length; o++) {
    const gu = s.units.find(x => x.owner === o && x.gen && x.st !== 'dead' && genActive(s, x) && genOf(D, s, x).fx === 'heroes_per_500'); if (!gu) continue;
    const n = Math.floor((s.initial[o] || 0) / 500);
    for (let k = 0; k < n; k++) {
      const cands = s.units.filter(x => x.owner === o && x.st !== 'dead' && x.placed && !x.hero); if (!cands.length) break;
      const an = K.ask(s, o, 'hero500', { cands: cands.map(c => c.id), left: n - k, gen: gu.id }); const Wt = s._W || {};
      const sc = cands.map(c => (C(D, c).cost / 100) * (Wt.heroCost || 1) + C(D, c).life * 0.15 + (c.gen ? 0.4 : 0));
      const t = (an != null && U(s, an)) || cands[K.softIdx(s, sc, 0.6)]; t.hero = true;
      log(s, `${s.players[o].name}: ${genOf(D, s, gu).name} asigna un Héroe a ${C(D, t).name}`, { kind: 'event', u: t.id });
    }
  }
}
export function setGeneral(D, s, uid) {
  const u = U(s, uid); if (s.phase !== 'general' || u.owner !== s.genTurn) throw new Error('General ilegal'); if (s.genPlaced[u.owner]) throw new Error('ya colocado'); if (u.gen) throw new Error('ya es general');
  const ids = [s.players[u.owner].gen, ...(s.players[u.owner].gens2 || [])]; s.genCount = s.genCount || s.players.map(() => 0); const k = s.genCount[u.owner]++;
  u.gen = true; u.gcard = ids[k]; u.gstat = 'ok'; if (s.genCount[u.owner] >= ids.length) s.genPlaced[u.owner] = true; log(s, `${s.players[u.owner].name} sitúa a su General con ${C(D, u).name}`);
  // al colocar el último de ambos, empieza la partida
  if (s.genPlaced.every(Boolean)) {
    // jugador inicial: 1d6 + liderazgo (el bando ganador juega todos sus turnos aliados seguidos)
    let w; do { const rs = s.players.map((_, o) => d6(s) + leadership(D, s, o)); const mx = Math.max(...rs); const ws = rs.map((r, i) => i).filter(i => rs[i] === mx); w = ws.length === 1 ? ws[0] : -1; } while (w < 0);
    if (s.cfg.first != null && s.cfg.first < NP0(s)) w = s.cfg.first; else if (s.fort && NP0(s) === 2) w = 0;
    const tw = teamOf(s, w); const tms = [...new Set(s.team)]; const ti = tms.indexOf(tw); const rot = [...tms.slice(ti), ...tms.slice(0, ti)]; s.order = rot.flatMap(x => teamOwners(s, x)); s.order = [w, ...s.order.filter(o => o !== w)];
    if (s.cfg.opts?.alternos) { const lists = rot.map(x => s.order.filter(o => teamOf(s, o) === x)); s.order = []; for (let i = 0; i < Math.max(...lists.map(l => l.length)); i++) for (const l of lists) if (l[i] != null) s.order.push(l[i]); }
    s.active = w; s.turn = 1; s.units.forEach(x => x.hidden = !!s.cfg.opts?.fog); s.initial = s.players.map((_, o) => s.units.filter(x => x.owner === o).reduce((a, x) => a + C(D, x).cost, 0));
    log(s, `Empieza ${s.players[w].name}`); TRmod.splitVillas(s);
    if (s.fort) { F.autoGarrison(D, s); F.assignRams(D, s); hideInFort(D, s); }
    for (let o = 0; o < s.players.length; o++) ensureChief(D, s, o); assignHeroes500(D, s); s.turn = 0; openTurn(D, s, w);
  } else { const ord = deployOrder(s); const i = ord.indexOf(s.genTurn); for (let k = 1; k <= ord.length; k++) { const o = ord[(i + k) % ord.length]; if (!s.genPlaced[o]) { s.genTurn = o; break; } } }
  return s;
}

// ================== TURNO ==================

// ---------- Eventos de escenario (refuerzos por dados, unidades que aparecen, colocación posterior) ----------
function evRegion(s, o, r) {
  const z = zoneOf(s, o); if (!r || r === 'zone') return z;
  if (r === 'half') { const t = sideOf(s, o); return t === 0 ? { x0: 0, x1: s.W, y0: s.H / 2 + 0.5, y1: s.H } : { x0: 0, x1: s.W, y0: 0, y1: s.H / 2 - 0.5 }; }
  if (r === 'W') return { x0: 0, x1: 3, y0: z.y0, y1: z.y1 }; if (r === 'E') return { x0: s.W - 3, x1: s.W, y0: z.y0, y1: z.y1 };
  if (r === 'any') return { x0: 0, x1: s.W, y0: 0, y1: s.H }; return r;
}
function evPlace(D, s, u, reg, minDist, center) {
  const foes = s.units.filter(x => x.placed && x.st !== 'dead' && isFoe(s, x.owner, u.owner)); const best = []; const a = faceAngle(s, u.owner);
  for (let y = reg.y0 + 0.7; y <= reg.y1 - 0.7; y += 0.5) for (let x = reg.x0 + 1.1; x <= reg.x1 - 1.1; x += 0.5) {
    const t = { ...u, x, y, a, placed: true }; if (!M.inBoard(s, t, t)) continue;
    if (s.units.some(o => o !== u && o.placed && o.st !== 'dead' && G.unitsOverlap(t, o, 0.04))) continue;
    const d = foes.length ? Math.min(...foes.map(f => G.distUnitToUnit(t, f))) : 99; if (minDist && d <= minDist) continue; best.push({ x, y, d });
  }
  if (!best.length) return false; if (center) best.sort((p, q) => Math.abs(p.x - s.W / 2) - Math.abs(q.x - s.W / 2) || (sideOf(s, u.owner) === 0 ? q.y - p.y : p.y - q.y)); else best.sort((p, q) => p.d - q.d || Math.abs(p.x - s.W / 2) - Math.abs(q.x - s.W / 2)); const b = best[0];
  u.x = b.x; u.y = b.y; u.a = a; u.placed = true; u.hidden = !!s.cfg.opts?.fog; return true;
}
// Eventos de escenario en dos tiempos (regla: lo automático se anuncia ANTES con tabla y OK; las colocaciones libres las elige el jugador)
const evDice = (s, n) => { let r = 0; for (let k = 0; k < n; k++) r += d6(s); return r; };
const evPool = (s, o) => s.units.filter(u => u.owner === o && u.reserve && !u.placed && u.st !== 'dead');
function evOk(D, s, o, e, i) {
  const p = s.players[o]; if (e.owner !== o || p.myTurn < (e.from || 1)) return false; const st = s.evState[i] = s.evState[i] || { done: 0 }; if (e.once && st.done) return false;
  if (e.t === 'late' || e.t === 'hidden') return evPool(s, o).length > 0; if (e.t === 'reserve' && e.groups) return !!(e.groups[st.k || 0] && s.fort); if (e.t === 'reserve') return evPool(s, o).length > 0; return true;
}
export function runEvents(D, s, o) {
  const evs = s.cfg.events; if (!evs || !evs.length) return; const p = s.players[o]; p.myTurn = (p.myTurn || 0) + 1; s.evState = s.evState || {};
  s.evQueue = evs.map((e, i) => i).filter(i => evOk(D, s, o, evs[i], i)); evNext(D, s, o);
}
function evTable(D, s, o, e, i) {
  const st = s.evState[i]; const L = e.label || 'Evento'; const rows = [];
  if (e.t === 'late') return { title: L, text: 'Se despliegan las unidades que faltan en tu zona de despliegue. Tú eliges dónde.', rows };
  if (e.t === 'hidden') return { title: L, text: `Colocas ${e.n || 1} unidad(es) oculta(s) a más de ${e.minDist || 0} UD del enemigo. Tú eliges dónde.`, rows };
  if (e.t === 'reserve' && e.groups) { const g = e.groups[st.k || 0]; return { title: L, text: `Tirada de llegada del grupo ${(st.k || 0) + 1} por ${g.name}: ${g.n} unidades empiezan el ascenso.`, rows: [[`${g.dice || 2}d6`, `${g.min}+`, 'llega el grupo']] }; }
  if (e.t === 'reserve') return { title: L, text: 'Refuerzos: una tirada por ruta; con éxito entra una unidad y tú eliges dónde.', rows: (e.routes || [{ name: 'Refuerzo', dice: 0 }]).map(r => r.dice ? [`${r.name}: ${r.dice}d6`, `${r.min}+`, 'entra una unidad'] : [r.name, '—', 'entra una unidad']) };
  return { title: L, text: 'Tirada del evento: con éxito aparece una unidad y tú eliges dónde.', rows: [[`${e.dice || 1}d6`, `${e.min || 1}+`, 'aparece 1 unidad']] };
}
function evNext(D, s, o) {
  while (s.evQueue && s.evQueue.length) { const i = s.evQueue.shift(); const e = s.cfg.events[i]; if (!evOk(D, s, o, e, i)) continue; const tb = evTable(D, s, o, e, i); s.pending = { kind: 'evann', who: o, ev: i, ...tb }; return; }
  s.evQueue = null;
}
export function evCandidates(D, s, u, reg, minDist, center) {
  const foes = s.units.filter(x => x.placed && x.st !== 'dead' && isFoe(s, x.owner, u.owner)); const best = []; const a = faceAngle(s, u.owner);
  for (let y = reg.y0 + 0.7; y <= reg.y1 - 0.7; y += 0.5) for (let x = reg.x0 + 1.1; x <= reg.x1 - 1.1; x += 0.5) {
    const t = { ...u, x, y, a, placed: true }; if (!M.inBoard(s, t, t)) continue;
    if (s.units.some(o => o !== u && o.placed && o.st !== 'dead' && G.unitsOverlap(t, o, 0.04))) continue;
    const d = foes.length ? Math.min(...foes.map(f => G.distUnitToUnit(t, f))) : 99; if (minDist && d <= minDist) continue; best.push({ x, y, d });
  }
  if (center) best.sort((p, q) => Math.abs(p.x - s.W / 2) - Math.abs(q.x - s.W / 2) || (sideOf(s, u.owner) === 0 ? q.y - p.y : p.y - q.y)); else best.sort((p, q) => p.d - q.d || Math.abs(p.x - s.W / 2) - Math.abs(q.x - s.W / 2)); return best;
}
function evValid(D, s, u, x, y, a, reg, minDist) {
  if (y < reg.y0 + 0.4 || y > reg.y1 - 0.4 || x < reg.x0 + 0.3 || x > reg.x1 - 0.3) return false;
  const t = { ...u, x, y, a, placed: true }; if (!M.inBoard(s, t, t)) return false;
  if (s.units.some(o => o !== u && o.placed && o.st !== 'dead' && G.unitsOverlap(t, o, 0.04))) return false;
  if (minDist) for (const f of s.units) if (f.placed && f.st !== 'dead' && isFoe(s, f.owner, u.owner) && G.distUnitToUnit(t, f) <= minDist) return false; return true;
}
function evPut(D, s, u, x, y, a) { u.x = x; u.y = y; u.a = a; u.placed = true; u.reserve = false; u.late = false; u.hidden = !!s.cfg.opts?.fog; s.deployLeft[u.owner] = (s.deployLeft[u.owner] || []).filter(q => q !== u.id); }
// El jugador acepta el anuncio: se tira / resuelve y, si hay colocaciones libres, se le piden una a una
export function evAck(D, s) {
  const p0 = s.pending; if (p0 && p0.kind === 'evann' && p0.terrDice) {
    s.pending = null; const v = evDice(s, 1); const st = Math.floor(rnd(s) * 2); const lst = v === 4 ? ['forest', 'forest'] : v === 5 ? ['forest', 'hill'] : v === 6 ? ['hill', 'hill'] : [];
    if (v === 5 && rnd(s) < 0.5) lst.reverse();
    log(s, `Terreno aleatorio: 1d6 = ${v} → ${lst.length ? (v === 4 ? '2 bosques' : v === 5 ? '1 bosque y 1 colina' : '2 colinas') : 'sin elementos de terreno'}${lst.length ? `; empieza a colocar ${s.players[st].name}` : ''}`, {});
    lst.forEach((k, j) => s.terrQueue.unshift({ kinds: [k], n: 1, reg: 'any', owner: (st + (lst.length - 1 - j)) % 2, label: 'Coloca ' + (k === 'forest' ? 'un bosque' : 'una colina') }));
    terrNext(s); return s;
  }
  const p = s.pending; if (!p || p.kind !== 'evann') throw new Error('no hay evento'); s.pending = null; const o = p.who, i = p.ev, e = s.cfg.events[i], st = s.evState[i]; const items = []; const L = e.label || 'Evento';
  const add = (u, reg, minDist, center) => { if (evCandidates(D, s, u, reg, minDist, center).length) items.push({ u: u.id, reg, minDist: minDist || 0 }); else log(s, `${L}: ${D.units[u.card].name} no tiene sitio libre`, { kind: 'event', ev: i }); };
  if (e.t === 'late') {
    const z = zoneOf(s, o); const ord = evPool(s, o).sort((a, b) => C(D, b).cost - C(D, a).cost); st.done++; log(s, `${L}: se despliegan ${ord.length} unidades restantes`, { kind: 'event', ev: i });
    const reg = { x0: 0, x1: s.W, y0: z.y0, y1: z.y1 }; for (const u of ord) add(u, evCandidates(D, s, u, reg, 0).length ? reg : evRegion(s, o, 'half'), 0, true);
  } else if (e.t === 'reserve' && e.groups) {
    const k = st.k || 0, g = e.groups[k]; const v = evDice(s, g.dice || 2); const ok = v >= g.min;
    log(s, `${L}: ${g.dice || 2}d6 = ${v} (hace falta ${g.min}+) → ${ok ? `el grupo ${k + 1} (${g.n} unidades) llega por ${g.name} y empieza el ascenso` : 'no llega ningún grupo'}`, { kind: 'event', ev: i, roll: v });
    if (ok) { st.k = k + 1; const ws = (s.fort || []).filter(q => q.t === 'wall' && q.w > q.h && q.alive); if (ws.length) { const q = ws.reduce((a, b) => (g.at === 'wallN' ? (b.y < a.y ? b : a) : (b.y > a.y ? b : a)));
      const north = g.at === 'wallN'; const us = evPool(s, o).slice(0, g.n); us.forEach((u, j) => {
        u.reserve = false; s.deployLeft[o] = s.deployLeft[o].filter(x => x !== u.id); u.a = north ? Math.PI / 2 : -Math.PI / 2; u.y = north ? q.y - G.UNIT_D / 2 - 0.03 : q.y + q.h + G.UNIT_D / 2 + 0.03;
        const cx = q.x + q.w / 2; const offs = [0, 2.1, -2.1, 4.2, -4.2].map(d => d + (us.length > 1 ? (j ? 1.05 : -1.05) : 0)); u.placed = true;
        for (const d of offs) { u.x = cx + d; if (!s.units.some(w => w !== u && w.placed && w.st !== 'dead' && G.unitsOverlap(u, w, 0.04))) break; }
        u.hidden = !!s.cfg.opts?.fog; const op = F.climbOptions(D, s, u)[0]; if (op) F.startClimb(D, s, u, op.piece);
      }); st.done++; } }
  } else if (e.t === 'reserve') {
    for (const r of e.routes || Array.from({ length: e.n || 1 }, () => ({ name: 'Refuerzo', dice: 0 }))) {
      const u = evPool(s, o).find(x => !items.some(m => m.u === x.id)); if (!u) break; let ok = true, v = 0; if (r.dice) { v = evDice(s, r.dice); ok = v >= r.min; }
      log(s, r.dice ? `${L} (${r.name}): ${r.dice}d6 = ${v} (hace falta ${r.min}+) → ${ok ? 'entra una unidad' : 'no entra'}` : `${L}: entra una unidad`, { kind: 'event', ev: i, roll: v, u: ok ? u.id : null });
      if (ok) { st.done++; add(u, evRegion(s, o, r.at), e.minDist); }
    }
  } else if (e.t === 'spawn') {
    const v = evDice(s, e.dice || 1); const ok = v >= (e.min || 1); log(s, `${L}: ${e.dice || 1}d6 = ${v} (hace falta ${e.min || 1}+) → ${ok ? 'aparece 1 unidad' : 'nada'}`, { kind: 'event', ev: i, roll: v });
    if (ok) { const idx = Math.max(0, ...s.units.filter(u => u.owner === o).map(u => +u.id.slice(1))) + 1; const u = makeUnit(D, e.card, o, idx); u.vet = e.vet || 0; u.placed = false; s.units.push(u); st.done++; add(u, evRegion(s, o, e.at), e.minDist); }
  } else if (e.t === 'hidden') {
    for (let k = 0; k < (e.n || 1); k++) { const u = evPool(s, o).find(x => !items.some(m => m.u === x.id)); if (!u) break; st.done++; add(u, evRegion(s, o, e.at || 'any'), e.minDist); }
  }
  if (items.length) { s.pending = { kind: 'evplace', who: o, ev: i, items, label: L }; return s; }
  evNext(D, s, o); return s;
}
export function evPlaceUnit(D, s, uid, x, y, a, auto) {
  const p = s.pending; if (!p || p.kind !== 'evplace') throw new Error('no hay colocación pendiente'); const it = p.items.find(m => m.u === uid); if (!it) throw new Error('unidad no pendiente'); const u = U(s, uid);
  if (auto) { const c = evCandidates(D, s, u, it.reg, it.minDist, false)[0]; if (!c) throw new Error('sin sitio'); x = c.x; y = c.y; a = faceAngle(s, u.owner); }
  a = a ?? faceAngle(s, u.owner); if (!evValid(D, s, u, x, y, a, it.reg, it.minDist)) throw new Error('posición no válida');
  evPut(D, s, u, x, y, a); log(s, `${p.label}: ${C(D, u).name} se coloca`, { kind: 'event', ev: p.ev, u: u.id }); p.items = p.items.filter(m => m.u !== uid);
  if (!p.items.length) { s.pending = null; evNext(D, s, p.who); } return s;
}
export function beginTurn(D, s) {
  const o = s.active; const p = s.players[o];
  s.phase = 'activation'; runEvents(D, s, o); p.ordersPlayed = 0; p.buen = 0; p.mal = 0; p.coord = false; s.flags.dioses = null; s.lastMoves = {}; s.lastShot = null; s.lastFight = null; s.markers = { shots: [], fights: [] };
  for (const u of s.units) if (u.owner === o) { u.act = false; u.ordered = false; u.mode = null; u.mvLeft = 0; u.moved = 0; u.turnSign = 0; u.lineCap = null; u.lineId = null; u.noShoot = false; u.noCharge = false; u.shot = false; u.fought = false; u.crossed = false; u.paso = false; u.special = false; u.retreatOnly = false; u.pursuit = 0; u.charged = false; u.freeTurn = false; u.extraStart = 0; }
  // marcador de marcha forzada se retira al volver a activar; aquí el reloj: forced se limpia cuando se activa (ver activate)
  for (const u of s.units) { u.moveFrom = null; }
  if (s.fort) F.advanceClimbs(D, s, o);
  // victoria por bajas
  const lose = (why, msg) => { if (msg) log(s, msg); loseTeam(s, teamOf(s, o), why); if (s.over) { s.phase = 'over'; return s; } advanceTurn(D, s, o); return s; };
  const ck = casualtiesTeam(D, s, o); const mates = teamOwners(s, teamOf(s, o)); const tname = mates.length > 1 ? `El bando de ${p.name}` : p.name;
  const fortDef = s.fort && s.fort[0] ? s.fort[0].owner : null; const isFortDef = fortDef != null && teamOf(s, o) === fortDef; const thr = isFortDef && !s.fort.some(q => q.atal) ? 0.75 : 0.5; // el defensor de una fortaleza chequea a partir del 75% de bajas
  if (fortDef != null && !s.fort.some(q => q.atal)) {
    // el defensor resiste si se agota el mazo de acción 2 veces (3 si el ejército pasa de 1500 puntos); el atacante gana si no quedan defensores sin huir
    const need = (s.cfg.points || 1000) > 1500 ? 3 : 2;
    if (!isFortDef && (s.flags.reshuffled || 0) >= need) return lose('El defensor resiste el asedio (mazo agotado)', 'La fortaleza resiste: se agotaron las cartas de acción');
    if (isFortDef && !teamOwners(s, fortDef).some(m => alive(s, m).some(u => u.st !== 'flee' && !u.gen))) return lose('Sin defensores en la fortaleza', 'La fortaleza queda sin defensores');
  }
  // Reglas de campaña/escenario: umbrales de liderazgo en puntos (o fracción ≤1), rendición automática y fin por mazo agotado
  const ptsLim = (v) => v == null ? null : (v <= 1 ? v * ck.tot : v);
  const lcfg = ptsLim(s.cfg.lead?.[o]), acfg = ptsLim(s.cfg.auto?.[o]);
  if (s.cfg.deckEnd && (s.flags.reshuffled || 0) >= s.cfg.deckEnd.n) { const wTeam = teamOf(s, s.cfg.deckEnd.winner); if (teamOf(s, o) !== wTeam) return lose('Se agota el mazo: llegan los refuerzos y el bando se retira', 'Se agotó el mazo de órdenes y eventos: ' + p.name + ' debe retirarse'); }
  if (acfg != null && ck.lost >= acfg) return lose('Rendición automática (pérdidas ≥ ' + Math.round(acfg) + ' pts)', `${p.name} se rinde: pérdidas de ${ck.lost} pts`);
  if (s.cfg.victory !== 'aniq' && s.cfg.victory !== 'gen' && (lcfg != null ? ck.lost >= lcfg : ck.pct >= thr)) {
    const gDown = mates.every(m => s.players[m].genStatus !== 'ok' || !genUnit(s, m));
    if (gDown) return lose('Bajas ' + (lcfg != null ? '≥ ' + Math.round(lcfg) + ' pts' : '> ' + Math.round(thr * 100) + '%') + ' con el General muerto o herido', `${p.name} pierde: bajas superiores al umbral y el General caído`);
    const r = d6(s) + d6(s); const ld = leadership(D, s, o);
    log(s, `${p.name}: bajas ${(ck.pct * 100).toFixed(0)}% — chequeo de liderazgo 2d6=${r} vs ${ld}`, { kind: 'lead', r, ld });
    if (r > ld) return lose('El ejército se retira (chequeo de liderazgo fallido)', `El ejército de ${p.name} se retira`);
  }
  if (!mates.some(m => alive(s, m).length)) return lose('Ejército aniquilado');
  // aniquilación total: todas huyendo o eliminadas
  if (s.cfg.victory === 'aniq' && mates.every(m => alive(s, m).every(u => u.st === 'flee'))) return lose('Ejército aniquilado o en huida');
  // General siempre activo
  const g = genOf(D, s, o); const gu = genUnit(s, o, D);
  for (const gx of s.units.filter(x => x.owner === o && x.gen && x.st !== 'dead')) { const gc = genOf(D, s, gx); if (genActive(s, gx) && gc.fx.includes('always_active')) activateUnit(D, s, gx, true); }
  if (s.cfg.opts?.alwaysActive) for (const gx of s.units.filter(x => x.owner === o && x.gen && x.st !== 'dead')) activateUnit(D, s, gx, true);
  if (gu && genActive(s, o) && g.fx.includes('extra_activation')) p.freeExtra = Number(g.fx.match(/extra_activation:(\d+)/)?.[1] || 0); else p.freeExtra = 0;
  p.freeCav = gu && genActive(s, o) && g.fx.includes('extra_activation_cav') ? Number(g.fx.match(/extra_activation_cav:(\d+)/)[1]) : 0;
  if (p.freeCav) p.freeExtra = 0;
  // «General siempre activado»: si su general ya activaba siempre su unidad, la regla permite activar otra unidad cualquiera adicional cada turno
  if (s.cfg.opts?.alwaysActive && s.units.some(x => x.owner === o && x.gen && x.st !== 'dead' && genActive(s, x) && genOf(D, s, x).fx.includes('always_active'))) p.freeExtra = (p.freeExtra || 0) + 1;
  s.log.push({ n: ++s.seq, t: s.turn, p: o, msg: `— Turno ${s.turn}: ${p.name} —`, kind: 'turn' });
  return s;
}
// enemigo con más cartas en mano (para Exploradores / Pérdida de órdenes)
function foeHand(s, o) { return foesOf(s, o).sort((a, b) => s.players[b].hand.length - s.players[a].hand.length)[0]; }
export function casualtiesTeam(D, s, o) { const mates = teamOwners(s, teamOf(s, o)); let lost = 0, tot = 0; for (const m of mates) { const c = casualties(D, s, m); lost += c.lost; tot += c.tot; } return { lost, tot, pct: tot ? lost / tot : 0 }; }
export function casualties(D, s, o) {
  let tot = s.units.filter(u => u.owner === o).reduce((a, u) => a + C(D, u).cost, 0); let lost = s.units.filter(u => u.owner === o && (u.st === 'dead' || u.st === 'flee')).reduce((a, u) => a + C(D, u).cost, 0);
  // «valor inicial de puntos del ejército, incluyendo al General»: el coste del General (% del ejército) también cuenta; es baja si el General ha muerto
  const gp = (s.players[o]?.gen && D.gens[s.players[o].gen]?.pct) || 0; if (gp) { const gc = Math.round(tot * gp / 100); tot += gc; if (s.players[o].genStatus === 'dead') lost += gc; }
  return { lost, tot, pct: tot ? lost / tot : 0 };
}
function activateUnit(D, s, u, free) {
  if (u.st === 'dead' || !u.placed) return false;
  if (u.forced) { u.forced = false; }
  if (u.st === 'flee') {
    if (M.inLink(s, u)) { u.act = true; return true; }
    // chequeo inmediato de moral
    const r = K.recoverFlee(D, s, u); u.act = false; if (r) { u.ordered = true; } return true;
  }
  const tryRally = u.st === 'broken' && !M.inLink(s, u) && (() => { const an = K.ask(s, u.owner, 'rally', { u: u.id }); if (an != null) return !!an; const Wt = s._W || {}; return K.pick(s, Wt.rallyYes || 1.5, Wt.rallyNo || 1, 0); })(); // chequeo opcional al activar una unidad rota
  u.act = true; if (u.stack === 'main') { const q = U(s, u.stackWith); if (q && q.st !== 'dead' && !q.act) { q.act = true; if (!q.mode) q.mvLeft = 0; log(s, `${C(D, q).name} se activa junto a su principal`, {}); } }
  if (tryRally) {
    const r = moralTry(D, s, u); if (r) { u.st = 'ok'; u.reduced = true; u.mode = 'reduced'; u.mvLeft = movePoints(D, s, u) / 2; u.noCharge = true; u.noShoot = false; log(s, `${C(D, u).name} se reorganiza`, { kind: 'recover', u: u.id }); }
  }
  if (!u.mode) { u.mvLeft = 0; }
  return true;
}
function moralTry(D, s, u) { const r = (K.applyMoralQuiet || null); const { moralCheck } = coreRef; const x = moralCheck(D, s, u, {}); log(s, `${C(D, u).name} (rota activada): chequeo ${x.r} vs ${x.m} → ${x.pass ? 'se reorganiza' : 'sigue rota'}`, { kind: 'moral', u: u.id, pass: x.pass }); return x.pass; }
import * as coreRef from './core.js';

// ================== ÓRDENES ==================
export function orderInfo(D, s, o, cardIdx) {
  const ord = D.orders[K.cardOrder(D, cardIdx)]; return ord;
}
export function orderLimit(D, s, o, ord) { return actLimit(D, s, o, ord); }
function actLimit(D, s, o, ord) {
  const n = alive(s, o).length; const ld = leadership(D, s, o);
  switch (ord.id) {
    case 'escaramuza': return 1; case 'tanteo': return 2; case 'movilizacion': { const gu = genUnit(s, o, D); return !gu || gu.st === 'flee' ? 3 : ld; } /* p.18: sin General o en Huida → 3; herido: su Liderazgo ya baja 1 */ case 'movilizacion-general': return Math.floor(n / 2);
    case 'movilizacion-total': case 'por-todos-los-dioses': return n; case 'retirada-organizada': return ld; case 'movilizacion-especial': return 2; case 'estampida': return 1; case 'movimiento-en-grupo': return 1; case 'ordenes-del-general': return n;
    case 'avance-caballeria': case 'apunten-disparen': return n; case 'cuestion-de-suerte': return 6;
  }
  return 0;
}
// unidades elegibles para una orden de activación
export function orderTargets(D, s, o, ord, cardIdx) {
  const mine = alive(s, o).filter(u => !u.ordered && u.st !== 'dead');
  switch (ord.id) {
    case 'avance-caballeria': return mine.filter(u => isMounted(D, u) && u.st !== 'flee' || (isMounted(D, u) && u.st === 'flee'));
    case 'apunten-disparen': return mine.filter(u => C(D, u).shooter && !hasAb(D, s, u, 'jabalinas'));
    case 'ordenes-del-general': { const gu = genUnit(s, o, D); if (!gu) return []; return mine.filter(u => inRadius(D, s, u)); }
    case 'estampida': case 'escaramuza': case 'tanteo': case 'movilizacion': case 'movilizacion-general': case 'movilizacion-total': case 'por-todos-los-dioses': case 'retirada-organizada': case 'movilizacion-especial': case 'cuestion-de-suerte': case 'movimiento-en-grupo': return mine;
  }
  return mine;
}
// Habilidades de General de uso voluntario (una vez por partida): Osroes I activa todas las unidades; Calgacos hace que las de su radio pasen toda la moral durante el turno que elija
export function genAbilities(D, s, o) {
  const out = []; if (s.over || s.phase !== 'activation' || o !== s.active) return out; const c = coreRef;
  for (const g of c.gensOf(s, o)) { if (!genActive(s, g)) continue; const fx = c.genOf(D, s, g).fx;
    if (fx === 'once_activate_all' && !c.usedGen(s, o, 'osroes') && orderTargets(D, s, o, D.orders['movilizacion-total']).length) out.push({ which: 'activate-all', gen: g.id, name: c.genOf(D, s, g).name });
    if (fx === 'once_auto_moral_radius' && !c.usedGen(s, o, 'calgacos')) out.push({ which: 'auto-moral', gen: g.id, name: c.genOf(D, s, g).name }); }
  return out;
}
export function genAbility(D, s, which) {
  const o = s.active, p = s.players[o]; const ab = genAbilities(D, s, o).find(x => x.which === which); if (!ab) throw new Error('habilidad de General no disponible');
  if (which === 'activate-all') { coreRef.useGen(s, o, 'osroes'); const tg = orderTargets(D, s, o, D.orders['movilizacion-total']); log(s, `${p.name}: ${ab.name} activa todas las unidades (una vez por partida)`, { kind: 'order', id: 'gen-activate-all', by: o }); for (const u of tg) { u.ordered = true; activateUnit(D, s, u, false); } }
  else { coreRef.useGen(s, o, 'calgacos'); p.autoMoral = s.turn + ':' + o; log(s, `${p.name}: ${ab.name} — durante este turno las unidades de su radio superan todos los chequeos de moral (una vez por partida)`, { kind: 'order', id: 'gen-auto-moral', by: o }); }
}
// Activación gratuita del General (Mardonio: una unidad cualquiera; Susagus: hasta 2 de caballería; «General siempre activado»: una adicional)
export function freeAct(D, s, uid) {
  if (s.phase !== 'activation') throw new Error('Solo en activación'); const o = s.active; const p = s.players[o]; const u = U(s, uid);
  if (!u || u.owner !== o || u.act || u.st === 'dead' || !u.placed) throw new Error('unidad no válida para la activación gratuita');
  const key = p.freeCav > 0 && C(D, u).mounted ? 'freeCav' : p.freeExtra > 0 ? 'freeExtra' : null; if (!key) throw new Error('sin activaciones gratuitas');
  p[key]--; activateUnit(D, s, u, true); log(s, `${p.name} activa gratis a ${C(D, u).name} (General)`, { kind: 'order', by: o }); return s;
}
// Recuperación de una unidad en huida: orientación que desee su propietario; elefantes que igualan exactamente la moral: los conductores pueden matarlos
export function respondFace(D, s, a) {
  const p = s.pending; if (!p || p.kind !== 'face') throw new Error('no hay decisión de recuperación'); const u = U(s, p.u);
  if (a.kill) { if (!p.ele) throw new Error('solo con elefantes'); log(s, `Los conductores matan a los elefantes de ${C(D, u).name}`, { kind: 'kill' }); K.kill(D, s, u, 'los conductores matan a los elefantes'); s.pending = null; return s; }
  if (a.a != null && p.face && u.st !== 'dead') { const pose = { x: u.x, y: u.y, a: G.norm(a.a) }; if (Math.abs(G.norm(pose.a - u.a)) > 1e-6) { if (!M.inBoard(s, u, pose) || !M.poseFree(s, u, pose)) throw new Error('no cabe en esa orientación'); u.a = pose.a; log(s, `${C(D, u).name} se orienta tras recuperarse`, {}); } }
  s.pending = null; return s;
}
export function playOrder(D, s, cardIdx, params = {}) {
  if (s.phase !== 'activation') throw new Error('Solo en activación');
  const o = s.active; const p = s.players[o]; const hi = p.hand.indexOf(cardIdx); if (hi < 0) throw new Error('carta no en mano');
  const ord = D.orders[K.cardOrder(D, cardIdx)]; const type = ord.type;
  let tg = (params.targets || []).map(i => U(s, i)).filter(Boolean);
  const check = (n) => { if (tg.length > n) tg = tg.slice(0, n); };
  const consume = () => { p.hand.splice(hi, 1); s.deckDiscard.push(cardIdx); p.ordersPlayed++; log(s, `${p.name} juega la orden ${ord.name}`, { kind: 'order', id: ord.id, by: o }); };
  const used = (u) => { u.ordered = true; };
  const act = (u) => { used(u); activateUnit(D, s, u, false); };
  switch (ord.id) {
    case 'avance-caballeria': case 'apunten-disparen': case 'movilizacion-total': case 'ordenes-del-general': case 'por-todos-los-dioses': case 'movilizacion-general': case 'movilizacion': case 'tanteo': case 'escaramuza': case 'retirada-organizada': {
      const elig = new Set(orderTargets(D, s, o, ord, cardIdx).map(u => u.id));
      if (['avance-caballeria', 'apunten-disparen', 'movilizacion-total', 'ordenes-del-general', 'por-todos-los-dioses'].includes(ord.id) && !(params.targets && params.targets.length)) tg = [...elig].map(i => U(s, i));
      tg = tg.filter(u => elig.has(u.id)); check(actLimit(D, s, o, ord)); if (!tg.length) throw new Error('sin objetivos');
      consume(); tg.forEach(act); if (ord.id === 'por-todos-los-dioses') s.flags.dioses = o; if (ord.id === 'retirada-organizada') tg.forEach(u => { u.retreatOnly = true; });
      break; }
    case 'movilizacion-especial': { const elig = new Set(orderTargets(D, s, o, ord).map(u => u.id)); tg = tg.filter(u => elig.has(u.id)); check(2); if (!tg.length) throw new Error('sin objetivos'); consume(); tg.forEach(u => { act(u); u.special = true; }); break; }
    case 'cuestion-de-suerte': { const elig = new Set(orderTargets(D, s, o, ord).map(u => u.id)); const r = d6(s); consume(); log(s, `Cuestión de suerte: ${r}`, {}); tg = tg.filter(u => elig.has(u.id)); check(r); tg.forEach(act); break; }
    case 'movimiento-en-grupo': { const u0 = tg[0]; if (!u0 || u0.ordered) throw new Error('elige unidad'); consume(); act(u0); for (const u of alive(s, o)) if (u !== u0 && !u.ordered && G.distUnitToUnit(u, u0) < 3) act(u); break; }
    case 'estampida': { const u0 = tg[0]; if (!u0 || u0.ordered) throw new Error('elige unidad'); consume(); act(u0); stampede(D, s, u0); break; }
    case 'paso-ligero': { if (!s.units.some(u => u.owner === o && u.ordered && u.act)) throw new Error('combínala con una orden de activar'); consume(); s.units.filter(u => u.owner === o && u.act).forEach(u => { u.paso = true; }); break; }
    case 'exploradores': { const en = s.players[foeHand(s, o)]; if (!en.hand.length) throw new Error('el enemigo no tiene cartas'); consume(); const i = Math.floor(rnd(s) * en.hand.length); const c = en.hand.splice(i, 1)[0]; p.hand.push(c); log(s, `${p.name} roba una carta al enemigo`, {}); break; }
    case 'coordinar-oficiales': consume(); p.coord = true; break;
    case 'general-veterano': consume(); p.leadBonus = Math.max(p.leadBonus, 1); break;
    case 'traslado-del-general': { const gu = genUnit(s, o, D); const t = tg[0]; if (!gu || !t || t === gu || G.distUnitToUnit(gu, t) >= 2) throw new Error('destino no válido'); consume(); gu.gen = false; t.gen = true; act(gu); act(t); break; }
    case 'perdida-de-ordenes': { const en = s.players[foeHand(s, o)]; consume(); const n = en.hand.length; en.hand.forEach(c => s.deckDiscard.push(c)); en.hand = []; for (let i = 0; i < n; i++) { const c = K.drawCard(D, s); if (c != null) en.hand.push(c); } break; }
    case 'organizar-unidades': { consume(); for (const u of alive(s, o)) if ((u.st === 'broken' || u.st === 'flee') && !u.ordered) { u.ordered = true; if (M.inLink(s, u)) continue; const x = coreRef.moralCheck(D, s, u, { mod: 1 }); log(s, `${C(D, u).name}: ${x.r} vs ${x.m} → ${x.pass ? 'se reorganiza' : 'no se recupera'}`, { kind: 'moral', u: u.id, pass: x.pass }); if (x.pass) u.st = 'ok'; } break; }
    case 'reorganizacion': { const t = tg[0]; if (!t || t.st !== 'flee' || t.ordered) throw new Error('elige unidad en huida'); consume(); t.st = 'ok'; t.ordered = true; if (params.angle != null) t.a = params.angle; log(s, `${C(D, t).name} se reorganiza`, {}); break; }
    case 'buen-augurio': consume(); p.buen = 1; break;
    case 'mal-augurio': consume(); p.mal = 1; break;
    case 'medicos-de-campana': { const t = tg[0]; if (!t || t.ordered || t.wounds < 1 || M.inLink(s, t)) throw new Error('objetivo no válido'); consume(); t.wounds -= 1; used(t); log(s, `${C(D, t).name} cura 1 herida`, {}); break; }
    case 'reforzar-unidad': { const t = tg[0]; if (!t || t.ordered || t.wounds < 1) throw new Error('objetivo no válido'); consume(); t.wounds -= Math.min(t.wounds, M.inLink(s, t) ? 1 : 2); used(t); break; }
    case 'recuperar-oficiales': { const t = tg[0]; if (!t || !t.noOff || t.ordered) throw new Error('objetivo no válido'); consume(); t.noOff = false; used(t); break; }
    case 'juntar-unidades': { if (tg.length < 2) throw new Error('elige 2 unidades'); const [a, b] = tg; if (a.ordered || b.ordered || G.distUnitToUnit(a, b) >= 1) throw new Error('no válido'); consume(); const lo = C(D, a).cost <= C(D, b).cost ? a : b, hi2 = lo === a ? b : a; K.kill(D, s, lo, 'fusionada'); hi2.wounds = Math.max(0, hi2.wounds - 2); act(hi2); break; }
    default: throw new Error('orden no implementada ' + ord.id);
  }
  return s;
}
function stampede(D, s, u0) {
  const near = s.units.filter(x => x.st !== 'dead' && x.placed && (C(D, x).mounted || C(D, x).ele) && G.distUnitToUnit(x, u0) <= 4 + 1e-9);
  for (const x of near) {
    const r = coreRef.moralCheck(D, s, x, { mod: isMounted(D, x) ? -2 : 0 }); log(s, `Estampida: ${C(D, x).name} chequea ${r.r} vs ${r.m} → ${r.pass ? 'resiste' : 'rota y huye'}`, { kind: 'moral', u: x.id, pass: r.pass });
    if (!r.pass) { if (x.st === 'dead') continue; x.st = 'broken'; K.startFlee(D, s, x, { voluntary: true }); }
  }
}
export function playableOrders(D, s, o) { return s.players[o].hand.map((c, i) => ({ c, ord: D.orders[K.cardOrder(D, c)] })); }

// ================== MOVIMIENTO ==================
function exemptReduced(D, s, u) { return hasAb(D, s, u, 'hostigadores') || hasAb(D, s, u, 'maniobrables'); }
export function mvBudget(D, s, u, mode) {
  const mv = movePoints(D, s, u);
  if (u.special) return mode === 'reduced' ? mv : mv * 2;
  if (mode === 'forced') return mv * 2; if (mode === 'reduced') return hasAb(D, s, u, 'hostigadores') ? mv : mv / 2; return mv;
}
// Opciones disponibles para una unidad en fase de movimiento (o hostigadores)
// Avance en línea: todos los movimientos de la línea van en la misma dirección (tolerancia 20º) y no superan al más lento
function lineAligned(s, u, pose) {
  const g = s.lines && s.lines[u.lineId]; if (!g) return true;
  const dx = pose.x - u.x, dy = pose.y - u.y; if (Math.hypot(dx, dy) < 0.05) return true; if (g.dir == null) return true;
  return G.angleDiff(Math.atan2(dy, dx), g.dir) <= (20 * Math.PI) / 180 + 1e-6;
}
// libro p.14: «si se gira varias veces se hará siempre hacia el mismo lado, girando sobre la misma esquina y en el mismo sentido (no se permite el zigzagueo)»
export function turnSignOf(u, pose) {
  const da = G.norm(pose.a - u.a); if (Math.abs(da) < 1e-3) return 0;
  if (Math.abs(da) > Math.PI - 0.02) { const r = G.right(u.a); const lat = (pose.x - u.x) * r.x + (pose.y - u.y) * r.y; return Math.abs(lat) > 0.05 ? (lat > 0 ? 1 : -1) : 0; }
  return da > 0 ? 1 : -1;
}
export function unitOptions(D, s, uid) {
  const out0 = unitOptions0(D, s, uid); const u = U(s, uid);
  const out = u && u.turnSign ? out0.filter(o => !(o.kind === 'move' && o.pose && turnSignOf(u, o.pose) === -u.turnSign)) : out0;
  if (!u || !u.lineId || !s.lines || !s.lines[u.lineId]) return out;
  return out.filter(o => !((o.kind === 'move' || o.kind === 'charge') && o.pose) || lineAligned(s, u, o.pose)).filter(o => !(o.kind === 'move' && u.lineCap != null && o.cost > u.lineCap * (o.mode === 'forced' ? 2 : 1) + 1e-6));
}
function unitOptions0(D, s, uid) {
  const u = U(s, uid); const out = []; if (!u || !u.act || u.st === 'dead' || u.st === 'flee') return out;
  const skirm = s.phase === 'skirmish';
  if (!['movement', 'skirmish'].includes(s.phase)) return out;
  if (M.inLink(s, u)) return engagedOptions(D, s, u);
  const mv = movePoints(D, s, u); const host = hasAb(D, s, u, 'hostigadores');
  const cuadro = u.form === 'cuadro';
  if (cuadro) { out.push({ id: 'form:none', kind: 'form', form: null, cost: 0, label: 'Deshacer cuadro' }); return out; }
  if (skirm) {
    if (!host || u.mvLeft <= 0 || u.mode === 'forced') return [];
    const left = u.mvLeft; const mo = M.moveOptions(D, s, u, left); for (const o of mo) out.push({ id: `m:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'move', mode: 'normal', ...o });
    if (!u.shot) for (const c of M.chargeOptions(D, s, u, left + coreRef.chargeBonus(D, s, u))) out.push({ ...c, mode: 'normal' }); // no puede cargar tras disparar
    for (const o of M.freeOptions(D, s, u, left, { rotCost: 1 })) out.push({ id: `f:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'free', mode: 'normal', ...o });
    return out;
  }
  if (!u.mode && !u.moved && !u.noMove && TRmod.abrojosNear(s, u)) out.push({ id: 'clearab', kind: 'clearab', cost: 0, label: 'Retirar abrojos (todo el turno)' });
  const canNormal = !u.mode || u.mode === 'normal'; const canReduced = !u.mode || u.mode === 'reduced'; const canForced = (!u.mode || u.mode === 'forced') && !u.form && u.moved === 0 && !u.noForced;
  const modeNow = u.mode;
  const retreat = u.retreatOnly;
  const addMoves = (mode, left) => {
    for (const o of M.moveOptions(D, s, u, left)) { if (retreat && !towardHome(s, u, o.pose)) continue; out.push({ id: `${mode[0]}:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'move', mode, ...o }); }
  };
  if (!u.noMove) {
    if (canNormal) { const left = modeNow === 'normal' ? u.mvLeft : (u.special ? mv * 2 : mv); if (left > 0 && !u.form?.match?.(/^(muro|falange)$/)) addMoves('normal', left); else if (left > 0 && u.form) addMoves('reduced', Math.min(left, mv / 2)); }
    if (canReduced && !modeNow) { addMoves('reduced', hasAb(D, s, u, 'hostigadores') ? mv : mv / 2); }
    else if (modeNow === 'reduced' && u.mvLeft > 0) addMoves('reduced', u.mvLeft);
    if (canForced && !u.special && !retreat) { const f = mv * 2; for (const o of M.moveOptions(D, s, u, f)) if (o.cost > mv + 1e-9) out.push({ id: `F:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'move', mode: 'forced', ...o }); }
    // todas direcciones (reducido; no puede cargar)
    const hostF = host || coreRef.inRadius(D, s, u, 'free_direction_move_radius'); // Hidarnes: las unidades de su radio mueven sin restricciones de dirección
    if (!modeNow || modeNow === 'reduced') { const left = modeNow === 'reduced' ? u.mvLeft : (hostF ? mv : mv / 2); if (left > 0 && !u.form) for (const o of M.freeOptions(D, s, u, left, { rotCost: hostF ? 1 : 0 })) { if (o.label === 'lateral' && !retreat || (o.label === 'lateral' && retreat && towardHome(s, u, o.pose))) out.push({ id: `A:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'free', mode: hostF ? 'normal' : 'reduced', ...o, noCharge: true }); else if (o.label !== 'lateral' && !retreat) out.push({ id: `T:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'free', mode: hostF ? 'normal' : 'reduced', ...o, noCharge: false }); } }
    // romboidales: giro libre gratis una vez por movimiento
    if (u.form === 'romb' && !u.freeTurn) for (const o of M.freeOptions(D, s, u, mv, { rotCost: 0 })) if (o.label.startsWith('giro libre')) out.push({ id: `R:${o.pose.x},${o.pose.y},${o.pose.a}`, kind: 'free', mode: 'normal', rombo: true, ...o });
  }
  // cargas
  if (!u.noCharge && !u.shot && u.mode !== 'forced' && !u.retreatOnly && !(u.special) && !(u.st === 'broken' && u.mode === 'reduced')) {
    let left; let modeC;
    const mvx = mv; const bigForm = u.form === 'muro' || u.form === 'falange';
    if (modeNow === 'normal') { left = u.mvLeft; modeC = 'normal'; } else if (modeNow === 'reduced') { left = u.mvLeft; modeC = 'reduced'; } else { left = bigForm ? mvx / 2 : mvx; modeC = bigForm ? 'reduced' : 'normal'; }
    if (u.paso && modeNow === 'reduced') { left = Math.max(left, u.mvLeft); }
    const reducedOK = modeNow === 'reduced' ? (bigForm || u.paso || u.freeTurn || u.formChanged || host) : true;
    if (left > 0 && reducedOK) for (const c of M.chargeOptions(D, s, u, left + coreRef.chargeBonus(D, s, u))) out.push({ ...c, mode: modeC });
  }
  // formaciones
  const fm = (f) => ({ id: `form:${f}`, kind: 'form', form: f });
  for (const f of ['muro', 'falange', 'cuadro', 'punta', 'romb']) if (canForm(D, s, u, f) && u.form !== f && (!modeNow || modeNow === 'reduced' || exemptReduced(D, s, u) || f === 'punta' || f === 'romb') && u.st !== 'flee') out.push({ ...fm(f), label: f });
  if (u.form) out.push({ ...fm(null), label: 'deshacer' });
  if (canForm(D, s, u, 'bravura')) out.push({ id: u.brav ? 'brav:off' : 'brav:on', kind: 'brav', on: !u.brav });
  // ampliar / acortar
  if (!u.form && (!modeNow || modeNow === 'reduced' || exemptReduced(D, s, u))) {
    for (const side of ['l', 'r']) { if (u.ext[side] < 1) out.push({ id: `ext+${side}`, kind: 'ext', side, d: 1 }); else out.push({ id: `ext-${side}`, kind: 'ext', side, d: -1 }); }
  }
  return out;
}
const towardHome = (s, u, pose) => (sideOf(s, u.owner) === 0 ? pose.y >= u.y - 0.001 : pose.y <= u.y + 0.001);

export function doOption(D, s, uid, optId, extra = {}) {
  const u = U(s, uid); const opts = unitOptions(D, s, uid); const o = opts.find(x => x.id === optId); if (!o) throw new Error('opción no disponible ' + optId);
  const mv = movePoints(D, s, u);
  const from = G.poseOf(u);
  const markMove = () => { u.moved += o.cost || 0; s.lastMoves = s.lastMoves || {}; const prev = s.lastMoves[u.id]; s.lastMoves[u.id] = { from: prev?.from || from, to: o.pose || G.poseOf(u), kind: o.kind, mode: o.mode }; };
  const setMode = (mode) => { if (s.phase === 'skirmish') return; if (!u.mode) { u.mode = mode; u.mvLeft = mvBudget(D, s, u, mode); if (u.lineCap != null) u.mvLeft = Math.min(u.mvLeft, u.lineCap); } };
  if (o.kind === 'move' || o.kind === 'free') {
    setMode(o.mode === 'forced' ? 'forced' : (o.mode || 'normal'));
    if (s.phase !== 'skirmish' && o.mode === 'forced') { u.mvLeft = (u.lineCap != null ? Math.min(mv, u.lineCap) : mv) * 2; u.forced = true; } // en un Avance en línea nadie recorre más UD que la unidad más lenta (también en marcha forzada: el doble de la más lenta)
    { const TRm = TRmod; const pa = { x: u.x, y: u.y, a: u.a }; if (['ford', 'barricada', 'zanja'].some(k => TRm.touches(s, pa, k) || TRm.touches(s, o.pose, k)) || TRm.crossesDefense(s, pa, o.pose, ['barricada', 'zanja', 'ford'])) u.crossed = true; }
    { const n = TRmod.abrojosSections(s, from, o.pose, u); if (n && !C(D, u).art && u.abrojosT !== s.turn) { u.abrojosT = s.turn; let w = 0; const rolls = []; for (let i = 0; i < n; i++) { const r = d6(s); rolls.push(r); if (r === 6) w++; } log(s, `${C(D, u).name} cruza abrojos (${n} secciones): ${rolls.join(',')} → ${w} heridas`, { kind: 'abrojos', u: u.id, n, rolls, w, from: { x: from.x, y: from.y, a: from.a }, to: { x: o.pose.x, y: o.pose.y, a: o.pose.a }, turn: s.turn }); u.pendingAbrojos = w; } }
    { const g = u.lineId && s.lines && s.lines[u.lineId]; if (g && g.dir == null) { const dx = o.pose.x - u.x, dy = o.pose.y - u.y; if (Math.hypot(dx, dy) >= 0.3) { g.dir = Math.atan2(dy, dx); log(s, 'La línea avanza en una dirección común', {}); } } }
    { // atravesar unidades amigas (regla): si quien atraviesa está rota o en huida, la atravesada se rompe; si atraviesa a una Rota, también pasa a Rota
      const n = Math.max(2, Math.ceil(G.dist(from, o.pose) / 0.35)); const crossed = new Set();
      for (let i = 1; i <= n; i++) { const tt = i / n; const p = { ...u, x: from.x + (o.pose.x - from.x) * tt, y: from.y + (o.pose.y - from.y) * tt, a: o.pose.a }; for (const q of [...s.units].sort((x, y) => (x.id < y.id ? -1 : 1))) if (q !== u && q.placed && q.st !== 'dead' && !isFoe(s, q.owner, u.owner) && G.unitsOverlap(p, q, 0.06)) crossed.add(q); } // en el mismo paso, orden por id: el resultado no puede depender del orden interno del array
      const inFortMove = s.fort && F.insideFort(s, o.pose) && F.insideFort(s, from); // dentro de la fortaleza se atraviesa a las amigas sin romperlas
      if (!inFortMove) for (const q of crossed) { if ((u.st === 'broken' || u.st === 'flee') && q.st === 'ok') { q.st = 'broken'; log(s, `${C(D, q).name} se rompe al ser atravesada por ${C(D, u).name} (rota)`, {}); } else if ((q.st === 'broken' || q.st === 'flee') && u.st === 'ok') { u.st = 'broken'; log(s, `${C(D, u).name} se rompe al atravesar a ${C(D, q).name} (rota)`, {}); } }
    }
    stackMoved(D, s, u, o.pose);
    if (o.kind === 'move') { const ts = turnSignOf(u, o.pose); if (ts) u.turnSign = ts; }
    u.x = o.pose.x; u.y = o.pose.y; u.a = o.pose.a; u.mvLeft = Math.max(0, +(u.mvLeft - o.cost).toFixed(3)); markMove(); overlapFix(D, s, u);
    if (u.pendingAbrojos) { const w = u.pendingAbrojos; u.pendingAbrojos = 0; K.wound(D, s, u, w, 'abrojos'); if (u.st !== 'dead') K.applyMoral(D, s, u, {}); }
    if (TRmod.touches(s, o.pose, 'ford') && u.form) { log(s, `${C(D, u).name} pierde su formación en el vado`, {}); u.form = null; }
    log(s, `${C(D, u).name} ${o.mode === 'forced' ? 'marcha forzada' : o.kind === 'free' ? 'maniobra' : 'avanza'} (${(o.cost || 0).toFixed(1)} UD)`, { kind: 'move', u: u.id, from, to: { x: u.x, y: u.y, a: u.a }, mode: o.mode, cost: o.cost, lab: o.label });
    if (o.kind === 'free') { if (o.noCharge) u.noCharge = true; if (o.label.startsWith('giro libre') && !o.rombo) u.freeTurn = true; if (o.rombo) u.freeTurn = true; }
    if (!hasAb(D, s, u, 'hostigadores') && !(u.mode === 'reduced') && C(D, u).shooter && u.mode === 'normal') u.noShoot = true;
    if (u.mode === 'forced') u.noShoot = true; if (C(D, u).art) u.noShoot = true;
    if (hasAb(D, s, u, 'hostigadores')) { const used = Math.ceil(u.moved * 2) / 2; u.frac = used; if (s.phase === 'movement') { u.mvLeft = Math.max(0, mv - used); } }
    return s;
  }
  if (o.kind === 'charge') {
    const t = U(s, o.target);
    const g = genOf(D, s, t.owner);
    if (genActive(s, t.owner) && g.fx === 'enemy_charge_moral' && t.gen) { const r = coreRef.moralCheck(D, s, u, {}); log(s, `${C(D, u).name} debe superar moral para cargar (${r.r} vs ${r.m})`, {}); if (!r.pass) { u.noCharge = true; u.mode = u.mode || 'normal'; u.mvLeft = 0; return s; } }
    setMode(o.mode === 'reduced' ? 'reduced' : 'normal');
    stackMoved(D, s, u, o.pose);
    u.x = o.pose.x; u.y = o.pose.y; u.a = o.pose.a; markMove(); u.mvLeft = 0; u.charged = true; u.noShoot = true;
    const l = M.addLink(s, u.id, t.id, o.touch, { front: o.side === 'front' ? o.contact : 0, back: 0, left: 0, right: 0 }, { init: u.id, fresh: true });
    // el defensor tiene en contacto sus secciones frontales solo si el atacante lo hace por su frente; si no, 0 y los dados vienen del atacante
    l.na = Object.values(l.tb).reduce((a, b) => a + b, 0); l.nb = Object.values(l.ta).reduce((a, b) => a + b, 0);
    // si ataca por frente, el defensor tiene 'contact' secciones; el atacante tiene tb total
    l.fresh = true; l.init = u.id;
    log(s, `${C(D, u).name} carga contra ${C(D, t).name} (${o.side}${o.wrap ? ', envolviendo' : ''}, ${o.dice} secciones)`, { kind: 'charge', u: u.id, t: t.id });
    // cargar sobre marcadores de sección de una unidad ampliada por su lateral: se eliminan y cada uno causa 1 herida automática
    if ((o.side === 'left' || o.side === 'right') && t.ext && t.ext[o.side === 'left' ? 'l' : 'r'] > 0) { // las claves de ampliada son l/r (p.20: cargar por el lado sobre secciones ampliadas)
      const ek = o.side === 'left' ? 'l' : 'r'; const n = t.ext[ek]; t.ext[ek] = 0; let left = n;
      for (const lk of M.unitLinks(s, t.id)) { if (lk === l || left <= 0) continue; const own = lk.a === t.id ? 'na' : 'nb'; const k = Math.min(left, lk[own]); lk[own] -= k; left -= k; }
      log(s, `${C(D, u).name} elimina ${n} marcador${n > 1 ? 'es' : ''} de sección de ${C(D, t).name}: ${n} herida${n > 1 ? 's' : ''} automática${n > 1 ? 's' : ''}`, {});
      K.wound(D, s, t, n, 'carga sobre sección');
    }
    if (o.side !== 'front') hitWrapMarkers(D, s, u, t, l);
    return s;
  }
  if (o.kind === 'form') {
    const exempt = exemptReduced(D, s, u) || o.form === 'punta' || o.form === 'romb' || !o.form;
    if (!exempt) setMode('reduced'); else if (!u.mode) setMode('normal');
    u.form = o.form; u.ext = { l: 0, r: 0 }; if (o.form && !exempt) u.noShoot = true; else if (o.form && !hasAb(D, s, u, 'maniobrables') && !hasAb(D, s, u, 'hostigadores')) u.noShoot = true;
    u.formChanged = true; if (o.form === 'cuadro') { u.mvLeft = 0; u.noMove = true; }
    log(s, `${C(D, u).name} adopta ${o.form || 'formación normal'}`, {}); return s;
  }
  if (o.kind === 'clearab') { const q = TRmod.abrojosNear(s, u); if (!q) throw new Error('sin abrojos'); s.terrain.splice(s.terrain.indexOf(q), 1); u.mode = 'reduced'; u.mvLeft = 0; u.noMove = true; u.noCharge = true; u.noShoot = true; log(s, `${C(D, u).name} retira los abrojos`, {}); return s; }
  if (o.kind === 'brav') { u.brav = o.on; return s; }
  if (o.kind === 'ext') {
    const nu = { ...u, ext: { ...u.ext, [o.side]: u.ext[o.side] + o.d } };
    if (M.inLink(s, u)) { if (o.d > 0) throw new Error('trabada: no puede ampliar');
      const lk = M.unitLinks(s, u.id); const used = lk.reduce((a, l) => a + (l.a === u.id ? l.na : l.nb), 0); const lost = Math.max(0, used - sectionsFront(nu));
      u.ext = nu.ext; let left = lost; for (const l of lk) { const k = Math.min(left, l.a === u.id ? l.na : l.nb); if (l.a === u.id) l.na -= k; else l.nb -= k; left -= k; if (k) freeAttack(D, s, U(s, M.other(l, u.id)), u, k, 'acortar'); if (u.st === 'dead') break; }
      if (u.st !== 'dead') { if (!u.mode) setMode('reduced'); u.noCharge = true; } return s; }
    if (o.d > 0) { for (const e of s.units) { if (e === u || e.st === 'dead' || !e.placed) continue; if (G.unitsOverlap(nu, e, 0.03)) throw new Error('no hay espacio'); } if (!M.inBoard(s, nu, nu)) throw new Error('fuera del campo'); }
    if (!exemptReduced(D, s, u)) setMode('reduced'); else if (!u.mode) setMode('normal');
    if (!hasAb(D, s, u, 'maniobrables')) u.noCharge = true; // solo Maniobrables pueden cargar tras ampliar/acortar
    u.ext = nu.ext; return s;
  }
  return engagedDo(D, s, u, o, extra);
}

// ----- unidades trabadas -----
function ownLinkGeom(D, s, u, l) {
  // mejor (lado, desplazamiento) del enemigo que reproduce la pose actual de u
  const e = U(s, M.other(l, u.id)); let best = null;
  for (const side of M.SIDE_NAMES) { const m = M.slotsOf(e, side), S = sectionsFront(u); for (let off = -(S - 1); off <= m - 1; off++) { const cp = M.contactPose(u, e, side, off); const d = G.dist(cp.pose, u) + Math.abs(G.norm(cp.pose.a - u.a)) * 1.2; if (!best || d < best.d) best = { d, side, off, cp }; } }
  return best && best.d < 0.6 ? best : null;
}
function frontalOnly(s, u, links) { return links.every(l => (l.a === u.id ? l.na : l.nb) > 0); }
// Recolocación (libro p.22-23): mejor pose de contacto con el enemigo tras girar 90º (izquierda/derecha) o 180º; null si no hay espacio libre
function relocBest(s, u, e, turn) {
  if (turn === '180') { // libro p.23: «poner la carta en la misma posición en la que estaba, simplemente cambiando su orientación»
    const pose = { x: u.x, y: u.y, a: G.norm(u.a + Math.PI) }; if (!M.inBoard(s, u, pose) || !M.poseFree(s, u, pose, [e.id])) return null; return { cp: { pose, contact: 0 }, flip: true };
  }
  const th = turn === 'L90' ? -90 * DEG : turn === 'R90' ? 90 * DEG : Math.PI; const target = G.norm(u.a + th); let best = null;
  for (const side of M.SIDE_NAMES) { const m = M.slotsOf(e, side), S = sectionsFront(u); for (let off = -(S - 1); off <= m - 1; off++) { const cp = M.contactPose(u, e, side, off); if (Math.abs(G.norm(cp.pose.a - target)) > 12 * DEG) continue; if (!M.inBoard(s, u, cp.pose) || !M.poseFree(s, u, cp.pose, [e.id])) continue; const d = G.dist(cp.pose, u); if (!best || cp.contact > best.cp.contact || (cp.contact === best.cp.contact && d < best.d)) best = { cp, side, off, d }; } }
  return best;
}
export function engagedOptions(D, s, u) {
  const out = []; const links = M.unitLinks(s, u.id); const blocked = M.isBlocked(s, u);
  const bravOK = canForm(D, s, u, 'bravura'); if (bravOK) out.push({ id: u.brav ? 'brav:off' : 'brav:on', kind: 'brav', on: !u.brav });
  // recolocar 90º / 180º: «debe disponer de espacio libre»; una unidad atacada por el flanco o la retaguardia es precisamente la que se recoloca (libro p.22-23)
  if (links.length === 1) { const e1 = U(s, M.other(links[0], u.id)); for (const k of ['L90', 'R90', '180']) if (relocBest(s, u, e1, k)) out.push({ id: 'reloc:' + k, kind: 'reloc', turn: k }); }
  if (blocked) return out;
  // envolver: al menos una sección frontal en contacto y alguna libre
  const used = links.reduce((a, l) => a + (l.a === u.id ? l.na : l.nb), 0); const S = sectionsFront(u);
  if (S > used && links.length === 1) {
    const l = links[0]; const g = ownLinkGeom(D, s, u, l);
    if (g) { const e = U(s, M.other(l, u.id)); const cp = g.cp; const wrapS = Math.min(cp.leftStart, 4), wrapE = Math.min(cp.leftEnd, 4);
      if (wrapS + wrapE > 0) { const cur = l.a === u.id ? l.tb : l.ta; const free = (wrapS + wrapE); out.push({ id: 'wrap', kind: 'wrap', link: l, cost: 0, geo: { side: g.side, off: g.off, ws: wrapS, we: wrapE }, label: 'Envolver' }); } }
  }
  // acortar formación ampliada estando trabada (ataque gratuito por sección en contacto)
  if (!u.form) for (const side of ['l', 'r']) if (u.ext[side] > 0) out.push({ id: `ext-${side}`, kind: 'ext', side, d: -1, engaged: true });
  // retirarse
  out.push({ id: 'retire', kind: 'retire', label: 'Retirarse' });
  // replegarse (frontal)
  const frontal = links.every(l => { const t = M.touchedOn(l, M.other(l, u.id)); return (l.a === u.id ? l.tb : l.ta); });
  const mvh = movePoints(D, s, u) / 2; const fbk = G.fwd(u.a); const fbIgn = [...links.map(l => M.other(l, u.id)), ...(u.garr ? s.units.filter(x => x.id !== u.id && sameTeam(s, x.owner, u.owner)).map(x => x.id) : [])];
  // libro p.24: «moverá hasta la mitad de su capacidad de movimiento» hacia atrás, sin giros: cualquier distancia (a pasos de 0,5 UD) hasta ese máximo
  if (!blocked && frontalOnly(s, u, links)) for (let d = mvh; d >= 0.5 - 1e-9; d -= 0.5) { const fnp = { x: u.x - fbk.x * d, y: u.y - fbk.y * d, a: u.a }; if (M.inBoard(s, u, fnp) && M.poseFree(s, u, fnp, fbIgn)) out.push({ id: d === mvh ? 'fallback' : 'fallback:' + d, kind: 'fallback', cost: d, label: 'Replegarse' }); }
  return out;
}

// ataque gratuito de 1 dado por sección retirada (sin eventos; el daño no cuenta para el chequeo de moral del siguiente combate)
function freeAttack(D, s, e, u, n, why) {
  if (n <= 0) return 0; const att = coreRef.attackStats(D, s, e, { contact: true, vs: u }); const defv = coreRef.defStats(D, s, u, { vs: e });
  const hit = (r, b, tt) => r === 6 || (r !== 1 && r + b > tt); let h = 0, w = 0; const rolls = [], wr = []; for (let i = 0; i < n; i++) { const r = d6(s); rolls.push(r); if (hit(r, att[0], defv[0])) h++; } for (let i = 0; i < h; i++) { const r = d6(s); wr.push(r); if (hit(r, att[1], defv[1])) w++; }
  log(s, `Ataque gratuito de ${C(D, e).name} (${n} dado${n > 1 ? 's' : ''}, ${why}): ${w} heridas`, { kind: 'free', e: e.id, u: u.id, dice: n, rolls, wr, hits: h, wounds: w, att, def: defv, why }); if (w) K.wound(D, s, u, w, why); return w;
}

// Carga por lateral/retaguardia sobre marcadores de Sección con los que t envuelve a otra unidad: se eliminan y cada uno causa 1 herida automática
function hitWrapMarkers(D, s, u, t, cur) {
  let killed = 0; const fp = G.footprint(u);
  for (const lk of M.unitLinks(s, t.id)) {
    if (lk === cur) continue; const isA = lk.a === t.id; const B = U(s, isA ? lk.b : lk.a); const tc = isA ? lk.tb : lk.ta; const own = isA ? 'na' : 'nb';
    const sides = ['front', 'back', 'left', 'right']; const main = sides.reduce((a, k) => (tc[k] > tc[a] ? k : a), 'front'); if (!tc[main]) continue;
    for (const endKey of ['start', 'end']) {
      const Y = M.SIDES[main][endKey]; const c = tc[Y]; if (!c) continue;
      const rs = M.wrapRects(B, main, endKey, c); let hit = 0; for (const r of rs) if (fp.some(f => G.rectsOverlap(f, r))) hit++;
      if (hit) { tc[Y] -= hit; lk[own] = Math.max(0, lk[own] - hit); killed += hit; }
    }
  }
  if (killed) { log(s, `${C(D, u).name} elimina ${killed} marcador${killed > 1 ? 'es' : ''} de envolver de ${C(D, t).name}: ${killed} herida${killed > 1 ? 's' : ''} automática${killed > 1 ? 's' : ''}`, {}); K.wound(D, s, t, killed, 'carga sobre sección'); }
}

// Replegarse: cada enemigo en contacto elige mantener la posición o seguir (mantener el contacto)
function fallbackNext(D, s, uid, rest, v, d) {
  while (rest.length) {
    const eid = rest[0]; const u = U(s, uid), e = U(s, eid); const l = M.unitLinks(s, uid).find(x => M.other(x, uid) === eid);
    if (!l || e.st === 'dead') { rest = rest.slice(1); continue; }
    const emv = movePoints(D, s, e);
    if (emv <= 0 || M.isBlocked(s, e) || e.climb) { fallbackApply(D, s, uid, eid, false, v, d); rest = rest.slice(1); continue; }
    s.pending = { kind: 'follow', who: e.owner, u: uid, e: eid, rest: rest.slice(1), v, d, emv: +emv.toFixed(2) }; return;
  }
}
function fallbackApply(D, s, uid, eid, follow, v, d) {
  const u = U(s, uid), e = U(s, eid); const l = M.unitLinks(s, uid).find(x => M.other(x, uid) === eid); if (!l) return;
  if (!follow) { M.dropLink(s, l); l.fresh = false; u.ext = { l: 0, r: 0 }; e.ext = { l: 0, r: 0 }; log(s, `${C(D, e).name} mantiene la posición; ${C(D, u).name} se repliega y rompe el contacto`, {}); return; }
  const emv = movePoints(D, s, e); const k = Math.min(1, emv / d); const full = emv >= d - 1e-9;
  let en = { x: e.x + v.x * k, y: e.y + v.y * k, a: e.a };
  if (!M.inBoard(s, e, en) || !M.poseFree(s, e, en, [uid])) { M.dropLink(s, l); l.fresh = false; log(s, `${C(D, e).name} no puede seguir el repliegue`, {}); return; }
  e.x = en.x; e.y = en.y; if (e.garr) e.garr = null; if (e.climb) e.climb = null;
  if (full) log(s, `${C(D, e).name} sigue al repliegue`, {}); else { M.dropLink(s, l); l.fresh = false; log(s, `${C(D, e).name} sigue el repliegue hasta su máximo (${emv}) pero pierde el contacto`, {}); }
}
export function respondFollow(D, s, follow) {
  const p = s.pending; if (!p || p.kind !== 'follow') throw new Error('no hay decisión de repliegue');
  s.pending = null; fallbackApply(D, s, p.u, p.e, !!follow, p.v, p.d); fallbackNext(D, s, p.u, p.rest, p.v, p.d); return s;
}
function engagedDo(D, s, u, o, extra) {
  if (o.kind === 'wrap') {
    const l = o.link; const e = U(s, M.other(l, u.id)); const g = o.geo;
    // comprobar espacio de marcadores
    const rects = [...M.wrapRects(e, g.side, 'start', g.ws), ...M.wrapRects(e, g.side, 'end', g.we)];
    const adjS = M.SIDE_NAMES.length; let wsOK = g.ws, weOK = g.we;
    for (const [k, endk, n] of [['start', 'start', g.ws], ['end', 'end', g.we]]) { const rs = M.wrapRects(e, g.side, endk, n); for (const r of rs) for (const x of s.units) { if (x === e || x === u || x.st === 'dead' || !x.placed) continue; if (G.unitsOverlap({ ...r }, x, 0.05)) { if (k === 'start') wsOK = 0; else weOK = 0; } } }
    const touch = { front: 0, back: 0, left: 0, right: 0 };
    const sideStart = { front: 'left', back: 'right', left: 'back', right: 'back' }[g.side], sideEnd = { front: 'right', back: 'left', left: 'front', right: 'front' }[g.side];
    touch[sideStart] += wsOK; touch[sideEnd] += weOK;
    const cur = l.a === u.id ? l.tb : l.ta; for (const k of M.SIDE_NAMES) cur[k] = Math.max(cur[k], touch[k]);
    l.na = Object.values(l.tb).reduce((a, b) => a + b, 0); l.nb = Object.values(l.ta).reduce((a, b) => a + b, 0);
    log(s, `${C(D, u).name} envuelve a ${C(D, e).name} (${wsOK + weOK} secciones más)`, { kind: 'wrap', u: u.id });
    return s;
  }
  if (o.kind === 'retire') {
    const links = M.unitLinks(s, u.id).slice(); log(s, `${C(D, u).name} se retira del combate`, { kind: 'retire', u: u.id });
    let dead = false;
    for (const l of links) { const e = U(s, M.other(l, u.id)); const n = l.a === e.id ? l.na : l.nb; if (!n) continue; const att = coreRef.attackStats(D, s, e, { contact: true, vs: u }); const defv = coreRef.defStats(D, s, u, { vs: e, sidePen: coreRef.sidePenalty(M.touchedOn(l, u.id)) });
      const hit = (r, b, t) => r === 6 || (r !== 1 && r + b > t); let w = 0; let h = 0; const rolls = [], wr = []; for (let i = 0; i < n; i++) { const r = d6(s); rolls.push(r); if (hit(r, att[0], defv[0])) h++; } for (let i = 0; i < h; i++) { const r = d6(s); wr.push(r); if (hit(r, att[1], defv[1])) w++; }
      log(s, `Ataque de oportunidad de ${C(D, e).name}: ${w} heridas`, { kind: 'opp', e: e.id, u: u.id, dice: n, rolls, wr, hits: h, wounds: w, att, def: defv }); u.wounds += w; if (u.wounds >= C(D, u).life) { K.kill(D, s, u, 'retirada'); dead = true; break; }
      if (w) { const r = K.applyMoral(D, s, u, {}, {}); if (u.st === 'flee') { dead = true; break; } } }
    if (!dead && u.st !== 'dead') { for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); u.act = true; u.noCharge = true; } // libro p.25: desenganchada, «puede moverse, girar, etc.»; solo el movimiento hacia atrás (todas direcciones) es reducido, salvo Hostigadores; sin cargar tras retirarse
    return s;
  }
  if (o.kind === 'fallback') {
    const links = M.unitLinks(s, u.id).slice(); const d = o.cost; const bk = G.fwd(u.a); const v = { x: -bk.x * d, y: -bk.y * d };
    const np = { x: u.x + v.x, y: u.y + v.y, a: u.a }; if (!M.inBoard(s, u, np) || !M.poseFree(s, u, np, [...links.map(l => M.other(l, u.id)), ...(u.garr ? s.units.filter(x => x.id !== u.id && sameTeam(s, x.owner, u.owner)).map(x => x.id) : [])])) throw new Error('no se puede replegar');
    const from = G.poseOf(u); u.x = np.x; u.y = np.y; if (u.garr) { u.garr = null; u.form = null; log(s, `${C(D, u).name} se repliega desde la estructura`, {}); } u.mvLeft = 0; u.mode = u.mode || 'reduced'; u.noCharge = true;
    s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from, to: G.poseOf(u), kind: 'fallback' };
    fallbackNext(D, s, u.id, links.map(l => M.other(l, u.id)), v, d); return s;
  }
  if (o.kind === 'reloc') {
    const l = M.unitLinks(s, u.id)[0]; const e = U(s, M.other(l, u.id)); const best = relocBest(s, u, e, o.turn);
    if (!best) throw new Error('no hay espacio para recolocar');
    if (best.flip) { // 180º: se invierten los lados de la unidad; sus secciones frontales tocan al enemigo solo si este la atacaba por la retaguardia
      const own = l.a === u.id ? l.na : l.nb; const ta0 = l.a === u.id ? l.ta : l.tb; const ta1 = { front: ta0.back, back: ta0.front, left: ta0.right, right: ta0.left };
      const mk = Math.max(0, own - 4); if (mk) { freeAttack(D, s, e, u, mk, 'recolocación 180°'); if (u.st === 'dead') return s; }
      const prev = G.poseOf(u); u.a = best.cp.pose.a; M.dropLink(s, l);
      const rel = { x: u.x - e.x, y: u.y - e.y }; const fx = G.fwd(e.a), rx = G.right(e.a); const pf = rel.x * fx.x + rel.y * fx.y, ps = rel.x * rx.x + rel.y * rx.y;
      const eside = Math.abs(pf) >= Math.abs(ps) ? (pf >= 0 ? 'front' : 'back') : (ps >= 0 ? 'right' : 'left');
      const tb1 = { front: 0, back: 0, left: 0, right: 0 }; if (ta1.front > 0) tb1[eside] = Math.min(ta1.front, sectionsFront(u));
      const nl = M.addLink(s, u.id, e.id, tb1, ta1, { init: l.init, fresh: false }); nl.fresh = false; log(s, `${C(D, u).name} se recoloca 180°`, { kind: 'reloc', u: u.id }); u.mvLeft = 0; u.mode = u.mode || 'reduced'; u.noCharge = true;
      s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from: prev, to: G.poseOf(u), kind: 'reloc' }; return s;
    }
    const old = s.links.indexOf(l); const prev = G.poseOf(u); u.x = best.cp.pose.x; u.y = best.cp.pose.y; u.a = best.cp.pose.a;
    const was = (l.a === u.id ? l.ta : l.tb); const k = Object.values(was).reduce((a, b) => a + b, 0) || 1;
    M.dropLink(s, l);
    const touch = { front: 0, back: 0, left: 0, right: 0 }; touch[best.side] = best.cp.contact;
    const nl = M.addLink(s, u.id, e.id, touch, { front: Math.min(best.cp.contact, k), back: 0, left: 0, right: 0 }, { init: l.init, fresh: false });
    nl.fresh = false; log(s, `${C(D, u).name} se recoloca`, { kind: 'reloc', u: u.id }); u.mvLeft = 0; u.mode = u.mode || 'reduced'; u.noCharge = true;
    s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from: prev, to: G.poseOf(u), kind: 'reloc' }; return s;
  }
  throw new Error('opción desconocida');
}

// ================== DISPARO ==================
export function canShootNow(D, s, u) {
  if (s.phase !== 'shooting' || u.owner !== s.active || !u.act || u.st === 'dead' || u.st === 'flee' || u.shot || u.ram) return false;
  const c = C(D, u); if (!c.shooter || M.inLink(s, u)) return false;
  if (u.noShoot) return false; if (u.mode === 'forced') return false;
  if (u.mode === 'normal' && !hasAb(D, s, u, 'hostigadores')) return false;
  if (c.art && u.moved > 0) return false; if (u.charged) return false; return true;
}
export function shootTargets(D, s, u) {
  const out = []; if (!canShootNow(D, s, u)) return out;
  for (const e of s.units) { if (e.owner === u.owner || e.st === 'dead' || !e.placed || M.inLink(s, e) || e.stack === 'aux' || e.coveredBy) continue; if (K.canShoot(D, s, u, e)) { const g = K.shootGeometry(D, s, u, e); out.push({ target: e.id, dist: +g.dist.toFixed(2), short: g.dist <= C(D, u).rng[1] / 2 + (shootHigher(s, u, e) ? 1 : 0) + 1e-9, obstructed: g.obstructed, side: g.side }); } }
  return out;
}
export function doShoot(D, s, uid, tid) {
  const u = U(s, uid), t = U(s, tid); if (!shootTargets(D, s, u).some(x => x.target === tid)) throw new Error('disparo ilegal');
  u.shot = true; u.act = u.act; log(s, `${C(D, u).name} apunta a ${C(D, t).name}`, { kind: 'aim', u: u.id, t: t.id });
  s.markers.shots.push({ atk: u.id, def: t.id });
  K.startFight(D, s, { type: 'shoot', atk: u.id, def: t.id }); return s;
}

// Ataques a estructuras (fortaleza): disparo (fase de disparo) o cuerpo a cuerpo (fase de combate)
import * as F from './fort.js';
import * as TRmod from './terrain.js';
export function structOptions(D, s, uid) {
  const u = U(s, uid); if (!u || u.st === 'dead' || u.owner !== s.active || (!s.fort && !s.terrain?.some(q => (q.t === 'bridge' || q.t === 'villa') && q.alive !== false))) return [];
  if (!s.fort) {
    if (s.phase === 'shooting' && !u.ram && canShootNow(D, s, u)) return [...F.structTargets(D, s, u, 'shoot').map(x => ({ ...x, mode: 'shoot' })), ...F.fireShootTargets(D, s, u)];
    if (s.phase === 'combat' && u.act && !u.fought && u.st !== 'flee' && !M.inLink(s, u) && !C(D, u).art) return [...F.structTargets(D, s, u, 'melee').map(x => ({ ...x, mode: 'melee' })), ...F.fireTargets(D, s, u), ...F.douseTargets(D, s, u)];
    return [];
  }
  if (s.phase === 'movement' && u.act) return [...F.siegeMoveOptions(D, s, u), ...F.enterOptions(D, s, u), ...F.exitOptions(D, s, u)];
  if (s.phase === 'shooting' && !u.ram && canShootNow(D, s, u)) return [...F.structTargets(D, s, u, 'shoot').map(x => ({ ...x, mode: 'shoot' })), ...F.fireShootTargets(D, s, u)];
  if (s.phase === 'combat' && (u.act || u.ram) && !u.fought && u.st !== 'flee' && !M.inLink(s, u) && !C(D, u).art) return [...F.structTargets(D, s, u, 'melee').map(x => ({ ...x, mode: 'melee' })), ...F.climbOptions(D, s, u), ...F.fireTargets(D, s, u), ...F.douseTargets(D, s, u), ...(u.act ? F.ramOptions(D, s, u) : []), ...F.assaultOptions(D, s, u)];
  return [];
}
export function doStruct(D, s, uid, pieceId, mode) {
  if (!structOptions(D, s, uid).some(x => x.piece === pieceId && x.mode === mode)) throw new Error('ataque a estructura ilegal');
  if (mode === 'enter') { F.doEnter(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'exit') { F.doExit(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'siegemove') { F.doSiegeMove(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'assault') { F.doAssault(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'dropram') { F.dropRam(D, s, U(s, uid)); return s; }
  if (mode === 'pickram') { F.pickRam(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'douse') { F.douse(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'fire') { F.attackFire(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'fshoot') { F.attackFireShoot(D, s, U(s, uid), pieceId); return s; }
  if (mode === 'climb') { F.startClimb(D, s, U(s, uid), pieceId); U(s, uid).fought = true; return s; }
  F.attackStruct(D, s, U(s, uid), pieceId, mode); return s;
}

// ================== COMBATE ==================
export function fightList(D, s) {
  const seen = new Set(); const out = [];
  s.links.forEach((l, i) => { const a = U(s, l.a), b = U(s, l.b); if (!a || !b || a.st === 'dead' || b.st === 'dead') return; if (l.done === s.turn) return; out.push({ i, link: l, a: l.a, b: l.b, optional: TRmod.inVilla(s, a) && TRmod.inVilla(s, b) }); });
  return out;
}
export function doFight(D, s, i) {
  if (s.phase !== 'combat') throw new Error('no es la fase de combate');
  const l = s.links[i]; if (!l) throw new Error('combate inexistente'); const a = U(s, l.a), b = U(s, l.b);
  const atk = a.owner === s.active ? a : b, def = atk === a ? b : a; l.done = s.turn;
  if (atk.fought && false) return s;
  // unidades en huida atrapadas se defienden con -2/-2 (ver defStats) y no hacen chequeo
  s.markers.fights.push({ atk: atk.id, def: def.id });
  K.startFight(D, s, { type: 'melee', atk: atk.id, def: def.id, link: l }); return s;
}
export function pursue(D, s, uid, optId) {
  const u = U(s, uid); if (!u.pursuit) throw new Error('sin persecución'); const budget = movePoints(D, s, u) * u.pursuit;
  const ch = M.pursueOptions(D, s, u, budget); const o = ch.find(x => x.id === optId); if (!o) throw new Error('no válido');
  if (o.pm) { u.x = o.pose.x; u.y = o.pose.y; u.a = o.pose.a; u.pursuit = 0; u.pursuitMove = false; log(s, `${C(D, u).name} avanza tras embestir (sin cargar)`, {}); return s; }
  u.x = o.pose.x; u.y = o.pose.y; u.a = o.pose.a; u.pursuit = 0; const t = U(s, o.target);
  const l = M.addLink(s, u.id, t.id, o.touch, { front: o.side === 'front' ? o.contact : 0, back: 0, left: 0, right: 0 }, { init: u.id, fresh: true }); l.fresh = true; l.init = u.id; l.done = 0;
  log(s, `${C(D, u).name} persigue y carga contra ${C(D, t).name}`, {}); return s;
}

// ================== HUIDA / FIN ==================
function runFlightPhase(D, s) {
  const o = s.active;
  const fq = s.units.filter(x => x.owner === o && x.st === 'flee' && x.placed && x.fledTurn !== s.turn);
  while (fq.length) {
    // libro p.33: «en el orden elegido por el jugador activo»: el humano decide en una ventana; la IA lo muestrea con pesos aprendibles
    let u = fq[0];
    if (fq.length > 1) { const an = K.ask(s, o, 'fleeOrder', { opts: fq.map(x => x.id) }); if (an != null) u = fq.find(x => x.id === an) || fq[0]; else { const Wf = s._W || {}; u = fq[K.softIdx(s, fq.map(x => (C(D, x).cost / 100) * (Wf.fleeFirst || 1) - (K.homeAngle(s, o) > 0 ? s.H - x.y : x.y) * 0.1), 0.6)]; } }
    fq.splice(fq.indexOf(u), 1); if (u.st !== 'flee') continue;
    if (M.inLink(s, u)) { if (!M.isBlocked(s, u)) { for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); } else { K.recoverFlee(D, s, u, { noFace: true }); continue; } } // trabada y bloqueada: si se recupera no se mueve ni gira y sigue trabada
    const rec = K.recoverFlee(D, s, u); if (rec) continue; K.fleeMove(D, s, u);
  }
}
export function endPhaseChecks(D, s) {
  const o = s.active;
  if (s.phase === 'end') return;
}
function startPhase(D, s, ph) {
  s.phase = ph; const o = s.active;
  if (ph === 'movement') {
    // impetuosas: cargan obligatoriamente
    const impQ = s.units.filter(x => x.owner === o && x.st === 'ok' && hasAb(D, s, x, 'impetuosas') && x.placed && !M.inLink(s, x) && !x.forced).sort((p, q) => (p.id < q.id ? -1 : 1)); // base por id: no depende del orden interno del array
    while (impQ.length) {
      let u = impQ[0];
      if (impQ.length > 1) { const cand = impQ.filter(x => x.st === 'ok' && !M.inLink(s, x) && M.chargeOptions(D, s, x, (x.mode && x.mode !== 'normal' ? 0 : movePoints(D, s, x)) + coreRef.chargeBonus(D, s, x)).some(c => !U(s, c.target)?.garr)); if (cand.length > 1) { const an = K.ask(s, o, 'impOrder', { opts: cand.map(x => x.id) }); if (an != null) u = cand.find(x => x.id === an) || cand[0]; else { const Wo = s._W || {}; u = cand[K.softIdx(s, cand.map(x => (C(D, x).cost / 100) * (Wo.impFirst || 1) + C(D, x).life * 0.1), 0.6)]; } } }
      impQ.splice(impQ.indexOf(u), 1); if (u.st !== 'ok' || M.inLink(s, u)) continue;
      if (!u.act) { u.act = true; }
      if (u.mode && u.mode !== 'normal') continue; if (!u.mode) { u.mode = 'normal'; u.mvLeft = movePoints(D, s, u); }
      let ch = M.chargeOptions(D, s, u, u.mvLeft + coreRef.chargeBonus(D, s, u)).filter(o => !U(s, o.target)?.garr); { const mx = {}; for (const x of ch) mx[x.target] = Math.max(mx[x.target] || 0, x.dice); ch = ch.filter(x => x.dice === mx[x.target]); } /* libro p.38: «con el máximo número de secciones» */ const Wt = s._W || {}; const kd = Math.log((Wt.impDice || 1.5) / (Wt.impNear || 1));
      if (ch.length > 1) { const sc = ch.map(x => kd * x.dice - x.cost); const i = K.softIdx(s, sc, 0.7); const [f] = ch.splice(i, 1); ch.unshift(f); } // IA: muestrea según dados frente a coste de movimiento (pesos aprendibles)
      if (ch.length) { // varios objetivos posibles: elige el propietario (humano: ventana)
        const tg = [...new Set(ch.map(x => x.target))]; const Wi = s._W || {}; let pick = ch[K.softIdx(s, ch.map(x => (C(D, U(s, x.target)).cost / 100) * (Wi.impCost || 1) + x.dice * 0.25), 0.6)];
        if (tg.length > 1) { const an = K.ask(s, o, 'imp', { u: u.id, opts: tg.map(t => { const b = ch.find(x => x.target === t); return { id: b.id, target: t, dice: b.dice, cost: b.cost }; }) }); if (an != null) pick = ch.find(x => x.id === an) || pick; }
        u.mode = null; try { doOption(D, s, u.id, pick.id); } catch (e) { if (e instanceof K.NeedDecision) throw e; /* ignorar */ } }
    }
  }
  if (ph === 'shooting') { for (const u of s.units.filter(x => x.owner === o)) { /* nada */ } }
  if (ph === 'skirmish') {
    const ms = s.cfg.opts?.faseAliada && s.tp ? s.tp.mates : [o];
    const any = s.units.some(u => ms.includes(u.owner) && u.act && hasAb(D, s, u, 'hostigadores') && u.st !== 'dead' && u.st !== 'flee' && !M.inLink(s, u) && u.mode !== 'forced' && (u.mvLeft > 0 || !u.mode));
    if (!any) return startPhase(D, s, 'combat');
    for (const u of s.units.filter(x => x.owner === o && x.act && hasAb(D, s, x, 'hostigadores'))) { const mv = movePoints(D, s, u); if (!u.mode) u.mvLeft = mv; }
  }
  if (ph === 'combat') {
    for (const l of s.links) l.done = 0;
    const ms = s.cfg.opts?.faseAliada && s.tp ? s.tp.mates : [o]; let busy = false; const keep = s.active;
    for (const m of ms) { s.active = m; if (fightList(D, s).length || ((s.fort || s.terrain?.some(q => q.t === 'bridge' || q.t === 'villa')) && s.units.some(u => u.owner === m && structOptions(D, s, u.id).length))) { busy = true; break; } }
    s.active = keep; if (!busy) return startPhase(D, s, 'flight');
  }
  if (ph === 'flight') {
    if (s.cfg.opts?.faseAliada && s.tp) { const keep = s.tp.mates[0]; for (const m of s.tp.mates) { s.active = m; runFlightPhase(D, s); if (s.over) return; } s.active = keep; s.tp.i = 0; }
    else runFlightPhase(D, s);
    if (s.over) return; return startPhase(D, s, 'end');
  }
  if (ph === 'end') { s.endState = { ordersPlayed: s.players[o].ordersPlayed, discardChosen: false }; }
  return s;
}
export function nextPhase(D, s) {
  if (s.pending) throw new Error('hay una decisión pendiente');
  const i = PHASES.indexOf(s.phase); if (i < 0) throw new Error('fase no válida');
  if (s.phase === 'movement' && s.units.some(x => x.tempOver && x.st !== 'dead' && U(s, x.tempOver) && U(s, x.tempOver).st !== 'dead' && G.unitsOverlap(x, U(s, x.tempOver), 0.04))) throw new Error('hay unidades solapadas: la segunda debe mover fuera del espacio de la primera antes de acabar la fase');
  if (s.phase === 'combat' && fightList(D, s).some(f => f.link.done !== s.turn && !f.optional)) throw new Error('quedan combates por resolver');
  if (s.phase === 'end') throw new Error('usa endTurn');
  if (s.cfg.opts?.faseAliada && s.tp) {
    const tp = s.tp; const done = s.phase;
    if (tp.i < tp.mates.length - 1) { tp.i++; s.active = tp.mates[tp.i]; return startPhase(D, s, done); }
    tp.i = 0; s.active = tp.mates[0];
  }
  return startPhase(D, s, PHASES[i + 1]);
}
// Jugadores del mismo bando pueden regalarse cartas de Acción (antes del robo de fin de turno)
export function giftCard(D, s, from, hi, to) {
  if (s.phase !== 'end' || from !== s.active) throw new Error('solo al final del turno'); if (to === from || teamOf(s, to) !== teamOf(s, from)) throw new Error('solo a un aliado');
  const p = s.players[from], q = s.players[to]; if (hi < 0 || hi >= p.hand.length) throw new Error('carta no en mano'); const [c] = p.hand.splice(hi, 1); q.hand.push(c);
  log(s, `${p.name} regala una carta de Acción a ${q.name}`, { kind: 'gift', by: from }); return s;
}
export function endTurn(D, s, choice = {}) {
  // choice: { mode:'draw3'|'discard', discard:[handIdx...], extraDiscard:[...] }
  const o = s.active; const p = s.players[o]; const ld = leadership(D, s, o);
  const draw = (n) => { for (let i = 0; i < n; i++) { const c = K.drawCard(D, s); if (c != null) p.hand.push(c); } };
  // elecciones del jugador: solo índices enteros, distintos y dentro de la mano (si no, se rechaza sin tocar el estado)
  const okIdx = (a, n) => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 0 && i < n) && new Set(a).size === a.length;
  if (choice.mode != null && choice.mode !== 'draw' && choice.mode !== 'discard') throw new Error('modo de fin de turno desconocido');
  if (choice.extraDiscard != null && !Array.isArray(choice.extraDiscard)) throw new Error('descarte de exceso inválido');
  if (p.ordersPlayed === 0 && choice.mode === 'discard' && !okIdx(choice.discard || [], p.hand.length)) throw new Error('descarte inválido: cartas inexistentes o repetidas');
  const snap = { hand: p.hand.slice(), dd: s.deckDraw.slice(), dc: s.deckDiscard.slice(), re: s.flags.reshuffled, rng: s.rng };
  if (p.ordersPlayed > 0) draw(1);
  else if (choice.mode === 'discard') { const idx = (choice.discard || []).slice().sort((a, b) => b - a); for (const i of idx) { const [c] = p.hand.splice(i, 1); s.deckDiscard.push(c); } draw(idx.length + 1); }
  else draw(3);
  const g = genOf(D, s, o); if (genActive(s, o) && g.fx === 'extra_draw:1') draw(1);
  if (p.coord) { while (p.hand.length < ld) { const c = K.drawCard(D, s); if (c == null) break; p.hand.push(c); } }
  // límite de mano
  const need = p.hand.length - ld;
  if (need > 0 && !okIdx((choice.extraDiscard || []).slice(0, need), p.hand.length)) { p.hand = snap.hand; s.deckDraw = snap.dd; s.deckDiscard = snap.dc; s.flags.reshuffled = snap.re; s.rng = snap.rng; throw new Error('descarte de exceso inválido: cartas inexistentes o repetidas'); }
  if (need > 0) { const idx = (choice.extraDiscard || []).slice(0, need); const rest = need - idx.length; const all = idx.slice().sort((a, b) => b - a); for (const i of all) { const [c] = p.hand.splice(i, 1); s.deckDiscard.push(c); } for (let k = 0; k < rest; k++) { const [c] = p.hand.splice(p.hand.length - 1, 1); s.deckDiscard.push(c); } }
  // marcador de marcha forzada se mantiene hasta reactivar; actividad de unidades
  for (const u of s.units) if (u.owner === o) { u.act = false; }
  p.buen = 0; p.mal = 0; s.flags.dioses = null;
  s.hist.push({ turn: s.turn, active: o, lastMoves: s.lastMoves, markers: s.markers }); if (s.hist.length > 4) s.hist.shift();
  s.prevMarks = { player: o, moves: s.lastMoves || {}, shots: s.markers?.shots || [], fights: s.markers?.fights || [], kills: s.kills || [], log: s.log.length }; s.kills = []; (s.prevMarksBy = s.prevMarksBy || {})[o] = s.prevMarks;
  if (s.fort) F.applyFire(D, s, o);
  advanceTurn(D, s, o); return s;
}

// ---- Avance en línea (regla opcional): descarta 2 cartas de Acción y activa una línea de unidades no trabadas
export function lineCheck(D, s, o, ids) {
  const L = ids.map(i => U(s, i)).filter(Boolean);
  if (L.length < 2 || L.length !== new Set(ids).size) return 'Elige al menos 2 unidades distintas';
  for (const u of L) { if (u.owner !== o || u.st !== 'ok' || !u.placed || u.ordered || M.inLink(s, u) || u.gen && false) return `${C(D, u).name} no puede formar parte de la línea`; }
  const nb = new Map(L.map(u => [u, { left: [], right: [] }]));
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (G.distUnitToUnit(a, b) >= 1) continue;
    const sa = G.sideOf(a, b), sb = G.sideOf(b, a); if ((sa === 'left' || sa === 'right') && (sb === 'left' || sb === 'right')) { nb.get(a)[sa].push(b); nb.get(b)[sb].push(a); }
  }
  for (const u of L) { const n = nb.get(u); if (n.left.length > 1 || n.right.length > 1) return 'Cada unidad solo se conecta con una por flanco'; }
  const seen = new Set([L[0]]), q = [L[0]]; while (q.length) { const x = q.pop(); const n = nb.get(x); for (const y of [...n.left, ...n.right]) if (!seen.has(y)) { seen.add(y); q.push(y); } }
  if (seen.size !== L.length) return 'Las unidades no forman una línea continua';
  return null;
}
export function lineAdvance(D, s, cards, ids) {
  if (s.phase !== 'activation') throw new Error('Solo en activación');
  if (!s.cfg.opts?.linea) throw new Error('Regla opcional no activa');
  const o = s.active; const p = s.players[o]; if (new Set(cards).size !== 2 || !cards.every(c => p.hand.includes(c))) throw new Error('Descarta 2 cartas de tu mano');
  const err = lineCheck(D, s, o, ids); if (err) throw new Error(err);
  const L = ids.map(i => U(s, i));
  for (const c of cards) { p.hand.splice(p.hand.indexOf(c), 1); s.deckDiscard.push(c); }
  p.ordersPlayed++; log(s, `${p.name} ordena Avance en línea con ${L.length} unidades`, { kind: 'order', id: 'avance-en-linea', by: o });
  const cap = Math.min(...L.map(u => movePoints(D, s, u)));
  s.lines = s.lines || {}; const lid = `${s.turn}-${o}`; s.lines[lid] = { dir: null, cap }; for (const u of L) { u.ordered = true; activateUnit(D, s, u, false); u.lineCap = cap; u.lineId = lid; }
  return s;
}

// Pasa el turno al siguiente jugador cuyo bando siga en pie (en «Todos contra todos» los eliminados se saltan)
function advanceTurn(D, s, o) {
  const ord = s.order || [0, 1]; let i = ord.indexOf(o); let nx = o;
  for (let k = 1; k <= ord.length; k++) { nx = ord[(i + k) % ord.length]; if (!(s.out || []).includes(teamOf(s, nx))) break; }
  // Turno aliado fase por fase: los aliados juegan cada fase uno tras otro antes de pasar a la siguiente
  if (s.cfg.opts?.faseAliada && s.tp && s.tp.mates.includes(o) && s.tp.i < s.tp.mates.length - 1) { s.tp.i++; s.active = s.tp.mates[s.tp.i]; startPhase(D, s, 'end'); return; }
  openTurn(D, s, nx);
}
// Abre el turno de nx (o de todo su bando si se juega fase por fase)
function openTurn(D, s, nx) {
  const ord = s.order || [0, 1]; s.tp = null;
  if (s.cfg.opts?.faseAliada) {
    const mates = [nx]; for (let k = 1; k < ord.length; k++) { const m = ord[(ord.indexOf(nx) + k) % ord.length]; if (teamOf(s, m) !== teamOf(s, nx) || mates.includes(m) || (s.out || []).includes(teamOf(s, m))) break; mates.push(m); }
    if (mates.length > 1) {
      s.turn++; s.tp = { mates, i: 0 };
      for (const m of mates) { s.active = m; beginTurn(D, s); if (s.over) return; if ((s.out || []).includes(teamOf(s, m))) return; }
      s.active = mates[0]; s.phase = 'activation'; return;
    }
  }
  s.active = nx; s.turn++; beginTurn(D, s);
}

// ---------- Colocación de terreno por el jugador (escenarios: «X coloca N elementos de terreno») ----------
const TSZ = { forest: [3.5, 2.2], hill: [3.5, 2.2], lake: [3, 2], villa: [3, 2.6], barricada: [2.6, 0.5], zanja: [2.6, 0.5], atalaya: [1.3, 1.3] };
function terrReg(s, o, r) { if (r === 'zone') return zoneOf(s, o); if (r === 'half') return evRegion(s, o, 'half'); if (r === 'center') return { x0: 0, x1: s.W, y0: s.H / 2 - 2.2, y1: s.H / 2 + 2.2 }; return { x0: 0, x1: s.W, y0: 0, y1: s.H }; }
export function terrStart(D, s) { s.terrain = s.terrain || []; s.terrQueue = (s.cfg.placeTerrain || []).map(e => ({ ...e })); terrNext(s); }
function terrNext(s) {
  const e = s.terrQueue && s.terrQueue.shift(); if (!e) { s.terrQueue = null; s.pending = null; return; }
  if (e.dice) { s.pending = { kind: 'evann', terrDice: true, who: 0, title: e.label || 'Terreno aleatorio', text: 'El escenario no indica terreno: se tira 1d6 y los elementos se colocan donde se quiera del campo antes del despliegue. Quién empieza a colocar se sortea.', rows: [['1-3', '—', 'sin terreno'], ['4', '—', '2 bosques'], ['5', '—', '1 bosque y 1 colina (se sortea quién coloca cada uno)'], ['6', '—', '2 colinas']] }; return; }
  const kinds = e.kinds || [e.kind]; s.pending = { kind: 'terr', who: e.owner, kinds, left: e.n || 1, upTo: !!e.upTo, reg: terrReg(s, e.owner, e.reg), regName: e.reg || 'any', label: e.label || 'Terreno', placed: 0 };
}
export function terrValid(s, kind, x, y, reg) {
  const [w, h] = TSZ[kind]; const q = { x: x - w / 2, y: y - h / 2, w, h };
  if (q.x < 0 || q.y < 0 || q.x + w > s.W || q.y + h > s.H) return false; if (x < reg.x0 || x > reg.x1 || y < reg.y0 || y > reg.y1) return false;
  if ((s.fort || []).some(p => q.x < p.x + p.w + 0.2 && p.x < q.x + w + 0.2 && q.y < p.y + p.h + 0.2 && p.y < q.y + h + 0.2)) return false;
  return !s.terrain.some(p => q.x < p.x + p.w + 0.2 && p.x < q.x + w + 0.2 && q.y < p.y + p.h + 0.2 && p.y < q.y + h + 0.2);
}
export function terrPlace(D, s, kind, x, y, auto) {
  const p = s.pending; if (!p || p.kind !== 'terr') throw new Error('no hay terreno por colocar'); if (!p.kinds.includes(kind)) throw new Error('elemento no permitido');
  if (auto) { const c = []; for (let yy = p.reg.y0; yy <= p.reg.y1; yy += 0.5) for (let xx = 0; xx <= s.W; xx += 0.5) if (terrValid(s, kind, xx, yy, p.reg)) c.push({ xx, yy }); if (!c.length) { if (p.upTo || p.placed) { terrNext(s); return s; } throw new Error('sin sitio'); } const b = c[Math.floor(rnd(s) * c.length)]; x = b.xx; y = b.yy; }
  if (!terrValid(s, kind, x, y, p.reg)) throw new Error('posición no válida'); const [w, h] = TSZ[kind];
  if (kind === 'atalaya') { s.fort = s.fort || []; const m = F.MATW.madera.tower; s.fort.push({ id: 100 + s.fort.length + 1, t: 'tower', atal: true, neutral: true, owner: -1, x: +(x - w / 2).toFixed(2), y: +(y - h / 2).toFixed(2), w, h, dur: m[0], res: m[1], dmg: 0, alive: true, mat: 'madera' }); } else s.terrain.push({ t: kind, x: +(x - w / 2).toFixed(2), y: +(y - h / 2).toFixed(2), w, h }); log(s, `${s.players[p.who].name} coloca ${{ forest: 'un bosque', hill: 'una colina', lake: 'un lago', villa: 'una villa', barricada: 'una barricada', zanja: 'una zanja', atalaya: 'una atalaya' }[kind]}`, {});
  p.left--; p.placed++; if (p.left <= 0) terrNext(s); return s;
}
export function terrDone(D, s) { const p = s.pending; if (!p || p.kind !== 'terr') throw new Error('no hay terreno por colocar'); if (!p.upTo) throw new Error('debes colocar todos los elementos'); terrNext(s); return s; }
