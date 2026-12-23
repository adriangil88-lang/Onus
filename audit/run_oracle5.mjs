// Ejecuta el oráculo 5 (contrato de plataforma: sincronía online, deshacer, pesos de la IA, vivacidad, ajustes previos).
// Uso: node audit/run_oracle5.mjs [partidas=6] [semilla0=100] ; env: TURNS=<tope=40>, PLAIN=1, NOEV=1, PREFS=1 (host «always», invitado «never»; por defecto según semilla)
import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js'; import { makeOracle5, FUERA5 } from './oracle5.mjs'; import { escenarioElefante } from './scen5.mjs';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const N = +(process.argv[2] || 6), S0 = +(process.argv[3] || 100), TURNS = +(process.env.TURNS || 40);
const O = makeOracle5(); const facs = ['Romanos', 'Partos', 'Dacios', 'Germanos', 'Sármatas', 'Celtas', 'Persas', 'Espartanos', 'Griegos', 'Atenienses', 'Macedonios', 'Cartagineses'];
// la IA decide sobre un clon: aiAction consume azar (rnd) del estado y en una partida online entre humanos nadie lo consume; se conserva solo su memoria (ai, aiQuiet)
const decide = (s, level, W) => { const c = JSON.parse(JSON.stringify(s)); const a = AI.aiAction(D, c, level, W); s.ai = c.ai; s.aiQuiet = c.aiQuiet; return a; };
const apply = (s, a) => { if (!s.log) s.log = []; E.apply(D, s, a); };
// --- estáticos: H3 y H5 ---
const read = (f) => fs.readFileSync(f, 'utf8');
const aiSrc = fs.readdirSync('js').filter(f => f.endsWith('.js')).map(f => read('js/' + f)).join('\n');
let trained = null; try { trained = JSON.parse(read('data/ai_weights.json')); } catch { }
O.pesos(AI.DEFAULT_W, trained, aiSrc);
const eng = { 'js/core.js': read('js/core.js'), 'js/combat.js': read('js/combat.js'), 'js/turn.js': read('js/turn.js'), 'js/moves.js': read('js/moves.js'), 'js/fort.js': read('js/fort.js'), 'js/engine.js': read('js/engine.js') };
function mkCfg(seed) {
  const r = (k) => ((seed * 2654435761 >>> (k * 3)) & 1) === 1; const tmp = { rng: seed };
  const players = [0, 1].map(i => { const f = facs[(seed * (i + 3) + i * 5) % 12]; const gl = D.genList.filter(g => g.faction === f); const gen = process.env.PLAIN ? 'sine-nomine' : (gl[0]?.id || 'sine-nomine'); return { faction: f, gen, gens2: [], units: E.autoArmy(D, tmp, f, 700, gen), vet: {} }; });
  const fort = r(12) && seed % 3 === 0;
  return { points: 700, seed, players, teams: [0, 1], terrain: r(1) || r(2), river: r(3), defenses: r(11), atalayas: r(15), fort: fort ? true : undefined, fortCfg: fort ? { mat: 'madera', segs: 3, towers: 2 } : undefined, opts: { alwaysActive: r(4), noRandom: !!process.env.PLAIN && !process.env.RAND, vis: r(6), reforzadas: r(7), dromedarios: r(8), flancos: r(9), fog: r(10), alternos: false, linea: r(18) } };
}
const wFor = (seed) => { if (seed % 2 === 0) return AI.DEFAULT_W; const W = {}; let x = seed * 9301 + 49297; for (const k of Object.keys(AI.DEFAULT_W)) { x = (x * 233280 + 1) % 2147483647; const f = Math.pow(3, (x / 2147483647) * 2 - 1); W[k] = AI.DEFAULT_W[k] * f; } return W; };
const prefOf = (seed, side) => { if (process.env.SAMEPREF) return 'auto'; if (process.env.PREFS) return side ? 'never' : 'always'; return ['auto', 'always', 'never'][(seed + side) % 3]; };
const t0 = Date.now(); let acts = 0, games = 0; const ends = {}, turns = [];
for (let i = 0; i < N; i++) {
  const seed = S0 + i; const cfg = mkCfg(seed); const W = wFor(seed); const lv = ['hard', 'medium'];
  const host = E.newGame(D, cfg); const guest = O.stripMemo(host); const hp = prefOf(seed, 0), gp = prefOf(seed, 1);
  host.players.forEach(p => { p.fightEle = hp; }); guest.players.forEach(p => { p.fightEle = gp; });
  const twin = { host, guest, hp, gp }; const hist = { last: '', rep: 0 }; let g = 0, bad = 0, seq = [];
  try {
    while (!host.over && g++ < 40000) {
      if (host.turn > TURNS) break; const who = E.toAct(host); if (who == null) break;
      let act = decide(host, lv[(who + seed) % 2], W); if (!act) break;
      if (process.env.NOEV && act.t === 'event') act = { t: 'event', card: null };
      const good = O.lockstep(seed, twin, act, who, apply); acts++;
      if (seq.length < 120) seq.push(O.hashState(host));
      if (!good) { bad++; if (bad > 3) break; try { apply(host, host.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); apply(guest, host.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch { break; } }
      O.liveness(seed, host, hist);
    }
  } catch (e) { console.log('EXCEPCIÓN seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
  // H3-DETERMINISTA: misma partida, mismas decisiones
  { const s2 = E.newGame(D, cfg); s2.players.forEach(p => { p.fightEle = hp; }); let k = 0; const seq2 = []; while (!s2.over && k++ < seq.length) { const w2 = E.toAct(s2); if (w2 == null) break; let a2 = decide(s2, lv[(w2 + seed) % 2], W); if (!a2) break; if (process.env.NOEV && a2.t === 'event') a2 = { t: 'event', card: null }; try { apply(s2, a2); } catch { try { apply(s2, s2.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch { break; } } seq2.push(O.hashState(s2)); }
    O.ok('H3-DET'); const m = Math.min(seq.length, seq2.length); for (let j = 0; j < m; j++) if (seq[j] !== seq2[j]) { O.viol('H3-DETERMINISTA', seed, `la partida repetida diverge en la acción ${j}`); break; } }
  // H5-ASK: con decisiones humanas activas (s.ask) ninguna acción puede dejar escapar la excepción interna de decisión, ni una pregunta quedar sin respuesta posible
  if (seed % 2 === 0) { const s3 = E.newGame(D, cfg); s3.ask = [0, 1]; let k = 0; const ASKN = +(process.env.ASKN || 900); const ans = (p, k) => p.key === 'wind' ? p.info.cands[0] : p.key === 'imp' ? p.info.opts[0].id : p.key === 'chief' ? p.info.cands[0] : p.key === 'fire-extra' ? p.info.pieces[0] : (k % 2 === 0);
    while (!s3.over && k++ < ASKN && s3.turn <= TURNS) {
      try {
        if (s3.pending?.kind === 'decide') { const p = s3.pending; O.inc('decisión ' + p.key); apply(s3, { t: 'decide', v: ans(p, k) }); O.ok('H5-ASK'); continue; }
        const who = E.toAct(s3); if (who == null) break; let a = decide(s3, lv[(who + seed) % 2], W); if (!a) break; if (process.env.NOEV && a.t === 'event') a = { t: 'event', card: null };
        if (k % 17 === 0 && !s3.pending && s3.phase !== 'deploy' && s3.phase !== 'general') { const w = s3.units.find(u => u.owner === s3.active && u.st === 'ok' && u.placed && u.wounds >= 1); if (w) a = { t: 'flee', u: w.id }; }
        apply(s3, a); O.ok('H5-ASK');
      } catch (e) { if (e.message === 'decision') { O.viol('H5-ASK-ESCAPE', seed, 'la excepción interna de decisión escapó de E.apply (acción sin red de decisión)'); break; } try { apply(s3, s3.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch (e2) { if (e2.message === 'decision') { O.viol('H5-ASK-ESCAPE', seed, 'escapó en next'); break; } } }
    } }
  games++; turns.push(host.turn); const k = O.endCause(host, TURNS); ends[k] = (ends[k] || 0) + 1;
  if (!host.over) O.inc(`partida sin final (semilla ${seed}): turno ${host.turn}, fase ${host.phase}, ${host.units.filter(u => u.st !== 'dead').length} unidades vivas`);
}
for (const m of escenarioElefante(D, E)) O.viol('H5-ELEFANTE', 'escenario', m); O.ok('H5-ELEFANTE');
O.ajustes(eng, Object.keys(E.newGame(D, mkCfg(S0)).players[0]));
console.log(JSON.stringify({ partidas: games, acciones: acts, segundos: Math.round((Date.now() - t0) / 1000), turnosMedios: (turns.reduce((a, b) => a + b, 0) / Math.max(1, turns.length)).toFixed(1), finales: ends }, null, 1));
console.log('COBERTURA:', JSON.stringify(O.COV)); console.log('INFO:', JSON.stringify(O.info, null, 1));
console.log('VIOLACIONES:', Object.keys(O.V).length ? JSON.stringify(O.V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 5, documentados dentro del oráculo):\n - ' + FUERA5.join('\n - '));
