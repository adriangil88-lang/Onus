// Sondas adversarias del oráculo: entradas que la IA nunca genera (órdenes con demasiados objetivos, General herido, etc.)
// Los valores esperados salen del texto del libro, no del motor. Uso: node audit/oracle_probe.mjs
import fs from 'fs';
import * as E from '../js/engine.js';
import * as K from '../js/combat.js';
import { makeOracle } from './oracle.mjs';
const ORCALL = makeOracle('.'); const ORC = ORCALL.model;
import * as M from '../js/moves.js';
import * as T from '../js/turn.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const gens = Object.fromEntries(JSON.parse(fs.readFileSync('data/generals.json')).map(g => [g.id, g]));
let ok = 0, bad = 0; const fail = (n, m) => { bad++; console.log('FALLO', n, m); }; const pass = () => ok++;
function fresh(seed, genId = 'sine-nomine', ffa = false) {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: genId, gens2: [], units: E.autoArmy(D, tmp, f, 900, genId), vet: {} });
  const s = E.newGame(D, { points: 900, seed, players: ffa ? [mk('Romanos'), mk('Partos'), mk('Celtas')] : [mk('Romanos'), mk('Partos')], teams: ffa ? [0, 1, 2] : [0, 1], opts: { noRandom: true } });
  let g = 0; while (s.phase !== 'activation' && g++ < 500) { const a = s.phase === 'general' ? { t: 'general', u: s.units.find(u => u.owner === s.genTurn && u.placed)?.id } : { t: 'autoDeploy' }; try { E.apply(D, s, a); } catch (e) { break; } }
  return s;
}
const cardOf = (orderId) => D.deck.findIndex(c => D.orders[c[0]]?.id === orderId);
function playOrder(s, orderId, targets, extra = {}) { const o = s.active; const idx = cardOf(orderId); if (idx < 0) throw new Error('sin carta ' + orderId); s.players[o].hand.push(idx); const before = new Set(s.units.filter(u => u.owner === o && u.act).map(u => u.id)); E.apply(D, s, { t: 'order', card: idx, targets, ...extra }); return s.units.filter(u => u.owner === o && u.act && !before.has(u.id) && u.stack !== 'aux').length; }
// 1. límites de activación (p.18-19), con TODAS las unidades como objetivo
const LIM = (s, o) => { const n = s.units.filter(u => u.owner === o && u.placed && u.st !== 'dead').length; const ld = gens[s.players[o].gen].leadership; return { escaramuza: 1, tanteo: 2, movilizacion: ld, 'movilizacion-general': Math.floor(n / 2), 'movilizacion-total': n, 'retirada-organizada': ld, 'movilizacion-especial': 2 }; };
for (const [oid, f] of Object.entries(LIM(fresh(11), 0))) {
  const s = fresh(11); const o = s.active; const lim = LIM(s, o)[oid]; const ids = s.units.filter(u => u.owner === o && u.placed).map(u => u.id);
  try { const n = playOrder(s, oid, ids); if (n > lim) fail('límite ' + oid, `activó ${n} > ${lim}`); else if (n < Math.min(lim, 1)) fail('límite ' + oid, `activó ${n}`); else pass(); } catch (e) { fail('límite ' + oid, e.message); }
}
// 2. Movilización con el General HERIDO: Liderazgo −1 (p.9), NO 3; con el General muerto/en huida: 3 (p.18)
{ const s = fresh(12, 'escipion'); const o = s.active; const ld = gens.escipion.leadership; s.players[o].genStatus = 'hurt'; for (const u of s.units) if (u.owner === o && u.gen) u.gstat = 'hurt';
  const ids = s.units.filter(u => u.owner === o && u.placed).map(u => u.id); try { const n = playOrder(s, 'movilizacion', ids); if (n !== ld - 1) fail('Movilización con General herido', `activó ${n}, esperado ${ld - 1}`); else pass(); } catch (e) { fail('Movilización herido', e.message); } }
{ const s = fresh(13, 'escipion'); const o = s.active; const gu = s.units.find(u => u.owner === o && u.gen); gu.st = 'flee'; s.players[o].genStatus = 'ok';
  const ids = s.units.filter(u => u.owner === o && u.placed && !u.gen).map(u => u.id); try { const n = playOrder(s, 'movilizacion', ids); if (n !== 3) fail('Movilización con General en huida', `activó ${n}, esperado 3`); else pass(); } catch (e) { fail('Movilización huida', e.message); } }
// 3. mano inicial = Liderazgo (p.11)
for (const g of ['sine-nomine', 'escipion', 'anibal']) { if (!gens[g]) continue; const s = fresh(14, g); for (const [o, p] of s.players.entries()) { if (p.hand.length !== gens[g].leadership) fail('mano inicial ' + g, `${p.hand.length} ≠ ${gens[g].leadership}`); else pass(); } }
// 4. dos órdenes sobre la misma unidad (p.13)
{ const s = fresh(15); const o = s.active; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); playOrder(s, 'escaramuza', [u.id]); let n = -1; try { n = playOrder(s, 'escaramuza', [u.id]); } catch { n = 0; } if (n > 0) fail('doble orden sobre la misma unidad', `la 2ª orden activó ${n}`); else pass(); }
// 5. Cuestión de suerte: nunca más unidades que el dado (p.20)
{ const s = fresh(16); const o = s.active; const ids = s.units.filter(u => u.owner === o && u.placed).map(u => u.id); const L0 = s.log.length; const n = playOrder(s, 'cuestion-de-suerte', ids); const r = +s.log.slice(L0).find(l => /Cuestión de suerte/.test(l.msg)).msg.split(':')[1]; if (n > r) fail('cuestión de suerte', `activó ${n} con dado ${r}`); else pass(); }
// 6. «Otros enemigos atacando» (p.52): −1 UNA sola vez aunque ataquen 3 enemigos; flancos aparte (p.28)
{ let bad6 = 0, n6 = 0; const dieOk = (r, A, T) => r === 6 || (r !== 1 && r + A > T);
  for (let seed = 1; seed <= 80; seed++) {
    const s = fresh(20 + (seed % 5)); const o0 = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0]; const as = s.units.filter(u => u.owner === 1 && u.placed && !u.gen).slice(0, 3);
    if (!o0 || as.length < 3) continue; o0.card = 'mercenarios-infantes-iberos'; as.forEach(a => { a.card = 'mercenarios-infanteria-gala'; }); for (const u of [o0, ...as]) { u.wounds = 0; u.st = 'ok'; u.form = null; u.hero = false; u.noOff = false; u.reinf = false; u.stack = false; }
    const sides = [{ front: 1 }, { left: 1 }, { right: 1 }]; s.rng = seed * 7919 + 3; s.links = [];
    const ls = as.map((a, i) => M.addLink(s, a.id, o0.id, { front: 0, back: 0, left: 0, right: 0, ...sides[i] }, {}));
    as.forEach((a, i) => { const L0 = s.log.length; try { K.startFight(D, s, { type: 'melee', atk: a.id, def: o0.id, link: ls[i], noEvents: true }); } catch (e) { return; }
      const L = s.log.slice(L0).find(l => l.kind === 'melee' && l.ra); if (!L) return; n6++;
      const sp = (sides[i].left || sides[i].right) ? 1 : 0; const esq = 6 - sp - 1; // Iberos: Esq 6; −flanco; −1 «otros enemigos» (hay otros dos atacantes, se cuenta una vez)
      const h = L.ra.hitRolls.filter(r => dieOk(r, 3, esq)).length; if (h !== L.ra.hits) bad6++; }); }
  if (n6 < 30) fail('otros enemigos', `solo ${n6} combates`); else if (bad6) fail('otros enemigos', `${bad6}/${n6} combates con impactos distintos de los del libro`); else pass(); }
