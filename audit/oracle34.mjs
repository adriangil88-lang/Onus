// Oráculo 34: ESTADÍSTICO (independiente del motor). Los oráculos 1-33 leen las tiradas del registro y las comparan con el libro; aquí se verifica que el AZAR en sí es correcto:
// ST-D6 (uniformidad e independencia de los dados en una corriente continua de partida), ST-IMPACTO (frecuencia de impactos por dado = teoría del libro, incl. 6 siempre / 1 nunca),
// ST-HERIDA (frecuencia de heridas por impacto), ST-MORAL (probabilidad de superar el chequeo = max(1/6, m/6) agrupada por valor de moral), ST-SEMILLA (determinismo, semillas distintas ⇒ partidas distintas, barajado inicial uniforme),
// ST-MAZO (cada ciclo del mazo de eventos es una permutación completa y la posición de cada carta es uniforme).
export const FUERA34 = [
  'Mutante equivalente conocido: «Precisión duplica también en cuerpo a cuerpo» (combat.js, selector kind===melee ? mortal : precision). En el cuerpo a cuerpo la marca de precisión del lado ya es falsa (la unidad tiene modo de movimiento asignado, sideBuild: !u.mode), por lo que la doble guarda no se puede observar; el oráculo sí verifica con tiradas que la Precisión no duplica en combate (ST-MELEE)',
  'Las pruebas son contrastes de hipótesis (umbral ~4σ ≈ 6·10⁻⁵ por prueba, semillas fijas, deterministas): con 3·10⁶ dados un sesgo de d6 mayor que ~0,2 puntos porcentuales por cara se detecta; uno menor no es demostrable con ninguna muestra finita y no afectaría al juego',
  'El generador (Weyl de 32 bits con mezcla tipo mulberry32) no es criptográfico ni se pretende: se prueba uniformidad, pares, ternas, huecos, rachas, autocorrelación (retardos 1-8), bits bajos, 256 cubos, semillas consecutivas y de paso 7919, periodo (incremento impar ⇒ 2^32) y ausencia de ciclo corto; no se ejecuta la batería TestU01/PractRand',
  'Eventos de mano y aleatorios con efecto en los dados (Disparos certeros, Solicitar apoyo, Mala visión…): su efecto numérico lo comprueba tirada a tirada el oráculo 7; aquí se prueba que se roban con probabilidad uniforme (ST-MAZO) y que Profesionales, Mortal, Precisión y los generales con repetición de moral siguen su ley exacta',
  'Generales que repiten la tirada completa (Ganna) o un dado (Agesilao) una vez por turno: es una decisión del jugador (popup) o de la IA con pesos aprendidos, así que no existe una ley única de probabilidad; el oráculo 31 y el 18 verifican su disponibilidad, que se gaste una sola vez por turno y que la IA la decida con pesos',
  'Persecución con arrollamiento de elefantes (combate contra elefantes en huida) y la geometría de secciones: usan los mismos attackRoll/d6; se mide estadísticamente el ataque a una unidad en huida (−2/−2) y la recuperación (recoverFlee), no cada combinación de formación/terreno, cuyos modificadores deterministas verifican los oráculos 24-29',
];
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const Core = await import(pathToFileURL(path.join(process.cwd(), 'js/core.js')).href);
export function runOracle34(root, { makeData, engine, T, K, M, G }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const ARQ = 'cartagineses-arqueros-punicos', DUR = 'persas-arqueros-con-escudos', PAS = 'persas-infanteria-pasti', HOS = 'celtas-honderos-celtas', BAL = 'mercenarios-balistas', LEG = 'romanos-legionarios';
  const card = (id) => D.units[id]; const [ATK, RNG] = card(ARQ).rng;
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: false, moved: 0, mode: null, forced: false, shot: false, fought: false, noCharge: false, noShoot: false, charged: false, hidden: false, ram: false, placed: true, mvLeft: 0, coveredBy: null };
  // escenario: tirador A (jugador 0), objetivo T (jugador 1), el resto fuera de juego; los generales lejos (sin influencia ni ausencia)
  const world = (seed, ca, ct, pa, pt, ea, et) => { const s = mk(seed); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], t = us.find(x => x.owner !== a.owner); const keep = new Set([a.id, t.id]);
    for (const q of s.units) if (!keep.has(q.id)) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = q.owner === 0 ? 17.4 : 17.4; q.a = q.owner === 0 ? -Math.PI / 2 : Math.PI / 2; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
    s.units.forEach(q => { q.gstat = q.gstat || 'ok'; });
    Object.assign(a, base, { card: ca, owner: 0, x: pa.x, y: pa.y, a: pa.a, act: true }, ea || {}); Object.assign(t, base, { card: ct, owner: 1, x: pt.x, y: pt.y, a: pt.a }, et || {});
    s.phase = 'shooting'; s.active = 0; s.terrain = []; s.links = []; s.pending = null; s.turn = 3; return { s, a, t }; };
  const A0 = { x: 7, y: 12, a: -Math.PI / 2 }, T0 = { x: 7, y: 8, a: Math.PI / 2 };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const tg = (s, a) => T.shootTargets(D, s, a);

  const fire = (s, aid, tid, seed) => { s.rng = seed * 7919 + 13; const n = s.log.length; engine.apply(D, s, { t: 'shoot', u: aid, target: tid }); let g = 0; while (s.pending && s.pending.kind === 'event' && g++ < 8) engine.apply(D, s, { t: 'event', card: null }); return s.log.slice(n); };
  const CAT = 'mercenarios-catafractos-partos';
  const HD = 1.27 / 2; const front0 = (d) => ({ x: 7, y: 12 - HD - d - HD, a: Math.PI / 2 });
  const crit = (df) => { const z = 3.3, t = 2 / (9 * df); return df * Math.pow(1 - t + z * Math.sqrt(t), 3); }; // χ² crítico (Wilson-Hilferty), p≈5e-4
  const chi = (counts, exp) => counts.reduce((a, c, i) => a + (c - exp[i]) ** 2 / exp[i], 0);
  const zbin = (x, n, p) => { const sd = Math.sqrt(n * p * (1 - p)); return sd ? (x - n * p) / sd : (x === n * p ? 0 : 1e9); };
  const ZMAX = 3.7;
  const uniform = (id, nom, arr) => { const c = [0, 0, 0, 0, 0, 0]; for (const r of arr) { if (!(r >= 1 && r <= 6 && Number.isInteger(r))) { viol(id, `${nom}: tirada fuera de 1..6 (${r})`); return; } c[r - 1]++; }
    const e = c.map(() => arr.length / 6); const x = chi(c, e); cov(id.toLowerCase()); if (x > crit(5)) viol(id, `${nom}: χ²=${x.toFixed(1)} (crítico ${crit(5).toFixed(1)}) con ${arr.length} dados, frecuencias ${c.join('/')}`);
    // independencia: pares consecutivos
    const pc = new Array(36).fill(0); for (let i = 0; i + 1 < arr.length; i += 2) pc[(arr[i] - 1) * 6 + arr[i + 1] - 1]++; const np = Math.floor(arr.length / 2); const xp = chi(pc, pc.map(() => np / 36)); if (xp > crit(35)) viol(id, `${nom}: pares consecutivos no independientes, χ²=${xp.toFixed(1)} (crítico ${crit(35).toFixed(1)}, ${np} pares)`); };
  // ---------- corriente continua de disparos: ST-D6 / ST-IMPACTO / ST-HERIDA / ST-MORAL ----------
  const CASES = [['arqueros púnicos vs arqueros con escudos', DUR, 1500], ['vs infantería pasti', PAS, 1500], ['vs catafractos (solo el 6 hiere)', CAT, 1500], ['pasti con 3 heridas previas', PAS, 1500, { wounds: 3 }], ['arqueros con escudos con 4 heridas previas, sin oficial', DUR, 1500, { wounds: 4, noOff: true }], ['pasti con 5 heridas previas, sin oficial', PAS, 1500, { wounds: 5, noOff: true }]];
  const allHit = [], allWr = [], allMor = [], morBy = {}; let strm = 123456;
  for (const [nom, tc, N, et] of CASES) {
    const base0 = world(11, ARQ, tc, A0, front0(3), null, et); const dd = card(tc); let dice = 0, hits = 0, wdice = 0, wounds = 0;
    const dm = et?.noOff ? -1 : 0; const pHit = [1, 2, 3, 4, 5, 6].filter(r => r === 6 || (r !== 1 && r + ATK > Math.max(1, dd.def[0] + dm))).length / 6, pWd = [1, 2, 3, 4, 5, 6].filter(r => r === 6 || (r !== 1 && r + ATK > Math.max(1, dd.def[1] + dm))).length / 6;
    for (let k = 0; k < N; k++) { const c = clone(base0.s); c.rng = strm; const n0 = c.log.length; engine.apply(D, c, { t: 'shoot', u: base0.a.id, target: base0.t.id }); let g = 0; while (c.pending && c.pending.kind === 'event' && g++ < 8) engine.apply(D, c, { t: 'event', card: null }); strm = c.rng;
      const lg = c.log.slice(n0); const L = lg.find(x => x.kind === 'shoot'); if (!L) { viol('ST-IMPACTO', `${nom}: no se resolvió el disparo`); break; } cov('st_shots');
      dice += (L.rolls || []).length; hits += L.hits; wdice += (L.wr || []).length; wounds += L.wounds; allHit.push(...(L.rolls || [])); allWr.push(...(L.wr || []));
      const mor = lg.find(x => x.kind === 'moral' && x.u === base0.t.id); if (mor) { allMor.push(mor.roll); const m = Math.max(0, Math.min(6, mor.m)); (morBy[m] = morBy[m] || { n: 0, p: 0 }).n++; if (mor.pass) morBy[m].p++; } }
    const zh = zbin(hits, dice, pHit); cov('st_dice', dice); if (Math.abs(zh) > ZMAX) viol('ST-IMPACTO', `${nom}: ${hits} impactos en ${dice} dados (esperado ${(dice * pHit).toFixed(0)}, p=${pHit.toFixed(3)}), z=${zh.toFixed(2)}`);
    const zw = zbin(wounds, wdice, pWd); if (Math.abs(zw) > ZMAX) viol('ST-HERIDA', `${nom}: ${wounds} heridas en ${wdice} dados de herida (esperado ${(wdice * pWd).toFixed(0)}, p=${pWd.toFixed(3)}), z=${zw.toFixed(2)}`);
  }
  if (process.env.O34_DEBUG) console.log('moral por valor', JSON.stringify(morBy));
  uniform('ST-D6', 'dados de impacto', allHit); uniform('ST-D6', 'dados de herida', allWr);
  for (const m of Object.keys(morBy)) { const { n, p } = morBy[m]; const pe = +m <= 1 ? 1 / 6 : Math.min(1, +m / 6); cov('st_moral', n); if (n < 60) { cov('st_moral_pocos'); continue; } const z = zbin(p, n, pe); if (pe === 1 ? p !== n : Math.abs(z) > ZMAX) viol('ST-MORAL', `moral ${m}: ${p}/${n} superan el chequeo (esperado ${(pe * 100).toFixed(1)} %), z=${z.toFixed(2)}`); }
  if (allMor.length >= 600) uniform('ST-D6', 'dados de moral', allMor); else cov('st_moral_pocos');
  // ---------- ST-SEMILLA ----------
  { const w = world(11, ARQ, DUR, A0, front0(3)); const run = (seed) => { const c = clone(w.s); return JSON.stringify(fire(c, w.a.id, w.t.id, seed)); };
    const stream = (seed0) => { let st = seed0; const sig = []; for (let k = 0; k < 400; k++) { const c = clone(w.s); c.rng = st; const n0 = c.log.length; engine.apply(D, c, { t: 'shoot', u: w.a.id, target: w.t.id }); let g = 0; while (c.pending && c.pending.kind === 'event' && g++ < 8) engine.apply(D, c, { t: 'event', card: null }); st = c.rng; sig.push(c.rng, ...c.log.slice(n0).map(x => x.rolls || x.roll || 0)); } return JSON.stringify(sig); };
    if (stream(4242) !== stream(4242)) viol('ST-SEMILLA', 'misma semilla y mismo estado dan una corriente de tiradas distinta en 400 disparos (no determinista)'); cov('st_det_larga');
    if (run(77) !== run(77)) viol('ST-SEMILLA', 'misma semilla y mismo estado dan tiradas distintas (no determinista)'); cov('st_det');
    const sig = new Set(); for (let k = 0; k < 120; k++) sig.add(run(1000 + k)); if (sig.size < 25) viol('ST-SEMILLA', `120 semillas consecutivas dan solo ${sig.size} resultados distintos`);
    const first = []; for (let k = 0; k < 3000; k++) { const c = clone(w.s); c.rng = k * 7919 + 13; first.push(1 + Math.floor((() => { c.rng = (c.rng + 0x6D2B79F5) >>> 0; let t = c.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })() * 6)); } void first; // el generador se mide por sus efectos en el registro (arriba), no se reimplementa
    // semillas consecutivas de partida: primera carta del mazo barajado uniforme (cubos módulo 8)
    const decks = new Set(); const nD = D.deck.length; const B = 8, cnt = new Array(B).fill(0), S = 2400; for (let sd = 1; sd <= S; sd++) { const g = engine.newGame(D, { points: 600, seed: sd, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: sd }, 'Romanos', 600, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: sd + 1 }, 'Cartagineses', 600, cart) }], teams: [0, 1] }); const top = g.deckDraw[g.deckDraw.length - 1]; cnt[top % B]++; decks.add(g.deckDraw.join(',')); }
    if (decks.size < S - 2) viol('ST-SEMILLA', `${S} semillas consecutivas producen solo ${decks.size} mazos barajados distintos`);
    const per = new Array(B).fill(0); for (let i = 0; i < nD; i++) per[i % B]++; const x = chi(cnt, per.map(v => S * v / nD)); cov('st_seed_top', S); if (x > crit(B - 1)) viol('ST-SEMILLA', `primera carta del mazo con semillas 1..${S}: χ²=${x.toFixed(1)} (crítico ${crit(B - 1).toFixed(1)}), cubos ${cnt.join('/')}`); }
  // ---------- ST-MAZO ----------
  { const w = world(11, ARQ, DUR, A0, front0(3)); const s = clone(w.s); const n = D.deck.length; s.deckDraw = []; s.rng = 987654321; const CY = 6000; const mat = new Array(n * n).fill(0); let adj = 0, pairs = 0;
    for (let cy = 0; cy < CY; cy++) { s.deckDraw = []; s.deckDiscard = D.deck.map((c, i) => i); /* orden canónico: el sesgo de un barajado defectuoso solo se ve partiendo de un orden fijo */ const seq = []; for (let i = 0; i < n; i++) { const c = K.drawCard(D, s); if (c == null) { viol('ST-MAZO', 'el mazo se agota con cartas en el descarte'); return { V, COV }; } seq.push(c); }
      if (new Set(seq).size !== n || seq.some(c => !(c >= 0 && c < n))) { viol('ST-MAZO', `ciclo ${cy}: no es una permutación de las ${n} cartas (${new Set(seq).size} distintas)`); break; }
      if (s.deckDraw.length !== 0 || s.deckDiscard.length !== 0) { viol('ST-MAZO', 'tras robar todo el mazo quedan cartas en robo o descarte'); break; } cov('st_mazo_ciclos');
      seq.forEach((c, p) => { mat[c * n + p]++; }); for (let i = 0; i + 1 < n; i++) { pairs++; if (Math.abs(seq[i] - seq[i + 1]) === 1) adj++; } }
    const xm = chi(mat, mat.map(() => CY / n)); const dfm = (n - 1) * (n - 1); if (xm > crit(dfm)) viol('ST-MAZO', `reparto carta×posición tras barajar desde orden fijo: χ²=${xm.toFixed(0)} (crítico ${crit(dfm).toFixed(0)}, ${n} cartas, ${CY} barajados)`);
    const pa = 2 / n; const za = zbin(adj, pairs, pa); if (Math.abs(za) > ZMAX) viol('ST-MAZO', `cartas consecutivas adyacentes en índice: ${adj}/${pairs} (esperado ${(pairs * pa).toFixed(0)}), z=${za.toFixed(2)}`);
    const rs = s.flags.reshuffled || 0; if (rs < CY) viol('ST-MAZO', `se esperaban ${CY} barajados y hay ${rs}`); }

  // =====================================================================================================
  // LÍMITES CUBIERTOS (antes en FUERA34): sesgos pequeños, cuerpo a cuerpo, persecución/recuperación, habilidades de dado, generales, fuentes de azar
  // =====================================================================================================
  const meanVar = (dist) => { const mu = dist.reduce((a, [v, p]) => a + v * p, 0); return [mu, dist.reduce((a, [v, p]) => a + (v - mu) ** 2 * p, 0)]; };
  const zsum = (sum, n, dist) => { const [mu, va] = meanVar(dist); const sd = Math.sqrt(n * va); return sd ? (sum - n * mu) / sd : (sum === n * mu ? 0 : 1e9); };
  const okf = (r, A, Dd) => r === 6 || (r !== 1 && r + A > Dd);
  // distribución de UN dado de impacto: Profesionales repite los 1 (una sola vez; un 1 repetido sigue siendo 1)
  const dieDist = (A, Dd, prof) => { const f = [1, 2, 3, 4, 5, 6].map(r => okf(r, A, Dd) ? 1 : 0); const p = f.reduce((a, b) => a + b, 0) / 6; const pp = prof ? p + (1 / 6) * p : p; return [[1, pp], [0, 1 - pp]]; };
  // distribución de UN dado de herida con 6 doble (mortal en cuerpo a cuerpo, precisión a distancia): 0, 1 ó 2 heridas
  const woundDist = (A, Dd, prof, dbl) => { const q = (r) => okf(r, A, Dd); const faces = (prof ? [[1, 1 / 6 / 6], ...[2, 3, 4, 5, 6].map(r => [r, 1 / 6 + 1 / 36])] : [1, 2, 3, 4, 5, 6].map(r => [r, 1 / 6])).map(([r, p]) => [r, p]);
    // con Profesionales: un 1 se vuelve a tirar (la nueva tirada tampoco se repite): cara 1 = 1/36; cara c≠1 = 1/6 + 1/36
    let p1 = 0, p2 = 0; for (const [r, p] of faces) { if (!q(r)) continue; if (dbl && r === 6) p2 += p; else p1 += p; } return [[2, p2], [1, p1], [0, 1 - p1 - p2]]; };
  // ---- 1. SESGOS PEQUEÑOS: millones de dados del propio generador (d6/rnd), no solo los del disparo ----
  { const { d6, rnd } = Core; const N = 3000000; const st = { rng: 20260101 }; const c = new Array(6).fill(0), pc = new Array(36).fill(0); let prev = 0, lastR = 0; const lagN = 8, lags = new Array(lagN + 1).fill(0), hist = [], buf = new Array(lagN + 1).fill(0); let s1 = 0, s2 = 0; const b256 = new Array(256).fill(0); const runs = new Array(8).fill(0); let run = 1;
    const x = new Float64Array(N); for (let i = 0; i < N; i++) { const r = d6(st); c[r - 1]++; x[i] = r; s1 += r; s2 += r * r; if (i) { if (i % 2) pc[(prev - 1) * 6 + r - 1]++; if (r === prev) run++; else { runs[Math.min(7, run)]++; run = 1; } } prev = r; }
    const xu = chi(c, c.map(() => N / 6)); cov('st_d6_directo', N); if (xu > crit(5)) viol('ST-SESGO', `d6 directo: χ²=${xu.toFixed(1)} en ${N} tiradas (${c.join('/')})`);
    const xp = chi(pc, pc.map(() => N / 2 / 36)); if (xp > crit(35)) viol('ST-SESGO', `pares consecutivos de d6 directo: χ²=${xp.toFixed(1)} (crítico ${crit(35).toFixed(1)})`);
    const mean = s1 / N, vr = s2 / N - mean * mean; if (Math.abs(mean - 3.5) > 4 * Math.sqrt(35 / 12 / N) || Math.abs(vr - 35 / 12) > 0.01) viol('ST-SESGO', `media ${mean.toFixed(4)} y varianza ${vr.toFixed(4)} del d6 (3.5 y 2.9167)`);
    for (let k = 1; k <= lagN; k++) { let cs = 0; for (let i = k; i < N; i++) cs += (x[i] - mean) * (x[i - k] - mean); const r = cs / ((N - k) * vr); cov('st_lag'); if (Math.abs(r) * Math.sqrt(N) > 4) viol('ST-SESGO', `autocorrelación de retardo ${k} = ${r.toFixed(5)} (|z|=${(Math.abs(r) * Math.sqrt(N)).toFixed(1)})`); }
    // rachas de igual cara: P(longitud ≥ k) = (1/6)^(k-1)
    { let tot = 0; for (let k = 1; k < 8; k++) tot += runs[k]; for (let k = 1; k < 6; k++) { const ge = runs.slice(k).reduce((a, b) => a + b, 0); const pe = Math.pow(1 / 6, k - 1); const zz = zbin(ge, tot, pe); if (Math.abs(zz) > 4) viol('ST-SESGO', `rachas de ${k}+ caras iguales: ${ge}/${tot} (esperado ${(pe * 100).toFixed(2)} %), z=${zz.toFixed(1)}`); } }
    // flotante de rnd: 256 cubos del byte alto y 16 cubos por bit bajo
    const st2 = { rng: 777 }; const M2 = 2000000; for (let i = 0; i < M2; i++) b256[Math.floor(rnd(st2) * 256)]++; const xb = chi(b256, b256.map(() => M2 / 256)); if (xb > crit(255)) viol('ST-SESGO', `rnd(): χ²=${xb.toFixed(0)} en 256 cubos (crítico ${crit(255).toFixed(0)})`);
    const lowb = new Array(16).fill(0); const st3 = { rng: 4242 }; for (let i = 0; i < M2; i++) lowb[Math.floor(rnd(st3) * 65536) & 15]++; const xl = chi(lowb, lowb.map(() => M2 / 16)); if (xl > crit(15)) viol('ST-SESGO', `bits bajos de rnd(): χ²=${xl.toFixed(1)}`);
    // semillas consecutivas (0..S-1): primer d6 y pares (primer, segundo) uniformes
    const S = 400000, f1 = new Array(6).fill(0), f2 = new Array(36).fill(0); for (let sd = 0; sd < S; sd++) { const q = { rng: sd }; const a = d6(q), b = d6(q); f1[a - 1]++; f2[(a - 1) * 6 + b - 1]++; } cov('st_seeds_directo', S);
    if (chi(f1, f1.map(() => S / 6)) > crit(5)) viol('ST-SESGO', `primer d6 con semillas consecutivas 0..${S - 1}: ${f1.join('/')}`); if (chi(f2, f2.map(() => S / 36)) > crit(35)) viol('ST-SESGO', `pares (1º,2º) con semillas consecutivas: χ²=${chi(f2, f2.map(() => S / 36)).toFixed(1)}`);
    // semillas con paso grande (oráculos: seed*7919+13) y cualquier bit alto
    const f3 = new Array(6).fill(0); for (let sd = 0; sd < S; sd++) f3[d6({ rng: (sd * 7919 + 13) >>> 0 }) - 1]++; if (chi(f3, f3.map(() => S / 6)) > crit(5)) viol('ST-SESGO', 'primer d6 con semillas de paso 7919 no uniforme'); }

  { const { d6, rnd } = Core; const q = { rng: 12345 }; const before = q.rng; rnd(q); const step = (q.rng - before) >>> 0; cov('st_periodo'); if ((step & 1) === 0) viol('ST-SESGO', `el incremento del generador (${step.toString(16)}) es par: el periodo no es 2^32`);
    const z = { rng: 99 }; const T3 = new Array(216).fill(0), NT = 1200000; for (let i = 0; i < NT; i++) T3[(d6(z) - 1) * 36 + (d6(z) - 1) * 6 + d6(z) - 1]++; const x3 = chi(T3, T3.map(() => NT / 216)); cov('st_triples', NT); if (x3 > crit(215)) viol('ST-SESGO', `ternas consecutivas de d6: χ²=${x3.toFixed(0)} (crítico ${crit(215).toFixed(0)})`);
    // huecos entre apariciones de un 6: geométrica(1/6)
    const g = { rng: 31415 }; const gap = new Array(12).fill(0); let last = -1, NG = 0; for (let i = 0; i < 3000000; i++) { if (d6(g) === 6) { if (last >= 0) { gap[Math.min(11, i - last - 1)]++; NG++; } last = i; } } const eg = gap.map((_, k) => k < 11 ? NG * (5 / 6) ** k / 6 : NG * (5 / 6) ** 11); const xg = chi(gap, eg); cov('st_huecos', NG); if (xg > crit(11)) viol('ST-SESGO', `huecos entre sextos: χ²=${xg.toFixed(1)} (crítico ${crit(11).toFixed(1)})`);
    // generador independiente de la partida: tras N tiradas el estado no se repite (sin ciclo corto en 4M pasos)
    const seen = new Set(); const y = { rng: 2718 }; for (let i = 0; i < 4000000; i++) { rnd(y); if (seen.has(y.rng)) { viol('ST-SESGO', `ciclo corto: estado repetido tras ${i} pasos`); break; } if (i % 4 === 0) seen.add(y.rng); } }
  // ---- 2. CUERPO A CUERPO: dados de impacto/herida y moral, con Profesionales y Mortal ----
  {   const card = (id) => D.units[id]; const UD = 1.27;
  const X = 'mercenarios-infantes-iberos', Y = 'persas-arqueros-con-escudos', F = 'germanos-lanceros-germanos', P = 'romanos-equites', CAT = 'mercenarios-catafractos-partos', LEG = 'romanos-legionarios';
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: false, moved: 0, mode: null, forced: false, shot: false, fought: false, noCharge: false, noShoot: false, charged: false, hidden: false, ram: false, placed: true, mvLeft: 0, coveredBy: null, vet: 0 };
  const Z = { front: 0, back: 0, left: 0, right: 0 }; const sum = (t) => Object.values(t).reduce((a, b) => a + b, 0);
  const sidePen = (t) => (t.left > 0 ? 1 : 0) + (t.right > 0 ? 1 : 0) + (t.back > 0 ? 2 : 0);
  // sc: {a:{card,...flags}, b:{...}, tb: lados de B tocados por A, ta: lados de A tocados por B, third: bool (otro enemigo ataca a B), fresh, init:'a'|'b'}
  const world = (seed, sc) => { const s = mk(seed); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner); const c = sc.third ? us.find(x => x !== a && x !== b && x.owner === a.owner) : null; const keep = new Set([a.id, b.id, c?.id]);
    for (const q of s.units) if (!keep.has(q.id)) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
    Object.assign(a, base, { owner: 0, x: 7, y: 10, a: -Math.PI / 2 }, sc.a); Object.assign(b, base, { owner: 1, x: 7, y: 10 - UD, a: Math.PI / 2 }, sc.b); if (c) Object.assign(c, base, { card: LEG, owner: 0, x: 4.5, y: 10 - UD, a: -Math.PI / 2 }, sc.c || {});
    s.phase = 'combat'; s.active = 0; s.terrain = []; s.links = []; s.pending = null; s.turn = 3;
    const init = sc.init === 'b' ? b : a; M.addLink(s, a.id, b.id, { ...Z, ...sc.tb }, { ...Z, ...sc.ta }, { init: init.id, fresh: !!sc.fresh });
    if (c) M.addLink(s, c.id, b.id, { ...Z, front: 2 }, { ...Z, front: 2 }, { init: c.id, fresh: false }); return { s, a, b, c }; };
  const clone = (s) => JSON.parse(JSON.stringify(s)); const byId = (s, id) => s.units.find(x => x.id === id);
  const fightAll = (s, seed) => { s.rng = seed * 7919 + 29; const n = s.log.length; engine.apply(D, s, { t: 'fight', i: 0 }); let q = 0; while (s.pending && s.pending.kind === 'event' && q++ < 8) engine.apply(D, s, { t: 'event', card: null }); return s.log.slice(n); };
    const PL = [['plano contra plano', F, X], ['Profesionales contra plano', LEG, X], ['Mortal+Profesionales contra plano', 'romanos-evocati', X], ['plano contra Mortal+Profesionales', X, 'romanos-evocati'], ['Mortal sin Profesionales', 'mercenarios-longobardos', F], ['Precisión no duplica en cuerpo a cuerpo', 'partos-arqueros-de-elite', X], ['ataque a unidad en huida (−2/−2)', F, X, { st: 'flee', wounds: 1 }, -2]];
    const morM = {}; for (const [nom, ca, cb, bst, dmod] of PL) { const A = card(ca), B = card(cb); const profA = A.abilities.includes('profesionales'), mortA = A.abilities.includes('mortal'), profB = B.abilities.includes('profesionales'), mortB = B.abilities.includes('mortal');
      let hs = { A: 0, B: 0 }, nd = { A: 0, B: 0 }, ws = { A: 0, B: 0 }, nw = { A: 0, B: 0 }; let stream = 987; const sc = { a: { card: ca }, b: { card: cb, ...(bst || {}) }, tb: { ...Z, front: 3 }, ta: { ...Z, front: 3 }, fresh: false };
      for (let k = 0; k < 1200; k++) { const { s } = world(100 + (k % 7), sc); s.rng = stream; const n0 = s.log.length; engine.apply(D, s, { t: 'fight', i: 0 }); let q = 0; while (s.pending && s.pending.kind === 'event' && q++ < 8) engine.apply(D, s, { t: 'event', card: null }); stream = s.rng; const lg = s.log.slice(n0); const ml = lg.find(x => x.kind === 'melee' && x.ra && x.rb); if (!ml) continue; cov('st_melee');
        const tally = (w, det) => { nd[w] += det.hitRolls.length; hs[w] += det.hits; nw[w] += det.woundRolls.length; ws[w] += det.wounds; }; tally('A', ml.ra); tally('B', ml.rb);
        for (const e of lg) if (e.kind === 'moral' && e.m !== undefined) { const m = Math.max(0, Math.min(6, e.m)); (morM[m] = morM[m] || { n: 0, p: 0 }).n++; if (e.pass) morM[m].p++; } }
      if (nd.A < 1000) { viol('ST-MELEE', `${nom}: muestra insuficiente (${nd.A} dados)`); continue; }
      for (const [w, U, O, pf, mt] of (bst ? [['A', A, B, profA, mortA]] : [['A', A, B, profA, mortA], ['B', B, A, profB, mortB]])) { const dm2 = (w === 'A' && dmod) ? dmod : 0; const hd = dieDist(U.att[0], Math.max(1, O.def[0] + dm2), pf); const zh = zsum(hs[w], nd[w], hd); if (Math.abs(zh) > 3.9) viol('ST-MELEE', `${nom}, lado ${w}: ${hs[w]} impactos en ${nd[w]} dados (esperado ${(nd[w] * hd[0][1]).toFixed(0)}), z=${zh.toFixed(2)}`);
        const wd = woundDist(U.att[1], Math.max(1, O.def[1] + dm2), pf, mt); const zw = zsum(ws[w], nw[w], wd); cov('st_melee_dados', nd[w] + nw[w]); if (Math.abs(zw) > 3.9) viol('ST-MELEE', `${nom}, lado ${w}: ${ws[w]} heridas en ${nw[w]} dados de herida (esperado ${(nw[w] * meanVar(wd)[0]).toFixed(0)}), z=${zw.toFixed(2)}`); } }
    for (const m of Object.keys(morM)) { const { n, p } = morM[m]; const pe = +m <= 1 ? 1 / 6 : Math.min(1, +m / 6); cov('st_moral_melee', n); if (n < 60) continue; const z = zbin(p, n, pe); if (pe === 1 ? p !== n : Math.abs(z) > 3.9) viol('ST-MELEE', `moral en combate ${m}: ${p}/${n} (esperado ${(pe * 100).toFixed(1)} %), z=${z.toFixed(2)}`); } }
  // ---- 3. DISPARO con Profesionales y Precisión (6 doble en la herida) ----
  { const PR = [['Precisión+Profesionales (arqueros de élite)', 'partos-arqueros-de-elite', DUR], ['Profesionales sin precisión (arqueros nobles a caballo)', 'partos-arqueros-nobles-a-caballo', PAS], ['Precisión+Profesionales (cohors syrorum)', 'auxiliares-romanos-cohors-syrorum-sagittariorum', DUR]];
    for (const [nom, ca, ct] of PR) { const A = card(ca), B = card(ct); const at = A.rng[0], prof = A.abilities.includes('profesionales'), prec = A.abilities.includes('precision'); let dice = 0, hits = 0, wd = 0, wn = 0, stream = 55; const w0 = world(11, ca, ct, A0, front0(3));
      for (let k = 0; k < 1500; k++) { const c = clone(w0.s); c.rng = stream; const n0 = c.log.length; engine.apply(D, c, { t: 'shoot', u: w0.a.id, target: w0.t.id }); let g = 0; while (c.pending && c.pending.kind === 'event' && g++ < 8) engine.apply(D, c, { t: 'event', card: null }); stream = c.rng; const L = c.log.slice(n0).find(x => x.kind === 'shoot'); if (!L) continue; cov('st_disparo_hab'); dice += L.rolls.length; hits += L.hits; wn += L.wr.length; wd += L.wounds; }
      const zh = zsum(hits, dice, dieDist(at, B.def[0], prof)); if (Math.abs(zh) > 3.9) viol('ST-HABILIDAD', `${nom}: ${hits} impactos en ${dice} dados, z=${zh.toFixed(2)}`);
      const zw = zsum(wd, wn, woundDist(at, B.def[1], prof, prec)); if (Math.abs(zw) > 3.9) viol('ST-HABILIDAD', `${nom}: ${wd} heridas en ${wn} dados de herida, z=${zw.toFixed(2)}`); } }
  // ---- 4. RECUPERACIÓN EN HUIDA (persecución / fase de huida): K.recoverFlee ----
  { const w = world(11, ARQ, PAS, A0, front0(3)); const t0 = w.s.units.find(x => x.id === w.t.id); const res = []; let stream = 31337;
    for (let wv = 0; wv <= 5; wv++) { let n = 0, p = 0; for (let k = 0; k < 4000; k++) { const c = clone(w.s); c.rng = stream; const u = c.units.find(x => x.id === t0.id); u.st = 'flee'; u.wounds = wv; u.fleeing = true; const n0 = c.log.length; K.recoverFlee(D, c, u); stream = c.rng; const e = c.log.slice(n0).find(x => x.kind === 'moral' && x.u === u.id); if (!e) { viol('ST-RECUPERA', 'recoverFlee no registra el chequeo'); return { V, COV }; } n++; if (e.pass) p++; cov('st_recupera'); } res.push([wv, p / n, n]); }
    // la frecuencia debe ser múltiplo de 1/6 (moral entera), no creciente con las heridas, y exacta dentro de 4σ
    let prevP = 2; for (const [wv, fr, n] of res) { const mx = card(PAS).moral - wv - 1; /* libro (resumen p.52): −1 por herida y −1 por estar rota/en huida */ const pe = mx <= 1 ? 1 / 6 : Math.min(1, mx / 6); const z = zbin(Math.round(fr * n), n, pe); if (Math.abs(z) > 4) viol('ST-RECUPERA', `heridas ${wv}: se recupera ${(fr * 100).toFixed(1)} % (el libro da moral ${mx}: ${(pe * 100).toFixed(1)} %), z=${z.toFixed(1)}`); if (fr > prevP + 0.02) viol('ST-RECUPERA', `heridas ${wv}: la probabilidad de recuperarse sube con más heridas (${(fr * 100).toFixed(1)} % tras ${(prevP * 100).toFixed(1)} %)`); prevP = fr; }
    // consistencia con el chequeo de moral normal: misma frecuencia que moralCheck con el mismo estado
    { const c = clone(w.s); const u = c.units.find(x => x.id === t0.id); u.st = 'flee'; u.wounds = 2; const m = Core.moralValue(D, c, u, {}); let okc = 0, N = 6000; c.rng = 4141; for (let i = 0; i < N; i++) { if (Core.moralCheck(D, c, u, {}).pass) okc++; } const pe = m <= 1 ? 1 / 6 : Math.min(1, m / 6); if (Math.abs(zbin(okc, N, pe)) > 4) viol('ST-RECUPERA', `moralCheck con moral ${m}: ${okc}/${N}`); } }
  // ---- 5. GENERALES: repetir la moral una vez por turno (Aníbal) / ignorar el primer fallo (Filipo V): probabilidades exactas ----
  { const gs = Object.values(D.gens).filter(g => g.fx === 'reroll_moral_per_turn' || g.fx === 'ignore_first_moral_fail'); cov('st_generales_defs', gs.length);
    for (const g of gs) { const w = world(11, ARQ, PAS, A0, front0(3)); const c0 = w.s; const gu = c0.units.find(x => x.gen && x.owner === 1); if (!gu) { viol('ST-GENERAL', `${g.id}: no hay unidad de general para probar`); continue; }
      for (let wv = 0; wv <= 5; wv++) { Object.assign(gu, { gcard: g.id, st: 'ok', gstat: 'ok', wounds: wv, x: 7, y: 3 }); const m = Core.moralValue(D, c0, gu, {}); const p = m <= 1 ? 1 / 6 : Math.min(1, m / 6); if (p >= 1) continue; if (!Core.genActive(c0, gu) || Core.genOf(D, c0, gu)?.fx !== g.fx) { viol('ST-GENERAL', `${g.id}: el general no queda activo con su habilidad en el escenario`); break; }
        let n = 0, ok1 = 0, ok2 = 0, stream = 909 + wv; for (let k = 0; k < 9000; k++) { const c = clone(c0); c.rng = stream; const u = c.units.find(x => x.id === gu.id); const r1 = Core.moralCheck(D, c, u, {}); const r2 = Core.moralCheck(D, c, u, {}); stream = c.rng; n++; if (r1.pass) ok1++; if (r2.pass) ok2++; cov('st_general_moral'); }
        const pe1 = g.fx === 'reroll_moral_per_turn' ? 1 - (1 - p) * (1 - p) : 1; // 1ª comprobación del turno: repetición del fallo (1-(1-p)²) / el primer fallo se ignora (siempre supera)
        const pe2 = p * pe1 + (1 - p) * p; /* 2ª del mismo turno: si la 1ª superó sin gastar la habilidad aún queda (pe1); si falló, se gastó (p) */ const z1 = zbin(ok1, n, pe1), z2 = zbin(ok2, n, pe2); if (pe1 === 1 ? ok1 !== n : Math.abs(z1) > 4) viol('ST-GENERAL', `${g.id} (${g.fx}), moral ${m}: 1ª comprobación ${ok1}/${n} (esperado ${(pe1 * 100).toFixed(1)} %)`);
        
        if (pe2 < 1 && Math.abs(z2) > 4) viol('ST-GENERAL', `${g.id}, moral ${m}: 2ª comprobación del turno ${ok2}/${n} (esperado ${(pe2 * 100).toFixed(1)} %)`); cov('st_gen_valores'); } } }
  // ---- 6. FUENTES DE AZAR: todo el azar del motor sale de la misma función y está sembrado ----
  { const fsrc = ['core', 'combat', 'turn', 'moves', 'fort', 'engine', 'ai', 'terrain', 'geom', 'scen', 'camp'].map(n => { try { return [n, fs.readFileSync(path.join(root, 'js', n + '.js'), 'utf8')]; } catch (e) { return null; } }).filter(Boolean);
    for (const [n, t] of fsrc) { const code = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); if (/Math\.random|crypto\.getRandomValues|performance\.now\(\)\s*[*%]|Date\.now\(\)\s*[*%]/.test(code) && !(n === 'core' && /seed \?\? Date\.now\(\)/.test(code))) viol('ST-FUENTES', `js/${n}.js usa una fuente de azar fuera del generador sembrado (Math.random / crypto / reloj)`); cov('st_fuentes'); }
    const core = fs.readFileSync(path.join(root, 'js/core.js'), 'utf8'); const dice = (core.match(/Math\.random/g) || []).length; if (dice) viol('ST-FUENTES', 'core.js usa Math.random'); }
  return { V, COV };
}
