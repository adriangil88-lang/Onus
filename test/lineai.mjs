import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let lines = 0, err = 0;
for (let seed = 1; seed <= 6; seed++) {
  const tmp = { rng: seed }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, 'sine-nomine'), name: 'J' + i }));
  try { const s = AI.playGame(D, { points: 1000, seed, players, opts: { linea: true } }, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 40, (e, a) => { console.log('ERRACT', a.t, e.message); }); lines += s.log.filter(l => /Avance en línea/.test(l.msg)).length; } catch (e) { err++; console.log('ERR', e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log('avances en línea de la IA', lines, 'errores', err);