// 7. Escenarios dirigidos: formaciones, habilidades, terreno y montadas (rules p.36-40, terrain p.5-12) contra el modelo del oráculo
const byAb = (k) => JSON.parse(fs.readFileSync('data/units.json')).find(c => c.abilities.includes(k) && c.rng[0] === 0 && !/caball|elef|carro|jinete|catafr|camell/i.test(c.name))?.id;
const PL = 'mercenarios-infantes-iberos', GA = 'mercenarios-infanteria-gala', HC = 'partos-arqueros-a-caballo', CAB = 'romanos-caballeria-romana';
const cavId = JSON.parse(fs.readFileSync('data/units.json')).find(c => /caballer/i.test(c.name) && c.rng[0] === 0)?.id || HC;
const SC = [
  { n: 'Falange +1/+1 en contacto', a: { card: GA, form: 'falange' }, d: { card: PL } },
  { n: 'Punta de flecha en la carga', a: { card: 'espartanos-caballeria-espartana', form: 'punta' }, d: { card: PL }, charge: true },
  { n: 'Romboidales en la carga', a: { card: 'espartanos-caballeria-espartana', form: 'romb' }, d: { card: PL }, charge: true },
  { n: 'Muro de escudos +1/+1', a: { card: GA }, d: { card: PL, form: 'muro' } },
  { n: 'Cuadro +2/+2 vs montada', a: { card: cavId }, d: { card: PL, form: 'cuadro' } },
  { n: 'Cuadro vs infantería', a: { card: GA }, d: { card: PL, form: 'cuadro' } },
  { n: 'Bravura atacante', a: { card: GA, brav: true }, d: { card: PL } },
  { n: 'Bravura defensor', a: { card: GA }, d: { card: PL, brav: true } },
  { n: 'Lanceros vs montada', a: { card: byAb('lanceros') }, d: { card: cavId } },
  { n: 'Lanceros vs arquero a caballo', a: { card: byAb('lanceros') }, d: { card: HC } },
  { n: 'Sarissas+falange vs montada', a: { card: byAb('sarissas'), form: 'falange' }, d: { card: cavId } },
  { n: 'Falange vs falange', a: { card: GA, form: 'falange' }, d: { card: PL, form: 'falange' } },
  { n: 'Embestir en la carga vs infantería', a: { card: byAb('embestir') }, d: { card: PL }, charge: true },
  { n: 'Colina atacante', a: { card: GA, at: 'hill' }, d: { card: PL } },
  { n: 'Colina ambos', a: { card: GA, at: 'hill' }, d: { card: PL, at: 'hill' } },
  { n: 'Bosque defensor', a: { card: GA }, d: { card: PL, at: 'forest' } },
  { n: 'Villa defensor', a: { card: GA }, d: { card: PL, at: 'villa' } },
  { n: 'Villa ambos', a: { card: GA, at: 'villa' }, d: { card: PL, at: 'villa' } },
  { n: 'Mortal', a: { card: byAb('mortal') }, d: { card: PL } },
  { n: 'Heridas −1/−1 por 3', a: { card: GA, wounds: 4 }, d: { card: PL, wounds: 3 } },
  { n: 'Rota −1/−1', a: { card: GA, st: 'broken' }, d: { card: PL, st: 'broken' } },
  { n: 'Héroe +1 def', a: { card: GA }, d: { card: PL, hero: true } },
  { n: 'Sin oficiales', a: { card: GA, noOff: true }, d: { card: PL, noOff: true } },
  { n: 'General +att/+def', a: { card: GA, gen: true }, d: { card: PL, gen: true } },
];
for (const sc of SC) {
  if (!sc.a.card || !sc.d.card) { fail('escenario ' + sc.n, 'sin carta'); continue; }
  let bad7 = 0, n7 = 0, why = '';
  for (let seed = 1; seed <= 40; seed++) {
    const s = fresh(30 + (seed % 3)); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0]; const d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
    const place = (u, spec, x) => { Object.assign(u, { card: spec.card, wounds: spec.wounds || 0, st: spec.st || 'ok', form: spec.form || null, brav: !!spec.brav, hero: !!spec.hero, noOff: !!spec.noOff, reinf: false, stack: false, ext: { l: 0, r: 0 }, x, y: 8 }); if (spec.gen) { u.gen = true; } };
    place(a, sc.a, 3); place(d, sc.d, 9); if (sc.a.gen) { const g = s.units.find(u => u.owner === 1 && u.gen && u !== a); if (g) g.gen = false; } if (sc.d.gen) { const g = s.units.find(u => u.owner === 0 && u.gen && u !== d); if (g) g.gen = false; }
    s.terrain = []; for (const [u, spec] of [[a, sc.a], [d, sc.d]]) if (spec.at) { u.x = u === a ? 3 : 9; u.y = 8; s.terrain.push({ t: spec.at, x: u.x - 1, y: u.y - 1, w: 2, h: 2 }); }
    s.rng = seed * 104729 + 7; s.active = 1; s.links = []; const l = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0 }, { front: 0, back: 0, left: 0, right: 0 }); l.fresh = !!sc.charge || !!sc.a.form; l.init = a.id;
    if (!sc.charge) { l.fresh = true; } if (s.pending) s.pending = null;
    const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length;
    try { K.startFight(D, s, { type: 'melee', atk: a.id, def: d.id, link: l, noEvents: true }); } catch (e) { why = String(e); bad7++; continue; }
    const logs = s.log.slice(L0); const SL = logs.find(x => x.kind === 'melee' && x.ra), PLg = logs.find(x => x.kind === 'melee' && x.prio), M2 = logs.find(x => x.kind === 'melee2'); const a0 = pre.units.find(u => u.id === a.id), d0 = pre.units.find(u => u.id === d.id), lk = pre.links[0];
    const e = ORC.expPrio(pre, a0, d0, lk); n7++;
    const chk = (att, def, R, extraW) => { const [A0, H0] = ORC.meleeAtt(pre, att, def, lk); const pen0 = Math.floor(att.wounds / 3), pen1 = Math.floor((att.wounds + extraW) / 3); const A = Math.max(1, A0 + pen0 - pen1), H = Math.max(1, H0 + pen0 - pen1); const o = [def.id === d0.id ? 0 : 0]; const [Dd, E] = ORC.defMods(pre, def, att, false, 0, def === a0);
      const h = R.hitRolls.filter(r => ORC.dieOk(r, A, Dd)).length; let w = 0; const cardAb = JSON.parse(fs.readFileSync('data/units.json')).find(c => c.id === att.card).abilities; for (const r of R.woundRolls) if (ORC.dieOk(r, H, E)) { w += 1; if (r === 6 && cardAb.includes('mortal')) w += 1; }
      if (h !== R.hits || w !== R.wounds) { why = `${att.id} A=${A} H=${H} vs ${Dd}/${E}: hits ${h}/${R.hits} wounds ${w}/${R.wounds}`; return false; } return true; };
    let ok7 = true;
    if (SL) { if (e.mode !== 'sim') { ok7 = false; why = `esperado ${e.mode}, motor sim`; } else ok7 = chk(a0, d0, SL.ra, 0) && chk(d0, a0, SL.rb, 0); }
    else if (PLg) { if (e.mode !== PLg.mode || e.first !== PLg.who) { ok7 = false; why = `modo ${e.mode}/${e.first} vs motor ${PLg.mode}/${PLg.who}`; } else { const fu = PLg.who === 'A' ? [a0, d0] : [d0, a0]; ok7 = chk(fu[0], fu[1], PLg.rd, 0); if (ok7 && M2) ok7 = chk(fu[1], fu[0], M2.rd, PLg.wf); } }
    else { ok7 = false; why = 'sin log de melé'; }
    if (!ok7) bad7++;
  }
  if (n7 < 20) fail('escenario ' + sc.n, `solo ${n7} combates (${why})`); else if (bad7) fail('escenario ' + sc.n, `${bad7}/${n7} difieren: ${why}`); else pass();
}
// 8. Disparo dirigido: altura (+1 impactar/herir y +1 UD a corta), bosque, villa (+2), muro, cuadro (−1), bravura, roto (p.5-12, 36-37, 42)
const SHT = [
  { n: 'disparo llano corto', a: {}, d: {}, dist: 1.5 }, { n: 'disparo llano largo', a: {}, d: {}, dist: 5 },
  { n: 'disparo desde colina', a: { at: 'hill' }, d: {}, dist: 3.5 }, { n: 'disparo a objetivo en colina', a: {}, d: { at: 'hill' }, dist: 3.5 },
  { n: 'disparo a bosque', a: {}, d: { at: 'forest' }, dist: 2 }, { n: 'disparo a villa +2', a: {}, d: { at: 'villa' }, dist: 2 },
  { n: 'disparo a muro', a: {}, d: { form: 'muro' }, dist: 2 }, { n: 'disparo a cuadro −1', a: {}, d: { form: 'cuadro' }, dist: 2 },
  { n: 'disparo a bravura', a: {}, d: { brav: true }, dist: 2 }, { n: 'tirador roto −1/−1', a: { st: 'broken' }, d: {}, dist: 2 },
  { n: 'tirador herido', a: { wounds: 4 }, d: {}, dist: 2 }, { n: 'disparo a héroe', a: {}, d: { hero: true }, dist: 2 },
];
for (const sc of SHT) {
  let bad8 = 0, n8 = 0, why = '';
  for (let seed = 1; seed <= 40; seed++) {
    const s = fresh(40 + (seed % 3)); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0]; const d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
    Object.assign(a, { card: 'partos-arqueros-a-caballo', wounds: sc.a.wounds || 0, st: sc.a.st || 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, x: 3, y: 8, a: 0, act: true, moved: 0, mode: null, forced: false, shot: false });
    Object.assign(d, { card: GA, wounds: 0, st: 'ok', form: sc.d.form || null, brav: !!sc.d.brav, hero: !!sc.d.hero, noOff: false, reinf: false, stack: false, x: 3 + sc.dist + 0.64, y: 8, a: Math.PI, ext: { l: 0, r: 0 } });
    s.terrain = []; for (const [u, spec] of [[a, sc.a], [d, sc.d]]) if (spec.at) s.terrain.push({ t: spec.at, x: u.x - 0.6, y: u.y - 0.6, w: 1.2, h: 1.2 });
    s.rng = seed * 104729 + 11; s.active = 1; s.links = []; s.pending = null; const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length;
    try { K.startFight(D, s, { type: 'shoot', atk: a.id, def: d.id, noEvents: true }); } catch (e) { why = String(e); bad8++; continue; }
    const L = s.log.slice(L0).find(x => x.kind === 'shoot'); if (!L) { why = 'sin disparo: ' + s.log.slice(L0).map(x => x.msg).join('|'); bad8++; continue; } n8++;
    const a0 = pre.units.find(u => u.id === a.id), d0 = pre.units.find(u => u.id === d.id); const dist = ORCALL.geom.distFrontToUnit(a0, d0); const higher = ORC.lvl(pre, a0) > ORC.lvl(pre, d0);
    const expDice = dist <= 6 / 2 + (higher ? 1 : 0) + 1e-9 ? 4 : 2; const A = Math.max(1, 2 - ORC.woundsPen(a0) - (a0.st !== 'ok' ? 1 : 0) + (higher ? 1 : 0)); const [Dd, E] = ORC.defMods(pre, d0, a0, true, 0, false);
    const h = (L.rolls || []).filter(r => ORC.dieOk(r, A, Dd)).length; const w = (L.wr || []).filter(r => ORC.dieOk(r, A, E)).length;
    if (/LdV obstruida/.test(L.msg || '')) { n8--; continue; }
    if (L.dice !== expDice || h !== L.hits || w !== L.wounds) { bad8++; why = `dist ${dist.toFixed(2)} dados ${L.dice}/${expDice} hits ${h}/${L.hits} wounds ${w}/${L.wounds} A=${A} D=${Dd}/${E}`; }
  }
  if (n8 < 20) fail('escenario ' + sc.n, `solo ${n8} disparos (${why})`); else if (bad8) fail('escenario ' + sc.n, `${bad8}/${n8} difieren: ${why}`); else pass();
}
// 9. Eventos dirigidos (data/actions.json): efectos numéricos del texto de la carta, con el evento aleatorio forzado
const evRun = (evId, type, { charge = false, sc = {}, seed = 1, dist = 2, hand = [], shooter = 'partos-arqueros-a-caballo', pw = 0, two = false } = {}) => {
  const s = fresh(50 + (seed % 3)); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0]; const d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, ext: { l: 0, r: 0 } };
  Object.assign(a, base, { card: type === 'shoot' ? shooter : GA, x: 3, y: 8, a: 0, act: true, moved: 0, mode: null, forced: false, shot: false }); Object.assign(d, base, { card: PL, x: type === 'shoot' ? 3 + dist + 0.64 : 9, y: 8, a: Math.PI });
  a.wounds = pw; d.wounds = pw; s.terrain = []; s.rng = seed * 104729 + 13; s.active = 1; s.links = []; s.pending = null; let link = null;
  if (type === 'melee') { link = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0 }, { front: 0, back: 0, left: 0, right: 0 }); link.init = a.id; link.fresh = charge || true; if (two) { const a2 = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[1]; Object.assign(a2, base, { card: GA, x: 3, y: 10.4, a: 0, act: true }); const l2 = M.addLink(s, a2.id, d.id, { front: 0, back: 0, left: 0, right: 1 }, { front: 0, back: 0, left: 1, right: 0 }); l2.init = a2.id; l2.fresh = true; } }
  const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; const f = { type, atk: a.id, def: d.id, link, rand: evId, randCard: null, evs: hand.map(e => ({ id: e, by: e.startsWith('d:') ? d.owner : a.owner })), stage: 'atk', playedBy: {}, who: a.owner };
  f.evs = f.evs.map(e => ({ ...e, id: e.id.replace(/^d:/, '') })); K.resolveFight(D, s, f); return { s, pre, logs: s.log.slice(L0), a: pre.units.find(u => u.id === a.id), d: pre.units.find(u => u.id === d.id), link: pre.links[0] };
};
const evChecks = [];
const EVT = (name, fn) => evChecks.push([name, fn]);
// Defensa firme: no hay combate este turno
EVT('defensa-firme: sin combate', () => { let bad = 0; for (let k = 1; k <= 10; k++) { const r = evRun('defensa-firme', 'melee', { seed: k }); if (r.logs.some(l => l.kind === 'melee' && l.ra)) bad++; } return bad ? `${bad}/10 combates hubo combate` : ''; });
// Carga terrible: +1/+2 de ataque del atacante al cargar
EVT('carga-terrible: +1/+2 al cargar', () => { let bad = 0, n = 0; for (let k = 1; k <= 40; k++) { const r = evRun('carga-terrible', 'melee', { seed: k, charge: true }); const L = r.logs.find(l => l.kind === 'melee' && l.ra); if (!L) continue; n++; const [A0, H0] = ORC.meleeAtt(r.s && JSON.parse(JSON.stringify(r.s)), r.a, r.d, r.link); const A = A0 + 1, H = H0 + 2; const [Dd, E] = ORC.defMods(JSON.parse(JSON.stringify(r.s)), r.d, r.a, false, 0, false);
  const h = L.ra.hitRolls.filter(x => ORC.dieOk(x, A, Dd)).length; let w = 0; for (const x of L.ra.woundRolls) if (ORC.dieOk(x, H, E)) w++; if (h !== L.ra.hits || w !== L.ra.wounds) bad++; } return n < 20 ? 'pocos combates' : bad ? `${bad}/${n} difieren` : ''; });
