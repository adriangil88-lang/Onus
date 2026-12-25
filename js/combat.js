// Disparo, combate cuerpo a cuerpo, eventos, moral, huida.
import * as G from './geom.js';
import * as M from './moves.js';
import * as TR from './terrain.js';
import { genDeathEnds, pick, softIdx, C, U, d6, rnd, shuffle, log, hasAb, isMounted, isInf, genOf, genUnit, genActive, genDown, attackStats, defStats, moralCheck, moralValue, shootHigher, inRadius, leadership, selfFx, usedGen, useGen, archerBonus, sidePenalty, isFoe, sameTeam, teamOf, sideOf, loseTeam, teamOwners, levelOf, ask, NeedDecision, ensureChief } from './core.js';

const DEG = Math.PI / 180;
export const SHOOT_EVENTS = new Set(['a-cubierto', 'cambia-el-viento', 'disparos-certeros', 'mala-vision', 'recarga-rapida', 'disparos-imposibles', 'a-favor-del-viento', 'sin-sorpresas', 'repetir-tirada', 'bajas-de-oficiales', 'muchas-bajas', 'general-herido', 'bien-coordinados', 'suerte', 'apoyo-proyectiles']);
const BOW_ONLY = new Set(['disparos-certeros', 'recarga-rapida', 'a-favor-del-viento']);
const MELEE_ONLY_BAD = new Set(['disparos-certeros', 'recarga-rapida', 'a-favor-del-viento', 'a-cubierto', 'cambia-el-viento', 'disparos-imposibles', 'mala-vision']);

const isCamel = (D, x) => /camell|dromedari/i.test(C(D, x).name);
const terrorOf = (D, s, x, y) => hasAb(D, s, x, 'terror') || (!!s.cfg.opts?.dromedarios && isCamel(D, x) && isMounted(D, y) && !C(D, y).ele && !isCamel(D, y)); // p.46: «caballos enemigos (incluyendo carros)»: los elefantes no son caballos
export function drawCard(D, s, who) {
  if (!s.deckDraw.length) { s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = []; s.flags.reshuffled = (s.flags.reshuffled || 0) + 1; }
  if (!s.deckDraw.length) return null; return s.deckDraw.pop();
}
export function cardEvent(D, idx) { return D.deck[idx][1]; }
export function cardOrder(D, idx) { return D.deck[idx][0]; }

// ¿puede esta carta jugarse como evento en este tipo de combate?
export function eventPlayable(D, s, evId, type, role) {
  if (type === 'shoot') return SHOOT_EVENTS.has(evId);
  return !MELEE_ONLY_BAD.has(evId);
}
function randSides(D, evId, type) {
  const ic = D.events[evId].icons || []; const r = [];
  if (type === 'shoot') { if (ic.includes('def')) r.push('def'); if (ic.includes('att') || BOW_ONLY.has(evId)) r.push('att'); if (!r.length) r.push('att'); if (BOW_ONLY.has(evId)) return ['att']; return r; }
  if (ic.includes('att')) r.push('att'); if (ic.includes('def')) r.push('def'); return r;
}

// ---------- Inicio de un enfrentamiento: levanta evento aleatorio y abre ventana de eventos ----------
export function startFight(D, s, spec) {
  const noRand = !!s.cfg.opts?.noRandom; const card = noRand ? null : drawCard(D, s); const evId = card == null ? null : cardEvent(D, card); if (card != null) s.deckDiscard.push(card);
  const atk = U(s, spec.atk), def = U(s, spec.def);
  const f = { ...spec, rand: evId, randCard: card, evs: [], stage: 'atk', playedBy: {}, who: atk.owner };
  if (spec.noEvents) { f.rand = null; return resolveFight(D, s, f); }
  if (!noRand) log(s, `Evento aleatorio: ${D.events[evId]?.name ?? '—'}`, { ev: evId, kind: 'rand' });
  s.pending = { kind: 'event', fight: f, who: atk.owner };
  return skipEventIfNone(D, s);
}
function handEvents(D, s, who, type) { return s.players[who].hand.map((c, i) => ({ c, i, ev: cardEvent(D, c) })).filter(x => eventPlayable(D, s, x.ev, type)); }
// Veteranos/Élites: pueden descartar el evento aleatorio y robar otro (se aplica el segundo)
export function canRedraw(D, s, f, who) {
  if (!f || f.rand == null || f.redrawn?.[who] || f.noEvents) return false;
  const a = U(s, f.atk), d = U(s, f.def); const mine = a.owner === who ? a : d; return !!(mine && mine.vet > 0 && mine.st !== 'dead');
}
// Élite: antes del combate, o levanta un 2º evento aleatorio y elige cuál se aplica (si el rival no es Élite), o usa 2 eventos de su mano
export function eliteOptions(D, s, f, who) {
  if (!f || f.noEvents || f.eliteUsed?.[who]) return [];
  const a = U(s, f.atk), d = U(s, f.def); const mine = a.owner === who ? a : d, opp = mine === a ? d : a; if (!mine || mine.vet < 2) return [];
  const o = []; if (opp.vet < 2 && f.rand != null) o.push('extra'); o.push('two'); return o;
}
// Adelmar: una vez por turno aplica gratis «¡Lanzad Jabalinas!» a una unidad suya con Jabalinas dentro de su radio (en la carga: combate recién trabado)
export function freeJab(D, s, f, who) {
  if (!f || f.noEvents || f.type !== 'melee' || !f.link?.fresh || usedGen(s, who, 'adelmar' + s.turn)) return false;
  const a = U(s, f.atk), d = U(s, f.def); const mine = a.owner === who ? a : d.owner === who ? d : null;
  return !!(mine && mine.st !== 'dead' && hasAb(D, s, mine, 'jabalinas') && inRadius(D, s, mine, 'free_jabalinas_event'));
}
function skipEventIfNone(D, s) {
  const p = s.pending; if (!p || p.kind !== 'event') return;
  const f = p.fight; if (f.rand2 != null && f.rand2Who === p.who) return;
  if (!handEvents(D, s, p.who, f.type).length && !canRedraw(D, s, f, p.who) && !eliteOptions(D, s, f, p.who).length && !freeJab(D, s, f, p.who)) return respondEvent(D, s, null);
}
export function respondEvent(D, s, handIdx) {
  const p = s.pending; if (!p || p.kind !== 'event') throw new Error('no event pending');
  const f = p.fight; const who = p.who; const pl = s.players[who];
  if (handIdx === 'elite-extra' || handIdx === 'elite-two') {
    if (!eliteOptions(D, s, f, who).includes(handIdx === 'elite-extra' ? 'extra' : 'two')) throw new Error('opción de Élite no disponible');
    f.eliteUsed = { ...(f.eliteUsed || {}), [who]: handIdx === 'elite-extra' ? 'extra' : 'two' };
    if (handIdx === 'elite-extra') { const card = drawCard(D, s); if (card != null) { s.deckDiscard.push(card); f.rand2 = cardEvent(D, card); f.rand2Who = who; log(s, `${pl.name} (Élite) levanta un 2º evento aleatorio: ${D.events[f.rand2].name}`, { ev: f.rand2, kind: 'rand' }); } }
    else log(s, `${pl.name} (Élite) podrá usar 2 eventos de su mano`, {});
    return;
  }
  if (handIdx === 'free-jab') { if (!freeJab(D, s, f, who)) throw new Error('el evento gratuito de Adelmar no está disponible'); useGen(s, who, 'adelmar' + s.turn); f.evs.push({ id: 'lanzad-jabalinas', by: who, src: 'gen' }); log(s, `${pl.name} aplica gratis el evento ¡Lanzad Jabalinas! (Adelmar)`, { ev: 'lanzad-jabalinas', kind: 'play' }); return; }
  if (handIdx === 'pick1' || handIdx === 'pick2') {
    if (f.rand2 == null || f.rand2Who !== who) throw new Error('no hay 2º evento que elegir');
    if (handIdx === 'pick2') f.rand = f.rand2; f.rand2 = null; f.rand2Who = null; log(s, `${pl.name} elige el evento aleatorio: ${D.events[f.rand]?.name}`, { ev: f.rand, kind: 'rand' }); return;
  }
  if (f.rand2 != null && f.rand2Who === who) { f.rand2 = null; f.rand2Who = null; }
  if (handIdx === 'redraw') {
    if (!canRedraw(D, s, f, who)) throw new Error('no puedes repetir el evento');
    const card = drawCard(D, s); const evId = card == null ? null : cardEvent(D, card); if (card != null) s.deckDiscard.push(card);
    f.redrawn = { ...(f.redrawn || {}), [who]: true }; f.rand = evId; f.randCard = card;
    log(s, `${pl.name} (unidad veterana) descarta el evento aleatorio. Nuevo evento: ${D.events[evId]?.name ?? '—'}`, { ev: evId, kind: 'rand' }); return;
  }
  if (handIdx != null) { const c = pl.hand[handIdx]; const ev = cardEvent(D, c); const el = f.elite?.[who]; pl.hand.splice(handIdx, 1); s.deckDiscard.push(c); f.evs.push({ id: ev, by: who, src: 'hand' }); f.playedBy[who] = (f.playedBy[who] || 0) + 1; log(s, `${pl.name} juega el evento ${D.events[ev].name}`, { ev, kind: 'play', by: who }); }
  if (handIdx != null && f.eliteUsed?.[who] === 'two' && (f.playedBy[who] || 0) < 2 && handEvents(D, s, who, f.type).length) return; // segundo evento de mano
  const atk = U(s, f.atk), def = U(s, f.def);
  if (f.stage === 'atk') { f.stage = 'def'; s.pending = { kind: 'event', fight: f, who: def.owner }; return skipEventIfNone(D, s); }
  s.pending = null; return resolveFight(D, s, f);
}

