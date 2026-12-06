import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const NP = Number(process.argv[2] || 4); const facs = ['Romanos', 'Dacios', 'Romanos', 'Dacios', 'Romanos', 'Dacios'];
let ok = 0, err = 0; const why = {};
for (let seed = 1; seed <= 6; seed++) {
  const tmp = { rng: seed }; const players = Array.from({ length: NP }, (_, i) => ({ faction: facs[i], gen: 'sine-nomine', units: E.autoArmy(D, tmp, facs[i], Math.round(1200 / Math.ceil(NP / 2)), 'sine-nomine'), name: 'J' + (i + 1) }));
  const FFA = process.argv[4] === 'ffa'; const teams = FFA ? players.map((_, i) => i) : NP === 3 ? [0, 1, 1] : NP === 5 ? [0, 1, 0, 1, 1] : players.map((_, i) => i % 2);
  try {
    const s = AI.playGame(D, { points: 1200, seed, players, teams, sides: FFA ? players.map((_, i) => i % 2) : undefined, opts: { alternos: process.argv[3] === 'alt', faseAliada: process.argv[3] === 'fase' } }, players.map(() => 'medium'), players.map(() => AI.DEFAULT_W), 80 * NP / 2);
    ok++; const k = s.over ? s.over.why : 'sin fin'; why[k] = (why[k] || 0) + 1;
    if (seed === 1) console.log('orden', JSON.stringify(s.order), 'turno', s.turn, 'zonas', JSON.stringify(s.units.filter(u => u.placed).slice(0, 0)));
  } catch (e) { err++; console.log('ERR seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log('jugadores', NP, 'ok', ok, 'errores', err, why);