// Muchas bajas: doble de daño de la unidad
EVT('muchas-bajas: doble daño', () => { let bad = 0, n = 0; for (let k = 1; k <= 30; k++) { const r = evRun('muchas-bajas', 'melee', { seed: k }); const L = r.logs.find(l => l.kind === 'melee' && l.ra); if (!L) continue; n++; if (L.wa !== 2 * L.ra.wounds && L.wb !== 2 * L.rb.wounds) bad++; if (L.wa !== 2 * L.ra.wounds && L.wb === 2 * L.rb.wounds) { /* solo un bando según iconos */ } } return n < 20 ? 'pocos' : bad ? `${bad}/${n} sin duplicar` : ''; });
// Disparos imposibles: los disparos no tienen efecto
EVT('disparos-imposibles: 0 heridas', () => { let bad = 0, n = 0; for (let k = 1; k <= 20; k++) { const r = evRun('disparos-imposibles', 'shoot', { seed: k }); const L = r.logs.find(l => l.kind === 'shoot'); n++; if (L && L.wounds !== 0) bad++; if (r.s.units.find(u => u.id === r.d.id).wounds !== 0) bad++; } return bad ? `${bad}/${n} con heridas` : ''; });
// Disparos certeros: mínimo 2 heridas
EVT('disparos-certeros: mínimo 2 heridas', () => { let bad = 0, n = 0; for (let k = 1; k <= 30; k++) { const r = evRun('disparos-certeros', 'shoot', { seed: k }); const L = r.logs.find(l => l.kind === 'shoot'); if (!L) continue; n++; if (L.wounds < 2) bad++; } return n < 10 ? 'pocos' : bad ? `${bad}/${n} con menos de 2` : ''; });
// A favor del viento: +1 dado al disparo
EVT('a-favor-del-viento: +1 dado', () => { let bad = 0, n = 0; for (let k = 1; k <= 10; k++) { const r = evRun('a-favor-del-viento', 'shoot', { seed: k }); const L = r.logs.find(l => l.kind === 'shoot'); if (!L) continue; n++; if (L.dice !== 5 && L.dice !== 3) bad++; } return n < 5 ? 'pocos' : bad ? `${bad}/${n} dados ${'≠'} base+1` : ''; });
// A cubierto: +2/+2 de defensa ante proyectiles
EVT('a-cubierto: +2/+2 def', () => { let bad = 0, n = 0; for (let k = 1; k <= 40; k++) { const r = evRun('a-cubierto', 'shoot', { seed: k, shooter: 'macedonios-agrianos', dist: 1 }); const L = r.logs.find(l => l.kind === 'shoot'); if (!L) continue; n++; const P = JSON.parse(JSON.stringify(r.s)); const A = 4; const [Dd, E] = ORC.defMods(r.pre, r.d, r.a, true, 0, false); const h = (L.rolls || []).filter(x => ORC.dieOk(x, A, Dd + 2)).length; if (h !== L.hits) bad++; } return n < 20 ? 'pocos' : bad ? `${bad}/${n} difieren` : ''; });
// Recarga rápida: doble ataque de proyectiles
EVT('recarga-rapida: dos disparos', () => { let bad = 0, n = 0; for (let k = 1; k <= 10; k++) { const r = evRun('recarga-rapida', 'shoot', { seed: k }); const c = r.logs.filter(l => l.kind === 'shoot').length; n++; if (c !== 2) bad++; } return bad ? `${bad}/${n} sin 2 disparos` : ''; });
// Grito de batalla: el enemigo chequea moral con −1 aunque no haya heridas
EVT('grito-de-batalla: chequeo con −1', () => { let n = 0, bad = 0; for (let k = 1; k <= 30; k++) { const r = evRun('grito-de-batalla', 'melee', { seed: k }); const L = r.logs.find(l => l.kind === 'melee' && l.ra); if (!L) continue; const ms = r.logs.filter(l => l.kind === 'moral'); const alive = r.s.units.filter(u => (u.id === r.a.id || u.id === r.d.id) && u.st !== 'dead' && u.st !== 'flee').length === 2; if (!alive) continue; n++; if (!ms.length) bad++; } return n < 20 ? 'pocos' : bad ? `${bad}/${n} sin chequeo de moral` : ''; });
// Eventos con decisión o efectos compuestos (el evento aleatorio afecta a ambos bandos según sus iconos); valores esperados del texto de la carta
const UC = Object.fromEntries(JSON.parse(fs.readFileSync('data/units.json')).map(c => [c.id, c]));
const evBoth = (evId, N, opt, fn) => { let n = 0, bad = 0, why = ''; for (let k = 1; k <= N; k++) { const r = evRun(evId, 'melee', { seed: k, ...opt }); const A = r.s.units.find(u => u.id === r.a.id), Dd = r.s.units.find(u => u.id === r.d.id); const L = r.logs.find(l => l.kind === 'melee' && l.ra); if (!L) continue; n++; const w = fn({ r, A, Dd, L, mor: r.logs.filter(l => l.kind === 'moral'), A0: r.a, D0: r.d, k }); if (w) { bad++; why = w; } } return n < 15 ? `solo ${n} combates` : bad ? `${bad}/${n}: ${why}` : ''; };
const baseM = (u, w) => UC[u.card].moral - w;
EVT('romper-línea: el perdedor chequea moral con −2 (p. carta)', () => evBoth('romper-linea', 40, {}, ({ A, Dd, mor }) => { const lose = A.wounds > Dd.wounds ? A : Dd.wounds > A.wounds ? Dd : null; const m = mor.find(x => x.u === lose?.id); if (!lose) { if (A.wounds === 0 && mor.length) return 'empate sin heridas con chequeo obligado'; const bm = mor.find(x => x.m !== baseM(x.u === A.id ? A : Dd, (x.u === A.id ? A : Dd).wounds)); return bm ? `empate: moral ${bm.m} con −2 aplicado sin perdedor` : ''; } if (lose.st === 'dead') return ''; if (!m) return 'perdedor sin chequeo'; return m.m === baseM(lose, lose.wounds) - 2 ? '' : `m ${m.m} vs ${baseM(lose, lose.wounds) - 2}`; }));
EVT('quebrar-moral: quien hiere deja Rota a la enemiga antes del chequeo', () => evBoth('quebrar-moral', 40, {}, ({ A, Dd, mor }) => { for (const u of [A, Dd]) { if (u.wounds > 0 && u.st === 'ok') return `${u.id} herida y no Rota`; const m = mor.find(x => x.u === u.id); if (m && u.wounds > 0 && m.m !== baseM(u, u.wounds) - 1) return `m ${m.m} vs ${baseM(u, u.wounds) - 1}`; } return ''; }));
EVT('terreno-inestable: ambas quedan Rotas tras el chequeo', () => evBoth('terreno-inestable', 40, {}, ({ A, Dd, mor }) => { for (const u of [A, Dd]) { if (u.st === 'ok') return `${u.id} sigue ok`; const m = mor.find(x => x.u === u.id); if (m && m.m !== baseM(u, u.wounds)) return `moral ${m.m} vs ${baseM(u, u.wounds)} (el chequeo es antes de romperse)`; } return ''; }));
EVT('héroes en la unidad: el vencedor recibe Héroe, empate nada', () => evBoth('heroes-en-la-unidad', 40, {}, ({ A, Dd }) => { const win = A.wounds < Dd.wounds ? A : Dd.wounds < A.wounds ? Dd : null; for (const u of [A, Dd]) { const exp = u === win; if (u.st !== 'dead' && !!u.hero !== exp) return `${u.id} hero=${u.hero}, esperado ${exp}`; } return ''; }));
EVT('veteranos y élites: el vencedor asciende un nivel', () => evBoth('veteranos-y-elites', 40, {}, ({ A, Dd }) => { const win = A.wounds < Dd.wounds ? A : Dd.wounds < A.wounds ? Dd : null; for (const u of [A, Dd]) { const exp = u === win ? 1 : 0; if (u.st !== 'dead' && (u.vet || 0) !== exp) return `${u.id} vet=${u.vet}, esperado ${exp}`; } return ''; }));
EVT('sin cuartel: doble ronda con moral por ronda', () => evBoth('sin-cuartel', 40, {}, ({ r, A, Dd }) => { const rounds = r.logs.filter(l => l.kind === 'melee' && l.ra).length; const out = [A, Dd].some(u => u.st === 'dead' || u.st === 'flee'); return rounds === 2 || out ? '' : `${rounds} rondas`; }));
EVT('aguantad: el chequeo de moral se pasa automáticamente', () => evBoth('aguantad', 60, { pw: 4 }, ({ mor, Dd }) => { const m = mor.find(x => x.u === Dd.id && !x.pass); return m ? `el defensor falló con ${m.roll} vs ${m.m}` : ''; }));
EVT('bajas de oficiales: quien recibe ≥1 herida queda Sin oficiales', () => evBoth('bajas-de-oficiales', 40, {}, ({ A, Dd }) => { for (const u of [A, Dd]) if (u.st !== 'dead' && !!u.noOff !== (u.wounds > 0)) return `${u.id} heridas ${u.wounds} noOff ${u.noOff}`; return ''; }));
EVT('perros de guerra: la unidad enemiga queda Rota antes del combate', () => evBoth('perros-de-guerra', 40, {}, ({ A, Dd, mor }) => { for (const u of [A, Dd]) { if (u.st === 'ok') return `${u.id} no Rota`; const m = mor.find(x => x.u === u.id); if (m && m.m !== baseM(u, u.wounds) - 1) return `m ${m.m} vs ${baseM(u, u.wounds) - 1}`; } return ''; }));
EVT('emboscada: con dos unidades en contacto, el defensor recibe 1 herida y se Rompe antes del combate', () => { let n = 0, bad = 0; for (let k = 1; k <= 30; k++) { const r = evRun('emboscada', 'melee', { seed: k, two: true }); const Dd = r.s.units.find(u => u.id === r.d.id); if (!r.logs.some(l => l.kind === 'melee')) continue; n++; if (Dd.st !== 'dead' && (Dd.wounds < 1 || Dd.st === 'ok')) bad++; } let ctl = 0; for (let k = 1; k <= 20; k++) { const r = evRun('emboscada', 'melee', { seed: k, two: false }); if (r.logs.some(l => /Emboscada:/.test(l.msg || ''))) ctl++; } return n < 15 ? 'pocos' : bad ? `${bad}/${n} sin herida/Rota` : ctl ? `${ctl}/20 emboscadas con una sola unidad en contacto (el libro exige dos)` : ''; });
for (const [n, fn] of evChecks) { let r = ''; try { r = fn(); } catch (e) { r = 'excepción ' + e; } if (r) fail('evento ' + n, r); else pass(); }
// 10. Terreno exótico dirigido: zanja, barricada, vado, muralla y montaña (terrain p.5-9, 14, 21-22)
const meleeSc = (n, setup) => { let bad = 0, n7 = 0, why = '';
  for (let seed = 1; seed <= 40; seed++) {
    const s = fresh(60 + (seed % 3)); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0]; const d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
    const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, ext: { l: 0, r: 0 }, garr: undefined, climb: undefined };
    Object.assign(a, base, { card: GA, x: 5.5, y: 8, a: 0 }); Object.assign(d, base, { card: PL, x: 8, y: 8, a: Math.PI }); s.terrain = []; setup(s, a, d);
    s.rng = seed * 104729 + 17; s.active = 1; s.links = []; s.pending = null; const l = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0, ...(s._touch || {}) }, { front: 0, back: 0, left: 0, right: 0 }); l.init = a.id; l.fresh = true; delete s._touch;
    const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { K.startFight(D, s, { type: 'melee', atk: a.id, def: d.id, link: l, noEvents: true }); } catch (e) { why = String(e); bad++; continue; }
    const logs = s.log.slice(L0); const SL = logs.find(x => x.kind === 'melee' && x.ra), PLg = logs.find(x => x.kind === 'melee' && x.prio), M2 = logs.find(x => x.kind === 'melee2'); const a0 = pre.units.find(u => u.id === a.id), d0 = pre.units.find(u => u.id === d.id), lk = pre.links[0];
    const e = ORC.expPrio(pre, a0, d0, lk); n7++;
    const chk = (att, def, R, extraW, brk) => { const [A0, H0] = ORC.meleeAtt(pre, att, def, lk); const pen0 = Math.floor(att.wounds / 3), pen1 = Math.floor((att.wounds + extraW) / 3) + (brk ? 1 : 0); const A = Math.max(1, A0 + pen0 - pen1), H = Math.max(1, H0 + pen0 - pen1); const spp = (u) => { const t = lk.b === u.id ? lk.tb : lk.ta; return (t.left > 0 ? 1 : 0) + (t.right > 0 ? 1 : 0) + (t.back > 0 ? 2 : 0); }; const [Dd, E] = ORC.defMods(pre, def, att, false, spp(def), def === a0, lk);
      const h = R.hitRolls.filter(r => ORC.dieOk(r, A, Dd)).length; const w = R.woundRolls.filter(r => ORC.dieOk(r, H, E)).length; if (h !== R.hits || w !== R.wounds) { why = `${att.id} A=${A} H=${H} vs ${Dd}/${E}: hits ${h}/${R.hits} wounds ${w}/${R.wounds} rolls ${R.hitRolls}|${R.woundRolls}`; return false; } return true; };
    let ok7 = true;
    if (SL) { if (e.mode !== 'sim') { ok7 = false; why = `esperado ${e.mode}, motor sim`; } else ok7 = chk(a0, d0, SL.ra, 0) && chk(d0, a0, SL.rb, 0); }
    else if (PLg) { if (e.mode !== PLg.mode || e.first !== PLg.who) { ok7 = false; why = `modo ${e.mode}/${e.first} vs motor ${PLg.mode}/${PLg.who}`; } else { const fu = PLg.who === 'A' ? [a0, d0] : [d0, a0]; ok7 = chk(fu[0], fu[1], PLg.rd, 0); if (ok7 && M2) { const iP = logs.indexOf(PLg), iR = logs.indexOf(M2); const brk = fu[1].st === 'ok' && logs.slice(iP, iR).some(x => x.kind === 'moral' && x.u === fu[1].id && !x.pass); ok7 = chk(fu[1], fu[0], M2.rd, PLg.wf, brk); } } }
    else { ok7 = false; why = 'sin log de melé'; }
    if (!ok7) bad++;
  }
  if (n7 < 20) fail('escenario ' + n, `solo ${n7} combates (${why})`); else if (bad) fail('escenario ' + n, `${bad}/${n7} difieren: ${why}`); else pass(); };