// ---------- Utilidades de tirada ----------
function rollDice(s, n) { const r = []; for (let i = 0; i < n; i++) r.push(d6(s)); return r; }
function successRolls(s, n, bonus, target, prof, extra = {}) {
  // devuelve nº de éxitos; bonus = factor ataque + modificadores
  let rolls = rollDice(s, n);
  if (extra.suerte) { const r2 = rollDice(s, n); rolls = rolls.concat(r2).sort((a, b) => ((b === 6) - (a === 6)) || ((b > 1) - (a > 1)) || (b - a)).slice(0, n); }
  if (prof) rolls = rolls.map(r => r === 1 ? d6(s) : r);
  return rolls;
}
const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);

// Tirada completa de un lado: devuelve heridas causadas y detalle
// Decisiones del jugador en mitad de una resolución: si el titular es humano (s.ask), el motor deshace la acción, pregunta y la repite con la respuesta (ver engine.run)
export { ask, NeedDecision, pick, softIdx };
const rrThr = (s) => Math.min(0.9, Math.max(0.1, (s._W && s._W.rrThr) || 0.5)); // IA: repite si impactos < umbral aprendido de los dados
export function attackRoll(D, s, sd, od, n, kind, ex) {
  const [A, H] = sd.att; const [Dd, E] = od.def; const prof = sd.prof; let rrUsed = false;
  // Generales con repetición propia (por turno, en la unidad donde están): Ganna repite una tirada completa; Agesilao II repite un dado
  const gfx = sd.gu ? selfFx(D, s, sd.gu) : ''; const gFree = (k) => gfx === k && sd.who != null && !usedGen(s, sd.who, k + s.turn); const gUse = (k) => useGen(s, sd.who, k + s.turn); const Wt = s._W || {};
  let rolls = successRolls(s, n, 0, 0, prof, { suerte: sd.suerte });
  let hits = rolls.filter(r => ok(r, A, Dd)).length;
  let detail = { hitRolls: rolls, hits, woundRolls: [], wounds: 0 };
  const viaFull = !sd.rrHit && gFree('reroll_full_roll_per_turn');
  if (sd.rrHit || viaFull) { const an = ask(s, sd.who, 'rr-hit', { n, hits, rolls, A, D: Dd }); const re = an !== undefined ? !!an : pick(s, Wt.rrYes || 1, Wt.rrNo || 1, (n * rrThr(s) - hits) * 1.6); if (re) { rrUsed = true; if (viaFull) gUse('reroll_full_roll_per_turn'); rolls = successRolls(s, n, 0, 0, prof); hits = rolls.filter(r => ok(r, A, Dd)).length; detail.hitRolls = rolls; detail.hits = hits; } }
  if (!rrUsed && gFree('reroll_one_die_per_turn')) { const bad = rolls.findIndex(r => !ok(r, A, Dd)); if (bad >= 0) { const an = ask(s, sd.who, 'rr-die', { n, hits, rolls, A, D: Dd, die: bad, stage: 'hit' }); const re = an !== undefined ? !!an : pick(s, Wt.rr1Yes || 1.5, Wt.rr1No || 1, 0.8); if (re) { gUse('reroll_one_die_per_turn'); rrUsed = 'die'; rolls = rolls.slice(); rolls[bad] = successRolls(s, 1, 0, 0, prof)[0]; hits = rolls.filter(r => ok(r, A, Dd)).length; detail.hitRolls = rolls; detail.hits = hits; } } }
  let wr = successRolls(s, hits, 0, 0, prof); let w = 0;
  const count = (arr) => { let t = 0; for (const r of arr) if (ok(r, H, E)) { t += 1; if (r === 6 && (kind === 'melee' ? sd.mortal : sd.precision)) t += 1; } return t; };
  w = count(wr);
  const viaFullW = !sd.rrWound && rrUsed !== true && gFree('reroll_full_roll_per_turn');
  if ((sd.rrWound || viaFullW) && hits && rrUsed !== true) { const an = ask(s, sd.who, 'rr-wound', { n: hits, hits: w, rolls: wr, A: H, D: E }); const re = an !== undefined ? !!an : pick(s, Wt.rrYes || 1, Wt.rrNo || 1, (hits * rrThr(s) - w) * 1.6); if (re) { if (viaFullW) gUse('reroll_full_roll_per_turn'); wr = successRolls(s, hits, 0, 0, prof); w = count(wr); rrUsed = true; } }
  if (rrUsed !== true && hits && gFree('reroll_one_die_per_turn')) { const bad = wr.findIndex(r => !ok(r, H, E)); if (bad >= 0) { const an = ask(s, sd.who, 'rr-die', { n: hits, hits: w, rolls: wr, A: H, D: E, die: bad, stage: 'wound' }); const re = an !== undefined ? !!an : pick(s, Wt.rr1Yes || 1.5, Wt.rr1No || 1, 0.8); if (re) { gUse('reroll_one_die_per_turn'); wr = wr.slice(); wr[bad] = successRolls(s, 1, 0, 0, prof)[0]; w = count(wr); } } }
  detail.woundRolls = wr; detail.wounds = w;
  return detail;
}

// ---------- Estado de un lado ----------
function sideBuild(D, s, u, opp, role, fi, ctxBase) {
  const sd = { u, role, att: [0, 0], def: [0, 0], moralMod: 0, prof: hasAb(D, s, u, 'profesionales'), mortal: hasAb(D, s, u, 'mortal'), precision: hasAb(D, s, u, 'precision', { shooting: true }) && !u.moved && !u.mode, extraDice: 0,
    dmgMul: 1, halve: false, autoPass: false, forceCheckMod: null, rrHit: false, rrWound: false, suerte: false, ownEv: [], breakBefore: false, wound0: 0 };
  return sd;
}

// ---------- Resolución principal ----------
export function resolveFight(D, s, f) {
  if (f.type === 'shoot') return resolveShoot(D, s, f);
  return resolveMelee(D, s, f);
}
function evTable(D, s, f, atkSd, defSd, type) {
  // lista de efectos: de aleatorio y de mano
  const list = [];
  if (f.rand) for (const side of randSides(D, f.rand, type)) {
    if (type === 'melee' && BOW_ONLY.has(f.rand)) continue; if (type === 'melee' && MELEE_ONLY_BAD.has(f.rand)) continue;
    list.push({ id: f.rand, side, src: 'rand' });
  }
  for (const e of f.evs) list.push({ id: e.id, side: e.by === atkSd.u.owner ? 'att' : 'def', src: 'hand', by: e.by });
  // sin sorpresas anula todo
  if (list.some(e => e.id === 'sin-sorpresas')) return [];
  // no repetidos
  const seen = new Set(); return list.filter(e => { const k = e.id + e.side; if (seen.has(k)) return false; seen.add(k); return true; });
}

function sidePenOf(D, s, u, touched) { return TR.inVilla(s, u) ? 0 : sidePenalty(touched); } // en una villa no hay flancos ni retaguardia

export function shootGeometry(D, s, a, d) {
  const from = G.frontCenter(a); const near = G.distPointToUnit(from, d); const dist = near.d; const q = near.p;
  // lado de impacto
  let best = null;
  for (const r of G.footprint(d)) {
    const np = G.nearestPointOnRect(from, r); const dd = G.dist(from, np); if (best && dd >= best.d) continue;
    const hd = G.UNIT_D / 2, hw = G.UNIT_W / 2; const rl = r.d !== undefined ? r : r;
    const lf = np.lf, ls = np.ls; const nf = Math.abs(lf) / ((r.d ?? G.UNIT_D) / 2), ns = Math.abs(ls) / ((r.w ?? G.UNIT_W) / 2);
    let side;
    if (Math.abs(nf - ns) < 1e-3 && nf > 0.99) { // esquina: lado más cercano; si empata decide el defensor (el menos penalizado)
      const rel = { x: from.x - d.x, y: from.y - d.y }; const fv = G.fwd(d.a), sv = G.right(d.a); const pf = Math.abs(rel.x * fv.x + rel.y * fv.y) - (r.d ?? G.UNIT_D) / 2; const ps = Math.abs(rel.x * sv.x + rel.y * sv.y) - (r.w ?? G.UNIT_W) / 2;
      if (Math.abs(pf - ps) < 0.05) { side = lf > 0 ? 'front' : 'back'; if (lf < 0) side = 'left'; } else side = pf > ps ? (lf > 0 ? 'front' : 'back') : (ls > 0 ? 'right' : 'left');
      if (Math.abs(pf - ps) < 0.05 && lf > 0) side = 'front';
    } else side = nf >= ns ? (lf >= 0 ? 'front' : 'back') : (ls >= 0 ? 'right' : 'left');
    best = { d: dd, side };
  }
  // LdV: el punto más cercano debe estar en el semiplano frontal; obstrucción
  const inFront = G.inFrontHalf(a, q) || G.footprint(d).some(r => G.corners(r).some(c => G.inFrontHalf(a, c))); // libro p.26: la LdV llega «a cualquier parte de la unidad enemiga»: basta con que alguna parte esté en los 180º frontales
  // Altura y LdV: solo ocultan las unidades de altura igual o mayor que el objetivo; basta ver una parte del objetivo sin obstáculo
  const lvA = levelOf(s, a), lvD = levelOf(s, d); const parab = C(D, a).art || /arquer|honder/i.test(C(D, a).name);
  const obs = []; for (const o of s.units) { if (o === a || o === d || o.st === 'dead' || !o.placed || o.stackWith === a.id || o.stackWith === d.id || levelOf(s, o) < lvD) continue; obs.push(o); }
  const inQ = (q, p) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h; // las villas tienen una altura a efectos de LdV
  const vil = lvD <= 1 ? (s.terrain || []).filter(q => q.t === 'villa' && q.alive !== false && !inQ(q, a) && !inQ(q, d)).map(q => ({ x: q.x + q.w / 2, y: q.y + q.h / 2, a: 0, w: q.h, d: q.w })) : [];
  const rayHit = (pt) => { let nd = null; for (const r of vil) if (G.segIntersectsRect(from, pt, r)) { const dd = G.dist(from, G.nearestPointOnRect(from, r)); if (nd == null || dd < nd) nd = dd; } for (const o of obs) for (const r of G.footprint(o)) if (G.segIntersectsRect(from, pt, r)) { const dd = G.dist(from, G.nearestPointOnRect(from, r)); if (nd == null || dd < nd) nd = dd; } return nd; };
  const pts = [q]; for (const r of G.footprint(d)) for (const c of G.corners(r)) pts.push(c);
  const mainHit = rayHit(q); let unitObs = mainHit != null && pts.every(pt => rayHit(pt) != null);
  let obstructed = unitObs;
  if (unitObs && lvA > lvD && parab) { const dq = G.dist(from, q); if (mainHit < dq - mainHit) obstructed = false; } // obstáculo más cerca del atacante que del objetivo: sin penalización
  const hard = unitObs && !parab && lvA <= lvD && (lvA > 0 || lvD > 0); // oculto por completo desde la misma altura o menos: solo arqueros y onagros
  let mount = false; if (TR.mountainBlocks(s, from, q)) { obstructed = true; mount = true; }
  const fdepth = TR.forestDepth(s, from, q);
  if (fdepth > 1.0 && parab && !TR.inForest(s, a)) obstructed = true;
  return { dist, side: best.side, inFront, obstructed, hard, from, q, fdepth, parab, mount };
}
export function canShoot(D, s, a, d, why) {
  if (a.st === 'dead' || d.st === 'dead') return false; const c = C(D, a);
  if (!c.shooter) return false; if (M.inLink(s, a) || M.inLink(s, d)) return false;
  const g = shootGeometry(D, s, a, d); if (g.dist > c.rng[1] + 1e-9) return false; if (s.cfg.opts?.vis && g.dist > 6) return false; if (!g.inFront) return false;
  if (g.hard) return false;
  if (g.mount) return false; // la montaña impide la línea de visión a cualquier altura (terrain p.7)
  if (g.fdepth > 1.0 && !g.parab) return false; // el bosque (>1 UD) impide disparar sin trayectoria parabólica
  return true;
}
function applyMods(sd, ev, which, v) { }

