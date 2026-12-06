// Prueba de campaña oficial: juega una campaña completa IA vs IA con el motor y la lógica de campaign.js
import fs from 'fs';
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
import * as CP from '../js/campaign.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
const camps = r('campaigns').filter(c => c.official);
const only = process.argv[2]; let seedBase = Number(process.argv[3] || 1); let fails = 0;
for (const def of camps) {
  if (only && def.id !== only) continue;
  let rn = seedBase * 977; const rand = () => { rn = (rn * 1103515245 + 12345) & 0x7fffffff; return rn / 0x7fffffff; };
  const armies = def.sides.map((sd, i) => E.autoArmy(D, { rng: Math.floor(rand() * 1e9) }, sd.faction, def.start ? def.start[i] : 0, 'sine-nomine', { factions: sd.factions }));
  const st = CP.newCampaign(def, 0, armies); if (process.argv[4]) st.node = Number(process.argv[4]); const t0 = Date.now(); let n = 0;
  while (!st.over && n++ < 20) {
    let bat = CP.battleAt(def, st, D); const g0 = CP.grants(D, def, st, bat, rand); bat = CP.battleAt(def, st, D); const players = [0, 1].map(o => {
      const side = bat.side[o]; const gen = CP.genFor(st, bat.gens[side]); const rules = { faction: def.sides[side].faction, factions: def.sides[side].factions, ...((side ? bat.rb : bat.ra) || {}), avail: CP.availMap(st, side) };
      let ids = E.autoArmy(D, { rng: Math.floor(rand() * 1e9) }, def.sides[side].faction, bat.lims[side], gen, rules);
      { const cost = ids.reduce((a, c) => a + D.units[c].cost, 0); if (bat.lims[side] > 0 && cost < bat.lims[side] * .6) { const r2 = { ...rules }; delete r2.avail; const alt = E.autoArmy(D, { rng: Math.floor(rand() * 1e9) }, def.sides[side].faction, bat.lims[side], gen, r2); const added = CP.levy(st, side, alt); console.log('LEVA', def.id, bat.id, side, added.length); ids = alt; rules.avail = CP.availMap(st, side); } }
      if (!ids.length) console.log('VACIO', def.id, bat.id, side, JSON.stringify(rules).slice(0,200), 'avail', Object.keys(rules.avail).length);
      const v = E.checkRules(D, ids, rules); if (v.length) { console.log('REGLAS', def.id, bat.id, side, v); fails++; }
      const pk = CP.toPlayerUnits(CP.pickUids(st, side, ids)); return { faction: def.sides[side].faction, gen, units: pk.units, exp: pk.exp, name: def.sides[side].name };
    });
    const cfg = { points: bat.points, seed: Math.floor(rand() * 4e9), players, ...CP.engineCfg(bat), fort: !!bat.fort, fortCfg: bat.fort, terrain: !!bat.terrain || !!bat.river || !!bat.defenses, river: (bat.river > 1 ? bat.river : !!bat.river), defenses: !!bat.defenses, atalayas: !!bat.atalayas && !bat.fort, first: bat.first };
    let s; try { s = AI.playGame(D, cfg, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 40, () => { }); } catch (e) { console.log('ERROR', def.id, bat.id, e.stack.split('\n').slice(0,5).join(' | ')); fails++; break; }
    if (bat.unitZone) console.log('UNITZONE', bat.id, s.units.filter(u => u.card.includes('balista')).map(u => u.owner + ':' + u.card + '@x' + u.x.toFixed(1)).join(' '));
    if (bat.refugeFrom || bat.refugeTo) console.log('REFUGIO', bat.id, 'lims', bat.lims, JSON.stringify(Object.entries(st.flags || {}).filter(([k]) => k.startsWith('refug')).map(([k, v]) => [k, v.length])), 'unidades lado0', s.units.filter(u => bat.side[u.owner] === 0).length);
    if (bat.placeTerrain || bat.extra) console.log('TERR/EXTRA', bat.id, 'terreno', (s.terrain || []).map(q => q.t).join(','), 'elefantes', s.units.filter(u => D.units[u.card].ele).map(u => u.owner).join(','));
    { const ev = s.log.filter(l => l.kind === 'event'); if (ev.length) console.log('EVENTOS', bat.id, ev.length, ev.slice(0, 4).map(l => l.msg).join(' / ')); }
    if (!s.over) { console.log('sin final', bat.id, 'turno', s.turn, 'resh', s.flags.reshuffled, 'deckEnd', JSON.stringify(s.cfg.deckEnd), 'fort', !!s.fort, s.log.slice(-6).map(l => l.msg).join(' // ')); s.over = { winner: 0, why: 'tiempo' }; }
    const w = bat.side[s.over.winner]; const res = CP.settle(D, def, st, s, bat, w, {});
    for (const side of [0, 1]) CP.aiReplacements(D, st, side); CP.endReplacements(st);
    CP.advance(D, def, st);
    console.log(def.id, bat.id, bat.col, 'gana', def.sides[w].name, 'pérd', res.loss, 'PV', st.vp.join('-'), 'repl', res.repl, 'ej.', st.army.map(a => a.length), 'ascensos', res.promo.length, 'T' + s.turn, '|', s.over.why);
  }
  console.log('=>', def.id, st.over ? JSON.stringify(st.over) : 'sin fin', 'ms', Date.now() - t0);
}
console.log('fallos', fails);