meleeSc('zanja: +1/+1 y defensor primero', (s, a, d) => { s.terrain.push({ t: 'zanja', x: 6.9, y: 7, w: 0.4, h: 2 }); });
meleeSc('barricada: +1/+1', (s, a, d) => { s.terrain.push({ t: 'barricada', x: 6.9, y: 7, w: 0.4, h: 2 }); });
meleeSc('zanja con flanco: se anula', (s, a, d) => { s.terrain.push({ t: 'zanja', x: 6.9, y: 7, w: 0.4, h: 2 }); s._touch = { left: 1 }; });
meleeSc('vado: defensor en la orilla', (s, a, d) => { s.terrain.push({ t: 'ford', x: 4.5, y: 7, w: 2, h: 2 }); a.card = 'persas-hoceros'; });
meleeSc('vado: ambos dentro', (s, a, d) => { s.terrain.push({ t: 'ford', x: 4.5, y: 7, w: 4.5, h: 2 }); });
meleeSc('zanja + falange atacante: simultáneo', (s, a, d) => { s.terrain.push({ t: 'zanja', x: 6.9, y: 7, w: 0.4, h: 2 }); a.form = 'falange'; });
// Disparo a unidad en muralla de fortaleza (+1 D de fortaleza, muralla +2/+0 C) y montaña que impide el disparo
{ let bad = 0, n = 0, why = '';
  for (let seed = 1; seed <= 40; seed++) {
    const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', gens2: [], units: E.autoArmy(D, tmp, f, 700, 'sine-nomine'), vet: {} });
    const s = E.newGame(D, { points: 700, seed, players: [mk('Romanos'), mk('Partos')], teams: [0, 1], fort: { mat: 'piedra', segs: 3, towers: 1 }, opts: { noRandom: true } });
    let g = 0; while (s.phase !== 'activation' && g++ < 600) { try { E.apply(D, s, s.phase === 'general' ? { t: 'general', u: s.units.find(u => u.owner === s.genTurn && u.placed)?.id } : { t: 'autoDeploy' }); } catch (e) { break; } }
    const wall = (s.fort || []).find(q => q.t === 'wall'); const a = s.units.find(u => u.owner !== (wall?.owner ?? 0) && u.placed && !u.gen && !u.garr); const d = s.units.find(u => u.owner === wall?.owner && u.placed && !u.gen && !u.garr); if (!wall || !a || !d) continue;
    Object.assign(a, { card: 'macedonios-agrianos', x: wall.x + wall.w / 2, y: wall.y + (wall.y < 9 ? -2 : 2), act: true, moved: 0, mode: null, forced: false, shot: false, st: 'ok', wounds: 0, form: null }); a.a = wall.y < 9 ? Math.PI / 2 : -Math.PI / 2;
    Object.assign(d, { card: GA, x: wall.x + wall.w / 2, y: wall.y + wall.h / 2, a: wall.y < 9 ? -Math.PI / 2 : Math.PI / 2, garr: wall.id, st: 'ok', wounds: 0, form: null, hidden: false, ext: { l: 0, r: 0 } });
    s.rng = seed * 104729 + 19; s.active = a.owner; s.links = []; s.pending = null; const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { K.startFight(D, s, { type: 'shoot', atk: a.id, def: d.id, noEvents: true }); } catch (e) { continue; }
    const L = s.log.slice(L0).find(x => x.kind === 'shoot'); if (!L) continue; const a0 = pre.units.find(u => u.id === a.id), d0 = pre.units.find(u => u.id === d.id); n++;
    const A = 4; const [Dd, E2] = ORC.defMods(pre, d0, a0, true, 0, false); const h = (L.rolls || []).filter(r => ORC.dieOk(r, A, Dd)).length; const w = (L.wr || []).filter(r => ORC.dieOk(r, A, E2)).length;
    if (/LdV obstruida/.test(L.msg || '')) { n--; continue; } if (h !== L.hits || w !== L.wounds) { bad++; why = `D=${Dd}/${E2} hits ${h}/${L.hits} wounds ${w}/${L.wounds} lado ${L.side}`; } }
  if (n < 15) fail('disparo a muralla', `solo ${n} disparos`); else if (bad) fail('disparo a muralla', `${bad}/${n} difieren: ${why}`); else pass(); }
{ const s = fresh(70); const a = s.units.find(u => u.owner === 1 && u.placed && !u.gen), d = s.units.find(u => u.owner === 0 && u.placed && !u.gen); Object.assign(a, { card: 'partos-arqueros-a-caballo', x: 3, y: 8, a: 0, act: true, moved: 0, mode: null, forced: false, shot: false, st: 'ok', wounds: 0 }); Object.assign(d, { card: GA, x: 5.5, y: 8, a: Math.PI, st: 'ok', wounds: 0 });
  s.links = []; s.terrain = []; const ok0 = K.canShoot(D, s, a, d); s.terrain = [{ t: 'mountain', x: 3.9, y: 6, w: 0.9, h: 4 }]; const ok1 = K.canShoot(D, s, a, d); if (!ok0 || ok1) fail('montaña impide el disparo (terrain p.7)', `sin montaña ${ok0}, con montaña ${ok1}`); else pass(); }
