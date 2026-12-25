// Oráculo 34: ESTADÍSTICO (independiente del motor). Los oráculos 1-33 leen las tiradas del registro y las comparan con el libro; aquí se verifica que el AZAR en sí es correcto:
// ST-D6 (uniformidad e independencia de los dados en una corriente continua de partida), ST-IMPACTO (frecuencia de impactos por dado = teoría del libro, incl. 6 siempre / 1 nunca),
// ST-HERIDA (frecuencia de heridas por impacto), ST-MORAL (probabilidad de superar el chequeo = max(1/6, m/6) agrupada por valor de moral), ST-SEMILLA (determinismo, semillas distintas ⇒ partidas distintas, barajado inicial uniforme),
// ST-MAZO (cada ciclo del mazo de eventos es una permutación completa y la posición de cada carta es uniforme).
export const FUERA34 = [
  'Los contrastes usan umbrales de significación de ~1/2000 por prueba con semillas fijas: son deterministas y no detectan sesgos menores que ~3-4 desviaciones con las muestras usadas (miles de dados); un sesgo de pocos puntos porcentuales exigiría millones de tiradas',
  'Solo se mide la ley del disparo y del chequeo de moral con tiradas simples; el combate cuerpo a cuerpo, la persecución y los eventos comparten la misma función de dado (d6) y su lógica de resultados la cubren los oráculos 24, 25 y 7',
  'No se prueba la calidad criptográfica del generador ni ciclos largos: solo uniformidad por dado, independencia entre dados consecutivos (pares) y entre semillas consecutivas',
  'Modificadores de eventos, generales y habilidades (repetir 1, 6 doble): sus estadísticas dependen de cada carta y las verifican los oráculos 7, 8 y 31',
  'Las repeticiones de dado (Profesionales, generales) no se mezclan con la muestra: los escenarios usan unidades y generales sin repetición',
];
import fs from 'fs'; import path from 'path';
export function runOracle34(root, { makeData, engine, T, K, G }) {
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
  return { V, COV };
}
