import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
for (const seed of [1, 2, 3, 4]) {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
  const cfg = { points: 800, seed, fort: true, players: [mk('Romanos'), mk('Dacios')] };
  const s = AI.playGame(D, cfg, ['hard', 'hard'], [AI.DEFAULT_W, AI.DEFAULT_W], 30);
  const st = s.log.filter(l => l.kind === 'struct').length, down = s.log.filter(l => l.kind === 'struct-down').length, kills = s.log.filter(l => l.kind === 'kill').length;
  console.log('seed', seed, 'turno', s.turn, 'fin', s.over?.why, '| ataques a estructura', st, 'derrumbes', down, 'bajas', kills, '| piezas vivas', s.fort.filter(q => q.alive).length + '/' + s.fort.length);
}
{
  const seed = 1, tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
  const s = E.newGame(D, { points: 800, seed, fort: true, players: [mk('Romanos'), mk('Dacios')] });
  let n = 0, minY = 99, so = 0; while (!s.over && n++ < 8000 && s.turn < 8) { const a = AI.aiAction(D, s, 'hard', AI.DEFAULT_W); if (!a) break; E.apply(D, s, a); for (const u of s.units) if (u.owner === 0 && u.st !== 'dead' && u.placed) minY = Math.min(minY, u.y - 0.64); if (s.phase === 'combat') for (const u of s.units) if (u.owner === s.active) so += (await import('../js/turn.js')).structOptions(D, s, u.id).length; }
  console.log('min borde frontal y atacantes', minY.toFixed(2), 'opciones struct vistas', so, 'turno', s.turn);
}
