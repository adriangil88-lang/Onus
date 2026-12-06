import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const cnt = {}; let games = 0;
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const tmp = { rng: seed }; const players = ['Celtas', 'Romanos'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: [...(i ? [] : ['celtas-espadachines-celtas', 'celtas-espadachines-celtas', 'mercenarios-gaesatai']), ...E.autoArmy(D, tmp, f, 900, 'sine-nomine')] }));
  const s = E.newGame(D, { points: 1000, seed, players }); s.ask = [0, 1]; let g = 0;
  while (!s.over && g++ < 9000) {
    if (s.pending?.kind === 'decide') { const p = s.pending; cnt[p.key] = (cnt[p.key] || 0) + 1; E.apply(D, s, { t: 'decide', v: p.key === 'wind' ? p.info.cands[0] : (g % 2 === 0) }); continue; }
    const a = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); if (!a) break; E.apply(D, s, a);
  }
  games++; if (g >= 9000) console.log('seed', seed, 'no terminó'); 
}
console.log(JSON.stringify(cnt), games);