// 6b. «Otros enemigos» con atacantes de bandos distintos (todos contra todos): cualquier enemigo de la unidad cuenta (p.52)
{ let bad6 = 0, n6 = 0; const dieOk = (r, A, T) => r === 6 || (r !== 1 && r + A > T);
  for (let seed = 1; seed <= 60; seed++) {
    const s = fresh(80 + (seed % 5), 'sine-nomine', true); const o0 = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0]; const a1 = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0], a2 = s.units.filter(u => u.owner === 2 && u.placed && !u.gen)[0]; if (!o0 || !a1 || !a2) continue;
    o0.card = 'mercenarios-infantes-iberos'; for (const a of [a1, a2]) a.card = 'mercenarios-infanteria-gala'; for (const u of [o0, a1, a2]) { u.wounds = 0; u.st = 'ok'; u.form = null; u.hero = false; u.noOff = false; u.reinf = false; u.stack = false; }
    s.rng = seed * 7919 + 5; s.links = []; const l1 = M.addLink(s, a1.id, o0.id, { front: 1, back: 0, left: 0, right: 0 }, {}); M.addLink(s, a2.id, o0.id, { front: 0, back: 0, left: 1, right: 0 }, {});
    const L0 = s.log.length; try { K.startFight(D, s, { type: 'melee', atk: a1.id, def: o0.id, link: l1, noEvents: true }); } catch (e) { continue; } const L = s.log.slice(L0).find(l => l.kind === 'melee' && l.ra); if (!L) continue; n6++;
    const h = L.ra.hitRolls.filter(r => dieOk(r, 3, 6 - 1)).length; if (h !== L.ra.hits) bad6++; }
  if (n6 < 20) fail('otros enemigos (todos contra todos)', `solo ${n6} combates`); else if (bad6) fail('otros enemigos (todos contra todos)', `${bad6}/${n6} difieren`); else pass(); }