function buildEffects(D, s, f, atkSd, defSd, evs, type, extra = {}) {
  const A = atkSd, B = defSd; const info = { cancel: false, cancelShoot: false, preBreak: [], pre: [], post: [], twoRounds: false, divert: null, minWounds: 0, forceCheck: [], ambush: false, jav: [], supp: [], promote: [], hero: false, rompeLinea: [], quebrar: [], bajasOf: [], genHerido: [] };
  const side = (x) => x === 'att' ? A : B; const opp = (x) => x === 'att' ? B : A;
  const symDone = new Set(); // eventos que ya afectan a ambos bandos por su texto: un evento aleatorio con escudo y espada genera dos entradas y no debe aplicarse dos veces (p.29)
  for (const e of evs) {
    if (e.id === 'solicitar-apoyo' || e.id === 'carniceria' || e.id === 'mala-vision') { if (symDone.has(e.id)) continue; symDone.add(e.id); }
    const me = side(e.side), en = opp(e.side);
    switch (e.id) {
      case 'grito-de-batalla': info.forceCheck.push({ sd: en, mod: -1 }); break;
      case 'ataque-combinado': { const o = s.units.find(x => sameTeam(s, x.owner, me.u.owner) && x !== me.u && x.st !== 'dead' && s.links.some(l => (l.a === x.id && l.b === en.u.id) || (l.b === x.id && l.a === en.u.id)) && !x.fought); if (o) { const [a1, h1] = attackStats(D, s, o, { contact: true }); me.att[0] += a1; me.att[1] += h1; o.fought = true; info.combo = { me, en, ally: o }; log(s, `${C(D, o).name} suma su ataque`, {}); } break; }
      case 'solicitar-apoyo': A.hitDiceBonus = (A.hitDiceBonus || 0) + 2; B.hitDiceBonus = (B.hitDiceBonus || 0) + 2; break;
      case 'resistid': if (type === 'melee') { me.def[0] += 1; me.def[1] += 1; me.moralMod += 2; } break;
      case 'aguantad': me.autoPass = true; break;
      case 'defensa-firme': if (type === 'melee' && (e.src === 'rand' || e.by == null || e.by === B.u.owner)) info.cancel = true; break; // solo el defensor evita el combate
      case 'carniceria': if (type === 'melee') { A.att[0] += 2; A.att[1] += 2; B.att[0] += 2; B.att[1] += 2; } break;
      case 'ataque-furioso': if (type === 'melee') { me.att[0] += 2; me.att[1] += 3; me.def[0] -= 1; me.def[1] -= 1; } break;
      case 'ataque-en-profundidad': me.pursue = true; break;
      case 'emboscada': info.ambush = e.side; break;
      case 'heroes-en-la-unidad': info.hero = true; break;
      case 'a-cubierto': if (type === 'shoot') { me.def[0] += 2; me.def[1] += 2; } break;
      case 'cambia-el-viento': if (type === 'shoot' && e.side === 'def') info.divert = true; break;
      case 'lanzad-jabalinas': if (type === 'melee' && f.link?.fresh) info.jav.push(me); break;
      case 'veteranos-y-elites': info.promote.push(me); break;
      case 'bajas-de-oficiales': info.bajasOf.push({ me, en }); break;
      case 'sin-cuartel': info.twoRounds = true; break;
      case 'repetir-tirada': me.rrHit = true; me.rrWound = true; break;
      case 'romper-linea': info.rompeLinea.push(me); break;
      case 'apoyo-proyectiles': if (type === 'melee') info.supp.push(me); break;
      case 'disparos-certeros': if (type === 'shoot') info.minWounds = Math.max(info.minWounds, 2); break;
      case 'mala-vision': if (type === 'shoot') { A.att[0] -= 2; A.att[1] -= 2; } break;
      case 'recarga-rapida': if (type === 'shoot') info.twoRounds = true; break;
      case 'carga-terrible': if (type === 'melee' && f.link?.fresh && f.link.init === me.u.id) { me.att[0] += 1; me.att[1] += 2; } break;
      case 'disparos-imposibles': if (type === 'shoot') info.cancelShoot = true; break;
      case 'picas-contra-monturas': if (type === 'melee' && f.link?.fresh && me.role === 'def' && isMounted(D, en.u) && (hasAb(D, s, me.u, 'lanceros') || hasAb(D, s, me.u, 'sarissas') || me.u.form === 'falange')) { me.att[0] += 1; me.att[1] += 1; me.def[0] += 1; me.def[1] += 1; info.noPriority = true; } break;
      case 'trampas-en-el-terreno': if (type === 'melee' && f.link?.fresh && me.role === 'def') { me.att[0] += 1; me.att[1] += 1; me.def[0] += 2; me.def[1] += 2; } break;
      case 'general-herido': info.genHerido.push(en); break;
      case 'muchas-bajas': me.dmgMul = 2; break;
      case 'contraataque': if (type === 'melee' && me.role === 'def') me.extraDice += 2; break;
      case 'terreno-inestable': if (type === 'melee') info.unstable = true; break;
      case 'a-favor-del-viento': if (type === 'shoot') me.extraDice += 1; break;
      case 'testudo': if (me.role === 'def' && C(D, me.u).abil.has('muro')) { me.u.form = 'muro'; me.halve = true; } break;
      case 'quebrar-moral': info.quebrar.push({ me, en }); break;
      case 'esperad': if (type === 'melee' && me.role === 'def') info.esperad = me; break;
      case 'bien-coordinados': me.prof = true; break;
      case 'perros-de-guerra': if (type === 'melee') info.preBreak.push(en); break;
      case 'arenga': if (type === 'melee' && !me.u.noOff) { me.att[0] += 2; me.att[1] += 2; me.def[0] += 1; me.def[1] += 1; } break;
      case 'suerte': me.suerte = true; break;
    }
  }
  return info;
}

export function wound(D, s, u, n, src) {
  if (n <= 0 || u.st === 'dead') return;
  const mate = u.stack && U(s, u.stackWith); // apiladas: el daño lo reciben ambas
  u.wounds += n;
  if (u.wounds >= C(D, u).life) kill(D, s, u, 'heridas');
  if (mate && mate.st !== 'dead') { mate.wounds += n; if (mate.wounds >= C(D, mate).life) kill(D, s, mate, 'heridas'); }
}
export function kill(D, s, u, why) {
  if (u.st === 'dead') return; releaseCovered(D, s, u, false); if (why && /^huye/.test(why)) u.fled = true; u.st = 'dead'; u.act = false; (s.kills = s.kills || []).push({ x: u.x, y: u.y, owner: u.owner });
  log(s, `${C(D, u).name} (${s.players[u.owner].name}) es eliminada${why ? ' (' + why + ')' : ''}`, { kind: 'kill', u: u.id });
  for (const l of [...s.links]) if (l.a === u.id || l.b === u.id) M.dropLink(s, l);
  if (u.gen) { u.gstat = 'dead'; syncGen(s, u.owner); log(s, `¡El General de ${s.players[u.owner].name} ha muerto!`, { kind: 'gen' }); const mt = teamOwners(s, teamOf(s, u.owner)); const multi = mt.length > 1 || s.units.filter(x => x.owner === u.owner && x.gen).length > 1; if (mt.every(m => genFallen(s, m)) && genDeathEnds(s, u.owner)) loseTeam(s, teamOf(s, u.owner), multi ? 'Mueren todos los Generales del bando' : 'Muerte del General'); else ensureChief(D, s, u.owner); }
  // unidades apiladas
  if (u.stackWith) { const o = U(s, u.stackWith); if (o) { o.stackWith = null; o.stack = null; } u.stack = null; }
  checkUnlock(D, s);
}
function checkUnlock(D, s) { // quita enlaces con enemigos que ya no están en contacto
  for (const l of [...s.links]) { const a = U(s, l.a), b = U(s, l.b); if (!a || !b || a.st === 'dead' || b.st === 'dead') M.dropLink(s, l); }
}

