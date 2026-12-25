// IA de ONUS!: tres niveles (fácil / medio / difícil) con pesos aprendibles (autoaprendizaje por self-play + adaptación en navegador).
import * as E from './engine.js';
const { Core, T, K, M, G } = E;
import { pick as _pick, softIdx, shootHigher, C, U, hasAb, isMounted, isInf, alive, leadership, genUnit, genActive, attackStats, defStats, sidePenalty, movePoints, rnd, isFoe, sameTeam, teamOf, sideOf, foesOf, teamOwners , levelOf } from './core.js';

export const DEFAULT_W = { discThr: 1.4, discN: 2, discSharp: 1, pos: 0.5, hold: 0.5, bait: 0.4, sac: 0.35, obj: 0.7, defObj: 0.6, wrapYes: 1.5, wrapNo: 1, relocYes: 1.3, relocNo: 1, retireYes: 1, retireNo: 1.2, bravYes: 1.2, bravNo: 1, topStrong: 1.5, topMover: 1, vilFight: 1.2, vilNo: 1, espYes: 1.5, espNo: 1, rallyYes: 1.5, rallyNo: 1, eleYes: 1.5, eleNo: 1, rr1Yes: 1.5, rr1No: 1, fjYes: 2, fjNo: 1, heroCost: 1, gaYes: 1.2, gaNo: 1, gmYes: 1, gmNo: 1.2, impDice: 1.5, impNear: 1, rrThr: 0.5, windSt: 2, windCh: 1, fireShoot: 1.5, fireNo: 1, adv: 1.0, charge: 1.0, flank: 0.6, shoot: 1.0, safety: 0.5, range: 0.6, genSafe: 0.8, keep: 0.5, aggr: 0.5, order: 1.0, form: 0.5, support: 0.4, retreat: 0.5, cardKeep: 0.5, rrYes: 1, rrNo: 1, comboAlly: 1, comboMain: 1, impFirst: 1, fleeFirst: 1, impCost: 1, fireFocus: 1, ...PL.PLACE_W };
export const LEVELS = { easy: { noise: 1.4, skip: 0.4, depth: 0, maxAct: 2, randCharge: 0.55, noEvents: 0.75, noForm: true, name: 'easy' }, medium: { noise: 0.6, skip: 0.15, depth: 1, maxAct: 99, randCharge: 0, noEvents: 0, noForm: false, name: 'medium' }, hard: { noise: 0.3, skip: 0, depth: 2, maxAct: 99, randCharge: 0, noEvents: 0, noForm: false, name: 'hard' } };

const pOk = (bonus, target) => { let n = 0; for (let r = 1; r <= 6; r++) if (r === 6 || (r !== 1 && r + bonus > target)) n++; return n / 6; };
export const estWounds = (A, H, Dd, E_, n, mortal) => n * pOk(A, Dd) * pOk(H, E_) * (mortal ? 1.15 : 1);
const val = (D, u) => C(D, u).cost / C(D, u).life; // valor por herida

function enemiesOf(s, o) { return s.units.filter(u => isFoe(s, u.owner, o) && u.st !== 'dead' && u.placed); }
import * as FT from './fort.js';
import * as TT from './turn.js';
import * as PL from './place.js';
export function nearestEnemy(s, u, pose) {
  const r = nearestEnemy0(s, u, pose); if (!s.fort) return r; const sd = FT.structDist(s, u, pose); return sd < r.d ? { e: r.e, d: sd } : r;
}
function nearestEnemy0(s, u, pose) { let best = null, bd = 1e9; const t = { ...u, ...pose }; for (const e of enemiesOf(s, u.owner)) { const d = G.distUnitToUnit(t, e); if (d < bd) { bd = d; best = e; } } return { e: best, d: bd }; }
function myCentroid(s, o) { const l = alive(s, o); return { x: l.reduce((a, u) => a + u.x, 0) / (l.length || 1), y: l.reduce((a, u) => a + u.y, 0) / (l.length || 1) }; }
function rr(s, W, lv) { return (rnd(s) - 0.5) * 2 * lv.noise; }

