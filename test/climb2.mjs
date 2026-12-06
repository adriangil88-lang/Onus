import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
for (const seed of [1, 2, 3]) {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
  const s = AI.playGame(D, { points: 800, seed, fort: true, players: [mk('Romanos'), mk('Dacios')] }, ['hard', 'hard'], [AI.DEFAULT_W, AI.DEFAULT_W], 60);
  const cl = s.log.filter(l => l.kind === 'climb').length, garr = s.units.filter(u => u.garr).length;
  console.log('seed', seed, 'turno', s.turn, 'fin', s.over?.why, '| eventos escalada', cl, 'guarnición', garr, 'muertos', s.units.filter(u => u.st === 'dead').length, 'torre-mov', s.log.filter(l => /mueve la torre/.test(l.msg)).length, 'asaltos', s.log.filter(l => /asalta desde/.test(l.msg)).length, 'ataques-estr', s.log.filter(l => l.kind === 'struct').length, 'derrumbes', s.log.filter(l => l.kind === 'struct-down').length);
}
