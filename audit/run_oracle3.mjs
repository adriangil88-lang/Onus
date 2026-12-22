// Ejecuta partidas IA vs IA con el oráculo independiente (audit/oracle.mjs).
// Uso: node audit/run_oracle.mjs [partidas=20] [semilla0=5000] ; env: PLAIN=1 (generales sin habilidad, sin eventos aleatorios; con RAND=1 sí hay eventos aleatorios), NOEV=1 (nadie juega eventos de mano), SKIPORD=n (n% de órdenes omitidas: turnos sin orden y descartes), MUT=<id> (prueba de mutación), TURNS=<tope>
import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as AI from '../js/ai.js';
import * as M from '../js/moves.js'; import * as CORE from '../js/core.js'; import { makeOracle3, FUERA3 } from './oracle3.mjs';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const N = +(process.argv[2] || 20), S0 = +(process.argv[3] || 5000); const PLAIN = !!process.env.PLAIN; const TURNS = +(process.env.TURNS || 60);
const O = makeOracle3({ deckSize: D.deck.length, apply: (s, a) => { if (!s.log) s.log = []; E.apply(D, s, a); }, pursueOpts: (s, uid) => { if (!s.log) s.log = []; const u = s.units.find(x => x.id === uid); return M.pursueOptions(D, s, u, CORE.movePoints(D, s, u) * u.pursuit); }, options: (s, uid) => { if (!s.log) s.log = []; return T.unitOptions(D, s, uid); } }); const META = !process.env.NOMETA, KINDS = process.env.KINDS ? process.env.KINDS.split(',') : undefined;
const facs = ['Romanos', 'Partos', 'Dacios', 'Germanos', 'Sármatas', 'Celtas', 'Persas', 'Espartanos', 'Griegos', 'Atenienses', 'Macedonios', 'Cartagineses'];
const snap = (s) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'log' ? undefined : v)));
// WORLD=1: configuraciones variadas (2-6 jugadores, equipos/todos contra todos, terreno, río, fortaleza, opciones), como test/audit.mjs
function mkWorld(seed) {
  const r = (k) => ((seed * 2654435761 >>> (k * 3)) & 1) === 1; const tmp = { rng: seed };
  const NP = process.env.FORT ? 2 : [2, 2, 2, 3, 4, 5, 6][seed % 7]; const FFA = NP > 2 && r(13);
  const teams = FFA ? Array.from({ length: NP }, (_, i) => i) : NP === 3 ? [0, 1, 1] : NP === 5 ? [0, 1, 0, 1, 1] : Array.from({ length: NP }, (_, i) => i % 2);
  const pts = NP > 2 ? 900 : 700;
  const players = Array.from({ length: NP }, (_, i) => { const f = facs[(seed * (i + 3) + i * 5) % 12]; const gl = D.genList.filter(g => g.faction === f); const gen = process.env.PLAIN ? 'sine-nomine' : (gl[0]?.id || 'sine-nomine'); return { faction: f, gen, gens2: [], units: E.autoArmy(D, tmp, f, pts, gen), vet: {} }; });
  const fort = NP === 2 && !FFA && (process.env.FORT ? true : r(12));
  return { points: pts, seed, players, teams, sides: FFA ? players.map((_, i) => i % 2) : undefined, terrain: r(1) || r(2), river: r(3), defenses: r(11), atalayas: r(15), fort: fort ? true : undefined, fortCfg: fort ? (process.env.FORT ? { mat: r(9) ? 'piedra' : 'madera', segs: 3 + (seed % 4), towers: seed % 3, siege: r(10), rams: seed % 3 } : { mat: 'madera', segs: 3, towers: 2 }) : undefined, opts: process.env.OPT ? { alwaysActive: r(4), noRandom: true, vis: r(6), reforzadas: r(7), dromedarios: true, flancos: true, fog: r(10) || seed % 2 === 0, fogDist: 4 + (seed % 5), alternos: false, linea: r(18) } : { alwaysActive: r(4), noRandom: r(5), vis: !process.env.EXACT && r(6), reforzadas: r(7), dromedarios: !process.env.EXACT && r(8), flancos: !process.env.EXACT && r(9), fog: !process.env.EXACT && r(10), alternos: NP > 2 && r(16), faseAliada: NP > 2 && r(17), linea: r(18) } };
}
const t0 = Date.now(); let acts = 0, games = 0, turns = [], ends = {}, slow = 0;
for (let i = 0; i < N; i++) {
  const seed = S0 + i; const tmp = { rng: seed };
  const f0 = facs[seed % 12], f1 = facs[(seed * 7 + 3) % 12];
  const mk = (f) => { const gl = D.genList.filter(g => g.faction === f); const gen = PLAIN ? 'sine-nomine' : (gl[(seed >> 2) % Math.max(1, gl.length)]?.id || 'sine-nomine'); return { faction: f, gen, gens2: [], units: E.autoArmy(D, tmp, f, 700, gen), vet: {} }; };
  const cfg = { points: 700, seed, players: [mk(f0), mk(f1 === f0 ? facs[(seed + 1) % 12] : f1)], teams: [0, 1], opts: { noRandom: PLAIN && !process.env.RAND, alternos: false } };
  const s = E.newGame(D, process.env.WORLD ? mkWorld(seed) : cfg); let g = 0; let first = true; const lv = ['hard', 'medium'];
  try {
    while (!s.over && g++ < 40000) {
      if (s.turn > TURNS) break; const who = E.toAct(s); if (who == null) break;
      let act = AI.aiAction(D, s, lv[(who + seed) % 2], AI.DEFAULT_W); if (!act) break;
      if (process.env.SKIPORD && act.t === 'order' && ((acts * 2654435761 + seed) >>> 0) % 100 < +process.env.SKIPORD) act = { t: 'next' }; // turnos sin orden: robo de 3 / descarte (p.35)
      if (process.env.SKIPORD && act.t === 'endTurn' && ((acts * 40503 + seed) >>> 0) % 3 === 0) { const h = s.players[s.active].hand.length; if (h > 2) act = { t: 'endTurn', mode: 'discard', discard: [0, 1] }; }
      if (process.env.NOEV && act.t === 'event') act = { t: 'event', card: null }; // perfil sin cartas de evento de mano: maximiza las comprobaciones exactas de dados
      const pre = snap(s); const L0 = s.log.length;
      try { E.apply(D, s, act); } catch (e) { try { E.apply(D, s, s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch { break; } continue; }
      acts++; const t1 = Date.now();
      if (first && s.phase === 'activation') { first = false; O.checkState(seed, snap(s), 'inicio'); }
      O.checkAction(seed, pre, act, snap(s), s.log.slice(L0), { noMeta: !META, kinds: KINDS, noReplay: !!process.env.NOREPLAY });
      if (Date.now() - t1 > 200) slow++;
    }
  } catch (e) { console.log('EXCEPCIÓN seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
  games++; turns.push(s.turn); const k = s.over ? s.over.why.replace(/\d+/g, 'N').slice(0, 40) : 'sin final'; ends[k] = (ends[k] || 0) + 1;
}
console.log(JSON.stringify({ partidas: games, acciones: acts, segundos: Math.round((Date.now() - t0) / 1000), turnosMedios: (turns.reduce((a, b) => a + b, 0) / Math.max(1, turns.length)).toFixed(1), finales: ends, SLOW: slow }, null, 1));
console.log('COBERTURA:', JSON.stringify(O.COV)); console.log('INFO:', JSON.stringify(O.info));
console.log('VIOLACIONES:', Object.keys(O.V).length ? JSON.stringify(O.V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 3, documentados dentro del oráculo):\n - ' + FUERA3.join('\n - '));