// valor esperado de una carga
export function chargeValue(D, s, u, o) {
  const t = U(s, o.target); const touch = o.touch || {}; const penT = sidePenalty(touch);
  const mine = attackStats(D, s, u, { charging: true, firstFight: true, vs: t, contact: true });
  const theirs = attackStats(D, s, t, { charging: false, firstFight: true, vs: u, contact: true });
  const dT = defStats(D, s, t, { vs: u, sidePen: penT }); const dU = defStats(D, s, u, { vs: t, sidePen: 0 });
  const n = o.dice;
  const myW = estWounds(mine[0], mine[1], dT[0], dT[1], n, hasAb(D, s, u, 'mortal')); const thW = estWounds(theirs[0], theirs[1], dU[0], dU[1], n, hasAb(D, s, t, 'mortal'));
  // prioridad aproximada
  let bonus = 0; if (hasAb(D, s, u, 'embestir') && isInf(D, t)) bonus += 0.4 * thW;
  if (t.form === 'falange' && isMounted(D, u)) bonus -= 0.6 * myW;
  if (t.form === 'cuadro' && isMounted(D, u)) bonus -= 0.4 * myW;
  const lifeLeftT = C(D, t).life - t.wounds; const kill = Math.min(1, myW / Math.max(1, lifeLeftT));
  return { v: myW * val(D, t) - thW * val(D, u) + bonus * val(D, u) + kill * 20 + (t.st !== 'ok' ? 12 : 0) + (t.gen ? 25 * (myW / Math.max(1, lifeLeftT)) : 0), myW, thW };
}
export function threatAt(D, s, u, pose) { // amenaza aproximada de enemigos que pueden alcanzar esa pose
  const t = { ...u, ...pose }; let thr = 0;
  for (const e of enemiesOf(s, u.owner)) {
    if (e.st === 'flee' || M.inLink(s, e)) continue; const d = G.distUnitToUnit(t, e); const c = C(D, e);
    if ((c.mounted || c.ele) && d < c.move + 2) thr += c.cost / 100 * (isMounted(D, u) ? 0.5 : 1);
    else if (!c.shooter && d < c.move + 1.5) thr += c.cost / 250;
    if (c.shooter && d < c.rng[1]) thr += c.cost / 220 * (C(D, u).def[1] > 6 ? 0.5 : 1);
  }
  return thr;
}
function shooterGoodSpot(D, s, u, pose) { // ¿tendría blancos desde esa pose?
  const t = { ...u, ...pose }; const c = C(D, u); let best = 0;
  for (const e of enemiesOf(s, u.owner)) { if (M.inLink(s, e)) continue; const g = K.shootGeometry(D, s, t, e); if (g.dist <= c.rng[1] && g.inFront) { const q = g.dist <= c.rng[1] / 2 + (shootHigher(s, t, e) ? 1 : 0) ? 4 : 2; const att = c.rng[0]; const d = e.card ? C(D, e).def : [5, 5]; const w = estWounds(att, att, d[0], d[1], q) * val(D, e); best = Math.max(best, w); } }
  return best;
}
// Si hay un río entre la unidad y el enemigo más cercano, devuelve el centro del vado/puente más cercano (o null si ya no hace falta)
function passageGoal(s, u) {
  const rv = s.terrain && s.terrain.find(q => q.t === 'river'); if (!rv) return null; const ry = rv.y + rv.h / 2;
  const ne = nearestEnemy0(s, u, G.poseOf(u)); const e = ne && ne.e; if (!e) return null; if ((u.y < ry) === (e.y < ry)) return null;
  let best = null, bd = 1e9; for (const q of s.terrain) { if (!(q.t === 'ford' || (q.t === 'bridge' && q.alive !== false))) continue; const c = { x: q.x + q.w / 2, y: q.y + q.h / 2 }; const d = G.dist(u, c); if (d < bd) { bd = d; best = c; } }
  if (!best || bd < 1.6) return null; return best;
}
export function scoreMove(D, s, u, o, W, lv) {
  const c = C(D, u); const pose = o.pose; const here = nearestEnemy(s, u, G.poseOf(u)); const there = nearestEnemy(s, u, pose);
  let sc = 0; const shooter = c.shooter;
  const dBefore = here.d, dAfter = there.d;
  if (shooter) {
    const wantR = Math.max(2, c.rng[1] * 0.45); const err = (d) => Math.abs(d - wantR);
    sc += (err(dBefore) - err(dAfter)) * 0.6 * W.range;
    if (o.mode !== 'normal' || hasAb(D, s, u, 'hostigadores')) sc += shooterGoodSpot(D, s, u, pose) * 0.15 * W.shoot;
    else sc -= 1.0;
  } else {
    const gp = passageGoal(s, u); // con río entre medias, hay que ir primero al vado/puente
    if (gp) sc += (G.dist(G.poseOf(u), gp) - G.dist(pose, gp)) * 0.9 * W.adv * (1 + W.aggr);
    else sc += (dBefore - dAfter) * 0.7 * W.adv * (1 + W.aggr);
    if (dAfter < 0.01) sc -= 2;
  }
  if (s.fort && !shooter && !c.mounted && FT.structDist(s, u, pose) <= 0.52) sc += 2.5;
  if (s.fort && shooter && !u.garr && !c.mounted && !c.art && !c.ele) { const fc = G.frontCenter({ ...u, ...pose }); let best = 1e9; for (const q of s.fort) { if (!q.atal || !q.alive || s.units.some(x => x.garr === q.id && x.st !== 'dead')) continue; const px = Math.max(q.x, Math.min(q.x + q.w, fc.x)), py = Math.max(q.y, Math.min(q.y + q.h, fc.y)); best = Math.min(best, Math.hypot(px - fc.x, py - fc.y)); } if (best < 1e9) sc += Math.max(0, 9 - best) * 1.2; }
  if (s.fort && u.ram && !u.garr) { // portador de ariete: va a por la puerta (o el muro más cercano) y apenas teme el fuego
    const tg = s.fort.filter(q => q.alive && q.t === 'gate'); const ps = tg.length ? tg : s.fort.filter(q => q.alive);
    let b0 = 1e9, b1 = 1e9; const f0 = G.frontCenter(u), f1 = G.frontCenter({ ...u, ...pose });
    for (const q of ps) { const d = (f) => Math.hypot(Math.max(q.x, Math.min(q.x + q.w, f.x)) - f.x, Math.max(q.y, Math.min(q.y + q.h, f.y)) - f.y); b0 = Math.min(b0, d(f0)); b1 = Math.min(b1, d(f1)); }
    sc += (b0 - b1) * 1.2 * (1 + W.aggr);
  }
  { // posicionarse para decisiones futuras (pesos aprendibles): cohesión de línea, terreno elevado, cebo barato, sacrificio que protege, objetivos
    const mine = s.units.filter(x => x !== u && x.owner === u.owner && x.st !== 'dead' && x.placed); const nb = mine.filter(x => G.dist(G.poseOf(x), pose) < 1.8).length; sc += Math.min(nb, 3) * 0.12 * W.pos;
    if (levelOf(s, { ...u, ...pose }) > levelOf(s, u)) sc += 0.8 * W.hold;
    const avg = mine.reduce((a, x) => a + C(D, x).cost, 0) / (mine.length || 1); const mp = movePoints(D, s, u);
    if (c.cost < avg && !shooter && dAfter > mp * 0.6 && dAfter < mp * 1.5 && nb >= 1) sc += 0.5 * W.bait; // fuera de su alcance seguro pero dentro del de carga: fuerza al rival a decidir si carga
    if (c.cost < avg * 0.7 && there.e) { const prot = mine.find(x => C(D, x).cost > avg * 1.3 && G.dist(G.poseOf(x), pose) < 5 && G.dist(G.poseOf(x), G.poseOf(there.e)) > there.d); if (prot) sc += 0.6 * W.sac; } // tapa el camino a una pieza valiosa
    if (s.fort && !shooter) for (const q of s.fort) { if (!q.alive) continue; const own = q.t === 'siege' ? q.owner === teamOf(s, u.owner) : q.owner === teamOf(s, u.owner); const cx = q.x + q.w / 2, cy = q.y + q.h / 2; const d0 = Math.hypot(cx - u.x, cy - u.y), d1 = Math.hypot(cx - pose.x, cy - pose.y); if (own) { if (there.d < 5) sc += (d0 - d1) * 0.25 * W.defObj; } else sc += (d0 - d1) * 0.2 * W.obj; }
  }
  sc -= threatAt(D, s, u, pose) * 1.3 * W.safety * (shooter ? 1.6 : 0.8) * (u.ram ? 0.15 : 1);
  // el general no se adelanta demasiado
  if (u.gen) sc -= Math.max(0, (sideOf(s, u.owner) === 0 ? s.H - pose.y : pose.y) - 8) * 0.15 * W.genSafe * -1;
  // mantener cohesión: acercarse al centroide propio
  const cen = myCentroid(s, u.owner); sc -= G.dist(pose, cen) * 0.03 * W.support;
  // reducir/forzado
  if (o.mode === 'forced') sc -= 1.2; if (o.mode === 'reduced' && !shooter) sc -= 0.2;
  if (u.st === 'broken') sc += (sideOf(s, u.owner) === 0 ? pose.y - u.y : u.y - pose.y) * 0.6 * W.retreat;
  return sc + rr(s, W, lv);
}
// ---------- Selección de acción ----------
export function aiAction(D, s, level = 'medium', W = DEFAULT_W) {
  Object.defineProperty(s, '_W', { value: W, enumerable: false, configurable: true, writable: true });
  const lv = LEVELS[level] || LEVELS.medium; const who = E.toAct(s); if (who == null) return null;
  const p = s.players[who];
  if (s.pending?.kind === 'follow') return { t: 'follow', follow: true };
  if (s.pending?.kind === 'terr') return PL.terrChoose(D, s, W, lv);
  if (s.pending?.kind === 'face') return PL.faceChoose(D, s, W, lv, s.pending);
  if (s.pending?.kind === 'evann') return { t: 'evAck' };
  if (s.pending?.kind === 'evplace') { const it = s.pending.items[0]; const c = PL.evChoose(D, s, W, lv, it, TT.evCandidates(D, s, U(s, it.u), it.reg, it.minDist, false)); return c ? { t: 'evPlace', u: it.u, x: c.x, y: c.y } : { t: 'evPlace', u: it.u, auto: true }; }
  if (s.pending) return respondEventAI(D, s, who, lv, W);
  if (s.phase === 'deploy') return { t: 'autoDeploy', owner: s.deployTurn, plan: PL.deployPlan(s, s.deployTurn, W, lv) };
  if (s.phase === 'general') {
    const mine = s.units.filter(u => u.owner === who && u.placed && !u.gen && u.st !== 'dead');
    return { t: 'general', u: PL.generalChoose(D, s, who, W, mine).id };
  }
  // Impaciencia: si llevan varios turnos sin combate ni disparos (punto muerto por terreno/defensas), la IA se vuelve más agresiva
  { const q = s.aiQuiet = s.aiQuiet || { turn: -1, n: 0, quiet: 0 }; if (q.turn !== s.turn) { let k = 0; for (let i = q.n; i < s.log.length; i++) { const kd = s.log[i].kind; if (kd === 'melee' || kd === 'charge') k++; } q.quiet = k ? 0 : q.quiet + 1; q.n = s.log.length; q.turn = s.turn; }
    const imp = Math.min(1, Math.max(0, (q.quiet - 2) / 5)); if (imp > 0) W = { ...W, adv: W.adv * (1 + 2 * imp), charge: W.charge * (1 + 2 * imp), aggr: W.aggr + imp, safety: W.safety * (1 - 0.95 * imp), keep: W.keep * (1 - 0.8 * imp) }; }
  const a = s.active; const ph = s.phase; s.ai = s.ai || { done: {} }; const memo = s.ai;
  if (memo.turn !== s.turn || memo.player !== a) { s.ai = { turn: s.turn, player: a, done: {}, orders: 0, steps: 0 }; }
  const m = s.ai; m.steps++;
  if (m.steps > 400) return endPhaseOrTurn(D, s);
  if (ph === 'activation') return actionActivation(D, s, who, lv, W, m);
  if (ph === 'movement' || ph === 'skirmish') return actionMovement(D, s, who, lv, W, m);
  if (ph === 'shooting') return actionShooting(D, s, who, lv, W, m);
  if (ph === 'combat') return actionCombat(D, s, who, lv, W, m);
  if (ph === 'flight') return { t: 'next' };
  if (ph === 'end') return actionEnd(D, s, who, lv, W);
  return null;
}
function endPhaseOrTurn(D, s) { return s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }; }