// ---------- Moral y huida ----------
export function applyMoral(D, s, u, ctx = {}, opts = {}) {
  if (u.st === 'dead') return { pass: true };
  if (u.st === 'flee') return { pass: true, skipped: true };
  if (opts.auto) { return { pass: true, auto: true }; }
  const r = moralCheck(D, s, u, ctx);
  log(s, `${C(D, u).name}: chequeo de moral ${r.r} vs ${r.m} → ${r.pass ? 'supera' : 'FALLA'}`, { kind: 'moral', u: u.id, pass: r.pass, roll: r.r, m: r.m });
  if (!r.pass) breakOrFlee(D, s, u, opts);
  return r;
}
export function breakOrFlee(D, s, u, opts = {}) {
  if (u.st === 'ok') { u.st = 'broken'; log(s, `${C(D, u).name} queda ROTA`, { kind: 'broke', u: u.id }); return; }
  if (u.st === 'broken') {
    if (hasAb(D, s, u, 'firmeza') && !opts.voluntary) { log(s, `${C(D, u).name} (Firmeza) no huye`, {}); return; }
    const g = genOf(D, s, u);
    if (genActive(s, u) && g.fx === 'flee_to_wound' && !opts.voluntary && !u.wounds === false) { }
    startFlee(D, s, u, opts);
  }
}
function inRadiusFxIncludes(D, s, u, fx) { for (const g of s.units.filter(x => x.owner === u.owner && x.gen && x.st !== 'dead' && x.st !== 'flee' && (x.gstat || 'ok') === 'ok')) { const card = D.gens[g.gcard || s.players[u.owner].gen]; if (card.fx.includes(fx) && (g === u || G.distUnitToUnit(g, u) <= card.radius)) return true; } return false; }
export function startFlee(D, s, u, opts = {}) {
  if (u.covers || u.coveredBy) releaseCovered(D, s, u, true);
  if (C(D, u).art) { kill(D, s, u, 'máquina de asedio, no puede huir'); return; }
  const g = genOf(D, s, u);
  if (!opts.voluntary && genActive(s, u) && g.fx.includes('flee_to_wound') && u.wounds + 1 < C(D, u).life) { // Jerjes: puede optar por recibir herida y resistir (IA/humano: automático si sobrevive)
    u.wounds += 1; log(s, `${C(D, u).name} resiste recibiendo una herida (Jerjes)`, {}); return; }
  // nearby leader with no_flee_radius
  if (!opts.voluntary && inRadiusFxIncludes(D, s, u, 'no_flee_radius')) { log(s, `${C(D, u).name} no huye (Leónidas)`, {}); return; }
  if (u.stackWith) { const q = U(s, u.stackWith); if (q) { q.stack = null; q.stackWith = null; } u.stack = null; u.stackWith = null; } // la huida separa a las complementarias
  if (u.garr) { u.garr = null; for (const l of s.links.filter(l => l.fort && (l.a === u.id || l.b === u.id))) s.links.splice(s.links.indexOf(l), 1); } if (u.climb) u.climb = null; // la que huye de una muralla o torre abandona la estructura
  u.st = 'flee'; u.fledTurn = s.turn; u.form = null; u.brav = false; u.ext = { l: 0, r: 0 }; u.act = false;
  log(s, `${C(D, u).name} HUYE`, { kind: 'flee', u: u.id });
  genFlightEnds(D, s, u);
  if (u.gen && s.players[u.owner].genStatus === 'ok') { /* en huida: -1 moral ejército mientras huya (genDown considera st=flee) */ }
  // quitar enlaces propios; los del enemigo también (si no bloqueada)
  const blocked = M.isBlocked(s, u);
  if (!blocked) { for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); fleeMove(D, s, u); }
  else { for (const l of M.unitLinks(s, u.id)) { const t = M.touchedOn(l, u.id); } }
}
export function homeAngle(s, o) { return sideOf(s, o) === 0 ? Math.PI / 2 : -Math.PI / 2; }
// Arrollo por elefantes en huida: atraviesan en línea recta cualquier unidad (de cualquier bando) y atacan sin evento ni réplica
function trample(D, s, u) {
  const c = C(D, u); const home = homeAngle(s, u.owner); const f = G.fwd(home), r = G.right(home);
  const at = (d) => ({ ...u, x: u.x + f.x * d, y: u.y + f.y * d, a: home });
  const touched = (p) => s.units.filter(o => o !== u && o.st !== 'dead' && o.placed && G.unitsOverlap(p, o, 0.02));
  let bestD = -1; const maxD = c.move;
  for (let d = maxD; d >= -1e-9; d -= 0.05) { if (!touched(at(Math.max(0, d))).length) { bestD = Math.max(0, d); break; } }
  if (bestD < 0) return false;
  /* el libro: si no puede atravesar totalmente la unidad, «debe detener su movimiento en el punto previo a la toma de contacto»: se afina el último tramo (no se detiene en la rejilla de 0,25) */
  if (bestD < maxD - 1e-9) { let lo = bestD, hi = Math.min(maxD, bestD + 0.05); for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (touched(at(mid)).length) hi = mid; else lo = mid; } bestD = lo; }
  const crossed = new Map();
  for (let d = 0.05; d <= bestD + 1e-9; d += 0.05) for (const o of touched(at(d))) { const iv = [], fp = G.footprint(o); for (const rc of fp) for (const k of G.corners(rc)) iv.push((k.x - u.x) * r.x + (k.y - u.y) * r.y); const lo = Math.max(-G.UNIT_W / 2, Math.min(...iv)), hi = Math.min(G.UNIT_W / 2, Math.max(...iv)); const secs = Math.max(1, [0, 1, 2, 3].filter(k => Math.min(hi, -G.UNIT_W / 2 + 0.5 * (k + 1)) - Math.max(lo, -G.UNIT_W / 2 + 0.5 * k) > 1e-6).length); crossed.set(o.id, Math.max(crossed.get(o.id) || 0, secs)); }
  // (sin unidades atravesadas: el elefante avanza en línea recta hasta el punto previo al contacto, sin arrollar)
  // Combatir elefantes en huida (opcional del arrollado): quien pueda y quiera se planta; el elefante se detiene ante él y combaten sin eventos
  const wants = (o) => { const co = C(D, o); if (o.st !== 'ok' || co.shooter || co.art || M.inLink(s, o)) return false; const an = ask(s, o.owner, 'ele-stand', { u: o.id, foe: u.id }); if (an !== undefined && an !== null) return !!an; /* humano: popup en el momento; IA: autoaprendizaje */ const [oa] = attackStats(D, s, o, { vs: u, contact: true }); const [dd] = defStats(D, s, u, { vs: o }); const Wt = s._W || {}; return pick(s, Wt.eleYes || 1.5, Wt.eleNo || 1, (oa + 1 - dd) * 0.8 + (o.hero || o.gen ? 1 : 0)); };
  const fighters = [...crossed.keys()].map(id => U(s, id)).filter(o => o && wants(o));
  if (fighters.length) {
    const touchesF = (p) => fighters.some(f => G.unitsOverlap(p, f, 0.02)); let dStop = 0; for (let d = 0.05; d <= bestD + 1e-9; d += 0.05) { if (touchesF(at(d))) break; dStop = d; } { /* se detiene en el punto exacto previo al contacto (no en la rejilla) */ let lo = dStop, hi = Math.min(bestD, dStop + 0.05); if (touchesF(at(hi)) && !touchesF(at(lo))) { for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (touchesF(at(mid))) hi = mid; else lo = mid; } dStop = lo; } }
    const f = fighters[0]; const startPose0 = G.poseOf(u); const p0 = at(dStop); u.x = p0.x; u.y = p0.y; u.a = home; u.fled = { from: startPose0, to: G.poseOf(u) }; s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from: startPose0, to: G.poseOf(u), kind: 'flee' };
    const secs = (() => { /* combate normal: tantos dados como secciones del elefante en contacto con la unidad en el punto de parada */ const fw0 = G.fwd(home), adv = Math.min(0.05, Math.max(0, bestD - dStop)); const pe = { x: u.x + fw0.x * adv, y: u.y + fw0.y * adv, a: home }; const ctr = (k) => ({ x: pe.x + r.x * (-G.UNIT_W / 2 + G.SEC_W * (k + 0.5)), y: pe.y + r.y * (-G.UNIT_W / 2 + G.SEC_W * (k + 0.5)), a: home, w: G.SEC_W, d: G.UNIT_D }); const n = [0, 1, 2, 3].filter(k => G.footprint(f).some(rc => G.overlapDepth(G.corners(ctr(k)), G.corners(rc)) > 1e-4)).length; return Math.max(1, n); })();
    log(s, `${C(D, f).name} se planta y combate contra ${c.name} en huida`, { kind: 'melee', atk: u.id, def: f.id, dice: secs });
    const [A1, H1] = attackStats(D, s, u, { vs: f, contact: true }), [D1, E1] = defStats(D, s, f, { vs: u, sidePen: 0 });
    const [A2, H2] = attackStats(D, s, f, { vs: u, contact: true }), [D2, E2] = defStats(D, s, u, { vs: f, sidePen: 0 });
    const r1 = attackRoll(D, s, { att: [Math.max(1, A1), Math.max(1, H1)], prof: hasAb(D, s, u, 'profesionales'), mortal: hasAb(D, s, u, 'mortal') }, { def: [D1, E1] }, secs, 'melee');
    const r2 = attackRoll(D, s, { att: [Math.max(1, A2), Math.max(1, H2)], prof: hasAb(D, s, f, 'profesionales'), mortal: hasAb(D, s, f, 'mortal') }, { def: [D2, E2] }, secs, 'melee');
    log(s, `${c.name}: ${r1.hits} impactos, ${r1.wounds} heridas · ${C(D, f).name}: ${r2.hits} impactos, ${r2.wounds} heridas`, { kind: 'melee', atk: u.id, def: f.id });
    if (r1.wounds > 0) wound(D, s, f, r1.wounds, 'combate'); if (r2.wounds > 0 && u.st !== 'dead') wound(D, s, u, r2.wounds, 'combate');
    if (f.st !== 'dead' && r1.wounds > 0 && f.st === 'ok') applyMoral(D, s, f, {});
    if (u.st !== 'dead' && f.st !== 'dead' && f.st === 'ok') { const touch = { front: Math.min(4, secs), back: 0, left: 0, right: 0 }; const l = M.addLink(s, u.id, f.id, touch, { front: Math.min(4, secs), back: 0, left: 0, right: 0 }, { init: u.id, fresh: false }); l.done = s.turn; }
    return true;
  }
  const startPose = G.poseOf(u); const p = at(bestD); u.x = p.x; u.y = p.y; u.a = home;
  u.fled = { from: startPose, to: G.poseOf(u) }; s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from: startPose, to: G.poseOf(u), kind: 'flee' };
  for (const [id, secs] of crossed) {
    const o = U(s, id); if (!o || o.st === 'dead' || u.st === 'dead') continue;
    const [A, H] = attackStats(D, s, u, { charging: false, vs: o, contact: true }); const [Dd, E] = defStats(D, s, o, { vs: u, sidePen: 0 });
    const det = attackRoll(D, s, { att: [Math.max(1, A), Math.max(1, H)], prof: hasAb(D, s, u, 'profesionales'), mortal: hasAb(D, s, u, 'mortal') }, { def: [Dd, E] }, secs, 'melee');
    log(s, `${c.name} arrolla a ${C(D, o).name} (${secs} secciones): ${det.hits} impactos, ${det.wounds} heridas`, { kind: 'melee', atk: u.id, def: o.id });
    if (det.wounds > 0) wound(D, s, o, det.wounds, 'arrollo');
    if (o.st !== 'dead') { if (det.wounds > 0 && o.st === 'ok') applyMoral(D, s, o, {}); if (o.st === 'ok') { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser arrollada`, { kind: 'broke', u: o.id }); } }
  }
  for (const rr of G.footprint(u)) for (const cc of G.corners(rr)) if (cc.x < -0.05 || cc.x > s.W + 0.05 || cc.y < -0.05 || cc.y > s.H + 0.05) { kill(D, s, u, 'huye fuera del campo'); break; }
  return true;
}
export function fleeMove(D, s, u) {
  if (C(D, u).ele && trample(D, s, u)) return;
  const c = C(D, u); let dist = c.move; if (s.players[u.owner]) { /* movimiento completo */ }
  const gate = s.cfg.fleeGate && s.cfg.fleeGate[u.owner]; const home = gate ? Math.atan2(gate.y - u.y, gate.x - u.x) : homeAngle(s, u.owner); const start = { x: u.x, y: u.y, a: home };
  const f = G.fwd(home), r = G.right(home);
  const fleeBlock = (p) => { for (const o of s.units) { if (o === u || o.st === 'dead' || !o.placed) continue; if (isFoe(s, o.owner, u.owner) || (o.form && o.form !== 'bravura') || (o.st === 'flee' && C(D, o).ele)) if (G.unitsOverlap({ ...u, ...p }, o, 0.05)) return true; } return false; };
  let best = { prog: -1, p: start, hit: null };
  for (const sh of [0, 1, -1, 2, -2, 3, -3]) {
    const lat = { x: u.x + r.x * sh, y: u.y + r.y * sh, a: home };
    if (sh && fleeBlock(lat)) continue;
    // comprobamos el desplazamiento lateral desde la posición actual
    let latOk = true; for (let t = 1; t <= 4 && sh; t++) { const q = { x: u.x + r.x * sh * t / 4, y: u.y + r.y * sh * t / 4, a: home }; if (fleeBlock(q)) { latOk = false; break; } }
    if (!latOk) continue;
    let reach = 0, lastFree = 0;
    for (let d = 0.25; d <= dist + 1e-9; d += 0.25) {
      const q = { x: lat.x + f.x * d, y: lat.y + f.y * d, a: home };
      if (fleeBlock(q)) break; reach = d;
      // no terminar encima de otra unidad (amiga): lastFree
      let over = false; for (const o of s.units) if (o !== u && o.st !== 'dead' && o.placed && G.unitsOverlap({ ...u, ...q }, o, 0.05)) over = true;
      if (!over) lastFree = d;
    }
    const prog = lastFree - Math.abs(sh) * 0.3; // preferir recto
    if (prog > best.prog) best = { prog, p: { x: lat.x + f.x * lastFree, y: lat.y + f.y * lastFree, a: home }, reach, sh };
    if (sh === 0 && reach >= dist - 1e-9) break; // libro p.33: solo los rivales y las formaciones especiales obligan a desviarse; las unidades amigas se atraviesan o, si no se puede acabar más allá, se para antes del contacto
  }
  // atravesar amigas rompe
  // la trayectoria real: primero el desplazamiento lateral elegido (si lo hay) y después el avance recto hacia la retaguardia
  const broken = new Set(); const sh = best.sh || 0; const lat0 = { x: u.x + r.x * sh, y: u.y + r.y * sh };
  const segs = sh ? [[{ x: u.x, y: u.y }, lat0], [lat0, { x: best.p.x, y: best.p.y }]] : [[{ x: u.x, y: u.y }, { x: best.p.x, y: best.p.y }]];
  for (const [from, to] of segs) { const n = Math.max(2, Math.ceil(G.dist(from, to) / 0.25)); for (let i = 1; i <= n; i++) { const q = { x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n, a: home }; for (const o of s.units) { if (o === u || o.st === 'dead' || !o.placed || isFoe(s, o.owner, u.owner)) continue; if (G.unitsOverlap({ ...u, ...q }, o, 0.05)) broken.add(o); } } }
  // elefantes arrollan
  if (c.ele) for (const o of broken) { }
  const startPose = G.poseOf(u);
  u.x = best.p.x; u.y = best.p.y; u.a = home;
  for (const o of broken) { if (o.st === 'ok') { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser atravesada por tropas en huida`, { kind: 'broke', u: o.id }); } }
  u.fled = { from: startPose, to: G.poseOf(u) };
  s.lastMoves = s.lastMoves || {}; s.lastMoves[u.id] = { from: startPose, to: G.poseOf(u), kind: 'flee' };
  // fortaleza ateniense: quien huye entra por la puerta de la ciudad y no vuelve a la batalla
  if (gate && Math.hypot(u.x - gate.x, u.y - gate.y) <= 1.0) { log(s, `${C(D, u).name} huye por la puerta de la ciudad y no volverá a la batalla`, {}); kill(D, s, u, 'huye fuera del campo'); return; }
  // fuera del campo = eliminada
  for (const rr of G.footprint(u)) for (const cc of G.corners(rr)) if (cc.x < -0.05 || cc.x > s.W + 0.05 || cc.y < -0.05 || cc.y > s.H + 0.05) { kill(D, s, u, 'huye fuera del campo'); return; }
}

