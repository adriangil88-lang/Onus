import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let redraws = 0, games = 0;
for (let seed = 1; seed <= 4; seed++) {
  const tmp = { rng: seed }; const mk = (f) => ({ faction: f, gen: D.genList.filter(g => g.faction === f)[0]?.id || 'sine-nomine', units: E.autoArmy(D, tmp, f, 600, 'sine-nomine') });
  const cfg = { points: 600, seed, players: [mk('Romanos'), mk('Dacios')] };
  const s = E.newGame(D, cfg); s.units.forEach(u => u.vet = seed % 2 ? 1 : 2);
  let n = 0; while (!s.over && n++ < 6000) { const a = AI.aiAction(D, s, 'hard', AI.DEFAULT_W); if (!a) break; E.apply(D, s, a); if (s.turn > 12) break; }
  globalThis.__el = (globalThis.__el||0) + s.log.filter(l => /Élite/.test(l.msg)).length; redraws += s.log.filter(l => /veterana\) descarta/.test(l.msg)).length; games++;
}
console.log('elite', globalThis.__el); console.log('partidas', games, 'repeticiones de evento', redraws);
