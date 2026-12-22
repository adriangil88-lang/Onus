// Sondas adversarias del oráculo: entradas que la IA nunca genera (órdenes con demasiados objetivos, General herido, etc.)
// Los valores esperados salen del texto del libro, no del motor. Uso: node audit/oracle_probe.mjs
import fs from 'fs';
import * as E from '../js/engine.js';
import * as K from '../js/combat.js';
import { makeOracle } from './oracle.mjs';
const ORCALL = makeOracle('.'); const ORC = ORCALL.model;
import * as M from '../js/moves.js';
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
const evRun = (evId, type, { charge = false, sc = {}, seed = 1, dist = 2, hand = [], shooter = 'partos-arqueros-a-caballo' } = {}) => {
  const s = fresh(50 + (seed % 3)); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0]; const d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, ext: { l: 0, r: 0 } };
  Object.assign(a, base, { card: type === 'shoot' ? shooter : GA, x: 3, y: 8, a: 0, act: true, moved: 0, mode: null, forced: false, shot: false }); Object.assign(d, base, { card: PL, x: type === 'shoot' ? 3 + dist + 0.64 : 9, y: 8, a: Math.PI });
  s.terrain = []; s.rng = seed * 104729 + 13; s.active = 1; s.links = []; s.pending = null; let link = null;
  if (type === 'melee') { link = M.addLink(s, a.id, d.id, { front: 1, back: 0, left: 0, right: 0 }, { front: 0, back: 0, left: 0, right: 0 }); link.init = a.id; link.fresh = charge || true; }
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
console.log(`sondas: ${ok} correctas, ${bad} fallos`); process.exit(bad ? 1 : 0);
