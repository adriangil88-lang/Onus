import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const NP = Number(process.argv[2] || 4); const facs = ['Romanos', 'Dacios', 'Romanos', 'Dacios', 'Romanos', 'Dacios'];
let ok = 0, err = 0, st = 0;
for (let seed = 1; seed <= 4; seed++) {
  const tmp = { rng: seed }; const players = Array.from({ length: NP }, (_, i) => ({ faction: facs[i], gen: 'sine-nomine', units: E.autoArmy(D, tmp, facs[i], 700, 'sine-nomine'), name: 'J' + (i + 1) }));
  try { const s = AI.playGame(D, { points: 1400, seed, players, terrain: true, fort: true, fortCfg: { segs: 7, towers: 2, siege: true, rams: 2 } }, players.map(() => 'medium'), players.map(() => AI.DEFAULT_W), 60);
    ok++; st += s.units.filter(u => u.garr).length; console.log('seed', seed, 'turno', s.turn, 'fin', s.over?.why, 'guarnición', s.units.filter(u=>u.garr).length, 'rams', s.units.filter(u => u.ram).length);
  } catch (e) { err++; console.log('ERR', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log('NP', NP, 'ok', ok, 'err', err);
