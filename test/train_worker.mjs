import { parentPort } from 'worker_threads';
import fs from 'fs';
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const raw = { units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) };
const D = E.makeData(raw);
const facs = ['Romanos','Partos','Dacios','Germanos','Sármatas','Celtas','Persas','Espartanos','Griegos','Atenienses','Macedonios','Cartagineses'];
function game(Wc, seed, pts, candIs0, lvC, lvO, Wo) {
  const tmp = { rng: seed }; const f0 = facs[seed % 12], f1 = facs[(seed * 7 + 3) % 12];
  const g = (f) => D.genList.filter(x => x.faction === f)[0]?.id || 'sine-nomine';
  const mk = (f) => ({ faction: f, gen: g(f), units: E.autoArmy(D, tmp, f, pts, g(f)) });
  const cfg = { points: pts, seed, players: [mk(f0), mk(f1)] };
  const s = AI.playGame(D, cfg, candIs0 ? [lvC, lvO] : [lvO, lvC], candIs0 ? [Wc, Wo] : [Wo, Wc], 28);
  const sc = AI.score(D, s) * (candIs0 ? 1 : -1);
  const win = s.over ? ((s.over.winner === 0) === candIs0 ? 1 : 0) : (sc > 0.1 ? 1 : sc < -0.1 ? 0 : 0.5);
  return win + 0.3 * sc;
}
parentPort.on('message', (m) => {
  let tot = 0; try { for (const sd of m.seeds) tot += game(m.W, sd, m.pts, sd % 2 === 0, m.lvC || 'hard', m.lvO || 'medium', m.Wo || AI.DEFAULT_W); } catch (e) { parentPort.postMessage({ id: m.id, err: String(e.stack || e) }); return; }
  parentPort.postMessage({ id: m.id, fit: tot / m.seeds.length });
});