// -------- Activación ----------
function unitPriority(D, s, u, W) {
  let p = 0; const c = C(D, u); const ne = nearestEnemy(s, u, G.poseOf(u));
  if (M.inLink(s, u)) p += 1; if (u.st === 'broken' && !M.inLink(s, u)) p += 2;
  if (c.shooter && ne.d < c.rng[1] + c.move) p += 3; p += Math.max(0, 8 - ne.d) * 0.3 + c.cost / 100;
  if (c.mounted && ne.d < c.move + 5) p += 1.5; if (u.gen) p += 0.5; if (u.st === 'flee') p += 2.5;
  return p;
}
// Avance en línea (regla opcional): busca la línea más larga entre unidades libres y descarta las 2 cartas menos útiles
function lineAction(D, s, who, my, p, minLen) {
  const free = my.filter(u => u.st === 'ok' && u.placed && !u.ordered && !M.inLink(s, u) && !u.gen).sort((a, b) => a.x - b.x); let bestL = null;
  for (let i = 0; i < free.length; i++) for (let j = free.length; j - i >= minLen; j--) { const ids = free.slice(i, j).map(u => u.id); if (!T.lineCheck(D, s, who, ids)) { if (!bestL || ids.length > bestL.length) bestL = ids; break; } }
  if (!bestL) return null;
  const cards = p.hand.map((c) => ({ c, v: (D.orders[K.cardOrder(D, c)].type === 'act' ? 2 : 1) })).sort((x, y) => x.v - y.v).slice(0, 2).map(x => x.c);
  return { t: 'lineAdvance', cards, targets: bestL };
}
function actionActivation(D, s, who, lv, W, m) {
  const p = s.players[who];
  for (const ab of T.genAbilities(D, s, who)) { // habilidades de General de una vez por partida: decisión aprendida (pesos gaYes/gaNo, gmYes/gmNo)
    m.gab = m.gab || {}; const key = ab.which + s.turn; if (m.gab[key]) continue; m.gab[key] = 1;
    if (ab.which === 'activate-all') { const n = T.orderTargets(D, s, who, D.orders['movilizacion-total']).length; if (_pick(s, W.gaYes || 1.2, W.gaNo || 1, (n - 5) * 0.35 + (s.turn > 3 ? 0.5 : 0))) return { t: 'gen', which: ab.which }; }
    else { const g = s.units.find(x => x.id === ab.gen); const near = alive(s, who).filter(u => G.distUnitToUnit(g, u) <= C(D, g).radius + 1 && (M.inLink(s, u) || nearestEnemy(s, u, G.poseOf(u)).d < 4)).length; if (_pick(s, W.gmYes || 1, W.gmNo || 1.2, near * 0.8 - 1.1)) return { t: 'gen', which: ab.which }; } }
  if ((p.freeExtra > 0 || p.freeCav > 0) && m.free !== s.turn + ':' + (p.freeExtra || 0) + (p.freeCav || 0)) { // activación gratuita del General: se elige la unidad con mayor prioridad (pesos aprendidos)
    const c = alive(s, who).filter(u => !u.act && u.placed && u.st !== 'dead' && (p.freeExtra > 0 || (p.freeCav > 0 && C(D, u).mounted))); c.sort((a, b) => unitPriority(D, s, b, W) - unitPriority(D, s, a, W));
    if (c.length && unitPriority(D, s, c[0], W) > 1.0) return { t: 'freeAct', u: c[0].id }; m.free = s.turn + ':' + (p.freeExtra || 0) + (p.freeCav || 0); }
  const tries = LEVELS.hard === lv ? 5 : 3;
  const hand = p.hand.map((c, i) => ({ c, i, ord: D.orders[K.cardOrder(D, c)] }));
  const my = alive(s, who);
  const needed = my.filter(u => !u.ordered && u.st !== 'dead' && (u.st !== 'flee' || true));
  const activeCount = my.filter(u => u.act).length;
  const want = Math.min(lv.maxAct, my.length, Math.ceil(my.length * (0.5 + 0.4 * W.aggr)));
  const pri = (xs) => xs.sort((a, b) => unitPriority(D, s, b, W) - unitPriority(D, s, a, W));
  // 1) órdenes de salud/moral/mando útiles
  const utility = [];
  for (const h of hand) {
    const o = h.ord; if (m.orders >= 4) break;
    const eligible = T.orderTargets(D, s, who, o, h.c).filter(u => !u.ordered);
    let u8 = 0, targets = null;
    switch (o.type) {
      case 'act': {
        const lim = Math.min(eligible.length, ({ 'escaramuza': 1, 'tanteo': 2 })[o.id] ?? (o.id === 'movilizacion' ? leadership(D, s, who) : o.id === 'movilizacion-general' ? Math.floor(my.length / 2) : o.id === 'movilizacion-especial' ? 2 : eligible.length));
        if (o.id === 'paso-ligero') { if (my.some(u => u.ordered && u.act) && m.orders >= 1) { u8 = 1.5; targets = []; } break; }
        if (o.id === 'retirada-organizada') { const risky = my.filter(u => u.st === 'broken'); if (risky.length > 1) { targets = pri(eligible.filter(u => u.st !== 'ok')).slice(0, lim).map(u => u.id); u8 = targets.length ? 2 : 0; } break; }
        if (o.id === 'estampida' || o.id === 'cuestion-de-suerte' || o.id === 'movimiento-en-grupo') { const t = pri(eligible.slice()); if (!t.length) break; u8 = 1 + (o.id === 'movimiento-en-grupo' ? 1.5 : 0); targets = o.id === 'estampida' ? [bestStampedeTarget(D, s, who, eligible)?.id].filter(Boolean) : o.id === 'movimiento-en-grupo' ? [t[0].id] : t.slice(0, 3).map(u => u.id); if (o.id === 'estampida' && !targets.length) u8 = 0; break; }
        const left = Math.max(0, want - activeCount); const t = pri(eligible.slice()).slice(0, lim); const impA = Math.min(1, Math.max(0, ((s.aiQuiet?.quiet || 0) - 2) / 5)); const useful = t.filter(u => unitPriority(D, s, u, W) > 1.4 * (1 - 0.95 * impA)); // punto muerto: activa también unidades de baja prioridad
        u8 = Math.min(useful.length, left || 1) + (lim >= 5 ? 0.5 : 0) - (o.id === 'movilizacion-total' || o.id === 'por-todos-los-dioses' ? Math.max(0, my.length - useful.length) * 0.35 : 0); targets = t.map(u => u.id);
        if (!targets.length) u8 = 0; break; }
      case 'salud': { const wd = eligible.filter(u => u.wounds > 0 && !M.inLink(s, u)); if (o.id === 'recuperar-oficiales') { const t = eligible.filter(u => u.noOff); if (t.length) { u8 = 1.5; targets = [t[0].id]; } break; } if (o.id === 'juntar-unidades') break; if (wd.length) { wd.sort((a, b) => b.wounds * val(D, b) - a.wounds * val(D, a)); u8 = 1 + wd[0].wounds * 0.4; targets = [wd[0].id]; } break; }
      case 'moral': {
        if (o.id === 'organizar-unidades') { const t = my.filter(u => (u.st === 'broken' || u.st === 'flee') && !M.inLink(s, u)); u8 = t.length * 1.1; targets = []; break; }
        if (o.id === 'reorganizacion') { const t = my.filter(u => u.st === 'flee' && !u.ordered); if (t.length) { t.sort((a, b) => C(D, b).cost - C(D, a).cost); u8 = 2.2; targets = [t[0].id]; } break; }
        if (o.id === 'buen-augurio') { const near = my.filter(u => nearestEnemy(s, u, G.poseOf(u)).d < 5); u8 = near.length >= 3 ? 1.4 : 0; break; }
        if (o.id === 'mal-augurio') { u8 = 1.2; break; } break; }
      case 'mando': {
        if (o.id === 'exploradores') { if (foesOf(s, who).some(f => s.players[f].hand.length)) u8 = 0.8; break; }
        if (o.id === 'coordinar-oficiales') { if (p.hand.length < leadership(D, s, who) - 1) u8 = 0.6; break; }
        if (o.id === 'general-veterano') { u8 = p.leadBonus ? 0 : 0.9; break; }
        if (o.id === 'traslado-del-general') break;
        if (o.id === 'perdida-de-ordenes') { u8 = foesOf(s, who).some(f => s.players[f].hand.length >= 4) ? 1.0 : 0.2; break; }
      }
    }
    if (u8 > 0.5) utility.push({ h, u8: u8 * W.order, targets });
  }
  utility.sort((a, b) => b.u8 - a.u8);
  // IA fácil: a veces no juega
  if (lv.noise > 1 && rnd(s) < lv.skip && m.orders >= 1) utility.length = 0;
  // en cuanto haya suficientes unidades activas, solo órdenes no activantes
  if (s.cfg.opts?.linea && !activeCount && m.orders === 0 && p.hand.length >= 5) { const la = lineAction(D, s, who, my, p, 3); if (la) { m.orders++; return la; } }
  const best = utility.find(x => { if (x.h.ord.type === 'act' && activeCount >= want && m.orders >= 1) return false; return true; });
  if (best && (best.u8 > 0.9 || (!activeCount && best.u8 > 0.5))) {
    m.orders++; const o = best.h.ord;
    return { t: 'order', card: best.h.c, targets: best.targets || [] };
  }
  if (s.cfg.opts?.linea && !activeCount && p.hand.length >= 4 && !m.lineTried) { m.lineTried = true; const la = lineAction(D, s, who, my, p, 2); if (la) return la; }
  m.orders = 99; return { t: 'next' };
}
function bestStampedeTarget(D, s, who, elig) {
  let best = null, bv = -1e9;
  for (const u of elig) { let v = 0; for (const x of s.units) { if (x.st === 'dead' || !x.placed || !(C(D, x).mounted || C(D, x).ele)) continue; if (G.distUnitToUnit(x, u) <= 4) v += sameTeam(s, x.owner, who) ? -C(D, x).cost : C(D, x).cost; } if (v > bv) { bv = v; best = u; } }
  return bv > 80 ? best : null;
}

