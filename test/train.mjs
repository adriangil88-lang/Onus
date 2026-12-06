import { Worker } from 'worker_threads';
import fs from 'fs';
import * as AI from '../js/ai.js';
const G = +(process.argv[2] || 8), POP = +(process.argv[3] || 12), NG = +(process.argv[4] || 6), PTS = +(process.argv[5] || 600);
const keys = Object.keys(AI.DEFAULT_W); let mu = {}; for (const k of keys) mu[k] = Math.log(AI.DEFAULT_W[k]); const sig = {}; for (const k of keys) sig[k] = 0.2;
const NW = 2; const workers = Array.from({ length: NW }, () => new Worker(new URL('./train_worker.mjs', import.meta.url)));
let jid = 0; const pend = new Map(); workers.forEach(w => w.on('message', (m) => { const r = pend.get(m.id); pend.delete(m.id); if (m.err) { console.error(m.err); r(0); } else r(m.fit); }));
const evalW = (W, seeds, i) => new Promise(res => { const id = ++jid; pend.set(id, res); workers[i % NW].postMessage({ id, W, seeds, pts: PTS }); });
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const toW = (m) => { const W = {}; for (const k of keys) W[k] = Math.exp(m[k]); return W; };
let best = { fit: -1, W: toW(mu) };
for (let g = 0; g < G; g++) {
  const seeds = Array.from({ length: NG }, (_, i) => 1000 + g * 50 + i);
  const cands = [{ m: { ...mu }, base: true }]; for (let i = 1; i < POP; i++) { const m = {}; for (const k of keys) m[k] = mu[k] + sig[k] * gauss(); cands.push({ m }); }
  const fits = await Promise.all(cands.map((c, i) => evalW(toW(c.m), seeds, i)));
  const order = cands.map((c, i) => ({ c, f: fits[i] })).sort((a, b) => b.f - a.f); const elite = order.slice(0, Math.max(3, Math.floor(POP / 4)));
  for (const k of keys) { mu[k] = elite.reduce((a, e) => a + e.c.m[k], 0) / elite.length; const v = elite.reduce((a, e) => a + (e.c.m[k] - mu[k]) ** 2, 0) / elite.length; sig[k] = Math.max(0.06, 0.6 * Math.sqrt(v) + 0.4 * sig[k]); }
  console.log(`gen ${g + 1}/${G} best ${order[0].f.toFixed(3)} base ${fits[0].toFixed(3)} mean ${(fits.reduce((a, b) => a + b, 0) / fits.length).toFixed(3)}`);
  best = { fit: order[0].f, W: toW(mu) };
  fs.writeFileSync('data/ai_weights.candidate.json', JSON.stringify({ hard: best.W, trainedGens: g + 1, pts: PTS }, null, 1));
}
// validación final contra medium por defecto
const seeds = Array.from({ length: 24 }, (_, i) => 5000 + i);
const half = await Promise.all([evalW(best.W, seeds.slice(0, 12), 0), evalW(best.W, seeds.slice(12), 1)]);
const base = await Promise.all([evalW(AI.DEFAULT_W, seeds.slice(0, 12), 0), evalW(AI.DEFAULT_W, seeds.slice(12), 1)]);
console.log('validación: entrenado', ((half[0] + half[1]) / 2).toFixed(3), ' por defecto', ((base[0] + base[1]) / 2).toFixed(3));
console.log(JSON.stringify(best.W));
process.exit(0);
