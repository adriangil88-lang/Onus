import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let occ = 0, err = 0, tw = 0;
for (let seed = 1; seed <= 8; seed++) {
  const tmp = { rng: seed }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, 'sine-nomine'), name: 'J' + i }));
  try { const s = AI.playGame(D, { points: 1000, seed, players, terrain: true, defenses: true, atalayas: true }, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 40); tw += (s.fort || []).length; occ += s.units.filter(u => u.garr).length + s.log.filter(l => /ocupa la estructura|comienza a escalar/.test(l.msg)).length; } catch (e) { err++; console.log('ERR', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log('atalayas totales', tw, 'ocupaciones/escaladas', occ, 'errores', err);
{ let ent = 0; for (let seed = 1; seed <= 6; seed++) { const tmp = { rng: seed }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, 'sine-nomine'), name: 'J' + i })); const s = AI.playGame(D, { points: 1000, seed, players, terrain: true, atalayas: true }, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 40); ent += s.log.filter(l => /entra en la atalaya|sale de la atalaya/.test(l.msg)).length; } console.log('entradas/salidas IA en atalayas', ent); }