// -------- Movimiento ----------
function actionMovement(D, s, who, lv, W, m) {
  if (s.fort && s.phase === 'movement') for (const u of alive(s, who)) { if (!u.act || u.garr || !C(D, u).shooter) continue; const key = u.id + 'enter' + s.turn; if (m.done[key]) continue; m.done[key] = true; const o = T.structOptions(D, s, u.id).find(x => x.mode === 'enter' && x.t === 'atalaya'); if (o) return { t: 'struct', u: u.id, piece: o.piece, mode: 'enter' }; }
  if (s.fort) for (const u of alive(s, who)) { if (!u.garr || !u.act) continue; const key = u.id + 'siege' + s.turn; if (m.done[key]) continue; m.done[key] = true; const o = T.structOptions(D, s, u.id).find(x => x.mode === 'siegemove' && x.dist > 0); if (o) return { t: 'struct', u: u.id, piece: o.piece, mode: 'siegemove' }; }
  const units = alive(s, who).filter(u => u.act && u.st !== 'flee' && !m.done[u.id + s.phase]);
  // orden: unidades más cercanas al enemigo primero
  units.sort((a, b) => unitPriority(D, s, b, W) - unitPriority(D, s, a, W));
  for (const u of units) {
    // unidad atascada: lleva varios turnos activa sin moverse -> más ganas de avanzar (asedios, terreno, amenazas que la frenan)
    const idle = s.aiIdle = s.aiIdle || {}; const rr0 = idle[u.id] || (idle[u.id] = { x: u.x, y: u.y, n: 0, t: -1 }); if (rr0.t !== s.turn) { rr0.t = s.turn; if (Math.hypot(u.x - rr0.x, u.y - rr0.y) < 0.05) rr0.n++; else { rr0.n = 0; rr0.x = u.x; rr0.y = u.y; } }
    const impU = Math.min(1, Math.max(0, (rr0.n - 1) / 3)); const Wu = impU > 0 ? { ...W, adv: W.adv * (1 + 2 * impU), charge: W.charge * (1 + 2 * impU), aggr: W.aggr + impU, safety: W.safety * (1 - 0.85 * impU), keep: W.keep * (1 - 0.6 * impU) } : W;
    const key = u.id + s.phase; m.cnt = m.cnt || {}; m.cnt[key] = (m.cnt[key] || 0) + 1;
    if (m.cnt[key] > 4) { m.done[key] = true; continue; }
    if (rnd(s) < lv.skip && !M.inLink(s, u)) { m.done[key] = true; continue; }
    const opts = T.unitOptions(D, s, u.id).filter(o => !(o.pose && s.units.some(q => q !== u && q.st !== 'dead' && q.placed && q.owner === u.owner && !(s.fort && FT.insideFort(s, o.pose)) && G.unitsOverlap({ ...u, ...o.pose }, q, 0.04)))); if (!opts.length) { m.done[key] = true; continue; }
    // engaged
    if (M.inLink(s, u)) { const a = engagedChoice(D, s, u, opts, lv, W); m.done[key] = true; if (a) return a; continue; }
    // retirada ordenada
    let bestScore = 0.0, best = null; // hacer algo solo si mejora
    const cands = [];
    const charges = opts.filter(o => o.kind === 'charge');
    if (lv.randCharge && charges.length && rnd(s) < lv.randCharge && u.st === 'ok') { const pick = charges[Math.floor(rnd(s) * charges.length)]; m.done[key] = true; return { t: 'opt', u: u.id, id: pick.id }; }
    for (const o of charges) { const cv = chargeValue(D, s, u, o); let sc = cv.v * 0.12 * Wu.charge + (o.wrap ? 0.3 : 0) + rr(s, W, lv); const touchPen = sidePenalty(o.touch); sc += touchPen * 0.8 * W.flank; if (u.st === 'broken') sc -= 3; cands.push({ ...o, sc }); if (sc > bestScore + 0.4 || (best?.kind === 'charge' && sc > best.sc)) { if (!best || sc > best.sc) { best = { ...o, sc }; } } }
    if (!best || best.sc < 1.0) {
      for (const o of opts) {
        if (o.kind === 'move' || o.kind === 'free') { if (o.label === 'lateral' && !(C(D, u).shooter)) continue; const sc = scoreMove(D, s, u, o, Wu, lv); { cands.push({ ...o, sc }); if (sc > (best?.sc ?? bestScore) + 0.05) best = { ...o, sc }; } }
        else if (o.kind === 'form') {
          if (lv.noForm) continue;
          const f = o.form; let sc = -0.1; if (f === 'muro' || f === 'falange') { const ne = nearestEnemy(s, u, G.poseOf(u)); sc = ne.d < 6 ? 1.2 * W.form : -0.2; if (f === 'falange' && u.form === 'muro') sc = 0.2; }
          else if (f === 'cuadro') { const ne = nearestEnemy(s, u, G.poseOf(u)); sc = ne.e && isMounted(D, ne.e) && ne.d < 6 ? 1.0 * W.form : -1; }
          else if (f === 'punta' || f === 'romb') { const ne = nearestEnemy(s, u, G.poseOf(u)); sc = ne.d < 9 && !u.form ? 0.9 * W.form : -0.3; }
          else if (f === null) { const ne = nearestEnemy(s, u, G.poseOf(u)); sc = u.form === 'cuadro' ? (ne.d > 5 ? 2 : -1) : (u.form === 'punta' || u.form === 'romb' ? -1 : -0.1); if (u.form === 'muro' && ne.d > 9) sc = 0.7; }
          sc += rr(s, W, lv) * 0.2; { cands.push({ ...o, sc }); if (sc > (best?.sc ?? bestScore) + 0.05) best = { ...o, sc }; }
        } else if (o.kind === 'brav') { const ne = nearestEnemy(s, u, G.poseOf(u)); const sc = (o.on ? (ne.d < 5 ? 0.8 : -1) : (ne.d > 8 ? 0.4 : -1)); if (sc > (best?.sc ?? bestScore)) best = { ...o, sc }; }
        else if (o.kind === 'ext') { const sc = -1; }
      }
    }
    if (best && cands.length > 1) { const impG = Math.min(1, Math.max(0, ((s.aiQuiet?.quiet || 0) - 2) / 5)), thC = 0.6 * (1 - 0.85 * impG); const pool = cands.filter(c => c.sc > best.sc - 1.2 && c.sc > (c.kind === 'charge' ? thC : 0.2)); if (pool.length > 1) best = pool[softIdx(s, pool.map(c => c.sc), Math.max(0.12, lv.noise * 0.5))]; } // muestreo: no hace siempre lo mismo
    if (best && best.sc > (best.kind === 'charge' ? 0.6 * (1 - 0.85 * Math.min(1, Math.max(0, ((s.aiQuiet?.quiet || 0) - 2) / 5))) : 0.2)) {
      // evitar bucles: una misma opción no se repite
      m.last = m.last || {}; if (m.last[u.id] === best.id) { m.done[key] = true; continue; } m.last[u.id] = best.id;
      if (best.kind !== 'form' && best.kind !== 'brav') m.done[key] = best.kind === 'charge' || (best.kind === 'move' && best.cost >= movePoints(D, s, u) * 0.5) || (s.phase === 'skirmish');
      return { t: 'opt', u: u.id, id: best.id };
    }
    m.done[key] = true;
  }
  return { t: 'next' };
}
function engagedChoice(D, s, u, opts, lv, W) {
  const links = M.unitLinks(s, u.id); if (!links.length) return null;
  // estimación de combate actual
  let net = 0, flankPen = 0;
  for (const l of links) { const e = U(s, M.other(l, u.id)); const n = Math.max(l.na, l.nb); const my = attackStats(D, s, u, { contact: true, vs: e }); const th = attackStats(D, s, e, { contact: true, vs: u }); const sp = sidePenalty(M.touchedOn(l, u.id)); const sp2 = sidePenalty(M.touchedOn(l, e.id));
    const dMe = defStats(D, s, u, { vs: e, sidePen: sp }), dE = defStats(D, s, e, { vs: u, sidePen: sp2 }); net += estWounds(my[0], my[1], dE[0], dE[1], n) * val(D, e) - estWounds(th[0], th[1], dMe[0], dMe[1], n) * val(D, u); flankPen += sp; }
  const wrap = opts.find(o => o.kind === 'wrap'); const reloc = opts.filter(o => o.kind === 'reloc');
  if (wrap && _pick(s, W.wrapYes, W.wrapNo, net * 0.15)) return { t: 'opt', u: u.id, id: 'wrap' };
  if (flankPen >= 1 && reloc.length && _pick(s, W.relocYes, W.relocNo, (flankPen - 1) * 1.2)) { const r = reloc[Math.floor(rnd(s) * reloc.length)]; return { t: 'opt', u: u.id, id: r.id }; }
  const left = C(D, u).life - u.wounds; if (opts.find(o => o.kind === 'retire') && _pick(s, W.retireYes, W.retireNo, (-net - 8) * 0.18 + (3 - left) * 0.5)) return { t: 'opt', u: u.id, id: 'retire' };
  const b = opts.find(o => o.kind === 'brav'); if (b && b.on && _pick(s, W.bravYes, W.bravNo, (net + 3) * 0.2 + (W.aggr - 0.3) * 2)) return { t: 'opt', u: u.id, id: b.id };
  return null;
}

