import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let tot = 0, rev = 0;
for (const seed of [1, 2, 3]) {
  const tmp = { rng: seed }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1500, 'sine-nomine'), name: 'J' + i }));
  const s = E.newGame(D, { points: 1500, seed, players, fort: {} }); let g = 0, seen = new Set();
  while (!s.over && g++ < 6000) { E.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W)); for (const u of s.units) if (u.fortHid) seen.add(u.id); }
  const left = s.units.filter(u => u.fortHid && u.hidden).length; tot += seen.size; rev += seen.size - left; console.log('seed', seed, 'fort', !!s.fort, 'ocultas', seen.size, 'aún', left, 'turno', s.turn);
}
console.log(tot ? 'ok' : 'NINGUNA OCULTA');