// ---------- Disparo ----------
export function resolveShoot(D, s, f) {
  const a = U(s, f.atk), d = U(s, f.def); const wasHid = !!d.hidden; a.hidden = false; const c = C(D, a); const geo = shootGeometry(D, s, a, d);
  const A = sideBuildSimple(D, s, a, 'att'), B = sideBuildSimple(D, s, d, 'def');
  const evs = evTable(D, s, f, A, B, 'shoot');
  const info = buildEffects(D, s, f, A, B, evs, 'shoot');
  const ev = (id) => evs.some(e => e.id === id);
  let target = d, tgeo = geo;
  if (info.cancelShoot) { log(s, 'Disparos imposibles: el disparo no tiene efecto', {}); finishShot(D, s, a, d, 0); return { done: true }; }
  const hiGround = shootHigher(s, a, d); // altura: +1 UD de alcance a corta distancia y +1B (impactar y herir) a corta si el objetivo está más bajo
  const shortR = geo.dist <= c.rng[1] / 2 + (hiGround ? 1 : 0) + 1e-9;
  if (info.divert) {
    const cands = s.units.filter(o => sameTeam(s, o.owner, a.owner) && o !== a && o.st !== 'dead' && G.distUnitToUnit(o, d) <= 1.0 + 1e-9);
    if (!cands.length) { log(s, 'Cambia el viento: el disparo se pierde', {}); finishShot(D, s, a, d, 0); return { done: true }; }
    // el defensor elige (humano: ventana; IA: puntuación aprendida entre robustez y coste)
    const an = ask(s, d.owner, 'wind', { cands: cands.map(c => c.id) }); const W = s._W || {}; const k = Math.log((W.windSt || 2) / (W.windCh || 1)); const mc = Math.max(...cands.map(c => C(D, c).cost));
    const wsc = cands.map(c => k * (C(D, c).def[1] + C(D, c).life) / 10 - C(D, c).cost / mc);
    target = (an != null && U(s, an)) || cands[softIdx(s, wsc, 0.6)]; tgeo = shootGeometry(D, s, a, target);
    log(s, `Cambia el viento: el disparo se desvía hacia ${C(D, target).name}`, {});
  }
  let rounds = info.twoRounds ? 2 : 1; const sanX = archerBonus(D, s, a); // Sanatruces
  for (let rr = 0; rr < rounds; rr++) {
    if (target.st === 'dead') break;
    const dice = (shortR ? 4 : 2) + A.extraDice + (rr === 0 ? sanX : 0);
    const pen = (tgeo.obstructed ? 1 : 0) + (s.cfg.opts?.vis && tgeo.dist > 2 ? 1 : 0) - (shortR && shootHigher(s, a, target) ? 1 : 0) + (wasHid ? 1 : 0); // unidad oculta: -1/-1 al ataque a distancia
    const AD = sideBuildSimple(D, s, a, 'att'); // recalcula con heridas actuales
    const att = attackStats(D, s, a, { shooting: true });
    const sidePen = target.forced || target.st === 'flee' ? 2 : (tgeo.side === 'left' || tgeo.side === 'right' ? 1 : tgeo.side === 'back' ? 2 : 0);
    const defv = defStats(D, s, target, { shooting: true, vs: a, sidePen });
    const A2 = { who: a.owner, att: [Math.max(1, att[0] + A.att[0] - pen), Math.max(1, att[1] + A.att[1] - pen)], prof: A.prof || hasAb(D, s, a, 'profesionales'), precision: A.precision, rrHit: A.rrHit, rrWound: A.rrWound, suerte: A.suerte, gu: a };
    const B2 = { def: [defv[0] + B.def[0], defv[1] + B.def[1]] };
    if (target !== d) B2.def = [defv[0], defv[1]];
    const det = attackRoll(D, s, A2, B2, dice, 'shoot'); if (det.hits > 0) { d.hidden = false; d.fortHid = false; } // la unidad oculta solo se revela si recibe al menos un impacto
    let w = det.wounds * A.dmgMul; if (info.minWounds && !ev('disparos-imposibles')) w = Math.max(w, info.minWounds); if (B.halve) w = Math.floor(w / 2);
    log(s, `${C(D, a).name} dispara a ${C(D, target).name} (${dice} dados${tgeo.obstructed ? ', LdV obstruida' : ''}, ${tgeo.side}): ${det.hits} impactos, ${w} heridas`, { kind: 'shoot', atk: a.id, def: target.id, wounds: w, dice, hits: det.hits, rolls: det.hitRolls, wr: det.woundRolls, side: tgeo.side });
    s.lastShot = { atk: a.id, def: target.id, wounds: w };
    finishShot(D, s, a, target, w, { info, B, A, tgeo });
  }
  return { done: true };
}
function finishShot(D, s, a, d, w, x) {
  a.shot = true;
  if (!w) return; wound(D, s, d, w);
  if (d.st === 'dead') return;
  if (x?.info) {
    for (const g of x.info.genHerido) if (g.u === d && d.gen) hurtGeneral(D, s, d);
    for (const b of x.info.bajasOf) if (b.en.u === d) d.noOff = true;
  }
  if (d.st !== 'flee') applyMoral(D, s, d, { sidePen: x?.tgeo ? (x.tgeo.side === 'left' || x.tgeo.side === 'right' ? 1 : x.tgeo.side === 'back' ? 2 : 0) : 0, mod: x?.B?.moralMod || 0 }, { auto: x?.B?.autoPass });
}
// Estado agregado del jugador a partir de sus generales: 'ok' si alguno operativo, 'hurt' si solo quedan heridos, 'dead' si no queda ninguno
// «Varios generales» (p.44): si la partida termina por muerte del general, deben morir o huir todos ellos (con un solo general, solo la muerte)
export function genFallen(s, o) { const L = s.units.filter(x => x.owner === o && x.gen); if (!L.length) return true; return L.some(x => x.st === 'dead') && L.every(x => x.st === 'dead' || (L.length > 1 && x.st === 'flee')); }
export function genFlightEnds(D, s, u) { if (!u.gen || u.st !== 'flee' || s.over) return; const mt = teamOwners(s, teamOf(s, u.owner)); if (mt.every(m => genFallen(s, m)) && genDeathEnds(s, u.owner)) loseTeam(s, teamOf(s, u.owner), 'Mueren o huyen todos los Generales del bando'); }
export function syncGen(s, o) { const L = s.units.filter(x => x.owner === o && x.gen); const p = s.players[o]; if (L.some(x => x.st !== 'dead' && (x.gstat || 'ok') === 'ok')) p.genStatus = 'ok'; else if (L.some(x => x.st !== 'dead')) p.genStatus = 'hurt'; else p.genStatus = 'dead'; }
export function hurtGeneral(D, s, who) { const u = typeof who === 'object' ? who : s.units.filter(x => x.owner === who && x.gen && x.st !== 'dead')[0]; if (!u) return; if ((u.gstat || 'ok') !== 'ok') return; u.gstat = 'hurt'; syncGen(s, u.owner); log(s, `¡El General de ${s.players[u.owner].name} cae herido!`, { kind: 'gen' }); }
function sideBuildSimple(D, s, u, role) {
  return { u, role, att: [0, 0], def: [0, 0], moralMod: 0, prof: hasAb(D, s, u, 'profesionales'), mortal: hasAb(D, s, u, 'mortal'), precision: hasAb(D, s, u, 'precision', { shooting: true }) && !(u.moved > 0) && u.mode !== 'normal', extraDice: 0, dmgMul: 1, halve: false, autoPass: false, rrHit: false, rrWound: false, suerte: false, hitDiceBonus: 0 };
}