// 11. Fortalezas (terrain p.15-28): daño por arietes/elefantes/artillería, fuego, apagar, escalada, derrumbe y daño colateral.
//     Cada escenario se ejecuta con muchas semillas y el oráculo recalcula impactos/daños desde las tiradas registradas.
import * as F from '../js/fort.js';
const snapS = (s) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'log' || k === 'hist' || k === 'prevMarks' || k === 'prevMarksBy' || k === 'rng' ? undefined : v)));
function fortGame(seed, mat, siege = true, rams = 2) {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', gens2: [], units: E.autoArmy(D, tmp, f, 700, 'sine-nomine'), vet: {} });
  const s = E.newGame(D, { points: 700, seed, fort: true, fortCfg: { mat, segs: 5, towers: 1, siege, rams }, players: [mk('Romanos'), mk('Cartagineses')], teams: [0, 1], opts: { noRandom: true } });
  let g = 0; while (s.phase !== 'activation' && g++ < 500) { const a = s.phase === 'general' ? { t: 'general', u: s.units.find(u => u.owner === s.genTurn && u.placed)?.id } : { t: 'autoDeploy' }; try { E.apply(D, s, a); } catch { break; } }
  return s;
}
const attackerOf = (s) => 1 - s.fort[0].owner; // el bando que no es dueño de la fortaleza
function place(s, u, q, card, gap = 0.2) { u.card = card; u.wounds = 0; u.st = 'ok'; u.form = null; u.brav = false; u.hero = false; u.reinf = false; u.ext = { l: 0, r: 0 }; u.garr = null; u.climb = null; u.ram = false; u.stack = false; u.hidden = false; u.dism = false; u.placed = true; u.a = q.owner ? -Math.PI / 2 : Math.PI / 2; u.x = q.x + q.w / 2; u.y = q.owner ? q.y + q.h + 0.635 + gap : q.y - 0.635 - gap; s.links = []; }
function runStruct(name, N, mkScene) { // mkScene(seed) -> {s, act: ()=>void, label}; comprueba con el oráculo
  const O2 = makeOracle('.'); let n = 0; for (let seed = 1; seed <= N; seed++) { const sc = mkScene(seed); if (!sc) continue; const pre = snapS(sc.s); const L0 = sc.s.log.length; try { sc.act(); } catch (e) { continue; } n++; pre.active = sc.act2 ?? pre.active; O2.checkAction(seed, pre, sc.actObj || { t: 'fight' }, snapS(sc.s), sc.s.log.slice(L0)); }
  const V = O2.V; const bads = Object.keys(V); if (n < Math.min(10, N / 2)) fail(name, `solo ${n} escenarios`); else if (bads.length) fail(name, bads.map(k => k + ' ' + V[k].n + ' ' + (V[k].ex?.[0] || '')).join(' | ')); else pass(); return O2;
}
{ // 11a. ariete contra muralla/puerta/torre, de madera y de piedra (4 dados, +1/+1 máx. 5)
  for (const mat of ['madera', 'piedra']) for (const t of ['wall', 'gate', 'tower']) runStruct(`ariete contra ${t} de ${mat}`, 40, (seed) => { const s = fortGame(seed, mat); const q = s.fort.find(p => p.t === t && p.alive); if (!q) return null; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen && !x.ram); if (!u) return null;
    place(s, u, q, ['mercenarios-gladiadores', 'romanos-triarii', 'macedonios-agrianos'][seed % 3]); u.ram = true; u.wounds = seed % 4 === 3 ? 3 : 0; s.rng = seed * 104729 + 11; s.active = u.owner; u.act = true; return { s, act: () => F.attackStruct(D, s, u, q.id, 'melee') }; }); }
{ // 11b. artillería: 4 dados a corta distancia, 2 a larga, no dispara a la puerta
  for (const mat of ['madera', 'piedra']) runStruct(`artillería contra estructuras de ${mat}`, 60, (seed) => { const s = fortGame(seed, mat); const q = s.fort.find(p => (p.t === 'wall' || p.t === 'tower') && p.alive); if (!q) return null; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen); if (!u) return null;
    place(s, u, q, seed % 2 ? 'mercenarios-onagro' : 'mercenarios-balistas', 0.2 + (seed % 7) * 0.9); u.wounds = seed % 5 === 4 ? 3 : 0; s.rng = seed * 7907 + 3; s.active = u.owner; u.act = true; u.shot = false; u.moved = 0; return { s, act: () => F.attackStruct(D, s, u, q.id, 'shoot') }; }); }
{ // 11c. elefantes: solo madera o puerta (terrain p.26)
  for (const mat of ['madera', 'piedra']) runStruct(`elefantes contra ${mat}`, 40, (seed) => { const s = fortGame(seed, mat); const q = s.fort.find(p => (mat === 'madera' ? p.t === 'wall' : p.t === 'gate') && p.alive); if (!q) return null; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen && !x.ram); if (!u) return null;
    place(s, u, q, 'cartagineses-elefantes'); if (!D.units['cartagineses-elefantes'] && !D.units[u.card]) return null; s.rng = seed * 31 + 5; s.active = u.owner; u.act = true; return { s, act: () => F.attackStruct(D, s, u, q.id, 'melee') }; }); }
{ // 11d. fuego cuerpo a cuerpo (secciones − 1 dados) y a distancia (un dado menos); no a piedra, sí a la puerta aunque sea de piedra (p.15, p.27)
  for (const mat of ['madera', 'piedra']) runStruct(`incendiar ${mat}`, 60, (seed) => { const s = fortGame(seed, mat); const q = s.fort.find(p => (mat === 'piedra' ? p.t === 'gate' : (seed % 3 === 0 ? p.t === 'tower' : p.t === 'wall')) && p.alive); if (!q) return null; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen); if (!u) return null;
    const melee = mat === 'piedra' || seed % 2 === 0; place(s, u, q, melee ? 'romanos-triarii' : 'partos-arqueros-a-caballo', melee ? 0.2 : 0.4 + (seed % 5) * 0.6); if (melee) u.ext = { l: seed % 3, r: 0 }; s.rng = seed * 17 + 1; s.active = u.owner; u.act = true; u.shot = false; u.moved = 0;
    const tg = melee ? F.fireTargets(D, s, u) : F.fireShootTargets(D, s, u); const t0 = tg.find(x => x.piece === q.id); if (!t0) return null; return { s, act: () => (melee ? F.attackFire(D, s, u, q.id) : F.attackFireShoot(D, s, u, q.id)) }; }); }
{ // 11e. la puerta es siempre de madera: se puede incendiar en cuerpo a cuerpo aunque la fortaleza sea de piedra (terrain p.15)
  let nG = 0, okG = 0; for (let seed = 1; seed <= 20; seed++) { const s = fortGame(seed, 'piedra'); const q = s.fort.find(p => p.t === 'gate' && p.alive); if (!q) continue; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen && !x.ram); if (!u) continue; place(s, u, q, 'romanos-triarii'); u.ext = { l: 1, r: 0 }; nG++; if (F.fireTargets(D, s, u).some(x => x.piece === q.id)) okG++; }
  if (nG < 5) fail('puerta de piedra incendiable', `solo ${nG} escenarios`); else if (okG !== nG) fail('puerta de piedra incendiable', `${okG}/${nG}: el motor no deja incendiar la puerta (siempre de madera, p.15)`); else pass(); }
{ // 11f. fuego por turnos: focos nuevos → activos al terminar el turno del atacante; daño acumulado; derrumbe al igualar la Resistencia (p.27-28)
  const O2 = makeOracle('.'); let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = fortGame(seed, 'madera'); const q = s.fort.find(p => p.t === 'wall' && p.alive); if (!q) continue; const own = q.owner; q.fire = seed % 4; q.fireNew = 1 + (seed % 3); q.dmg = seed % 6;
    for (const who of (seed % 2 ? [1 - own, own] : [own, 1 - own])) { const pre = snapS(s); pre.active = who; const L0 = s.log.length; F.applyFire(D, s, who); n++; O2.checkAction(seed, pre, { t: '_fire' }, snapS(s), s.log.slice(L0)); if (!q.alive) break; } }
  const bads = Object.keys(O2.V); if (n < 40) fail('fuego por turnos', `solo ${n}`); else if (bads.length) fail('fuego por turnos', bads.map(k => k + ' ' + O2.V[k].n + ' ' + (O2.V[k].ex?.[0] || '')).join(' | ')); else pass(); }
{ // 11g. escalada: un nivel por turno, torre = 2 turnos; al llegar arriba no sigue subiendo (terrain p.22-23)
  let nC = 0, badC = 0; for (const t of ['wall', 'tower']) for (let seed = 1; seed <= 12; seed++) { const s = fortGame(seed, 'madera'); const q = s.fort.find(p => p.t === t && p.alive); if (!q) continue; const u = s.units.find(x => x.owner === attackerOf(s) && x.placed && !x.gen && !x.ram); if (!u) continue; place(s, u, q, 'romanos-triarii'); u.st = 'ok';
      try { F.startClimb(D, s, u, q.id); } catch { continue; } nC++; const want = t === 'tower' ? 2 : 1; let steps = 0; for (let i = 0; i < 5 && u.climb; i++) { F.advanceClimbs(D, s, u.owner); steps++; if (u.climb && u.climb.lvl > want) { badC++; break; } if (!u.climb || F.occupantOf(s, q.id) === u) break; }
      if (steps < want && !(u.garr === q.id)) badC++; }
  if (nC < 6) fail('escalada', `solo ${nC}`); else if (badC) fail('escalada', `${badC} casos fuera de la regla (niveles/turnos)`); else pass(); }
{ // 11h. derrumbe: torre/villa derrumbada destruye a su ocupante; muralla: el ocupante cae; daño colateral con un dado por daño contra la 2ª defensa (p.25, p.28)
  const O2 = makeOracle('.'); let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = fortGame(seed, 'madera'); const q = s.fort.find(p => p.t === 'tower' && p.alive); if (!q) continue; const def = s.units.find(x => x.owner === q.owner && x.placed && !x.gen); if (!def) continue; def.garr = q.id; def.x = q.x + q.w / 2; def.y = q.y + q.h / 2; q.dmg = q.res - 1 - (seed % 2);
    const pre = snapS(s); const L0 = s.log.length; F.collateral(D, s, q, 1 + (seed % 3), (x, w) => { x.st = 'dead'; }, (x, w) => { x.wounds += w; }); n++; O2.checkAction(seed, pre, { t: 'fight' }, snapS(s), s.log.slice(L0)); }
  const bads = Object.keys(O2.V); if (n < 20) fail('daño colateral', `solo ${n}`); else if (bads.length) fail('daño colateral', bads.map(k => k + ' ' + O2.V[k].n).join(' | ')); else pass(); }
{ // 11i. puentes (terrain p.9): madera Dureza 7/Resistencia 7, piedra 8/8; se daña con artillería
  const O2 = makeOracle('.'); let n = 0, nb = 0; for (let seed = 1; seed <= 30; seed++) { const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', gens2: [], units: E.autoArmy(D, tmp, f, 600, 'sine-nomine'), vet: {} });
    const s = E.newGame(D, { points: 600, seed, terrain: true, river: 1 + (seed % 3), players: [mk('Romanos'), mk('Cartagineses')], teams: [0, 1], opts: { noRandom: true } }); n++; nb += (s.terrain || []).filter(q => q.t === 'bridge').length; O2.checkAction(seed, snapS(s), { t: '_fire' }, snapS(s), []); }
  const bads = Object.keys(O2.V); if (nb < 10) fail('puentes: Dureza/Resistencia', `solo ${nb} puentes`); else if (bads.length) fail('puentes: Dureza/Resistencia', bads.map(k => k + ' ' + O2.V[k].n + ' ' + (O2.V[k].ex?.[0] || '')).join(' | ')); else pass(); }
