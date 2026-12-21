// Sondas adversarias del oráculo: entradas que la IA nunca genera (órdenes con demasiados objetivos, General herido, etc.)
// Los valores esperados salen del texto del libro, no del motor. Uso: node audit/oracle_probe.mjs
import fs from 'fs';
import * as E from '../js/engine.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const gens = Object.fromEntries(JSON.parse(fs.readFileSync('data/generals.json')).map(g => [g.id, g]));
let ok = 0, bad = 0; const fail = (n, m) => { bad++; console.log('FALLO', n, m); }; const pass = () => ok++;
function fresh(seed, genId = 'sine-nomine') {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: genId, gens2: [], units: E.autoArmy(D, tmp, f, 900, genId), vet: {} });
  const s = E.newGame(D, { points: 900, seed, players: [mk('Romanos'), mk('Partos')], teams: [0, 1], opts: { noRandom: true } });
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
console.log(`sondas: ${ok} correctas, ${bad} fallos`); process.exit(bad ? 1 : 0);