// ---------- Melé ----------
// Solo lectura (para los oráculos): modificadores que los eventos aplican a cada bando de un enfrentamiento. Se debe llamar sobre una copia del estado: algunos efectos marcan unidades.
export function inspectEffects(D, s, f) { const aU = U(s, f.atk), dU = U(s, f.def); const A = sideBuildSimple(D, s, aU, 'att'), B = sideBuildSimple(D, s, dU, 'def'); const evs = evTable(D, s, f, A, B, f.type || 'melee'); const info = buildEffects(D, s, f, A, B, evs, f.type || 'melee', {}); return { A, B, info }; }
export function resolveMelee(D, s, f) {
  const l = (f.link && (s.links.includes(f.link) ? f.link : s.links.find(x => (x.a === f.atk && x.b === f.def) || (x.a === f.def && x.b === f.atk)))) || f.link; f.link = l; let aU = U(s, f.atk), dU = U(s, f.def); // tras guardar/continuar (JSON) el combate pendiente lleva una copia del vínculo: se vuelve a enlazar con el real
  if (!l || aU.st === 'dead' || dU.st === 'dead') return;
  const A = sideBuildSimple(D, s, aU, 'att'), B = sideBuildSimple(D, s, dU, 'def');
  const evs = evTable(D, s, f, A, B, 'melee');
  const info = buildEffects(D, s, f, A, B, evs, 'melee', {});
  aU.fought = true; dU.fought = true;
  if (info.cancel) { log(s, 'Defensa Firme: no hay combate este turno', {}); l.fresh = false; return endFight(D, s, f, l); }
  if (info.esperad && (() => { const e = info.esperad.u, an = ask(s, e.owner, 'esperad', { u: e.id, foe: (e === dU ? aU : dU).id }); if (an != null) return !!an; const Wt = s._W || {}; return e.wounds + 1 < C(D, e).life && pick(s, Wt.espYes || 1.5, Wt.espNo || 1, (C(D, e).life - e.wounds - 2) * 0.4); })()) { info.esperad.u.wounds += 1; if (info.esperad.u.wounds >= C(D, info.esperad.u).life) kill(D, s, info.esperad.u); log(s, 'Esperad: el defensor evita el combate sumando una herida', {}); l.fresh = false; return endFight(D, s, f, l); }
  const fresh = l.fresh; const initU = U(s, l.init);
  const touchA = M.touchedOn(l, aU.id), touchD = M.touchedOn(l, dU.id);
  const charging = (u) => fresh && l.init === u.id;
  // pre: rotura previa, emboscada, jabalinas, apoyo proyectiles
  for (const sd of info.preBreak) { if (sd.u.st === 'ok') { sd.u.st = 'broken'; log(s, `${C(D, sd.u).name} queda rota antes del combate`, {}); } }
  let ambU = null; // la herida de Emboscada se considera hecha en el combate (cuenta para la comparación de moral)
  if (info.ambush) { const t = info.ambush === 'att' ? B : A; const cnt = s.links.filter(x => (x.a === t.u.id || x.b === t.u.id)).length; if (cnt >= 2) { wound(D, s, t.u, 1); ambU = t.u; if (t.u.st === 'ok') t.u.st = 'broken'; t.u.ambushWound = true; log(s, `Emboscada: ${C(D, t.u).name} recibe 1 herida y se rompe`, {}); if (t.u.st === 'dead') return endFight(D, s, f, l); } }
  if (info.jav.length && fresh) {
    for (const sd of [A, B]) { const other = sd === A ? B : A; const isIn = info.jav.includes(sd) || (evs.some(e => e.id === 'lanzad-jabalinas' && e.src === 'rand') && true); if (!isIn) continue; if (!hasAb(D, s, sd.u, 'jabalinas')) continue; if (sd.u.st === 'dead' || other.u.st === 'dead') continue;
      const c = C(D, sd.u); const fac = Math.max(c.rng[0], hasAb(D, s, sd.u, 'jabalinas') ? 2 : 0);
      const defv = defStats(D, s, other.u, { shooting: true, vs: sd.u, sidePen: sidePenOf(D, s, other.u, M.touchedOn(l, other.u.id)) });
      const det = attackRoll(D, s, { att: [fac, fac], prof: sd.prof, precision: false }, { def: defv }, 4, 'shoot');
      log(s, `${C(D, sd.u).name} lanza jabalinas: ${det.wounds} heridas`, { kind: 'jav', u: sd.u.id });
      wound(D, s, other.u, det.wounds); if (other.u.st !== 'dead' && det.wounds) applyMoral(D, s, other.u, {}, {});
    }
    if (aU.st === 'dead' || dU.st === 'dead') return endFight(D, s, f, l);
  }
  if (info.supp.length) { // «que pueda disparar»: no en huida (p.33) ni en marcha forzada (p.15)
    for (const sd of info.supp) { const mine = s.units.filter(o => sameTeam(s, o.owner, sd.u.owner) && o !== sd.u && o.st !== 'dead' && o.st !== 'flee' && !o.forced && C(D, o).shooter && !M.inLink(s, o)); const en = sd === A ? dU : aU; const sh = mine.find(o => { const g = shootGeometry(D, s, o, en); return g.dist <= C(D, o).rng[1] && g.inFront; }); if (sh) { const sp = startFightSilent(D, s, sh, en); } }
    if (aU.st === 'dead' || dU.st === 'dead') return endFight(D, s, f, l);
  }
  // dados
  const n = Math.max(l.na, l.nb, 1);
  const base = (sd, opp, role) => {
    const u = sd.u; const sidePenOnOpp = sidePenOf(D, s, opp.u, M.touchedOn(l, opp.u.id));
    const allied = Math.max(0, M.unitLinks(s, opp.u.id).length - 1); // otros aliados atacando al mismo objetivo
    const att = attackStats(D, s, u, { charging: charging(u), firstFight: fresh, vs: opp.u, contact: true });
    return att;
  };
  const sdA = A, sdB = B;
  const attA = base(A, B, 'att'), attB = base(B, A, 'def');
  const alliesOnB = Math.min(1, M.unitLinks(s, dU.id).filter(x => { const o = U(s, x.a === dU.id ? x.b : x.a); return o && o !== aU && isFoe(s, o.owner, dU.owner); }).length); // p.52: «−1 si hay otros enemigos atacando a la unidad» (una sola vez, no por atacante)
  const alliesOnA = Math.min(1, M.unitLinks(s, aU.id).filter(x => { const o = U(s, x.a === aU.id ? x.b : x.a); return o && o !== dU && isFoe(s, o.owner, aU.owner); }).length);
  // penalizadores de lado y aliados (se aplican sobre la defensa y moral del que los sufre)
  const penB = sidePenOf(D, s, dU, M.touchedOn(l, dU.id)) + alliesOnB; const penA = sidePenOf(D, s, aU, M.touchedOn(l, aU.id)) + alliesOnA;
  const direct = (u) => { const t = M.touchedOn(l, u.id); return (t.left || 0) + (t.right || 0) + (t.back || 0) > 0; }; // envolver anula la zanja/barricada
  const defA = defStats(D, s, aU, { vs: dU, sidePen: penA, atk: true, others: alliesOnA, frontOnly: !direct(aU) }), defB = defStats(D, s, dU, { vs: aU, sidePen: penB, others: alliesOnB, frontOnly: !direct(dU) });
  const mk = (att, def, sd) => ({ who: sd.u?.owner, att: [Math.max(1, att[0] + sd.att[0]), Math.max(1, att[1] + sd.att[1])], prof: sd.prof, mortal: sd.mortal, rrHit: sd.rrHit, rrWound: sd.rrWound, suerte: sd.suerte, gu: sd.u });
  const SA = mk(attA, defA, A), SB = mk(attB, defB, B);
  const DA = { def: [defA[0] + A.def[0], defA[1] + A.def[1]] }, DB = { def: [defB[0] + B.def[0], defB[1] + B.def[1]] };
  // prioridad
  const prio = (u, opp, sd) => { let p = 0; if (u.form === 'falange' && fresh && (l.na || l.nb) && (U(s, l.init) === opp || U(s, l.init) === u || true) && !l.fought0?.[u.id]) p = 1; if (hasAb(D, s, u, 'embestir') && !u.crossed && charging(u) && isInf(D, opp)) p = 1; if (hasAb(D, s, u, 'sarissas') && u.form === 'falange' && !l.fought0?.[u.id]) p = 2; if (!p && TR.onHill(s, u) && !TR.onHill(s, opp) && !hasAb(D, s, opp, 'montaneses')) p = 1; if (!p && l.fort && u.garr) { const hh = (x) => { const q = x.garr && s.fort.find(z => z.id === x.garr); return q ? (q.t === 'tower' || q.t === 'siege' ? 2 : 1) : 0; }; if (hh(u) > hh(opp)) p = 1; } if (!p && TR.touches(s, opp, 'ford') && !TR.touches(s, u, 'ford')) p = 1; if (!p && u === dU && !direct(u) && TR.obstacleBetween(s, u, opp) === 'zanja') p = 1; /* zanja: el defensor daña antes (terrain p.22) */ return p; };
  let pA = prio(aU, dU, A), pB = prio(dU, aU, B);
  if (u_firstOnly(l, aU)) pA = pA;
  if (info.noPriority) { pA = 0; pB = 0; }
  let mode = 'sim', first = null;
  if (pA && pB) { if (pA === 2 && pB !== 2) { mode = 'prio'; first = 'A'; } else if (pB === 2 && pA !== 2) { mode = 'prio'; first = 'B'; } else mode = 'sim'; }
  else if (pA) { mode = pA === 2 ? 'unico' : 'prio'; first = 'A'; } else if (pB) { mode = pB === 2 ? 'unico' : 'prio'; first = 'B'; }
  const rounds = info.twoRounds ? 2 : 1;
  const nA = n + A.extraDice, nB = n + B.extraDice;
  let wA = 0, wB = 0; // heridas infligidas por A / B
  // Ataque Combinado: «El defensor decide a quién ataca» (la unidad enemiga elige entre la principal y la aliada que sumó su ataque)
  let comboT = null; if (info.combo) { const cb = info.combo, eu = cb.en.u; if (eu.st !== 'dead' && cb.ally.st !== 'dead' && cb.me.u.st !== 'dead') { const an = ask(s, eu.owner, 'combo', { u: eu.id, opts: [cb.me.u.id, cb.ally.id] }); const Wt = s._W || {}; const toAlly = an != null ? an === cb.ally.id : pick(s, Wt.comboAlly || 1, Wt.comboMain || 1, 0); comboT = toAlly ? cb.ally : cb.me.u; log(s, `${C(D, eu).name} dirige su ataque contra ${C(D, comboT).name} (Ataque Combinado)`, {}); } }
  const hitA = A.hitDiceBonus || 0, hitB = B.hitDiceBonus || 0;
  for (let r = 0; r < rounds; r++) {
    if (aU.st === 'dead' || dU.st === 'dead') break;
    const woundsBefore = [aU.wounds, dU.wounds]; const earlyChk = new Set();
    const doAtk = (who) => {
      const sd = who === 'A' ? SA : SB, opp = who === 'A' ? DB : DA, dice = (who === 'A' ? nA : nB), me = who === 'A' ? A : B;
      const live = U(s, who === 'A' ? aU.id : dU.id);
      let target = who === 'A' ? dU : aU; const tdef = who === 'A' ? DB : DA;
      const cbAlly = comboT && info.combo.en.u === live && comboT !== info.combo.me.u ? comboT : null; if (cbAlly) target = cbAlly;
      // recalcula ataque con heridas actuales (prioritario)
      const att0 = attackStats(D, s, live, { charging: charging(live), firstFight: fresh, vs: target, contact: true });
      const sdn = { ...sd, att: [Math.max(1, att0[0] + me.att[0]), Math.max(1, att0[1] + me.att[1])] };
      const cbl = cbAlly ? s.links.find(x => (x.a === cbAlly.id && x.b === live.id) || (x.b === cbAlly.id && x.a === live.id)) : null; const defn = defStats(D, s, target, { vs: live, sidePen: cbAlly ? sidePenOf(D, s, cbAlly, cbl ? M.touchedOn(cbl, cbAlly.id) : []) : who === 'A' ? penB : penA, others: who === 'A' ? alliesOnB : alliesOnA, atk: who === 'B', frontOnly: who === 'A' ? !direct(dU) : !direct(aU) }); /* el atacante en una villa pierde su bonificación (terrain p.12) */ const o = who === 'A' ? B : A;
      const det = attackRoll(D, s, sdn, { def: [defn[0] + o.def[0], defn[1] + o.def[1]] }, dice + (me.hitDiceBonus || 0), 'melee');
      let w = det.wounds * me.dmgMul; if (o.halve) w = Math.floor(w / 2);
      return { w, det, tgt: cbAlly };
    };
    const apply = (who, w, r) => { const t = r && r.tgt ? r.tgt : who === 'A' ? dU : aU; if (r && r.tgt) { wound(D, s, t, w); if (w && t.st !== 'dead' && t.st !== 'flee') applyMoral(D, s, t, {}, {}); } else wound(D, s, t, w); };
    if (mode === 'sim') {
      const ra = doAtk('A'), rb = doAtk('B');
      log(s, `Combate: ${C(D, aU).name} (${nA + hitA}d) ${ra.det.hits} imp./${ra.w} her. — ${C(D, dU).name} (${nB + hitB}d) ${rb.det.hits} imp./${rb.w} her.`, { kind: 'melee', atk: aU.id, def: dU.id, wa: ra.w, wb: rb.w, ra: ra.det, rb: rb.det });
      apply('A', ra.w, ra); apply('B', rb.w, rb); wA += ra.w; wB += rb.w;
    } else {
      const f1 = first, f2 = first === 'A' ? 'B' : 'A';
      const r1 = doAtk(f1);
      apply(f1, r1.w, r1); if (f1 === 'A') wA += r1.w; else wB += r1.w;
      log(s, `Combate prioritario: ${C(D, f1 === 'A' ? aU : dU).name} ataca primero: ${r1.w} heridas`, { kind: 'melee', atk: aU.id, def: dU.id, prio: f1, mode, who: f1, wf: r1.w, rd: r1.det });
      const second = f2 === 'A' ? aU : dU, firstU = f1 === 'A' ? aU : dU;
      if (r1.w && second.st !== 'dead' && second.st !== 'flee') { earlyChk.add(second); applyMoral(D, s, second, { sidePen: f2 === 'A' ? penA : penB, others: f2 === 'A' ? alliesOnA : alliesOnB, mod: (f2 === 'A' ? A : B).moralMod }, { auto: (f2 === 'A' ? A : B).autoPass }); }
      if (mode !== 'unico' && second.st !== 'dead' && second.st !== 'flee') {
        const r2 = doAtk(f2); apply(f2, r2.w, r2); if (f2 === 'A') wA += r2.w; else wB += r2.w;
        log(s, `${C(D, second).name} replica: ${r2.w} heridas`, { kind: 'melee2', atk: aU.id, def: dU.id, who: f2, wf: r2.w, rd: r2.det });
      }
    }
    if (aU.st === 'dead' || dU.st === 'dead') break;
    // moral
    const gotA = aU.wounds - woundsBefore[0] + (r === 0 && ambU === aU ? 1 : 0), gotB = dU.wounds - woundsBefore[1] + (r === 0 && ambU === dU ? 1 : 0);
    if (info.ambush) { /* ya contó como herida del combate */ }
    const chk = []; // quién chequea
    if (gotA > gotB) chk.push(aU); else if (gotB > gotA) chk.push(dU); else if (gotA > 0) chk.push(aU, dU);
    for (const fc of info.forceCheck) if (!chk.includes(fc.sd.u)) chk.push(fc.sd.u);
    if (terrorOf(D, s, aU, dU) && !chk.includes(dU)) chk.push(dU); if (terrorOf(D, s, dU, aU) && !chk.includes(aU)) chk.push(aU);
    if (info.rompeLinea.length) { const loser = gotA > gotB ? aU : gotB > gotA ? dU : null; if (loser) { const owner = info.rompeLinea.find(m => isFoe(s, m.u.owner, loser.owner)); if (owner && !chk.includes(loser)) chk.push(loser); } }
    if (info.quebrar.length) for (const q of info.quebrar) { const tw = q.en.u === aU ? gotA : gotB; if (tw > 0 && q.en.u.st === 'ok') q.en.u.st = 'broken'; }
    const sdOf = (u) => u === aU ? A : B;
    const sorted = (hasFirst(chk, aU, dU, s)).filter(Boolean);
    for (const u of sorted) {
      if (u.st === 'dead' || u.st === 'flee') continue; if (mode === 'unico' && earlyChk.has(u)) continue; const sd = sdOf(u); let mod = sd.moralMod;
      const fcx = info.forceCheck.find(x => x.sd.u === u); if (fcx) mod += fcx.mod;
      if (terrorOf(D, s, u === aU ? dU : aU, u)) mod -= 1;
      if (info.rompeLinea.length && ((u === aU && gotA > gotB) || (u === dU && gotB > gotA))) mod -= 2;
      const pen = u === aU ? penA : penB;
      applyMoral(D, s, u, { sidePen: pen, others: u === aU ? alliesOnA : alliesOnB, mod }, { auto: sd.autoPass });
    }
    if (info.unstable) for (const u of [aU, dU]) if (u.st === 'ok') { u.st = 'broken'; }
    if (info.genHerido.length) { for (const e of info.genHerido) if (e.u.gen && e.u.wounds > (e.u === aU ? woundsBefore[0] : woundsBefore[1])) hurtGeneral(D, s, e.u); }
    for (const b of info.bajasOf) { const caused = b.me.u === aU ? wA : wB; if (caused) b.en.u.noOff = true; }
    if (info.hero) { if (gotA < gotB) aU.hero = true; else if (gotB < gotA) dU.hero = true; }
    for (const p of info.promote) { const won = (p.u === aU && gotA < gotB) || (p.u === dU && gotB < gotA); if (won && p.u.st !== 'dead') p.u.vet = Math.min(2, p.u.vet + 1); }
  }
  // genérico: general herido por heridas
  endFight(D, s, f, l, info, { wA, wB });
}
function hasFirst(chk, aU, dU, s) { // orden: el jugador activo empieza
  return chk.slice().sort((x, y) => (x.owner === s.active ? 0 : 1) - (y.owner === s.active ? 0 : 1));
}
function u_firstOnly() { return true; }
function startFightSilent(D, s, a, d) {
  const f = { type: 'shoot', atk: a.id, def: d.id, noEvents: true, evs: [], rand: null }; const before = s.pending; resolveFight(D, s, f); s.pending = before; }