// 12. Movimiento por terreno (terrain p.5): solo el tramo dentro del terreno difícil cuesta el doble; zanja/barricada/puente/colina = limitado.
{ const O2 = makeOracle('.'); let n = 0, nIn = 0; const kinds = ['forest', 'ford', 'villa', 'abrojos', 'zanja', 'barricada', 'hill']; const mons = ['romanos-triarii', 'mercenarios-infantes-iberos', 'partos-arqueros-a-caballo'];
  for (let seed = 1; seed <= 90; seed++) { const s = fresh(300 + (seed % 7)); const u = s.units.find(x => x.owner === 0 && x.placed && !x.gen); if (!u) continue; u.card = mons[seed % 3]; u.form = null; u.ext = { l: 0, r: 0 }; u.garr = null; u.climb = null; u.stack = false;
    const k = kinds[seed % 7]; u.x = 7; u.y = 9; u.a = -Math.PI / 2; for (const o of s.units) if (o !== u) { o.x = 1 + (o.x % 3); o.y = 1 + (o.y % 2); } s.links = []; const off = 0.1 + (seed % 5) * 0.3;
    s.terrain = [{ t: k, x: 5.2 + (seed % 3) * 0.3, y: 9 - 0.635 - off - 1.2 - (seed % 4) * 0.3, w: 3.4, h: 1.2 + (seed % 3) * 0.5, alive: true }];
    const budget = [1.5, 3, 4][seed % 3]; const opts = [...M.moveOptions(D, s, u, budget), ...M.freeOptions(D, s, u, budget)].filter(o => o.label === 'avance' || o.label === 'lateral'); const pre = snapS(s);
    for (const o of opts) { const logs = [{ kind: 'move', u: u.id, from: { x: u.x, y: u.y, a: u.a }, to: o.pose, cost: o.cost, lab: o.label, msg: '' }]; n++; const dd = Math.hypot(o.pose.x - u.x, o.pose.y - u.y); if (o.cost > dd + 0.01) nIn++; O2.checkAction(seed, pre, { t: 'opt' }, pre, logs); } }
  const bads = Object.keys(O2.V).filter(k => k === 'MOV-COSTE-TERRENO'); if (n < 200 || nIn < 40) fail('coste de movimiento por terreno', `solo ${n} opciones (${nIn} con terreno)`); else if (bads.length) fail('coste de movimiento por terreno', O2.V['MOV-COSTE-TERRENO'].n + ' ' + O2.V['MOV-COSTE-TERRENO'].ex[0]); else pass(); }
{ // ejemplo literal del libro (terrain p.5): movimiento 3 con cambio de formación = reducido 1,5 UD; mueve 0,5 hasta tocar el bosque y dentro solo 0,5 UD más (1 UD de coste)
  const s = fresh(310); const u = s.units.find(x => x.owner === 0 && x.placed && !x.gen); u.card = 'romanos-triarii'; u.form = null; u.ext = { l: 0, r: 0 }; u.garr = null; u.stack = false; u.x = 7; u.y = 9; u.a = -Math.PI / 2; s.links = []; for (const o of s.units) if (o !== u) { o.x = 1; o.y = 1; }
  s.terrain = [{ t: 'forest', x: 5, y: 9 - 0.635 - 0.5 - 1.2, w: 4, h: 1.2, alive: true }]; const o = M.moveOptions(D, s, u, 1.5).find(x => x.label === 'avance' && Math.abs(Math.hypot(x.pose.x - 7, x.pose.y - 9) - 1) < 1e-6);
  if (!o || Math.abs(o.cost - 1.5) > 0.06) fail('ejemplo del libro: 0,5 UD + 0,5 UD en bosque', `opción 1 UD: ${o ? 'coste ' + o.cost : 'no existe'} (esperado 1,5)`); else pass(); }
{ // 12c. cargar a través de un bosque/vado/villa/abrojos: el tramo dentro cuesta el doble también en la carga (terrain p.5: «no impide cargar»)
  let n = 0, nIn = 0, bad = 0; for (let seed = 1; seed <= 60; seed++) { const s = fresh(320 + (seed % 5)); const u = s.units.find(x => x.owner === 0 && x.placed && !x.gen), e = s.units.find(x => x.owner === 1 && x.placed && !x.gen); if (!u || !e) continue;
    for (const o of s.units) if (o !== u && o !== e) { o.x = 1; o.y = 1; } Object.assign(u, { card: 'romanos-triarii', form: null, ext: { l: 0, r: 0 }, garr: null, climb: null, stack: false, x: 7, y: 11, a: -Math.PI / 2, st: 'ok' }); Object.assign(e, { card: 'mercenarios-infantes-iberos', form: null, ext: { l: 0, r: 0 }, garr: null, climb: null, stack: false, x: 7, y: 5, a: Math.PI / 2, st: 'ok' }); s.links = [];
    const k = ['forest', 'ford', 'villa', 'abrojos'][seed % 4]; s.terrain = [{ t: k, x: 5, y: 6.8 + (seed % 5) * 0.4, w: 4, h: 1.4, alive: true }]; if (seed % 6 === 0) s.terrain[0].y = 20; // sin terreno: control
    for (const o of M.chargeOptions(D, s, u, 12)) { if (o.wrap || Math.abs(o.pose.a - u.a) > 1e-2) continue; const d = Math.hypot(o.pose.x - u.x, o.pose.y - u.y); const ns = Math.max(1, Math.ceil(d / 0.05)); let inside = 0;
      for (let i = 0; i < ns; i++) { const t = (i + 0.5) / ns; if (ORC.touchesO(s, { x: u.x + (o.pose.x - u.x) * t, y: u.y + (o.pose.y - u.y) * t, a: u.a }, [k])) inside += d / ns; }
      n++; if (inside > 0.05) nIn++; if (Math.abs(o.cost - (d + inside)) > 0.08) bad++; } }
  if (n < 30 || nIn < 10) fail('coste de carga por terreno', `solo ${n} cargas (${nIn} con terreno)`); else if (bad) fail('coste de carga por terreno', `${bad}/${n} cargas con coste distinto al del libro`); else pass(); }
