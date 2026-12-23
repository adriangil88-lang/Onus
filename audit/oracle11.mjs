// Oráculo 11: MODO SOLITARIO (docs/solo/text.json) y CONDICIONES DE VICTORIA (libro de reglas, pág. 10) frente al motor.
// IDs: P1-CLASE (los 4 mazos del libro solitario: a distancia / montadas / ligera / pesada; ejemplo del libro con unidades reales), P2-CONTEO (1d6 por tipo: nº del jugador −1 / igual / +1),
// P3-DADO (frecuencias del 1d6: A=1/6 menos, F=1/6 más, B-E=4/6 igual), P4-RELLENO (se roba de uno en uno hasta igualar o superar y se PARA; sin recortar), P5-ASEDIO (Balistas, Onagros y Scorpiones fuera),
// P6-FACCION, P7-OBJETIVO (la interfaz pasa el valor del ejército del jugador incluido su General), V1-MUERTE-GENERAL (solo termina la partida con la opción «Muerte del General» o si lo pide la ficha; con
// bajas o aniquilación la partida sigue), V2-BAJAS-GEN (en la opción «Muerte del General» no hay chequeo de liderazgo por bajas), V3-AZAR (1d6: A|B bajas, C|D aniquilación, E|F muerte del General),
// V4-FICHAS (campañas: genDeath por bando = lo que dice cada ficha del libro de campañas).
import fs from 'fs'; import path from 'path';
export const FUERA11 = [
  'El Modo Solitario del libro también define despliegue por secciones (mínimos por 500 puntos, tablas 1d6 de sección, profundidad y longitud de línea, colocación del General), ACTITUD (Liderazgo ± modificadores), prioridades de activación/movimiento/disparo, 3 cartas de acción por turno y eventos de la IA: NO están implementados porque la IA del juego se rige por autoaprendizaje (decisión de diseño del usuario); solo el ejército IA y la tirada de victoria siguen el libro',
  'El icono que el libro excluye de «Ataque a distancia» se perdió en el OCR («las unidades con [icono]»); se interpreta como jabalinas (el ejemplo del libro lo confirma: las Cohors Brittonum, con jabalinas y B≥A, cuentan como infantería ligera)',
  '«Valor de B igual o superior a su valor de A» se compara por suma (impactar + herir) como en el criterio de ligera; por primer valor cambiaría la clase de 3 unidades dudosas (Contarios Sármatas, Dromedarios, Arqueros en camello)',
  'Mercenarios en el ejército IA: el libro lo deja a elección («si queremos»); se mezclan al azar por unidad; no se verifica',
  'V4 transcribe a mano las condiciones de «Muerte del General» de las fichas de Hispania y de las notas de Macedonia; «Muerte o huida de Darío» (Issos, Gaugamela): la huida no está implementada, solo la muerte',
  'Fichas de campaña sin texto legible (Betis Superior, Guadalquivir, Cannas, Zama, Medas, Griegas, Macedónicas, Gladiadores) no llevan genDeath',
];
const SIEGE = /balista|onagro|scorpion/i;
export function runOracle11(root, { makeData, engine, K, AI, T }) {
  const V = {}; const COV = { p: 0, v: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const uni = Object.fromEntries(raw.units.map(u => [u.id, u]));
  const sum = (a) => a[0] + a[1];
  const esMont = (u) => D.units[u.id].mounted || D.units[u.id].ele;
  // clasificación propia desde el texto del libro solitario
  const clase = (u) => { if (u.rng[0] > 0 && !u.abilities.includes('jabalinas') && sum(u.rng) >= sum(u.att)) return 'dist'; if (esMont(u)) return 'mont'; if (u.cost < 100 && sum(u.att) < 7) return 'lig'; return 'pes'; };
  for (const u of raw.units) { COV.p++; const got = engine.Core.soloKind(D, u.id); if (got !== clase(u)) viol('P1-CLASE', `${u.id}: motor ${got} ≠ libro ${clase(u)}`); }
  // ejemplo del libro (pág. 5-6): ejército romano del jugador y celta de la IA
  const ej = { 'romanos-guardia-pretoriana': 'pes', 'romanos-legionarios': 'pes', 'auxiliares-romanos-cohors-cantabrorum': 'pes', 'auxiliares-romanos-cohors-brittonum': 'lig', 'romanos-carroballistae': 'dist', 'romanos-caballeria-pretoriana': 'mont', 'romanos-contarii': 'mont',
    'celtas-guerreros-pictos': 'pes', 'celtas-lanceros-celtas': 'lig', 'celtas-campesinos-en-armas': 'lig', 'celtas-honderos-celtas': 'dist', 'celtas-jinetes-britanos': 'mont' };
  for (const [id, k] of Object.entries(ej)) { if (!uni[id]) { viol('P1-CLASE', `ejemplo del libro: ${id} no existe`); continue; } if (engine.Core.soloKind(D, id) !== k) viol('P1-CLASE', `ejemplo del libro: ${id} debe ser ${k} y el motor da ${engine.Core.soloKind(D, id)}`); }
  // Ejército del jugador del ejemplo: 5 pesadas, 2 ligeras, 1 a distancia, 2 montadas
  const jugador = ['romanos-guardia-pretoriana', 'romanos-guardia-pretoriana', 'romanos-legionarios', 'romanos-legionarios', 'auxiliares-romanos-cohors-cantabrorum', 'auxiliares-romanos-cohors-brittonum', 'auxiliares-romanos-cohors-brittonum', 'romanos-carroballistae', 'romanos-caballeria-pretoriana', 'romanos-contarii'];
  const cnt = { pes: 5, lig: 2, dist: 1, mont: 2 };
  // P2/P3: sin relleno (puntos 0) el ejército IA son solo las cartas por tipo
  const N = 1200; const freq = { dist: [0, 0, 0], lig: [0, 0, 0], pes: [0, 0, 0], mont: [0, 0, 0] };
  for (let seed = 1; seed <= N; seed++) {
    const ids = engine.soloArmy(D, { rng: seed * 7919 }, 'Celtas', jugador, 0); COV.p++;
    const c = { dist: 0, lig: 0, pes: 0, mont: 0 }; for (const id of ids) c[clase(uni[id])]++;
    for (const k of Object.keys(c)) { const d = c[k] - cnt[k]; if (d < -1 || d > 1) viol('P2-CONTEO', `tipo ${k}: ${c[k]} cartas con ${cnt[k]} del jugador (permitido ±1)`); else freq[k][d + 1]++; }
  }
  for (const k of Object.keys(freq)) { const [m, e, p] = freq[k]; const t = m + e + p; // el mazo puede no tener cartas suficientes (+1), se comprueba solo el −1 y el «igual»
    if (Math.abs(m / t - 1 / 6) > 0.04) viol('P3-DADO', `tipo ${k}: «−1» sale ${(100 * m / t).toFixed(1)} % (esperado 16,7 %)`);
    if (k !== 'mont' && Math.abs(p / t - 1 / 6) > 0.04 && (cnt[k] < 5)) viol('P3-DADO', `tipo ${k}: «+1» sale ${(100 * p / t).toFixed(1)} % (esperado 16,7 %)`);
    if (e / t < 0.55) viol('P3-DADO', `tipo ${k}: «igual» solo ${(100 * e / t).toFixed(1)} % (esperado 66,7 %)`); }
  // P4: relleno hasta igualar o superar, sin recortar
  for (let seed = 1; seed <= 200; seed++) {
    const pts = [1525, 1525, 1525, 1525, 120, 240, 90][seed % 7]; const ids = engine.soloArmy(D, { rng: seed * 104729 }, 'Celtas', jugador, pts); COV.p++;
    const tot = ids.reduce((a, id) => a + uni[id].cost, 0); if (tot < pts) viol('P4-RELLENO', `semilla ${seed}: ${tot} < ${pts} (hay cartas suficientes para llegar)`);
    const last = uni[ids[ids.length - 1]].cost; const base = engine.soloArmy(D, { rng: seed * 104729 }, 'Celtas', jugador, 0).reduce((a, id) => a + uni[id].cost, 0);
    if (base < pts && tot - last >= pts) viol('P4-RELLENO', `semilla ${seed}: sigue robando cuando ya se había igualado (${tot - last} ≥ ${pts})`);
    if (base < pts && tot > pts + 400) viol('P4-RELLENO', `semilla ${seed}: se pasa de ${pts} en ${tot - pts} (más que la carta más cara)`);
    for (const id of ids) { if (SIEGE.test(uni[id].name)) viol('P5-ASEDIO', `${id} en el ejército IA`); if (uni[id].faction !== 'Celtas' && uni[id].faction !== 'Mercenarios') viol('P6-FACCION', `${id} (${uni[id].faction}) en el ejército IA celta`); }
  }
  // el ejemplo del libro: el IA recibe 1560 con objetivo 1525 (alcanzar o superar, sin recortar): comprobamos que nunca recorta por debajo del objetivo ni elimina la última carta
  { let overs = 0; for (let seed = 1; seed <= 300; seed++) { const ids = engine.soloArmy(D, { rng: seed * 31 }, 'Celtas', jugador, 1525); const tot = ids.reduce((a, id) => a + uni[id].cost, 0); if (tot > 1525) overs++; } if (!overs) viol('P4-RELLENO', 'nunca supera el objetivo: parece que recorta (el libro permite superarlo)'); }
  // P7: la interfaz pasa el valor del ejército del jugador incluido el General
  { const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8'); const m = ui.match(/E\.soloArmy\(.{0,220}/); COV.p++; if (!m) viol('P7-OBJETIVO', 'ui.js no llama a soloArmy'); else if (!/setupValue\(S\.players\[0\]\)\.val\)/.test(m[0])) viol('P7-OBJETIVO', `ui.js pasa «${m[0]}» como objetivo: el libro dice «el total de puntos establecido (incluyendo al General del jugador)»`); }
  // ---- V: condiciones de victoria ----
  const mk = (victory, genDeath) => { const tmp = { rng: 5 }; const pl = [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, tmp, 'Romanos', 1000, 'traianus') }, { faction: 'Dacios', gen: 'decebalus', units: engine.autoArmy(D, tmp, 'Dacios', 1000, 'decebalus') }];
    const s = engine.newGame(D, { points: 1000, seed: 5, players: pl, teams: [0, 1], victory, genDeath, opts: { noRandom: true } }); let g = 0; while (s.phase === 'deploy' && g++ < 40) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn });
    g = 0; while (s.phase === 'general' && g++ < 10) { const o = s.genTurn; const u = s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const mata = (s, o) => { const g = s.units.find(x => x.owner === o && x.gen && x.st !== 'dead'); if (!g) throw new Error('sin general'); K.kill(D, s, g, 'oráculo'); };
  for (const [victory, gd, owner, fin, desc] of [['bajas', undefined, 0, false, 'bajas'], ['aniq', undefined, 1, false, 'aniquilación'], ['gen', undefined, 0, true, 'muerte del General (0)'], ['gen', undefined, 1, true, 'muerte del General (1)'], ['bajas', true, 1, true, 'bajas + ficha (ambos)'], ['bajas', [true, false], 0, true, 'ficha solo bando 0 (muere el 0)'], ['bajas', [true, false], 1, false, 'ficha solo bando 0 (muere el 1)'], ['bajas', [false, true], 1, true, 'ficha solo bando 1 (muere el 1)']]) {
    try { const s = mk(victory, gd); mata(s, owner); COV.v++; const fue = !!s.over; if (fue !== fin) viol('V1-MUERTE-GENERAL', `${desc}: ${fue ? 'la partida termina' : 'la partida sigue'} (libro: ${fin ? 'termina' : 'sigue'})`); if (fin && s.over && s.over.winner !== 1 - owner && !(s.over.loser === owner)) viol('V1-MUERTE-GENERAL', `${desc}: ganador ${JSON.stringify(s.over).slice(0, 80)}`);
      if (!fin) { // sigue: el General muerto no puede seguir activo y el ejército sufre la baja de moral/chequeo automático; la partida debe poder continuar sin errores
        let n = 0; try { while (!s.over && n++ < 60) engine.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W)); } catch (e) { viol('V1-MUERTE-GENERAL', `${desc}: error al seguir jugando: ${e.message.slice(0, 80)}`); } } } catch (e) { viol('V1-MUERTE-GENERAL', `${desc}: ${e.message.slice(0, 100)}`); }
  }
  // V2: opción «Muerte del General»: sin chequeo de liderazgo por bajas aunque se supere el 50 %
  { const s = mk('gen'); const o = 0; for (const u of s.units) if (u.owner === o && !u.gen) { u.st = 'dead'; } s.active = o; s.phase = 'activation'; s.pending = null; COV.v++; const before = s.log.length;
    try { T.beginTurn(D, s); } catch (e) { viol('V2-BAJAS-GEN', 'beginTurn: ' + e.message.slice(0, 80)); }
    const lead = s.log.slice(before).some(l => l.kind === 'lead'); if (lead || (s.over && /retira|Bajas/.test(s.over.why || ''))) viol('V2-BAJAS-GEN', 'con la opción «Muerte del General» se hizo el chequeo de liderazgo por bajas'); }
  { const s = mk('bajas'); const o = 0; for (const u of s.units) if (u.owner === o && !u.gen) { u.st = 'dead'; } s.active = o; s.phase = 'activation'; s.pending = null; COV.v++; const before = s.log.length;
    try { T.beginTurn(D, s); } catch (e) { viol('V2-BAJAS-GEN', 'beginTurn: ' + e.message.slice(0, 80)); }
    const lead = s.log.slice(before).some(l => l.kind === 'lead') || (s.over && /retira|Bajas|aniquil/i.test(s.over.why || '')); if (!lead) viol('V2-BAJAS-GEN', 'con la opción «bajas» y más del 50 % de bajas no hubo chequeo de liderazgo (control del oráculo)'); }
  // V3: tirada al azar
  for (let r = 1; r <= 6; r++) { COV.v++; const want = r <= 2 ? 'bajas' : r <= 4 ? 'aniq' : 'gen'; if (engine.Core.soloVictoria(r) !== want) viol('V3-AZAR', `1d6=${r}: ${engine.Core.soloVictoria(r)} ≠ ${want}`); }
  { const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8'); COV.v++; for (const need of ['data-v="gen"', 'data-v="azar"', 'data-v="aniq"', 'data-v="bajas"']) if (!ui.includes(need)) viol('V3-AZAR', `la configuración no ofrece ${need}`); }
  // V4: fichas de campaña (genDeath por bando de campaña: el bando cuyo General, al morir, hace perder)
  const FICHAS = { hispania: { sagunto: [true, false], cissa: [true, true], dertosa: [true, true], cartagena: [false, true], baecula: [false, true], ilipa: [true, true] }, macedonia: { erigon: [true, false], queronea: [true, false], granico: [true, false], issos: [true, true], gaugamela: [false, true] } };
  const CAMP = rd('data/campaigns.json');
  for (const [cid, bs] of Object.entries(FICHAS)) { const def = CAMP.find(c => c.id === cid); for (const [bid, want] of Object.entries(bs)) { COV.v++; const b = def.battles.find(x => x.id === bid); if (JSON.stringify(b.genDeath || null) !== JSON.stringify(want)) viol('V4-FICHAS', `${cid}/${bid}: genDeath ${JSON.stringify(b.genDeath)} ≠ ficha ${JSON.stringify(want)}`); } }
  for (const c of CAMP) for (const b of (c.battles || [])) if (typeof b === 'object' && b.genDeath && !(FICHAS[c.id] && FICHAS[c.id][b.id])) viol('V4-FICHAS', `${c.id}/${b.id}: genDeath sin ficha que lo respalde`);
  return { V, COV };
}