// -------- Disparo ----------
function actionShooting(D, s, who, lv, W, m) {
  let best = null, bv = 0.3; const shots = [];
  for (const u of alive(s, who)) {
    if (!u.act || u.shot) continue; const tg = T.shootTargets(D, s, u); if (!tg.length) continue;
    const c = C(D, u);
    for (const t of tg) { const e = U(s, t.target); const att = attackStats(D, s, u, { shooting: true }); const sidePen = t.side === 'left' || t.side === 'right' ? 1 : t.side === 'back' ? 2 : 0; const pen = t.obstructed ? 1 : 0; const d = defStats(D, s, e, { shooting: true, vs: u, sidePen }); const n = t.short ? 4 : 2;
      let v = estWounds(Math.max(1, att[0] - pen), Math.max(1, att[1] - pen), d[0], d[1], n) * val(D, e) * (hasAb(D, s, u, 'precision') && !u.moved ? 1.3 : 1) + (e.gen ? 3 : 0) + (e.st === 'broken' ? 1 : 0) + rr(s, W, lv) * 0.3;
      if (e.st === 'flee') v *= 0.4;
      if (v > 0.3) shots.push({ v, a: { t: 'shoot', u: u.id, target: e.id } }); }
  }
  if (shots.length) { const i = softIdx(s, shots.map(x => x.v), Math.max(0.15, lv.noise * 0.5) * 2); best = shots[i].a; }
  if (!best) { for (const u of alive(s, who)) { const o = T.structOptions(D, s, u.id).filter(x => x.mode === 'shoot')[0]; if (o) return { t: 'struct', u: u.id, piece: o.piece, mode: 'shoot' }; } }
  if (!best && _pick(s, W.fireShoot, W.fireNo, 0)) { for (const u of alive(s, who)) { const o = T.structOptions(D, s, u.id).filter(x => x.mode === 'fshoot').sort((a, b) => b.dice - a.dice)[0]; if (o) return { t: 'struct', u: u.id, piece: o.piece, mode: 'fshoot' }; } }
  return best || { t: 'next' };
}