// 13. Reglas opcionales (rules p.44-46): visibilidad limitada, niebla de guerra, flancos protegidos, dromedarios
const optGame = (seed, opts) => { const s = fresh(400 + (seed % 5)); s.cfg.opts = { ...s.cfg.opts, ...opts }; return s; };
const resetU = (u, o) => Object.assign(u, { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, ext: { l: 0, r: 0 }, garr: undefined, climb: undefined, hidden: false, fortHid: false, act: false, moved: 0, forced: false, shot: false }, o);
const farAway = (s, ...keep) => { let k = 0; for (const o of s.units) if (!keep.includes(o)) { o.x = 0.6 + (k % 12) * 1.3; o.y = k < 12 ? 0.8 : 17.2; o.a = 0; k++; } s.links = []; s.terrain = []; };
{ // 13a. visibilidad limitada: a más de 2 UD −1 al ataque y a la herida; a más de 6 UD no se puede disparar
  const O2 = makeOracle('.'); let n = 0, nFar = 0, nImp = 0; for (let seed = 1; seed <= 60; seed++) { const s = optGame(seed, { vis: true, noRandom: true }); const a = s.units.find(u => u.owner === 1 && u.placed && !u.gen), d = s.units.find(u => u.owner === 0 && u.placed && !u.gen); if (!a || !d) continue;
    farAway(s, a, d); const dist = [1.2, 2.5, 3.5, 4.5, 5.5, 6.5][seed % 6]; resetU(a, { card: 'partos-arqueros-de-elite', x: 3, y: 9, a: 0, act: true }); resetU(d, { card: GA, x: 3 + dist + 0.635 + 0.635, y: 9, a: Math.PI });
    s.rng = seed * 104729 + 23; s.active = 1; s.pending = null; const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; let can = true; try { can = K.canShoot(D, s, a, d); if (!can) { nImp++; if (dist < 5.9) fail('visibilidad: disparo legal bloqueado', `${dist} UD`); continue; } if (dist > 6.1) { fail('visibilidad: más de 6 UD no se puede disparar (p.44)', `${dist} UD`); } K.startFight(D, s, { type: 'shoot', atk: a.id, def: d.id, noEvents: true }); } catch (e) { continue; }
    const logs = s.log.slice(L0); if (!logs.some(l => l.kind === 'shoot')) continue; n++; if (dist > 2.3) nFar++; O2.checkAction(seed, pre, { t: 'fight' }, JSON.parse(JSON.stringify(s)), logs); }
  const bads = Object.keys(O2.V); if (nImp < 5) fail('visibilidad: alcance máximo', `solo ${nImp} disparos imposibles`); else if (n < 20 || nFar < 10) fail('visibilidad limitada', `solo ${n} disparos (${nFar} lejanos)`); else if (bads.length) fail('visibilidad limitada', bads.map(k => k + ' ' + O2.V[k].n).join(' | ')); else pass(); }
{ // 13b. niebla de guerra: disparar contra una unidad oculta da −1/−1; el oráculo comprueba que no se vuelve a ocultar y que se revela a la distancia de niebla
  const O2 = makeOracle('.'); let n = 0; for (let seed = 1; seed <= 60; seed++) { const s = optGame(seed, { fog: true, fogDist: 0.5, noRandom: true }); const a = s.units.find(u => u.owner === 1 && u.placed && !u.gen), d = s.units.find(u => u.owner === 0 && u.placed && !u.gen); if (!a || !d) continue;
    farAway(s, a, d); resetU(a, { card: 'partos-arqueros-a-caballo', x: 3, y: 9, a: 0, act: true, hidden: seed % 2 === 0 }); resetU(d, { card: GA, x: 5.5 + (seed % 3) * 0.4, y: 9, a: Math.PI, hidden: true });
    s.rng = seed * 104729 + 29; s.active = 1; s.pending = null; const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { if (!K.canShoot(D, s, a, d)) continue; K.startFight(D, s, { type: 'shoot', atk: a.id, def: d.id, noEvents: true }); } catch (e) { continue; }
    const logs = s.log.slice(L0); if (!logs.some(l => l.kind === 'shoot')) continue; n++; O2.checkAction(seed, pre, { t: 'fight' }, JSON.parse(JSON.stringify(s)), logs); }
  const bads = Object.keys(O2.V); if (n < 15) fail('niebla: disparo a unidad oculta', `solo ${n} disparos`); else if (bads.length) fail('niebla: disparo a unidad oculta', bads.map(k => k + ' ' + O2.V[k].n).join(' | ')); else pass(); }
{ // 13c. niebla: una unidad enemiga a menos de la distancia de niebla debe quedar visible tras cualquier acción (se voltea de inmediato)
  const O2 = makeOracle('.'); let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = optGame(seed, { fog: true, fogDist: 3 + (seed % 4), noRandom: true }); const a = s.units.find(u => u.owner === 1 && u.placed && !u.gen), d = s.units.find(u => u.owner === 0 && u.placed && !u.gen); if (!a || !d) continue;
    farAway(s, a, d); resetU(a, { card: GA, x: 3, y: 9, a: 0 }); resetU(d, { card: PL, x: 3 + 1.3 + (seed % 9), y: 9, a: Math.PI, hidden: true }); s.active = 1; const pre = JSON.parse(JSON.stringify(s)); s.units.forEach(u => { if (u.hidden === undefined) u.hidden = false; });
    try { E.apply(D, s, { t: 'next' }); } catch (e) { console.log('apply', String(e).slice(0, 100)); }
    const post = JSON.parse(JSON.stringify(s)); const near = Math.hypot(a.x - d.x, a.y - d.y) - 1.27 < s.cfg.opts.fogDist - 0.05; n++; O2.checkAction(seed, pre, { t: 'next' }, post, []); if (near && d.hidden) { fail('niebla: revela a la distancia', `${d.id} a ${(Math.hypot(a.x - d.x, a.y - d.y) - 2).toFixed(1)} UD sigue oculta`); } }
  const bads = Object.keys(O2.V).filter(k => /^FOG/.test(k)); if (n < 20) fail('niebla: revelado', `solo ${n}`); else if (bads.length) fail('niebla: revelado', bads.join(',')); else pass(); }
{ // 13d. flancos protegidos: +1 de moral por flanco con amiga pegada (<0,4 UD) si todos los contactos son frontales; sin contacto lateral/trasero
  const O2 = makeOracle('.'); let n = 0, nF = 0; for (let seed = 1; seed <= 80; seed++) { const s = optGame(seed, { flancos: true, noRandom: true }); const A = s.units.filter(u => u.owner === 1 && u.placed && !u.gen), Dd = s.units.filter(u => u.owner === 0 && u.placed && !u.gen); const a = A[0], d = Dd[0], f1 = Dd[1], f2 = Dd[2]; if (!a || !d || !f1 || !f2) continue;
    farAway(s, a, d, f1, f2); resetU(a, { card: GA, x: 5.5, y: 9, a: 0 }); resetU(d, { card: PL, x: 8, y: 9, a: Math.PI }); const gap = [0.1, 0.3, 0.6][seed % 3];
    resetU(f1, { card: PL, x: 8, y: 9 - 2 - gap, a: Math.PI }); resetU(f2, { card: PL, x: 8, y: 9 + 2 + gap, a: Math.PI }); if (seed % 4 === 0) { f2.x = 20; f2.y = 17; } if (seed % 5 === 0) f1.owner = 1; // enemiga al lado no protege
    s.rng = seed * 104729 + 31; s.active = 1; s.pending = null; const l = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0 }, { front: 0, back: 0, left: 0, right: 0 }); l.init = a.id; l.fresh = true;
    const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { K.startFight(D, s, { type: 'melee', atk: a.id, def: d.id, link: l, noEvents: true }); } catch (e) { continue; }
    const logs = s.log.slice(L0); if (!logs.some(x => x.kind === 'moral')) continue; n++; if (seed % 4 !== 0 && seed % 5 !== 0 && gap < 0.4) nF++; O2.checkAction(seed, pre, { t: 'fight' }, JSON.parse(JSON.stringify(s)), logs); }
  const bads = Object.keys(O2.V); if (n < 15 || nF < 5) fail('flancos protegidos', `solo ${n} chequeos (${nF} con flancos)`); else if (bads.length) fail('flancos protegidos', bads.map(k => k + ' ' + O2.V[k].n).join(' | ')); else pass(); }
{ // 13e. dromedarios: caballería/carros enemigos en melé con camellos chequean moral con −1 (Terror) tras el combate; sin la opción, no
  const O2 = makeOracle('.'); let n = 0, nT = 0; const cam = 'persas-usubari-dromedarios'; // sin la habilidad Terror propia: el terror solo viene de la opción
  for (let seed = 1; seed <= 60; seed++) { const s = optGame(seed, { dromedarios: seed % 3 !== 0, noRandom: true }); const a = s.units.find(u => u.owner === 1 && u.placed && !u.gen), d = s.units.find(u => u.owner === 0 && u.placed && !u.gen); if (!a || !d || !cam) continue;
    farAway(s, a, d); resetU(a, { card: cam, x: 5.5, y: 9, a: 0 }); resetU(d, { card: seed % 4 === 1 ? 'cartagineses-elefantes' : 'partos-arqueros-a-caballo', x: 8, y: 9, a: Math.PI }); s.rng = seed * 104729 + 37; s.active = 1; s.pending = null;
    const l = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0 }, { front: 0, back: 0, left: 0, right: 0 }); l.init = a.id; l.fresh = true; const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { K.startFight(D, s, { type: 'melee', atk: a.id, def: d.id, link: l, noEvents: true }); } catch (e) { continue; }
    const logs = s.log.slice(L0); n++; if (logs.some(x => x.kind === 'moral') && seed % 3 !== 0) nT++; O2.checkAction(seed, pre, { t: 'fight' }, JSON.parse(JSON.stringify(s)), logs); }
  const bads = Object.keys(O2.V); if (!cam) fail('dromedarios', 'no hay carta de camellos'); else if (n < 25 || nT < 10) fail('dromedarios', `solo ${n} combates (${nT} con moral)`); else if (bads.length) fail('dromedarios', bads.map(k => k + ' ' + O2.V[k].n).join(' | ')); else pass(); }
// 14. Abrojos (terrain p.21): 1 dado por sección que cruza o contacta; cada 6 = 1 herida; artillería no pasa; una tirada por turno
{ const O2 = makeOracle('.'); let n = 0, nHit = 0, nArt = 0; const mons = ['romanos-triarii', 'mercenarios-infantes-iberos', 'partos-arqueros-a-caballo', 'romanos-velites'];
  for (let seed = 1; seed <= 50; seed++) { const s0 = fresh(500 + (seed % 5)); const u0 = s0.units.find(x => x.owner === s0.active && x.placed && !x.gen); if (!u0) continue; farAway(s0, u0); resetU(u0, { card: mons[seed % 4], x: 7 + (seed % 3) * 0.2, y: 12, a: -Math.PI / 2, act: true, mode: null, abrojosT: undefined });
    s0.terrain = [{ t: 'abrojos', x: 5.4 + (seed % 4) * 0.4, y: 9.2 - (seed % 3) * 0.3, w: 2.2 + (seed % 2), h: 0.6, alive: true }]; s0.phase = 'movement'; s0.pending = null; s0.links = []; s0.rng = seed * 104729 + 41;
    let opts; try { opts = T.unitOptions(D, s0, u0.id).filter(o => (o.kind === 'move') && o.pose && o.label === 'avance'); } catch (e) { continue; }
    for (const o of opts.slice(0, 8)) { const s = JSON.parse(JSON.stringify(s0)); const pre = JSON.parse(JSON.stringify(s)); const L0 = s.log.length; try { E.apply(D, s, { t: 'opt', u: u0.id, id: o.id }); } catch (e) { continue; }
      const logs = s.log.slice(L0); const ab = logs.find(l => l.kind === 'abrojos'); if (!ab) continue; n++; nHit += ab.w; O2.checkAction(seed, pre, { t: 'opt' }, JSON.parse(JSON.stringify(s)), logs); } }
  const bads = Object.keys(O2.V).filter(k => /^TER-ABROJOS/.test(k)); if (n < 40 || nHit < 3) fail('abrojos', `solo ${n} cruces (${nHit} heridas)`); else if (bads.length) fail('abrojos', bads.map(k => k + ' ' + O2.V[k].n + ' ' + (O2.V[k].ex?.[0] || '')).join(' | ')); else pass(); }
console.log(`sondas: ${ok} correctas, ${bad} fallos`); process.exit(bad ? 1 : 0);
