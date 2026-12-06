import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const eleIds = Object.values(D.units).filter(u => u.ele).map(u => u.id); let plant = 0, tr = 0, games = 0;
for (let seed = 1; seed <= 12; seed++) {
  const tmp = { rng: seed }; const fac = Object.values(D.units).find(u => u.ele)?.faction || 'Cartagineses';
  const mk = (f) => { const ids = E.autoArmy(D, tmp, f, 1000, 'sine-nomine'); if (f === fac) for (let i = 0; i < 3; i++) ids[i] = eleIds[0]; return { faction: f, gen: 'sine-nomine', units: ids }; };
  const s = AI.playGame(D, { points: 1500, seed, players: [mk(fac), mk('Romanos')] }, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 25); games++;
  plant += s.log.filter(l => /se planta/.test(l.msg)).length; tr += s.log.filter(l => /arrolla a/.test(l.msg)).length;
}
console.log('partidas', games, 'se plantan', plant, 'arrollos', tr);
