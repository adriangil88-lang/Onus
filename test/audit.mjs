// Auditoría IA vs IA: partidas variadas (2-6 jugadores, opciones, terreno, fortaleza…) con invariantes tras cada acción.
// Uso: node test/audit.mjs [partidas=30] [semilla0=1]
import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js'; import * as G from '../js/geom.js'; import * as Core from '../js/core.js';
import { hashState } from '../js/net.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const facs = ['Romanos','Partos','Dacios','Germanos','Sármatas','Celtas','Persas','Espartanos','Griegos','Atenienses','Macedonios','Cartagineses'];
const N = +(process.argv[2] || 30), S0 = +(process.argv[3] || 1);
const viol = {}; const note = (k, seed, extra = '') => { viol[k] = viol[k] || { n: 0, seeds: [], ex: extra }; viol[k].n++; if (viol[k].seeds.length < 4 && !viol[k].seeds.includes(seed)) viol[k].seeds.push(seed); };
const unfinished = [];
const stats = { games: 0, ends: {}, turns: [], illegal: 0, actions: 0, wins: [0, 0], det: 0, detBad: 0, rt: 0, rtBad: 0 };
const C = (u) => D.units[u.type] || D.units[u.id] || null;
function check(s, seed) {
  const B = 0.6;
  for (const u of s.units) {
    if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.a)) { note('coordenada no finita', seed, u.id); continue; }
    if (!u.placed || u.st === 'dead') continue;
    if (u.x < -B || u.y < -B || u.x > s.W + B || u.y > s.H + B) note('unidad fuera del tablero', seed, u.id);
    const c = Core.C(D, u); if (u.wounds < 0 || u.wounds > c.life) note('heridas fuera de rango', seed, `${u.id} ${u.wounds}/${c.life}`);
    if (!['ok', 'broken', 'flee', 'dead'].includes(u.st)) note('estado de unidad desconocido', seed, u.st);
  }
  for (const l of s.links) { const a = s.units.find(u => u.id === l.a), b = s.units.find(u => u.id === l.b); if (!a || !b) note('trabazón con unidad inexistente', seed); else if (a.st === 'dead' || b.st === 'dead') note('trabazón con unidad muerta', seed); else if (Core.isFoe && !Core.isFoe(s, a.owner, b.owner)) { note('trabazón entre aliados', seed); if (process.env.DBGLINK && !globalThis.__dl) { globalThis.__dl = 1; console.log('LINK', s.turn, s.phase, JSON.stringify(l), a.id, a.owner, a.garr, a.st, a.x.toFixed(1), a.y.toFixed(1), '|', b.id, b.owner, b.garr, b.st, b.x.toFixed(1), b.y.toFixed(1), 'fort', !!s.fort); } } }
  for (const p of s.players) { if (p.hand.some(c => c == null)) note('carta nula en mano', seed); }
}
function overlaps(s, seed) { const live = s.units.filter(u => u.placed && u.st !== 'dead'); let n = 0; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.garr || b.garr || a.climb || b.climb) continue; if (a.stackWith === b.id || b.stackWith === a.id) continue; if (a.covers === b.id || b.covers === a.id || a.coveredBy === b.id || b.coveredBy === a.id) continue; if (s.links.some(l => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id))) continue; if (Math.abs(a.x - b.x) > 6 || Math.abs(a.y - b.y) > 6) continue; try { if (G.unitsOverlap(a, b, 0.25)) { if (a.st === 'flee' || b.st === 'flee') { note('INFO solape con unidad en huida (borde/arrollar)', seed, ''); continue; } n++; if (process.env.DBG && n < 3) console.log('OVERLAP seed', seed, 'turno', s.turn, s.phase, a.id, a.owner, a.st, a.form || '', a.x.toFixed(1), a.y.toFixed(1), '<>', b.id, b.owner, b.st, b.form || '', b.x.toFixed(1), b.y.toFixed(1), 'depth', G.overlapDepth(G.corners(a), G.corners(b)).toFixed(2), 'fuerte', !!s.fort, 'terreno', !!s.terrain, 'flags', JSON.stringify([a.stack, a.covers, a.coveredBy, a.tempOver, b.stack, b.covers, b.coveredBy, b.tempOver])); } } catch { } } return n; }
function mkCfg(seed) {
  const r = (k) => ((seed * 2654435761 >>> (k * 3)) & 1) === 1; const tmp = { rng: seed };
  const NP = [2, 2, 2, 3, 4, 5, 6][seed % 7]; const FFA = NP > 2 && r(13);
  const teams = FFA ? Array.from({ length: NP }, (_, i) => i) : NP === 3 ? [0, 1, 1] : NP === 5 ? [0, 1, 0, 1, 1] : Array.from({ length: NP }, (_, i) => i % 2);
  const pts = NP > 2 ? 900 : 700;
  const players = Array.from({ length: NP }, (_, i) => { const f = facs[(seed * (i + 3) + i * 5) % 12]; const gl = D.genList.filter(g => g.faction === f); const gen = gl[0]?.id || 'sine-nomine'; const gens2 = r(14) && gl[1] && i === 0 ? [gl[1].id] : []; return { faction: f, gen, gens2, units: E.autoArmy(D, tmp, f, pts, gen), vet: {} }; });
  const fort = NP === 2 && !FFA && r(12);
  return { NP, FFA, cfg: { points: pts, seed, players, teams, sides: FFA ? players.map((_, i) => i % 2) : undefined, terrain: r(1) || r(2), river: r(3), defenses: r(11), atalayas: r(15), fort: fort ? { mat: 'madera', segs: 3, towers: 2 } : undefined, opts: { alwaysActive: r(4), noRandom: r(5), vis: r(6), reforzadas: r(7), dromedarios: r(8), flancos: r(9), fog: r(10), alternos: NP > 2 && r(16), faseAliada: NP > 2 && r(17), linea: r(18) } } };
}
function run(cfg, levels, hook) {
  const s = E.newGame(D, cfg); let guard = 0, illegal = 0, acts = 0; const who0 = [];
  while (!s.over && guard++ < 60000) {
    if (s.turn > 40 + cfg.players.length * 8) break; const who = E.toAct(s); if (who == null) break;
    const act = AI.aiAction(D, s, levels[who % levels.length], AI.DEFAULT_W); if (!act) { note('IA sin acción', cfg.seed); break; }
    try { E.apply(D, s, act); acts++; } catch (e) { illegal++; note('IA acción ilegal: ' + String(e.message).slice(0, 70), cfg.seed, JSON.stringify(act).slice(0, 160)); try { E.apply(D, s, s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch (e2) { note('apply falla incluso con next', cfg.seed, String(e2.message).slice(0, 80)); throw e2; } }
    if (hook) hook(s, acts, act);
  }
  return { s, illegal, acts, guard };
}
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const seed = S0 + i; const { NP, FFA, cfg } = mkCfg(seed); const lv = process.env.LV ? [process.env.LV, process.env.LV] : [['easy', 'medium', 'hard'][seed % 3], 'hard'];
  try {
    const { s, illegal, acts, guard } = run(JSON.parse(JSON.stringify(cfg)), lv, (s, a, act) => { if (process.env.DBGACT == seed && s.turn >= 24 && s.turn <= 27) console.log("A", s.turn, s.phase, s.active, JSON.stringify(act).slice(0,140)); if (process.env.DBGTRACE == seed && s._lt !== s.turn) { s._lt = s.turn; const L = s.units.filter(u => u.placed && u.st !== 'dead'); let md = 1e9; for (const x of L) for (const y of L) if (x.owner !== y.owner) md = Math.min(md, Math.hypot(x.x - y.x, x.y - y.y)); console.log('T', s.turn, 'act', s.active, 'minDist', md.toFixed(1), 'ys', [0, 1].map(o => (L.filter(u => u.owner === o).reduce((q, u) => q + u.y, 0) / Math.max(1, L.filter(u => u.owner === o).length)).toFixed(1)).join('/'), 'enlaces', s.links.length, 'huidas', L.filter(u => u.st !== 'ok').length); } if (process.env.DBGSEED == seed && overlaps(s, seed)) { console.log('PRIMER SOLAPE acción', a, JSON.stringify(act).slice(0, 200)); process.exit(0); } if (a % 7 === 0) check(s, seed); if (a % 60 === 0) { const o = overlaps(s, seed); if (o) note('solapamiento de unidades', seed, 'pares ' + o); } });
    stats.games++; stats.illegal += illegal; stats.actions += acts; stats.turns.push(s.turn); const k = (s.over ? s.over.why : 'sin final (turnos)'); stats.ends[k] = (stats.ends[k] || 0) + 1; if (guard >= 60000) note('bucle: demasiadas acciones', seed); if (!s.over) unfinished.push({ seed, NP, FFA, fort: !!cfg.fort, terr: !!cfg.terrain, river: !!cfg.river, def: !!cfg.defenses, atal: !!cfg.atalayas, o: Object.keys(cfg.opts).filter(k => cfg.opts[k]).join('+'), vivos: s.players.map((_, o) => s.units.filter(u => u.owner === o && u.st !== 'dead').length).join('/') });
    if (s.over && NP === 2) stats.wins[s.over.winner === 0 ? 0 : 1]++;
    if (!s.over) { const live = s.units.filter(u => u.st !== 'dead').length; if (s.turn <= 40) note('partida detenida sin final', seed, 'turno ' + s.turn); }
    if (i % 5 === 0) { // determinismo: misma semilla -> mismo estado final
      stats.det++; const r2 = run(JSON.parse(JSON.stringify(cfg)), lv); if (hashState(r2.s) !== hashState(s)) { stats.detBad++; note('no determinista', seed); }
    }
    if (i % 5 === 2) { // ida y vuelta JSON a mitad de partida debe dar el mismo final (guardar/continuar/en línea)
      stats.rt++; let snap = null; const half = Math.floor(acts / 2); const rA = run(JSON.parse(JSON.stringify(cfg)), lv, (st, a) => { if (a === half) snap = JSON.stringify(st); });
      if (snap) { const st = JSON.parse(snap); let g = 0; while (!st.over && g++ < 60000) { if (st.turn > 40 + cfg.players.length * 8) break; const w = E.toAct(st); if (w == null) break; const a = AI.aiAction(D, st, lv[w % lv.length], AI.DEFAULT_W); if (!a) break; try { E.apply(D, st, a); } catch { try { E.apply(D, st, st.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch { break; } } } if (hashState(st) !== hashState(rA.s)) { stats.rtBad++; note('JSON ida y vuelta cambia el resultado', seed); } }
    }
  } catch (e) { note('EXCEPCIÓN: ' + String(e.message).slice(0, 90), seed, String(e.stack).split('\n').slice(1, 3).join(' | ')); }
}
const avg = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
console.log(JSON.stringify({ partidas: stats.games, segundos: Math.round((Date.now() - t0) / 1000), acciones: stats.actions, accionesIlegalesIA: stats.illegal, pctIlegal: (100 * stats.illegal / Math.max(1, stats.actions + stats.illegal)).toFixed(2) + '%', turnosMedios: avg(stats.turns), finales: stats.ends, victoriasJ0_J1_2p: stats.wins, determinismo: `${stats.det - stats.detBad}/${stats.det}`, jsonIdaVuelta: `${stats.rt - stats.rtBad}/${stats.rt}` }, null, 1));
console.log('SIN FINAL:', JSON.stringify(unfinished));
console.log('VIOLACIONES:', Object.keys(viol).length ? JSON.stringify(viol, null, 1) : 'ninguna');
