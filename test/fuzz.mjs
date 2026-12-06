import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const facs = ['Romanos','Partos','Dacios','Germanos','Sármatas','Celtas','Persas','Espartanos','Griegos','Atenienses','Macedonios','Cartagineses','Cartagineses'];
let ok = 0, bad = 0, ends = {};
const N = +(process.argv[2] || 20), S0 = +(process.argv[3] || 1);
for (let i = 0; i < N; i++) {
  const seed = S0 + i; const r = (k) => ((seed * 2654435761 >>> (k * 3)) & 1) === 1; const tmp = { rng: seed };
  const f0 = facs[seed % 12], f1 = facs[(seed * 5 + 1) % 12];
  const mk = (f) => ({ faction: f, gen: D.genList.filter(g => g.faction === f)[0]?.id || 'sine-nomine', units: E.autoArmy(D, tmp, f, 700, 'sine-nomine'), vet: {} });
  const cfg = { points: 700, seed, terrain: r(1) || r(2) || r(11), river: r(3), defenses: r(11), fort: r(12), opts: { alwaysActive: r(4), noRandom: r(5), vis: r(6), reforzadas: r(7), dromedarios: r(8), flancos: r(9), fog: r(10) }, players: [mk(f0), mk(f1)] };
  try { const s = AI.playGame(D, cfg, [['easy','medium','hard'][seed % 3], 'hard'], [AI.DEFAULT_W, AI.DEFAULT_W], 30); ok++; const w = s.over?.why || 'turnos'; ends[w] = (ends[w] || 0) + 1; }
  catch (e) { bad++; console.log('FALLO seed', seed, JSON.stringify(cfg.opts), cfg.terrain, cfg.river, String(e.stack).split('\n').slice(0, 3).join(' | ')); }
}
console.log('ok', ok, 'fallos', bad, ends);
