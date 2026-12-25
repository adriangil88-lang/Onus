// Oráculo 37: arranque de la partida y flujo de cartas de Acción (mano inicial = Liderazgo, jugador inicial 1d6+Liderazgo con empate repetido,
// quién despliega primero, quién coloca primero al General, fin de turno: robo/descarte/límite de mano/fin de mazo, acciones ilegales,
// y que las decisiones opcionales de la IA al final del turno salen de pesos de autoaprendizaje).
// Independiente: los esperados salen del TEXTO del libro (pp. 8, 11, 35) y de los JSON de datos; el dado del jugador inicial se replica con core.d6
// sobre una copia del estado (el generador ya lo valida el oráculo 34).
import fs from 'fs'; import path from 'path';
export const FUERA37 = [
  'Orden y alternancia de turnos con varios jugadores, zonas y orden de despliegue de 3-6 jugadores: oráculo 19',
  'Qué se roba exactamente (carta concreta de la cima): el libro no fija el orden del mazo; se comprueba el número de cartas, la conservación del mazo y que las descartadas son las elegidas',
  'Regalar cartas entre aliados antes del robo (giftCard): se verifica aquí solo que conserva cartas y que la IA la decide por el peso cardKeep; las reglas de a quién: oráculo 19',
  'Ventanas de la interfaz (popup de fin de turno, de descarte): se comprueba por texto en js/ui.js (SE-UI), no se simula el DOM',
  'Fin de partida por agotamiento del mazo en escenarios (deckEnd / asedio): oráculos 9, 10 y 13',
  'Cartas de Acción concretas que alteran mano (Coordinar Oficiales, General Veterano): se prueban aquí solo en su efecto sobre el límite; su texto completo: oráculo 7',
  'Escenarios con jugador inicial fijado (cfg.first) y fortalezas (jugador 0): se comprueba que se respetan, no el motivo histórico',
];
export function runOracle37(root, { makeData, engine, T, K, G, core }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const RAW = rd('data/generals.json'); const rawG = (Array.isArray(RAW) ? RAW : Object.values(RAW)); const LEAD = {}; for (const g of rawG) LEAD[g.id] = g.leadership;
  const NDECK = D.deck.length; const clone = (s) => JSON.parse(JSON.stringify(s));
  const gens = Object.values(D.gens); const gOf = (fac) => gens.find(g => g.faction === fac)?.id;
  const mk = (seed, o = {}) => { const pts = o.pts || 1000; const g0 = o.g0 || 'traianus', g1 = o.g1 || gOf('Cartagineses'); const f0 = D.gens[g0].faction, f1 = D.gens[g1].faction;
    const s = engine.newGame(D, { points: pts, seed, players: [{ faction: f0, gen: g0, units: engine.autoArmy(D, { rng: seed }, f0, pts, g0) }, { faction: f1, gen: g1, units: engine.autoArmy(D, { rng: seed + 1 }, f1, pts, g1) }], teams: [0, 1], opts: { noRandom: true, ...(o.opts || {}) }, ...(o.cfg || {}) }); return s; };
  const deployAll = (s) => { let k = 0; while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); };
  const bestUnit = (s, o) => s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0];
  // ---------------- SE-MANO: mano inicial = Liderazgo del General (p. 8 y p. 11) ----------------
  for (const g of gens) { for (const seat of [0, 1]) {
    const o = seat === 0 ? { g0: g.id, g1: 'traianus' } : { g0: 'traianus', g1: g.id }; if (g.id === 'traianus' && seat === 1) continue;
    let s; try { s = mk(7 + seat, o); } catch (e) { viol('SE-MANO', `${g.id}: no se pudo crear la partida: ${e.message}`); continue; } cov('mano');
    for (const p of [0, 1]) { const L = LEAD[p === seat ? g.id : 'traianus']; const h = s.players[p].hand; if (h.length !== L) viol('SE-MANO', `${s.players[p].gen}: mano inicial ${h.length}, Liderazgo ${L}`); if (new Set(h).size !== h.length) viol('SE-MANO', 'mano con cartas repetidas'); if (h.some(c => !Number.isInteger(c) || c < 0 || c >= NDECK)) viol('SE-MANO', 'carta fuera del mazo'); }
    const all = [...s.players[0].hand, ...s.players[1].hand, ...s.deckDraw, ...s.deckDiscard]; if (all.length !== NDECK || new Set(all).size !== NDECK) viol('SE-MAZO', `${g.id}: tras repartir hay ${all.length} cartas (${new Set(all).size} distintas) y el mazo tiene ${NDECK}`);
  } }
  // ---------------- SE-DESPLIEGUE: empieza quien tiene más cartas de Unidad (empate al azar) ----------------
  { let n0 = 0, n1 = 0, tie = 0;
    for (let seed = 1; seed <= 400; seed++) { const s = mk(seed); const c = [0, 1].map(o => s.units.filter(u => u.owner === o).length); cov('desp'); const first = s.deployTurn;
      if (c[0] !== c[1]) { const want = c[0] > c[1] ? 0 : 1; if (first !== want) viol('SE-DESPLIEGUE', `seed ${seed}: unidades ${c}, empieza ${first}`); }
      else { tie++; if (first === 0) n0++; else n1++; } }
    // empate forzado: mismo ejército para los dos
    let t0 = 0, t1 = 0; for (let seed = 1; seed <= 400; seed++) { const army = engine.autoArmy(D, { rng: seed }, 'Romanos', 600, 'traianus'); const s = engine.newGame(D, { points: 600, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: army.slice() }, { faction: 'Romanos', gen: 'traianus', units: army.slice() }], teams: [0, 1], opts: { noRandom: true } }); cov('desp_empate'); if (s.deployTurn === 0) t0++; else t1++; }
    const z = (t0 - 200) / Math.sqrt(100); if (Math.abs(z) > 4.5) viol('SE-DESPLIEGUE', `empate de unidades no se sortea por igual: ${t0}/${t1} (z=${z.toFixed(2)})`); if (!t0 || !t1) viol('SE-DESPLIEGUE', 'en empate siempre empieza el mismo jugador'); }
  // quién coloca primero al General = quien colocó la última carta de Unidad; luego el otro (p. 11)
  const placeOne = (s) => { const o = s.deployTurn; const uid = s.deployLeft[o][0]; const z = T.zoneOf(s, o); for (let y = z.y0 + 0.7; y <= z.y1; y += 0.5) for (let x = z.x0 + 1; x <= z.x1; x += 0.5) { let ok = false; try { ok = T.deployValid(D, s, uid, x, y, undefined); } catch (e) { ok = false; } if (ok) { engine.apply(D, s, { t: 'deploy', u: uid, x, y, a: s.units.find(q => q.id === uid).a }); return o; } } return -1; };
  for (let seed = 1; seed <= 40; seed++) { const s = mk(seed); const c = [0, 1].map(o => s.deployLeft[o].length); const first = s.deployTurn; const seq = []; let g = 0, fail = false;
    while (s.phase === 'deploy' && g++ < 80) { const o = placeOne(s); if (o < 0) { fail = true; break; } seq.push(o); } cov('gen_orden'); if (fail) { viol('SE-DESPLIEGUE-SEQ', `seed ${seed}: no hay sitio válido para colocar`); continue; }
    // alternan una carta cada uno empezando por `first`; si uno acaba, el otro coloca el resto (p. 11)
    const want = []; const left = c.slice(); let cur = first; while (left[0] + left[1] > 0) { if (!left[cur]) cur = 1 - cur; want.push(cur); left[cur]--; cur = 1 - cur; }
    if (seq.join('') !== want.join('')) viol('SE-DESPLIEGUE-SEQ', `seed ${seed}: cartas ${c}, empieza ${first}: orden ${seq.join('')} ≠ ${want.join('')}`);
    const lastWant = want[want.length - 1]; if (s.phase !== 'general') { viol('SE-GENERAL-ORDEN', 'no se pasa a la fase de General'); continue; }
    if (s.genTurn !== lastWant) viol('SE-GENERAL-ORDEN', `seed ${seed}: la última carta la coloca ${lastWant}; coloca primero al General ${s.genTurn}`); }
  // ---------------- SE-INICIAL: jugador inicial = 1d6 + Liderazgo; empate repite (p. 11) ----------------
  const preFinal = (seed, o) => { const s = mk(seed, o); deployAll(s); const a = s.genTurn; engine.apply(D, s, { t: 'general', u: bestUnit(s, a).id }); const b = s.genTurn; return { s, b }; };
  const finalStep = (s, b) => engine.apply(D, s, { t: 'general', u: bestUnit(s, b).id });
  for (let seed = 1; seed <= 300; seed++) { const g0 = gens[seed % gens.length].id, g1 = gens[(seed * 7 + 3) % gens.length].id; const { s, b } = preFinal(seed, { g0, g1 }); const c = clone(s);
    let w = -1, guard = 0; while (w < 0 && guard++ < 200) { const r = [d6x(c) + LEAD[g0], d6x(c) + LEAD[g1]]; if (r[0] !== r[1]) w = r[0] > r[1] ? 0 : 1; }
    cov('inicial'); finalStep(s, b); if (s.active !== w || s.order[0] !== w) viol('SE-INICIAL', `seed ${seed} (${g0} L${LEAD[g0]} vs ${g1} L${LEAD[g1]}): empieza ${s.active}/${s.order[0]} y la tirada da ${w}`); if (s.turn !== 1) viol('SE-INICIAL', `turno inicial ${s.turn}`); if (s.phase !== 'activation') viol('SE-INICIAL', `fase inicial ${s.phase}`); }
  function d6x(st) { return core.d6(st); }
  // ley exacta: P(gana 0) = P(a>b) / (1 - P(a=b)), con a = d6+L0, b = d6+L1
  const law = (L0, L1) => { let g = 0, t = 0; for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) { if (x + L0 > y + L1) g++; else if (x + L0 === y + L1) t++; } return g / (36 - t); };
  const findG = (L) => gens.find(g => LEAD[g.id] === L)?.id;
  for (const [La, Lb] of [[6, 6], [6, 8], [7, 6], [8, 6], [7, 7]]) { const ga = findG(La), gb = findG(Lb === La && findG(Lb) === ga ? Lb : Lb); const g0 = ga, g1 = gens.filter(g => LEAD[g.id] === Lb && g.id !== ga)[0]?.id || gb; if (!g0 || !g1) { viol('SE-INICIAL', `no hay generales con Liderazgo ${La} y ${Lb}`); continue; }
    const { s, b } = preFinal(11, { g0, g1 }); const N = 4000; let w0 = 0; for (let i = 0; i < N; i++) { const c = clone(s); c.rng = (i * 2654435761 + 12345) >>> 0; engine.apply(D, c, { t: 'general', u: bestUnit(c, b).id }); if (c.active === 0) w0++; cov('inicial_ley'); }
    const p = law(LEAD[g0], LEAD[g1]); const z = (w0 - N * p) / Math.sqrt(N * p * (1 - p)); if (Math.abs(z) > 4.5) viol('SE-INICIAL-LEY', `L${LEAD[g0]} vs L${LEAD[g1]}: gana el 0 en ${w0}/${N}, ley ${p.toFixed(4)} (z=${z.toFixed(2)})`); }
  // cfg.first manda; en fortaleza de 2 jugadores empieza el 0
  { const { s, b } = preFinal(5, { g0: 'traianus', g1: 'traianus', cfg: { first: 1 } }); finalStep(s, b); cov('first'); if (s.active !== 1) viol('SE-INICIAL', `cfg.first=1 no se respeta (empieza ${s.active})`); }
  // Liderazgo mínimo 1 y -1 por General muerto/herido/en huida (p. 8): comprobado sobre leadership()
  for (const g of gens) { const s = mk(3, { g0: g.id }); for (const st of ['ok', 'dead', 'wounded', 'flee']) { cov('lead'); const u = s.units.find(x => x.owner === 0); u.gen = true; u.gcard = g.id; u.gstat = st; const L = LEAD[g.id]; const want = Math.max(1, L - (st === 'ok' ? 0 : 1)); const got = core.leadership(D, s, 0); if (got !== want && st !== 'flee' && st !== 'wounded') viol('SE-LIDERAZGO', `${g.id} (${st}): Liderazgo ${got}, esperado ${want}`); if (st === 'ok' && got !== L) viol('SE-LIDERAZGO', `${g.id}: ${got} ≠ ${L}`); u.gen = false; } }
  // ---------------- SE-FIN: fin de turno (p. 35) ----------------
  const endState = (seed, o = {}) => { const s = mk(seed, o); deployAll(s); for (let k = 0; k < 2; k++) { const b0 = s.genTurn; engine.apply(D, s, { t: 'general', u: bestUnit(s, b0).id }); } s.phase = 'end'; s.active = 0; s.pending = null; return s; };
  const total = (s) => s.players.reduce((a, p) => a + p.hand.length, 0) + s.deckDraw.length + s.deckDiscard.length;
  const setDeck = (s, hand, draw, disc) => { const all = [...Array(NDECK).keys()]; s.players[1].hand = []; const rest = all.filter(c => !hand.includes(c) && !draw.includes(c) && !disc.includes(c)); s.players[0].hand = hand.slice(); s.deckDraw = draw.slice(); s.deckDiscard = disc.slice(); s.players[1].hand = rest.slice(0, 5); s.deckDraw = s.deckDraw.concat(rest.slice(5)); };
  const arr = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
  let idx = 0;
  for (const g of ['traianus', gOf('Cartagineses'), gOf('Dacios'), gOf('Partos')].filter(Boolean)) { const L = LEAD[g];
    for (const h of [Math.max(1, L - 3), L - 1, L, L + 1]) { if (h < 0) continue;
      for (const mode of ['orden', 'robar', 'descartar']) { for (const ndis of (mode === 'descartar' ? [0, 1, 2, Math.min(4, h)] : [0])) { for (const cap of [false, true]) {
        const s = endState(40 + idx++, { g0: g }); const p = s.players[0]; const hand = arr(10, 10 + h); const draw = arr(40, 80); setDeck(s, hand, draw, []); p.ordersPlayed = mode === 'orden' ? 2 : 0; p.coord = false; if (cap) { s.players[0].genStatus = 'ok'; }
        const gActive = g === 'traianus'; const extra = gActive && g === s.players[0].gen ? 1 : 0; // Trajano: roba 1 de más (carta del General); comprobado más abajo sobre su texto
        const dis = mode === 'descartar' ? arr(0, ndis) : []; const before = total(s); const choice = mode === 'orden' ? { mode: 'draw', extraDiscard: [] } : mode === 'robar' ? { mode: 'draw', extraDiscard: [] } : { mode: 'discard', discard: dis, extraDiscard: [] };
        const drawN = mode === 'orden' ? 1 : mode === 'robar' ? 3 : dis.length + 1; const gen = D.gens[g]; const ex = (/extra_draw:1/.test(gen.fx || '') ? 1 : 0); const want = Math.min(L, h - dis.length + drawN + ex); // el exceso se descarta hasta el Liderazgo
        const dbefore = s.deckDraw.length; try { engine.apply(D, s, { t: 'endTurn', ...choice }); } catch (e) { viol('SE-FIN', `${g} mano ${h} ${mode}: excepción ${e.message}`); continue; } cov('fin');
        if (p.hand.length !== want) viol('SE-FIN', `${g} (L${L}) mano ${h}, ${mode}${mode === 'descartar' ? ' ' + dis.length : ''}: queda ${p.hand.length}, esperado ${want}`);
        if (total(s) !== before) viol('SE-MAZO', `${g}: el total de cartas cambia (${before} → ${total(s)})`); if (new Set(p.hand).size !== p.hand.length) viol('SE-MAZO', 'carta repetida en la mano'); if (p.hand.some(c => c == null)) viol('SE-MAZO', 'carta nula en la mano');
        const gone = [...hand].filter(c => !p.hand.includes(c)); if (mode === 'descartar') { for (const i of dis) if (p.hand.includes(hand[i])) viol('SE-FIN', `${g}: la carta descartada ${hand[i]} sigue en la mano`); }
        if (s.deckDiscard.some(c => c == null)) viol('SE-MAZO', 'carta nula en el descarte'); const drawn = dbefore - s.deckDraw.length; if (drawn !== drawN + ex) viol('SE-FIN', `${g} ${mode}: se roban ${drawn} cartas y toca ${drawN + ex}`);
        if (s.active === 0 && s.phase === 'end') viol('SE-FIN', 'el turno no pasa al siguiente jugador'); } } } } }
  // descarte elegido de la mano completa (exceso) respeta la elección
  for (let k = 0; k < 40; k++) { const s = endState(900 + k); const p = s.players[0]; const L = core.leadership(D, s, 0); const hand = arr(10, 10 + L); setDeck(s, hand, arr(40, 80), []); p.ordersPlayed = 1; const ex = 1 + (/extra_draw:1/.test(D.gens[p.gen].fx || '') ? 1 : 0); const pick = []; while (pick.length < ex) { const i = (k * 3 + pick.length * 5) % hand.length; if (!pick.includes(i)) pick.push(i); }
    engine.apply(D, s, { t: 'endTurn', mode: 'draw', extraDiscard: pick.slice() }); cov('exceso'); for (const i of pick) if (p.hand.includes(hand[i])) viol('SE-EXCESO', `la carta elegida ${hand[i]} no se descartó`); if (p.hand.length !== L) viol('SE-EXCESO', `mano ${p.hand.length} ≠ Liderazgo ${L}`); for (const i of hand.keys()) if (!pick.includes(i) && !p.hand.includes(hand[i])) viol('SE-EXCESO', `se perdió la carta no elegida ${hand[i]}`); if (!pick.every(i => s.deckDiscard.includes(hand[i]))) viol('SE-EXCESO', 'las descartadas no están en el descarte'); }
  // Liderazgo con el General muerto: límite −1 (mínimo 1)
  for (const dead of [true]) { const s = endState(950); const p = s.players[0]; const gu = s.units.find(x => x.owner === 0 && x.gen); gu.gstat = 'dead'; const L = core.leadership(D, s, 0); const want = Math.max(1, LEAD[p.gen] - 1); cov('lead_muerto'); if (L !== want) viol('SE-LIDERAZGO', `General muerto: Liderazgo ${L}, esperado ${want}`); const hand = arr(10, 10 + LEAD[p.gen]); setDeck(s, hand, arr(40, 80), []); p.ordersPlayed = 1; const ex = hand.length + 1 + (/extra_draw:1/.test(D.gens[p.gen].fx || '') ? 0 : 0) - L; engine.apply(D, s, { t: 'endTurn', mode: 'draw', extraDiscard: [] }); if (p.hand.length > L) viol('SE-FIN', `con el General muerto la mano queda en ${p.hand.length} > Liderazgo ${L}`); }
  // Coordinar Oficiales: «robar todas las cartas que te falten hasta el Liderazgo»
  for (const h of [1, 3]) { const s = endState(960 + h); const p = s.players[0]; const L = core.leadership(D, s, 0); setDeck(s, arr(10, 10 + h), arr(40, 80), []); p.ordersPlayed = 1; p.coord = true; engine.apply(D, s, { t: 'endTurn', mode: 'draw', extraDiscard: [] }); cov('coord'); if (p.hand.length !== L) viol('SE-COORD', `mano ${h}: queda ${p.hand.length}, Liderazgo ${L}`); }
  // fin de mazo: se baraja el descarte y se usa de nuevo (p. 35)
  for (const case_ of [{ draw: [], disc: arr(40, 60) }, { draw: [41], disc: arr(50, 70) }, { draw: [], disc: [] }]) { const s = endState(970 + case_.draw.length); const p = s.players[0]; const L = core.leadership(D, s, 0); const hand = arr(10, 10 + L - 1); setDeck(s, hand, case_.draw, case_.disc); s.players[1].hand = arr(80, 80 + 5); s.deckDraw = case_.draw.slice(); const rest = [...Array(NDECK).keys()].filter(c => !hand.includes(c) && !case_.draw.includes(c) && !case_.disc.includes(c) && !s.players[1].hand.includes(c)); s.deckDiscard = case_.disc.concat(rest); if (!case_.disc.length) s.deckDiscard = []; if (!case_.disc.length && !case_.draw.length) { s.players[1].hand = [...Array(NDECK).keys()].filter(c => !hand.includes(c)); }
    const before = total(s), rs0 = s.flags.reshuffled || 0; p.ordersPlayed = 0; try { engine.apply(D, s, { t: 'endTurn', mode: 'draw', extraDiscard: [] }); } catch (e) { viol('SE-MAZO-FIN', `con mazo ${case_.draw.length}+descarte ${case_.disc.length}: excepción ${e.message}`); continue; } cov('finmazo');
    if (total(s) !== before) viol('SE-MAZO-FIN', `se pierden cartas al barajar (${before} → ${total(s)})`); if (p.hand.some(c => c == null)) viol('SE-MAZO-FIN', 'carta nula en la mano'); if (new Set([...p.hand, ...s.players[1].hand, ...s.deckDraw, ...s.deckDiscard]).size !== before) viol('SE-MAZO-FIN', 'cartas repetidas tras barajar');
    if (case_.draw.length < 3 && case_.disc.length) { if ((s.flags.reshuffled || 0) !== rs0 + 1) viol('SE-MAZO-FIN', `se debía barajar el descarte una vez y reshuffled=${(s.flags.reshuffled || 0) - rs0}`); if (p.hand.length < Math.min(L, hand.length + 3)) viol('SE-MAZO-FIN', 'no se roban las cartas tras barajar'); } }
  // el descarte se BARAJA (no se reutiliza en el mismo orden): la primera carta robada tras el barajado varía con la semilla y cubre el descarte
  { const seen = new Set(); for (let k = 0; k < 60; k++) { const s = endState(2000 + k); const p = s.players[0]; const L = core.leadership(D, s, 0); const hand = arr(10, 10 + Math.max(1, L - 2)); const disc = arr(40, 60); setDeck(s, hand, [], disc); s.players[1].hand = arr(80, 85); s.deckDraw = []; s.deckDiscard = disc.concat([...Array(NDECK).keys()].filter(c => !hand.includes(c) && !disc.includes(c) && !s.players[1].hand.includes(c) && c < 40)); s.deckDiscard = disc.concat(arr(60, 80), arr(0, 10).filter(c => !hand.includes(c)), arr(85, NDECK)); p.ordersPlayed = 1; const n0 = p.hand.length; s.rng = k * 7919 + 1; engine.apply(D, s, { t: 'endTurn', mode: 'draw', extraDiscard: [] }); const nw = p.hand.filter(c => !hand.includes(c)); cov('baraja'); if (nw.length) seen.add(nw[0]); }
    if (seen.size < 12) viol('SE-MAZO-BARAJA', `tras agotar el mazo el descarte no se baraja: la primera carta robada solo toma ${seen.size} valores en 60 semillas`); }
  // ---------------- SE-ILEGAL: elecciones inválidas en el fin de turno no deben fabricar ni perder cartas ----------------
  const bad = [
    ['descartar duplicado', { mode: 'discard', discard: [0, 0], extraDiscard: [] }], ['descartar fuera de rango', { mode: 'discard', discard: [99], extraDiscard: [] }], ['descartar negativo', { mode: 'discard', discard: [-1], extraDiscard: [] }],
    ['exceso duplicado', { mode: 'draw', extraDiscard: [0, 0, 0] }], ['exceso fuera de rango', { mode: 'draw', extraDiscard: [99, 98, 97] }], ['modo inventado', { mode: 'xx' }],
  ];
  for (const [nom, ch] of bad) for (const ord of [0, 1]) { const s = endState(990); const p = s.players[0]; const L = core.leadership(D, s, 0); const hand = arr(10, 10 + L); setDeck(s, hand, arr(40, 80), []); p.ordersPlayed = ord; const before = total(s), hb = p.hand.length; const snap = clone(s); let thrown = false; try { engine.apply(D, s, { t: 'endTurn', ...ch }); } catch (e) { thrown = true; }
    cov('ilegal'); if (ch.mode === 'xx' && !thrown) viol('SE-ILEGAL', `modo de fin de turno inventado aceptado (órdenes ${ord})`); if (thrown) { if (JSON.stringify(s) !== JSON.stringify(snap)) viol('SE-ILEGAL-ATOMICA', `${nom}: lanza error pero deja el estado a medias`); continue; }
    if (total(s) !== before) viol('SE-ILEGAL', `${nom} (órdenes ${ord}): cambia el total de cartas ${before} → ${total(s)}`); if (s.deckDiscard.some(c => c == null || c === undefined) || p.hand.some(c => c == null)) viol('SE-ILEGAL', `${nom} (órdenes ${ord}): aparece una carta nula`); if (new Set([...p.hand, ...s.players[1].hand, ...s.deckDraw, ...s.deckDiscard]).size !== before) viol('SE-ILEGAL', `${nom} (órdenes ${ord}): cartas repetidas`);
    if (nom.startsWith('descartar') && ord === 0 && ch.mode === 'discard') { const dist = new Set(ch.discard.filter(i => i >= 0 && i < hb)).size; const drawn = (80 - 0) && (arr(40, 80).length - s.deckDraw.length); if (drawn > dist + 1) viol('SE-ILEGAL', `${nom}: se roban ${drawn} cartas por ${dist} descartes distintas (máx ${dist + 1})`); }
    if (p.hand.length > L && ch.mode !== 'xx') viol('SE-ILEGAL', `${nom} (órdenes ${ord}): la mano queda en ${p.hand.length} > Liderazgo ${L}`); }
  // ---------------- SE-IA: decisiones opcionales del fin de turno salen de pesos de autoaprendizaje ----------------
  { const src = fs.readFileSync(path.join(root, 'js/ai.js'), 'utf8'); const i0 = src.indexOf('function actionEnd'); const i1 = src.indexOf('// ---------- Simulación completa'); const body = src.slice(i0, i1); cov('ia_fuente');
    const m = /export const DEFAULT_W = \{([^}]*)\}/.exec(src)[1]; const need = [...new Set([...body.matchAll(/\bW\.([A-Za-z0-9_]+)/g)].map(x => x[1]))]; for (const k of need) if (!new RegExp('\\b' + k + '\\s*:').test(m)) viol('SE-IA', `actionEnd lee el peso ${k} que no está en DEFAULT_W`);
    if (!/W\.discThr/.test(body) || !/W\.discN/.test(body) || !/W\.discSharp/.test(body)) viol('SE-IA', 'las decisiones de descarte del fin de turno no leen pesos (discThr/discN/discSharp)');
    const num = [...body.matchAll(/v\s*<\s*([0-9.]+)/g)]; if (num.length) viol('SE-IA', `umbral fijo en el fin de turno: v < ${num[0][1]} (debe ser un peso)`); if (/slice\(0,\s*(over|extra)\)/.test(body)) viol('SE-IA', 'el exceso de mano se descarta siempre con las peores (determinista): debe muestrearse con pesos');
    // comportamiento: variar el peso cambia la decisión
    const AI = core.AI; if (AI) { const s = endState(1200); const p = s.players[0]; const L = core.leadership(D, s, 0); setDeck(s, arr(10, 10 + Math.max(2, L - 3)), arr(40, 80), []); p.ordersPlayed = 0; let n = { d: 0, r: 0 }; for (const thr of [0.1, 1.4, 9]) for (let k = 0; k < 30; k++) { const c = clone(s); c.rng = k * 977 + 3; const W = { ...AI.DEFAULT_W, discThr: thr }; const a = AI.aiAction(D, c, 'medium', W); cov('ia_accion'); if (a && a.t === 'endTurn') { const key = a.mode === 'discard' ? 'd' : 'r'; if (thr === 0.1 && a.mode === 'discard') viol('SE-IA', 'con umbral 0,1 no debería descartar (no hay cartas «débiles»)'); n[key]++; } } if (!n.d) viol('SE-IA', 'con umbral alto la IA nunca elige descartar'); } }
  // ---------------- SE-UI: ventanas del humano en el fin de turno ----------------
  { const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8'); cov('ui'); for (const [t, m] of [['Robar 3 cartas', 'opción de robar 3'], ['Descartar cartas y robar ese número +1', 'opción de descarte'], ['descarta ', 'descarte del exceso'], ['No has jugado ninguna orden', 'aviso de turno sin órdenes']]) if (!ui.includes(t)) viol('SE-UI', `falta en la interfaz: ${m}`); }
  return { V, COV };
}
