import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let faces = 0, kills = 0, games = 0, bad = 0;
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const tmp = { rng: seed }; const players = ['Cartagineses', 'Romanos'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1500, 'sine-nomine'), name: 'J' + i }));
  let s; try { s = E.newGame(D, { points: 1500, seed, players }); } catch (e) { continue; } let g = 0; games++;
  try { while (!s.over && g++ < 6000) { const a = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); if (a?.t === 'face') { faces++; if (a.kill) kills++; } E.apply(D, s, a); } } catch (e) { bad++; console.log('FALLO', seed, e.message); }
}
console.log('partidas', games, 'decisiones de recuperación', faces, 'muertes de elefantes', kills, bad ? 'FALLO' : 'ok');