function endFight(D, s, f, l, info, tot) {
  const aU = U(s, f.atk), dU = U(s, f.def);
  if (l) { l.fresh = false; l.fought0 = l.fought0 || {}; l.fought0[f.atk] = 1; l.fought0[f.def] = 1; }
  for (const u of [aU, dU]) { if (!u) continue; if (u.st !== 'dead' && (u.form === 'punta' || u.form === 'romb')) { u.form = null; } if (u.st !== 'dead' && u.st === 'flee') { /* ya huyó */ } }
  // persecución
  if (info) for (const sd of [A_(info, aU), A_(info, dU)]) { }
  // si hay huidas o bajas, enlaces limpios
  checkUnlock(D, s);
  // regla: si un enlace tiene a una unidad en huida (no bloqueada) se limpia
  for (const x of [...s.links]) { const a = U(s, x.a), b = U(s, x.b); if (a.st === 'flee' && !M.isBlocked(s, a)) M.dropLink(s, x); else if (b.st === 'flee' && !M.isBlocked(s, b)) M.dropLink(s, x); }
  // embestir / profundidad: movimiento extra
  const winner = (u, opp) => u.st !== 'dead' && (opp.st === 'dead' || opp.st === 'flee');
  if (aU.st !== 'dead' && winner(aU, dU) && (hasAb(D, s, aU, 'embestir') && l?.init === aU.id && isInf(D, dU) || info && ((f.evs || []).some(e => e.id === 'ataque-en-profundidad' && e.by === aU.owner) || f.rand === 'ataque-en-profundidad'))) { aU.pursuit = 0.5; aU.pursuitMove = !(info && ((f.evs || []).some(e => e.id === 'ataque-en-profundidad' && e.by === aU.owner) || f.rand === 'ataque-en-profundidad')); } // Embestir: movimiento adicional de la mitad, pero NO puede volver a cargar
  if (dU.st !== 'dead' && winner(dU, aU) && info && ((f.evs || []).some(e => e.id === 'ataque-en-profundidad' && e.by === dU.owner))) { dU.pursuit = 0.5; }
  s.lastFight = { atk: f.atk, def: f.def };
}
const A_ = () => null;

