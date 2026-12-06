import fs from 'fs';
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const raw = { units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) };
const D = E.makeData(raw);
const [,, A_='hard', B_='easy', N='8', pts='600', seed0='100'] = process.argv;
const facs = ['Romanos','Partos','Dacios','Germanos','Sármatas','Celtas','Persas','Espartanos','Griegos','Atenienses','Macedonios','Cartagineses'];
let wa = 0, wb = 0, dr = 0, t = 0;
for (let i = 0; i < +N; i++) {
  const seed = +seed0 + i; const tmp = { rng: seed };
  const f0 = facs[seed % 12], f1 = facs[(seed * 7 + 3) % 12];
  const g0 = D.genList.filter(g => g.faction === f0)[0]?.id || 'sine-nomine', g1 = D.genList.filter(g => g.faction === f1)[0]?.id || 'sine-nomine';
  const mk = (f, g) => ({ faction: f, gen: g, units: E.autoArmy(D, tmp, f, +pts, g) });
  const aIs0 = i % 2 === 0; const cfg = { points: +pts, seed, terrain: process.env.TERR === '1' || process.env.RIVER === '1' || process.env.DEF === '1', river: process.env.RIVER === '1', defenses: process.env.DEF === '1', fort: process.env.FORT === '1', opts: { noRandom: process.env.NORAND === '1', vis: process.env.VIS === '1', alwaysActive: process.env.AA === '1', reforzadas: process.env.RF === '1', dromedarios: process.env.DR === '1', flancos: process.env.FL === '1', fog: process.env.FOG === '1' }, players: [mk(f0, g0), mk(f1, g1)] };
  const levels = aIs0 ? [A_, B_] : [B_, A_];
  const TW = fs.existsSync('data/ai_weights.json') ? JSON.parse(fs.readFileSync('data/ai_weights.json')) : {}; const wf = (l) => (process.env.TRAINED !== '0' && TW[l]) ? { ...AI.DEFAULT_W, ...TW[l] } : AI.DEFAULT_W;
  const s = AI.playGame(D, cfg, levels, [wf(levels[0]), wf(levels[1])], 30);
  const sc = AI.score(D, s); const win0 = s.over ? s.over.winner === 0 : sc > 0.1 ? true : sc < -0.1 ? false : null;
  const aWon = win0 === null ? null : (aIs0 ? win0 : !win0);
  if (aWon === null) dr++; else if (aWon) wa++; else wb++;
}
console.log(`${A_} vs ${B_}: ${wa}-${wb} (empates ${dr}) de ${N}`);
