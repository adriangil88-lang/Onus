// Autoaprendizaje offline: campeón vs aspirante (perturbado), partidas pareadas con asientos cambiados.
// Uso: node test/selflearn.mjs [iteraciones=30] [partidasPorDuelo=6] [puntos=500]
// El aspirante pasa a campeón si gana claramente; al final se valida contra DEFAULT_W y solo entonces se escribe data/ai_weights.json
import fs from 'fs';
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const IT = +(process.argv[2] || 30), NG = +(process.argv[3] || 6), PTS = +(process.argv[4] || 500);
const raw = { units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) };
const D = E.makeData(raw);
const facs = ['Romanos','Partos','Dacios','Germanos','Sármatas','Celtas','Persas','Espartanos','Griegos','Atenienses','Macedonios','Cartagineses'];
function game(Wa, Wb, seed, aIs0, lv = 'hard') { // devuelve resultado de A en [-.3,1.3]
  const tmp = { rng: seed }; const f0 = facs[seed % 12], f1 = facs[(seed * 7 + 3) % 12];
  const g = (f) => D.genList.filter(x => x.faction === f)[0]?.id || 'sine-nomine';
  const mk = (f) => ({ faction: f, gen: g(f), units: E.autoArmy(D, tmp, f, PTS, g(f)) });
  const s = AI.playGame(D, { points: PTS, seed, players: [mk(f0), mk(f1)] }, [lv, lv], aIs0 ? [Wa, Wb] : [Wb, Wa], 28);
  const sc = AI.score(D, s) * (aIs0 ? 1 : -1);
  const win = s.over ? ((s.over.winner === 0) === aIs0 ? 1 : 0) : (sc > 0.1 ? 1 : sc < -0.1 ? 0 : 0.5);
  return win + 0.3 * sc;
}
function duel(Wa, Wb, seeds) { let t = 0, w = 0; for (const sd of seeds) for (const a0 of [true, false]) { const r = game(Wa, Wb, sd, a0); t += r; if (r > 0.5) w++; } return { fit: t / (seeds.length * 2), wins: w, n: seeds.length * 2 }; }
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const keys = Object.keys(AI.DEFAULT_W); let champ = { ...AI.DEFAULT_W }, sigma = 0.15, seedBase = 20000;
for (let i = 0; i < IT; i++) {
  const ch = {}; for (const k of keys) ch[k] = Math.min(AI.DEFAULT_W[k] * 3, Math.max(AI.DEFAULT_W[k] / 3, champ[k] * Math.exp(sigma * gauss())));
  const seeds = Array.from({ length: NG }, (_, j) => seedBase + i * NG + j);
  const r = duel(ch, champ, seeds); const acc = r.fit > 0.5 + 0.12 && r.wins / r.n >= 0.6;
  if (acc) { champ = ch; sigma = Math.min(0.3, sigma * 1.2); } else sigma = Math.max(0.05, sigma * 0.92);
  console.log(`it ${i + 1}/${IT} aspirante ${r.wins}/${r.n} fit ${r.fit.toFixed(2)} ${acc ? 'ADOPTADO' : 'descartado'} sigma ${sigma.toFixed(2)}`);
  fs.writeFileSync('data/ai_weights.champion.json', JSON.stringify(champ, null, 1));
}
const vs = Array.from({ length: 16 }, (_, j) => 90000 + j); const v = duel(champ, AI.DEFAULT_W, vs);
console.log(`VALIDACIÓN campeón vs por defecto: ${v.wins}/${v.n} fit ${v.fit.toFixed(3)}`);
if (v.wins / v.n >= 0.6) { fs.writeFileSync('data/ai_weights.json', JSON.stringify({ hard: champ, medium: Object.fromEntries(keys.map(k => [k, (champ[k] + AI.DEFAULT_W[k]) / 2])) }, null, 1)); console.log('ADOPTADO -> data/ai_weights.json'); }
else console.log('No supera el umbral (60%): se mantienen los pesos por defecto');
process.exit(0);