// ---------- Recuperación en fase de huida ----------
export function recoverFlee(D, s, u, opts = {}) {
  const r = moralCheck(D, s, u, {}); let pass = r.pass;
  const c = C(D, u);
  log(s, `${c.name} (en huida): chequeo ${r.r} vs ${r.m} → ${pass ? 'se recupera' : 'sigue huyendo'}`, { kind: 'moral', u: u.id, pass });
  if (c.ele && !pass && r.r === r.m + 1 && false) { }
  if (c.ele && r.r === r.m && r.r !== 1) { /* igualar exactamente: el jugador puede sacrificar elefantes */ }
  if (pass) { u.st = 'ok'; log(s, `${c.name} se reorganiza`, { kind: 'recover', u: u.id }); const ele = !!(c.ele && r.r === r.m && r.r !== 1); if (!opts.noFace || ele) (s.faceQ = s.faceQ || []).push({ u: u.id, ele, face: !opts.noFace }); return true; } // el propietario elige la orientación (y, con elefantes que igualan la moral, si los conductores los matan)
  return false;
}

// Quien está encima cae o huye: se libera la unidad de abajo y los atacantes combaten de inmediato contra ella (si huyó, la de abajo queda desorganizada)
export function releaseCovered(D, s, u, fled) {
  if (!u.covers) { if (u.coveredBy) { const t = U(s, u.coveredBy); if (t) t.covers = null; u.coveredBy = null; } return; }
  const b = U(s, u.covers); u.covers = null; if (!b) return; b.coveredBy = null; if (b.st === 'dead') return;
  for (const l of s.links) { if (l.a !== u.id && l.b !== u.id) continue; const e = U(s, l.a === u.id ? l.b : l.a); if (!e || !isFoe(s, e.owner, b.owner)) continue; if (l.a === u.id) l.a = b.id; else l.b = b.id; l.done = 0; l.fresh = false; }
  if (fled && b.st === 'ok') { b.st = 'broken'; log(s, `${C(D, b).name} queda desorganizada al huir la unidad que la cubría`, {}); }
}
