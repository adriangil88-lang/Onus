import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
const gs = r('generals').filter(g => g.leadership === 6).slice(0, 2).map(g => g.id); const cnt = {};
for (const seed of [1, 2, 3]) {
  const tmp = { rng: seed }; const players = ['Romanos', 'Persas'].map((f, i) => ({ faction: f, gen: gs[0], gens2: [gs[1]], units: E.autoArmy(D, tmp, f, 1500, gs[0]) }));
  const s = E.newGame(D, { points: 1500, seed, players }); s.ask = [0]; let g = 0;
  while (!s.over && g++ < 9000) {
    if (s.pending?.kind === 'decide') { const p = s.pending; cnt[p.key] = (cnt[p.key] || 0) + 1; E.apply(D, s, { t: 'decide', v: p.key === 'chief' ? p.info.cands[1] : p.key === 'wind' ? p.info.cands[0] : p.key === 'imp' ? p.info.opts[0].id : g % 2 === 0 }); continue; }
    const a = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); if (!a) break; E.apply(D, s, a);
  }
  console.log('seed', seed, 'chief', s.players[0].chiefId, s.players[1].chiefId, 'fin', s.turn);
}
console.log(JSON.stringify(cnt), cnt.chief ? 'ok' : 'SIN CHIEF');