// -------- Combate ----------
function actionCombat(D, s, who, lv, W, m) {
  // persecución
  for (const u of alive(s, who)) if (u.pursuit && !m.done['p' + u.id]) { m.done['p' + u.id] = true; const ch = M.pursueOptions(D, s, u, movePoints(D, s, u) * u.pursuit); if (ch.length) { if (u.pursuitMove) { const ne = (o) => nearestEnemy(s, u, o.pose).d; ch.sort((a, b) => ne(a) - ne(b)); return { t: 'pursue', u: u.id, id: ch[0].id }; } ch.sort((a, b) => chargeValue(D, s, u, b).v - chargeValue(D, s, u, a).v); return { t: 'pursue', u: u.id, id: ch[0].id }; } }
  for (const u of alive(s, who)) { const as = T.structOptions(D, s, u.id).find(x => x.mode === 'assault'); if (as) return { t: 'struct', u: u.id, piece: as.piece, mode: 'assault' }; }
  for (const u of alive(s, who)) { const dz = T.structOptions(D, s, u.id).find(x => x.mode === 'douse'); if (dz) return { t: 'struct', u: u.id, piece: dz.piece, mode: 'douse' }; }
  for (const u of alive(s, who)) { const fo = T.structOptions(D, s, u.id).find(x => x.mode === 'fire'); if (fo) return { t: 'struct', u: u.id, piece: fo.piece, mode: 'fire' }; }
  for (const u of alive(s, who)) { const cl = T.structOptions(D, s, u.id).find(x => x.mode === 'climb'); if (cl) return { t: 'struct', u: u.id, piece: cl.piece, mode: 'climb' }; }
  for (const u of alive(s, who)) { const so = T.structOptions(D, s, u.id).filter(x => x.mode === 'melee').sort((p, q) => (p.t === 'gate' ? 0 : 1) - (q.t === 'gate' ? 0 : 1) || 0)[0]; if (so) return { t: 'struct', u: u.id, piece: so.piece, mode: 'melee' }; }
  const list = T.fightList(D, s).filter(f => f.link.done !== s.turn && (!f.optional || _pick(s, W.vilFight || 1.2, W.vilNo || 1, 0)));
  if (!list.length) return { t: 'next' };
  // ordenar: primero los más favorables (matar antes de ser matado)
  let best = list[0], bv = -1e9;
  for (const f of list) { const a = U(s, f.a), b = U(s, f.b); const atk = a.owner === who ? a : b, def = atk === a ? b : a; const n = Math.max(f.link.na, f.link.nb); const my = attackStats(D, s, atk, { contact: true, vs: def }); const th = attackStats(D, s, def, { contact: true, vs: atk }); const dD = defStats(D, s, def, { vs: atk, sidePen: sidePenalty(M.touchedOn(f.link, def.id)) }); const v = estWounds(my[0], my[1], dD[0], dD[1], n) * val(D, def) + rr(s, W, lv); if (v > bv) { bv = v; best = f; } }
  return { t: 'fight', i: best.i };
}

