import fs from 'fs';
import * as E from '../js/engine.js';
const raw = { units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) };
const D = E.makeData(raw);
const seed = Number(process.argv[2] || 1);
const tmp = { rng: seed };
const mk = (fac, g) => ({ faction: fac, gen: g, units: E.autoArmy(D, tmp, fac, 1000, g) });
const s = E.newGame(D, { points: 1000, seed, players: [mk('Romanos', 'traianus'), mk('Dacios', 'decebalus')] });
console.log('units', s.units.length, 'phase', s.phase);
E.apply(D, s, { t: 'autoDeploy', owner: 0 }); E.apply(D, s, { t: 'autoDeploy', owner: 1 });
console.log('phase', s.phase, s.units.every(u => u.placed));
for (const o of [s.genTurn, 1 - s.genTurn]) { const u = s.units.find(u => u.owner === s.genTurn && !u.gen); E.apply(D, s, { t: 'general', u: u.id }); }
console.log('phase', s.phase, 'active', s.active, 'hand', s.players.map(p => p.hand.length));
