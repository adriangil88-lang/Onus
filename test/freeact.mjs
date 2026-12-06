import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let n = 0, ok = true;
for (const [fac, gen] of [['Persas', 'mardonio'], ['Persas', 'susagus']]) {
  const tmp = { rng: 3 }; const players = [fac, 'Griegos'].map((f, i) => ({ faction: f, gen: i === 0 ? gen : 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, i === 0 ? gen : 'sine-nomine'), name: 'J' + i }));
  let s; try { s = E.newGame(D, { points: 1000, seed: 3, players }); } catch (e) { console.log('skip', gen, e.message); continue; }
  let g = 0, used = 0; while (!s.over && g++ < 4000) { const a = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); if (a?.t === 'freeAct') used++; E.apply(D, s, a); }
  console.log(gen, 'freeAct usos', used, 'turno', s.turn, s.over?.why); if (!used) ok = false;
}
console.log(ok ? 'ok' : 'FALLO');