// -------- Eventos ----------
function evUtility(D, s, evId, f, who, W) {
  const atkU = U(s, f.atk), defU = U(s, f.def); const mine = atkU.owner === who ? atkU : defU, opp = mine === atkU ? defU : atkU; const role = mine === atkU ? 'att' : 'def'; const type = f.type;
  const fresh = f.link?.fresh; const mounted = isMounted(D, opp);
  const wounded = mine.wounds; const near = (mine.wounds + 1 >= C(D, mine).life);
  const base = { 'resistid': role === 'def' ? 1.6 : 1.3, 'aguantad': 1.0 + wounded * 0.2, 'carniceria': 0.6, 'ataque-furioso': role === 'att' ? 1.5 : 0.9, 'carga-terrible': role === 'att' && fresh ? 1.7 : 0, 'contraataque': role === 'def' ? 1.7 : 0, 'trampas-en-el-terreno': role === 'def' && fresh ? 1.8 : 0, 'picas-contra-monturas': role === 'def' && fresh && mounted ? 1.9 : 0, 'defensa-firme': role === 'def' && f.link?.na > 3 ? 2.0 : (role === 'def' ? 1.2 : 0), 'esperad': role === 'def' ? 0.3 : 0,
    'arenga': !mine.noOff ? 1.6 : 0, 'suerte': 1.2, 'repetir-tirada': 1.3, 'bien-coordinados': hasAb(D, s, mine, 'profesionales') ? 0.2 : 1.0, 'muchas-bajas': 1.7, 'perros-de-guerra': 1.5, 'quebrar-moral': 1.4, 'romper-linea': 1.0, 'emboscada': role === 'att' && M.unitLinks(s, opp.id).length >= 2 ? 2.0 : 0, 'solicitar-apoyo': 0.4, 'ataque-combinado': role === 'att' ? 0.8 : 0.3, 'ataque-en-profundidad': role === 'att' ? 0.7 : 0.3,
    'a-cubierto': type === 'shoot' && role === 'def' ? 1.7 : 0, 'cambia-el-viento': type === 'shoot' && role === 'def' ? 1.4 : 0, 'disparos-imposibles': type === 'shoot' && role === 'def' ? 2 : 0, 'disparos-certeros': type === 'shoot' && role === 'att' ? 1.8 : 0, 'a-favor-del-viento': type === 'shoot' && role === 'att' ? 1.5 : 0, 'recarga-rapida': type === 'shoot' && role === 'att' ? 1.9 : 0, 'mala-vision': type === 'shoot' ? (role === 'def' ? 1.3 : 0.1) : 0,
    'lanzad-jabalinas': hasAb(D, s, mine, 'jabalinas') && fresh ? 1.9 : 0, 'testudo': role === 'def' && C(D, mine).abil.has('muro') ? 2.0 : 0, 'grito-de-batalla': 0.9, 'terreno-inestable': 0.3, 'heroes-en-la-unidad': 0.8, 'bajas-de-oficiales': 0.7, 'general-herido': opp.gen ? 1.6 : 0.2, 'sin-cuartel': 0.5 + (near ? -1 : 0), 'sin-sorpresas': 0.2, 'veteranos-y-elites': 0.7, 'apoyo-proyectiles': 0.6 };
  return (base[evId] ?? 0.2);
}
function respondEventAI(D, s, who, lv, W) {
  const f = s.pending.fight; const p = s.players[who];
  if (lv.noEvents && rnd(s) < lv.noEvents) return { t: 'event', card: null };
  if (K.freeJab(D, s, f, who) && _pick(s, W.fjYes || 2, W.fjNo || 1, 0.5)) return { t: 'event', free: 'jab' }; // Adelmar: evento gratuito
  if (f.rand2 != null && f.rand2Who === who) return { t: 'event', pick: evUtility(D, s, f.rand2, f, who, W) > evUtility(D, s, f.rand, f, who, W) ? 2 : 1 };
  const eo = K.eliteOptions(D, s, f, who); if (eo.includes('extra') && rnd(s) < 0.6) return { t: 'event', elite: 'extra' };
  if (eo.includes('two') && p.hand.length >= 3 && rnd(s) < 0.5) return { t: 'event', elite: 'two' };
  if (K.canRedraw(D, s, f, who) && f.rand && evUtility(D, s, f.rand, f, who, W) < 0.4) return { t: 'event', redraw: true };
  const cands = p.hand.map((c, i) => ({ c, i, ev: K.cardEvent(D, c) })).filter(x => K.eventPlayable(D, s, x.ev, f.type));
  let best = null, bv = 0.9 + 0.4 * W.cardKeep;
  for (const x of cands) { const u8 = evUtility(D, s, x.ev, f, who, W) + (rnd(s) - 0.5) * lv.noise * 0.4; if (u8 > bv) { bv = u8; best = x; } }
  return { t: 'event', card: best ? best.i : null };
}

// -------- Fin de turno ----------
function actionEnd(D, s, who, lv, W) {
  const p = s.players[who]; const ld = leadership(D, s, who);
  { const m = s.ai; const mates = teamOwners(s, teamOf(s, who)).filter(o => o !== who); // regalar carta a un aliado con mano más corta si a mí me sobraría (umbral aprendido: cardKeep)
    if (mates.length && !(m.gift >= 1) && p.hand.length + (p.ordersPlayed > 0 ? 1 : 3) > ld) { const need = mates.filter(o => s.players[o].hand.length + 2 < leadership(D, s, o)).sort((a, b) => s.players[a].hand.length - s.players[b].hand.length)[0];
      if (need != null && W.cardKeep < 1.2) { const best = p.hand.map((c, i) => ({ i, v: ordVal0(D, c) })).sort((a, b) => b.v - a.v)[0]; if (best) { m.gift = (m.gift || 0) + 1; return { t: 'gift', from: who, card: best.i, to: need }; } } } }
  const ordVal = (c) => { const o = D.orders[K.cardOrder(D, c)]; const e = K.cardEvent(D, c); let v = 1; if (o.type === 'act') v += 1.5; if (['movilizacion', 'movilizacion-general', 'movilizacion-total', 'escaramuza', 'tanteo'].includes(o.id)) v += 0.5; v += (['resistid', 'contraataque', 'carga-terrible', 'arenga', 'defensa-firme', 'trampas-en-el-terreno', 'testudo'].includes(e) ? 1 : 0); return v; };
  // Elección de cartas a descartar: muestreo ponderado (peso discSharp) entre las de menor valor, sin repetir
  const lowest = (hand, n) => { const rem = hand.slice(), out = []; while (out.length < n && rem.length) { const k = softIdx(s, rem.map(x => -x.v * W.discSharp), 0.6); out.push(rem.splice(k, 1)[0].i); } return out; };
  if (p.ordersPlayed > 0) { const hand = p.hand.map((c, i) => ({ c, i, v: ordVal(c) })); const extra = hand.length + 1 + (genActive(s, who) && Core.genOf(D, s, who).fx === 'extra_draw:1' ? 1 : 0) - ld; return { t: 'endTurn', mode: 'draw', extraDiscard: extra > 0 ? lowest(hand, extra) : [] }; }
  // sin órdenes: descartar las peores (umbral discThr, mínimo discN cartas, máximo 3) o robar 3
  const hand = p.hand.map((c, i) => ({ c, i, v: ordVal(c) })).sort((a, b) => a.v - b.v);
  const weak = hand.filter(x => x.v < W.discThr); if (weak.length >= Math.round(W.discN) && p.hand.length <= ld) { const d = lowest(weak, Math.min(3, weak.length)); return { t: 'endTurn', mode: 'discard', discard: d, extraDiscard: [] }; }
  const over = p.hand.length + 3 - ld; return { t: 'endTurn', mode: 'draw', extraDiscard: over > 0 ? lowest(hand, over) : [] };
}
// ---------- Simulación completa (self-play) ----------
export function playGame(D, cfg, levels, Ws, maxTurns = 40, onAct) {
  const s = E.newGame(D, cfg); let guard = 0;
  while (!s.over && guard++ < 60000) {
    if (s.turn > maxTurns) { const r0 = s.players[0].army - 0; break; }
    const who = E.toAct(s); if (who == null) break;
    const act = aiAction(D, s, levels[who], Ws[who]); if (!act) break;
    try { E.apply(D, s, act); } catch (e) { if (onAct) onAct(e, act, s); if (act.t === 'next' || act.t === 'endTurn') throw e; // reintento: terminar fase
      try { E.apply(D, s, s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch (e2) { throw e; } }
  }
  return s;
}
export function score(D, s) { // margen de victoria en [-1,1] para el jugador 0
  if (s.over) return s.over.winner === 0 ? 1 : -1;
  const v = (t) => s.units.filter(u => teamOf(s, u.owner) === t && u.st !== 'dead').reduce((a, u) => a + C(D, u).cost * (1 - u.wounds / C(D, u).life) * (u.st === 'flee' ? 0.3 : 1), 0);
  const a = v(0), b = v(1); return (a - b) / Math.max(1, a + b);
}

function ordVal0(D, c) { const o = D.orders[K.cardOrder(D, c)]; return 1 + (o.type === 'act' ? 1.5 : 0); }
