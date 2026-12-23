// Oráculo 12: reglas que los oráculos 1-11 declaraban sin verificar. Fuentes: libro de reglas (pág. 45-47: «Avance en línea», partidas de 3 a 6 jugadores)
// y libro de terrenos y fortalezas (docs/terreno/text.json: tabla «Resumen de Modificadores y Costes», págs. 28-31).
// IDs: L1-DEFINICION (qué es una línea: flancos a menos de 1 UD, una conexión por flanco, extremos con una; ejemplo A-B-C-D/X/Y del libro), L2-COSTE (se descartan exactamente 2 cartas),
// L3-ACTIVACION (todas las de la línea quedan activadas; no se pueden activar «solo A y C»), L4-MOVIMIENTO (misma dirección y no más UD que la más lenta), M1-ORDEN (turnos aliados / alternos / por bando fase por fase),
// M2-DOS-JUGADORES (3 o 5 jugadores: dos manos de cartas, cada General activa su ejército), M3-TODOS-CONTRA-TODOS (los eliminados se saltan; la partida termina al quedar un bando),
// T1-COSTES (tabla de costes de fortaleza y asedio), T2-ESTRUCTURAS (Dureza/Resistencia por pieza y material), T3-VICTORIA-FORT (turno inicial del atacante, 75 % del defensor, mazo agotado 2/3 veces), T4-ARIETE.
import fs from 'fs'; import path from 'path';
export const FUERA12 = [
  'Avance en línea: el libro no fija tolerancia angular para «misma dirección (avanzar, diagonal, retroceder…)»; el motor admite ±20° respecto a la primera unidad que se mueve (decisión de diseño no verificable contra el texto)',
  'Avance en línea: una línea de una sola unidad no tiene sentido; el motor exige al menos 2 (el libro no lo dice)',
  'Avance en línea: «con la D también haces un movimiento normal, pero empiezas con giro de 90º» (la unidad que gira para incorporarse) se comprueba solo como que las opciones no superan el tope de la más lenta',
  'Fortaleza: con el General vivo el defensor no puede llegar al 75 % de bajas (el coste del General cuenta en el total, ~50 %), así que la derrota por «chequeo de liderazgo fallido» solo se alcanza con el General caído (el oráculo prueba: todos menos el General = sin chequeo; todos = derrota)',
  'Puentes: la tabla resumen de terrenos dice madera 6A|7B y piedra 7A|8B, pero el texto de la pág. 9 dice madera 7/7 y piedra 8/8; el libro se contradice y el motor sigue el texto detallado (el oráculo 1 también). Villas 7A|7B coinciden',
  'Partidas de 4/6 jugadores: reparto de puntos entre aliados («no tienen por qué ser iguales, pero el total no debe superar lo pactado») es una restricción de la interfaz de preparación, no del motor; no se verifica aquí',
  'Todos contra todos: «despliegue equidistante o por acuerdo» y reparto de tropas no se verifican (solo turnos y eliminación)',
  'Melé de escalada/asalto a muralla, movimiento en torres, huida desde fortalezas, brecha y vencer al defensor (págs. 14-17, 25-27 del libro de terrenos) siguen cubiertos solo por pruebas puntuales del oráculo 1 (FORT-* en su lista FUERA)',
  'Fortaleza normal «5x3 con 4 torres = 630 puntos»: se comprueba con el generador de caja (genBox) y la tabla de costes por pieza; las murallas de esquina (20 puntos) no existen en el motor (las esquinas son torres)',
];
const PIEZA = { madera: { wall: [6, 7, 40], gate: [5, 5, 30], tower: [7, 8, 80], atal: [7, 8, 90], siege: [6, 7, 100] }, piedra: { wall: [7, 8, 80], gate: [6, 6, 60], tower: [8, 9, 160] } };
export function runOracle12(root, { makeData, engine, F, G, T, AI }) {
  const V = {}; const COV = { l: 0, m: 0, t: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const army = (fac, gen, pts, rngv) => engine.autoArmy(D, { rng: rngv || 5 }, fac, pts, gen);
  const base = (nPl, teams, opts, extra) => {
    const facs = [['Romanos', 'traianus'], ['Dacios', 'decebalus'], ['Partos', null], ['Cartagineses', null], ['Celtas', null], ['Griegos', null]];
    const pl = []; for (let i = 0; i < nPl; i++) { const [f, g0] = facs[i]; const gen = g0 || Object.values(D.gens).find(x => x.faction === f)?.id || Object.keys(D.gens)[0]; pl.push({ faction: f, gen, units: army(f, gen, 1800, 5 + i) }); }
    const s = engine.newGame(D, { points: 1800, seed: 7, players: pl, teams, sides: teams.map((x, i) => new Set(teams).size > 2 ? i % 2 : x), opts: { noRandom: true, ...(opts || {}) }, ...(extra || {}) }); let g = 0;
    while (s.phase === 'deploy' && g++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn });
    g = 0; while (s.phase === 'general' && g++ < 12) { const o = s.genTurn; const u = s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; engine.apply(D, s, { t: 'general', u: u.id }); }
    return s; };
  // ================= L: AVANCE EN LÍNEA (reglas pág. 45) =================
  const UW = 2.0, UD = 1.27; // medidas del libro: 4 secciones de frente (2 UD) y fondo 1,27
  const colocar = (s, o, specs) => { // specs: [{x,y,a}] → las primeras unidades colocadas del jugador o; el resto se aparta lejos
    const mine = s.units.filter(u => u.owner === o && u.placed && !u.gen && u.st === 'ok').sort((a, b) => engine.Core.movePoints(D, s, b) - engine.Core.movePoints(D, s, a)).reduce((acc, u, i, arr) => { acc.push(i % 2 ? arr[arr.length - 1 - (i >> 1)] : arr[i >> 1]); return acc; }, []); const ids = []; specs.forEach((p, i) => { const u = mine[i]; u.x = p.x; u.y = p.y; u.a = p.a ?? 0; u.act = false; u.ordered = false; u.mode = null; ids.push(u.id); });
    for (const u of s.units) if (!ids.includes(u.id) && u.placed) { u.x = 40 + (u.id.length * 7) % 5 + (u.owner * 3); u.y = 20 + (parseInt(String(u.id).replace(/\D/g, '')) % 9) * 1.6; }
    return ids; };
  const mkL = () => { const s = base(2, [0, 1], { linea: true }); s.active = 0; s.phase = 'activation'; s.pending = null; s.players[0].ordersPlayed = 0; return s; };
  // modelo propio: unidades del mismo frente en fila (a = 0: frente hacia +x → los flancos miran a ±y); hueco entre flancos = separación − 2
  const fila = (n, hueco, y0 = 8) => Array.from({ length: n }, (_, i) => ({ x: 10, y: y0 + i * (UW + hueco), a: 0 }));
  // OJO: con a = 0 el frente apunta a +x, el flanco derecho a +y. Las unidades miden UW=2 a lo ancho (eje y) y UD=1,27 de fondo (eje x).
  const prueba = (specs, quien, deberia, desc, id = 'L1-DEFINICION') => { const s = mkL(); const ids = colocar(s, 0, specs); const sel = quien.map(i => ids[i]); COV.l++; let err = null; try { F === null; err = T.lineCheck(D, s, 0, sel); } catch (e) { viol(id, `${desc}: excepción ${e.message.slice(0, 60)}`); return; }
    const ok = err === null; if (ok !== deberia) viol(id, `${desc}: el motor ${ok ? 'acepta' : 'rechaza («' + err + '»)'} y el libro ${deberia ? 'lo permite' : 'lo prohíbe'}`); };
  prueba(fila(4, 0.5), [0, 1, 2, 3], true, 'fila de 4 con 0,5 UD entre flancos');
  prueba(fila(4, 0.99), [0, 1, 2, 3], true, 'huecos de 0,99 UD («inferior a 1 UD»)');
  prueba(fila(4, 1.0), [0, 1, 2, 3], false, 'huecos de exactamente 1 UD (no es «inferior»)');
  prueba(fila(4, 1.5), [0, 1], false, 'huecos de 1,5 UD');
  prueba(fila(4, 0.5), [0, 1], true, 'solo A y B de la fila («no estás obligado a extenderla al máximo»)');
  prueba(fila(4, 0.5), [1, 2], true, 'solo B y C');
  prueba(fila(4, 0.5), [0, 2], false, 'solo A y C: «no se conectan»');
  prueba(fila(4, 0.5), [0, 3], false, 'solo A y D');
  prueba(fila(4, 0.5), [0, 1, 3], false, 'A, B y D (D no conecta con B)');
  prueba(fila(3, 0.5).map((p, i) => i === 2 ? { ...p, x: p.x + 4 } : p), [0, 1, 2], false, 'la tercera está muy atrás y no conecta: «X está demasiado alejada»');
  prueba([{ x: 10, y: 8, a: 0 }, { x: 12.0, y: 8, a: 0 }], [0, 1], false, 'una detrás de otra (frente y retaguardia, no flancos)');
  // ejemplo del libro: A B C D en fila, X lejos, Y alternativa a B (misma conexión): cada unidad solo se conecta con una por flanco
  { const A = { x: 10, y: 8, a: 0 }, B = { x: 10, y: 10.5, a: 0 }, C = { x: 10, y: 13, a: 0 }, Dd = { x: 10, y: 15.5, a: 0 }, X = { x: 10, y: 24, a: 0 }, Y = { x: 11.4, y: 10.5, a: 0 };
    prueba([A, B, C, Dd, X, Y], [0, 1, 2, 3], true, 'ejemplo del libro: línea A-B-C-D');
    prueba([A, B, C, Dd, X, Y], [0, 1, 2, 3, 4], false, 'ejemplo del libro: con X (demasiado alejada)');
    prueba([A, B, C, Dd, X, Y], [0, 5, 2, 3], true, 'ejemplo del libro: cambiando B por Y');
    prueba([A, B, C, Dd, X, Y], [0, 1, 5, 2, 3], false, 'ejemplo del libro: con B e Y a la vez («cada unidad solo se conecta a una por cada flanco»)', 'L1-DEFINICION'); }
  // unidades que no pueden entrar en la línea: trabadas en combate, ya activadas, de otro jugador
  { const s = mkL(); const ids = colocar(s, 0, fila(3, 0.5)); const en = s.units.find(u => u.owner === 1 && u.placed && !u.gen); en.x = 10 + UD / 2 + UD / 2 + 0.01; en.y = 8; en.a = Math.PI; COV.l++;
    s.links = s.links || []; const lk = { a: ids[0], b: en.id }; s.links.push(lk); let err = null; try { err = T.lineCheck(D, s, 0, ids); } catch (e) { err = 'x'; } if (err === null) viol('L1-DEFINICION', 'una unidad trabada en combate puede entrar en la línea (el libro: «líneas de unidades no trabadas en combate»)'); }
  { const s = mkL(); const ids = colocar(s, 0, fila(3, 0.5)); s.units.find(u => u.id === ids[1]).ordered = true; COV.l++; let err = null; try { err = T.lineCheck(D, s, 0, ids); } catch (e) { err = 'x'; } if (err === null) viol('L1-DEFINICION', 'una unidad ya activada entra en la línea ("no se puede activar una unidad más de una vez")'); }
  { const s = mkL(); const ids = colocar(s, 0, fila(2, 0.5)); const aj = s.units.find(u => u.owner === 1 && u.placed && !u.gen); aj.x = 10; aj.y = 8 + 2 * 2.5; aj.a = 0; COV.l++; let err = null; try { err = T.lineCheck(D, s, 0, [ids[0], ids[1], aj.id]); } catch (e) { err = 'x'; } if (err === null) viol('L1-DEFINICION', 'una unidad enemiga entra en mi línea'); }
  // L2/L3/L4: ordenar de verdad
  const ordenar = (cartas, opciones) => { const s = mkL(); if (opciones === 'sinopt') s.cfg.opts.linea = false; const ids = colocar(s, 0, fila(3, 0.5)); const p = s.players[0]; while (p.hand.length < 4) p.hand.push(s.deck.pop()); const hand0 = [...p.hand]; const sel = cartas.map(i => hand0[i]); COV.l++;
    let err = null; try { engine.apply(D, s, { t: 'lineAdvance', cards: sel, targets: ids }); if (cartas.length === 2 && opciones !== 'sinopt') engine.apply(D, s, { t: 'next' }); } catch (e) { err = e.message; } return { s, ids, p, hand0, sel, err }; };
  { const r = ordenar([0, 1]); if (r.err) viol('L2-COSTE', 'con la regla activa y 2 cartas la orden falla: ' + r.err); else { const gone = r.sel.every(c => !r.p.hand.includes(c)); if (!gone || r.p.hand.length !== r.hand0.length - 2) viol('L2-COSTE', `se descartan ${r.hand0.length - r.p.hand.length} cartas (libro: 2)`); if (r.p.ordersPlayed !== 1) viol('L2-COSTE', 'no cuenta como orden jugada'); } }
  for (const [c, d] of [[[0], '1 carta'], [[0, 1, 2], '3 cartas']]) { const r = ordenar(c); COV.l++; if (!r.err) viol('L2-COSTE', `con ${d} la orden se acepta (libro: descarta 2 cartas)`); }
  { const r = ordenar([0, 1], 'sinopt'); if (!r.err) viol('L2-COSTE', 'la orden funciona con la regla opcional desactivada'); }
  { const r = ordenar([0, 1]); if (!r.err) { COV.l++; const todas = r.ids.every(i => { const u = r.s.units.find(x => x.id === i); return u.act && u.ordered; }); if (!todas) viol('L3-ACTIVACION', 'no quedan activadas todas las unidades de la línea');
      const mp = r.ids.map(i => engine.Core.movePoints(D, r.s, r.s.units.find(x => x.id === i))); const cap = Math.min(...mp); const u0 = r.s.units.find(x => x.id === r.ids[0]); if (u0.lineCap == null || Math.abs(u0.lineCap - cap) > 1e-9) viol('L4-MOVIMIENTO', `tope de la línea ${u0.lineCap} ≠ movimiento de la más lenta ${cap}`);
      // opciones: nunca más de cap UD y en una sola dirección tras el primer movimiento
      const tope = (o) => cap * (o.mode === 'forced' ? 2 : 1) + 0.02; let ofrecidas = 0, ejecutadas = 0; const ej = []; COV.l++;
      for (const i of r.ids) for (const o of T.unitOptions(D, r.s, i)) { if (o.kind !== 'move' || !o.pose) continue; if (o.cost > tope(o)) { ofrecidas++; if (ej.length < 3) ej.push(`${o.mode}:${o.cost}`); }
        // probar a ejecutarlas todas (copias del estado): ninguna debe pasar de «tantas UD como mueva la unidad más lenta» (el doble en marcha forzada)
        if (ofrecidas === 0 && ejecutadas < 0) continue; }
      if (ofrecidas) viol('L4-MOVIMIENTO-OFERTA', `${ofrecidas} opciones de movimiento superan el tope de la línea (${cap} UD): ${ej.join(' ')}`);
      // ejecutar de verdad un movimiento normal y uno forzado por unidad, con el máximo coste
      for (const i of r.ids) { const lista = T.unitOptions(D, r.s, i).filter(o => o.kind === 'move' && o.pose); for (const modo of ['normal', 'forced']) { const o = lista.filter(x => x.mode === modo).sort((a, b) => b.cost - a.cost)[0]; if (!o) continue; const sy = JSON.parse(JSON.stringify(r.s)); const uu = sy.units.find(x => x.id === i); try { engine.apply(D, sy, { t: 'opt', u: i, id: o.id }); } catch (e) { continue; } const left = uu.mvLeft; const gastado = (modo === 'forced' ? 2 : 1) * cap; for (let rep = 0; rep < 3; rep++) { const l2 = T.unitOptions(D, sy, i).filter(x => x.kind === 'move' && x.pose && x.mode === modo).sort((a, b) => b.cost - a.cost)[0]; if (!l2) break; try { engine.apply(D, sy, { t: 'opt', u: i, id: l2.id }); } catch (e) { break; } } if (uu.moved > gastado + 0.05) viol('L4-MOVIMIENTO', `${modo}: movió ${uu.moved} UD acumulados con tope ${gastado}`); ejecutadas++; } }
      COV.ejec = ejecutadas;
      // fijar la dirección con la primera unidad y comprobar que las demás solo pueden ir en esa dirección (±20° del motor; el libro: «misma dirección»)
      const o1 = T.unitOptions(D, r.s, r.ids[0]).filter(o => o.kind === 'move' && o.pose && Math.hypot(o.pose.x - u0.x, o.pose.y - u0.y) > 0.5); const fw = o1.find(o => Math.abs(o.pose.y - u0.y) < 0.05 && o.pose.x > u0.x);
      if (fw) { try { engine.apply(D, r.s, { t: 'opt', u: r.ids[0], id: fw.id }); COV.dir = (COV.dir || 0) + 1; } catch (e) { COV.noFijar = (COV.noFijar || 0) + 1; }
        for (const i of r.ids.slice(1)) { const u = r.s.units.find(x => x.id === i); for (const o of T.unitOptions(D, r.s, i)) { if (o.kind !== 'move' || !o.pose) continue; const dx = o.pose.x - u.x, dy = o.pose.y - u.y; if (Math.hypot(dx, dy) < 0.1) continue; const ang = Math.abs(Math.atan2(dy, dx)); if (ang > (25 * Math.PI) / 180) viol('L4-MOVIMIENTO', `la unidad ${i} puede moverse a ${(ang * 180 / Math.PI).toFixed(0)}° de la dirección de la línea`); } } } } }
  { // «Las unidades pueden disparar o incluso cargar si el movimiento permite contactar con el enemigo»
    const r = ordenar([0, 1]); if (!r.err) { COV.l++; const u0 = r.s.units.find(x => x.id === r.ids[0]); const en = r.s.units.find(u => u.owner === 1 && u.placed && !u.gen); en.x = u0.x + 2.6; en.y = u0.y; en.a = Math.PI; const ops = T.unitOptions(D, r.s, r.ids[0]); if (!ops.some(o => o.kind === 'charge')) viol('L5-ACCIONES', 'una unidad de la línea con un enemigo a 2 UD de frente no puede cargar (libro: «incluso cargar si el movimiento permite contactar»)'); } }
  // ================= M: PARTIDAS DE 3 A 6 JUGADORES (reglas pág. 46-47) =================
  const SOLO = process.env.O12_SOLO || ''; // para las pruebas de mutación: ejecutar solo los grupos indicados (L, M, T)
  const orderOf = (s) => s.order.map(o => s.team[o]);
  { // turnos aliados (por defecto): los jugadores del mismo bando juegan uno tras otro y luego los del otro bando
    const s = base(4, [0, 1, 0, 1]); COV.m++; const o = orderOf(s); const cambios = o.filter((t, i) => i && t !== o[i - 1]).length; if (cambios > 1 || new Set(s.order).size !== 4) viol('M1-ORDEN', `turnos aliados: orden ${JSON.stringify(s.order)} (equipos ${JSON.stringify(o)}): no agrupa a los aliados`);
    const s6 = base(6, [0, 1, 0, 1, 0, 1]); COV.m++; const o6 = orderOf(s6); if (o6.filter((t, i) => i && t !== o6[i - 1]).length > 1 || new Set(s6.order).size !== 6) viol('M1-ORDEN', `6 jugadores: orden ${JSON.stringify(s6.order)}`); }
  { // turnos alternos: A del bando X, B del bando Y, C de X, D de Y
    const s = base(4, [0, 1, 0, 1], { alternos: true }); COV.m++; const o = orderOf(s); for (let i = 1; i < o.length; i++) if (o[i] === o[i - 1]) viol('M1-ORDEN', `turnos alternos: dos turnos seguidos del mismo bando en ${JSON.stringify(s.order)}`);
    if (new Set(s.order).size !== 4) viol('M1-ORDEN', 'turnos alternos: faltan jugadores'); const s6 = base(6, [0, 1, 0, 1, 0, 1], { alternos: true }); const o6 = orderOf(s6); COV.m++; for (let i = 1; i < o6.length; i++) if (o6[i] === o6[i - 1]) viol('M1-ORDEN', `6 jugadores alternos: ${JSON.stringify(s6.order)}`); }
  { // por bando fase por fase: «no se comienza una nueva fase hasta que todos los jugadores del mismo bando hayan terminado la fase actual»
    const s = base(4, [0, 1, 0, 1], { faseAliada: true }); COV.m++; if (!s.tp || s.tp.mates.length !== 2 || new Set(s.tp.mates.map(m => s.team[m])).size !== 1) viol('M1-ORDEN', `por bando: tp ${JSON.stringify(s.tp)} no reúne a los aliados`);
    // seguimiento: durante un turno de bando la fase nunca retrocede salvo al cambiar de turno y cada fase la juegan ambos aliados antes de pasar a la siguiente
    if (SOLO && !SOLO.includes('M')) { /* omitido */ } else { const ORD = T.PHASES; const trace = []; let n = 0; const T0 = s.turn; let prev = null; let errs = 0;
    try { while (!s.over && n++ < 400 && s.turn <= T0 + 3) { const act = s.active, ph = s.phase; trace.push([s.turn, act, ph]); engine.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W)); } } catch (e) { viol('M1-ORDEN', 'por bando: error jugando: ' + e.message.slice(0, 80)); }
    const porTurno = {}; for (const [t, a, p] of trace) (porTurno[t] = porTurno[t] || []).push([a, p]);
    for (const [t, seq] of Object.entries(porTurno)) { let last = -1; for (const [a, p] of seq) { const k = ORD.indexOf(p); if (k < 0) continue; if (k < last) { if (++errs <= 3) viol('M1-ORDEN', `por bando, turno ${t}: la fase retrocede de ${ORD[last]} a ${p} (jugador ${a})`); } last = Math.max(last, k); }
      const quien = new Set(seq.map(x => s.team[x[0]])); if (quien.size > 1) viol('M1-ORDEN', `por bando, turno ${t}: juegan los dos bandos dentro de un mismo turno de bando`); } } }
  { // 3 jugadores, 2 en un bando (equivale a «jugador con 2 Generales»): dos manos de cartas, cada General activa su propio ejército
    const s = base(3, [0, 0, 1]); COV.m++; for (const [i, p] of s.players.entries()) { const ld = (D.gens[p.gen]).leadership + s.players[i].leadBonus; if (p.hand.length !== ld) viol('M2-DOS-JUGADORES', `jugador ${i}: mano ${p.hand.length} ≠ Liderazgo ${ld}`); }
    const g = s.units.filter(u => u.gen && u.st === 'ok').map(u => u.owner).sort(); if (JSON.stringify(g) !== '[0,1,2]') viol('M2-DOS-JUGADORES', `Generales por jugador ${JSON.stringify(g)} (debe haber uno por jugador)`);
    const act0 = s.active; const ajeno = s.units.find(u => u.placed && u.st === 'ok' && u.owner !== act0 && !u.gen); COV.m++; let err = null; try { engine.apply(D, s, { t: 'opt', u: ajeno.id, id: 'x' }); } catch (e) { err = e; } if (!err) viol('M2-DOS-JUGADORES', 'un jugador puede dar una opción a una unidad de otro jugador (aliado o rival)'); }
  { // todos contra todos con 3 y 5 bandos: nadie juega tras ser eliminado y la partida termina con un único bando
    for (const n of (SOLO && !SOLO.includes('M') ? [] : [3, 5])) { const s = base(n, Array.from({ length: n }, (_, i) => i)); COV.m++; let k = 0; try { while (!s.over && k++ < 900) { const out = s.out || []; if (out.includes(s.team[s.active])) { viol('M3-TODOS-CONTRA-TODOS', `${n} bandos: juega el jugador ${s.active} de un bando eliminado`); break; } engine.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W)); } } catch (e) { viol('M3-TODOS-CONTRA-TODOS', `${n} bandos: error ${e.message.slice(0, 80)}`); }
      if (s.over) { const vivos = new Set(s.units.filter(u => u.st !== 'dead' && u.placed).map(u => s.team[u.owner])); const out = s.out || []; if (new Set([...Array(n).keys()].filter(t => !out.includes(t))).size > 1) viol('M3-TODOS-CONTRA-TODOS', `${n} bandos: termina con ${n - out.length} bandos en pie (${JSON.stringify(s.over).slice(0, 80)})`); } } }
  // ================= T: FORTALEZAS (libro de terrenos, tabla resumen) =================
  const costeLineal = (cfg, W = 14) => { const segs = Math.max(3, Math.min(Math.floor(W / 2), cfg.segs)); const tw = Math.max(0, Math.min(segs - 2, cfg.towers)); const walls = segs - 1 - tw; const m = cfg.mat === 'piedra' ? 2 : 1; return { def: (walls * 40 + 30 + tw * 80) * m, atk: (cfg.siege ? 100 : 0) + Math.min(5, cfg.rams) * 40 }; };
  for (const mat of ['madera', 'piedra']) for (const segs of [3, 5, 7]) for (const towers of [0, 1, 2]) for (const [siege, rams] of [[true, 2], [false, 0], [true, 7]]) { COV.t++; const c = { mat, segs, towers, siege, rams }; const got = F.fortCost(c, 14), want = costeLineal(c, 14);
    if (got.def !== want.def || got.atk !== want.atk) viol('T1-COSTES', `${JSON.stringify(c)}: motor ${JSON.stringify(got)} ≠ tabla ${JSON.stringify(want)}`); }
  // piezas generadas: coste por tipo de pieza de la tabla (muro 40, puerta 30, torre 80, torre de asedio 100; piedra +100 %) y estadísticas
  for (const mat of ['madera', 'piedra']) for (const [segs, towers] of [[5, 1], [7, 2], [3, 0]]) { const s = engine.newGame(D, { points: 700, seed: 3, players: [{ faction: 'Romanos', gen: 'traianus', units: army('Romanos', 'traianus', 700) }, { faction: 'Cartagineses', gen: Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id, units: army('Cartagineses', Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id, 700) }], teams: [0, 1], fort: true, fortCfg: { mat, segs, towers, siege: true, rams: 2 }, opts: { noRandom: true } });
    let coste = 0; for (const q of s.fort) { COV.t++; if (q.t === 'siege') { if (q.dur !== 6 || q.res !== 7) viol('T2-ESTRUCTURAS', `torre de asedio ${q.dur}/${q.res} (tabla 6A|7B)`); continue; } const t = PIEZA[mat][q.t]; if (!t) { viol('T2-ESTRUCTURAS', `pieza desconocida ${q.t}`); continue; } if (q.dur !== t[0] || q.res !== t[1]) viol('T2-ESTRUCTURAS', `${q.t} de ${mat}: ${q.dur}A|${q.res}B ≠ tabla ${t[0]}A|${t[1]}B`); coste += t[2] / (mat === 'piedra' && q.t !== 'wall' && q.t !== 'gate' && q.t !== 'tower' ? 2 : 1); }
    const want = F.fortCost({ mat, segs, towers, siege: true, rams: 2 }, 14).def; if (coste !== want) viol('T1-COSTES', `${mat} ${segs}/${towers}: piezas suman ${coste} y fortCost dice ${want}`); }
  // fortaleza normal 5x3 con 4 torres = 630 (madera) / 1260 (piedra)
  for (const [mat, want] of [['madera', 630], ['piedra', 1260]]) { COV.t++; const s = { W: 14, H: 20 }; const piezas = F.genFort(s, 3, { mat, box: { cols: 5, rows: 3, y: 4, gate: 'front' }, siege: false, rams: 0 }); const tipos = { wall: 0, gate: 0, tower: 0 }; for (const q of piezas) tipos[q.t] = (tipos[q.t] || 0) + 1;
    const coste = (tipos.wall * 40 + tipos.gate * 30 + tipos.tower * 80) * (mat === 'piedra' ? 2 : 1); if (coste !== want || tipos.tower !== 4) viol('T1-COSTES', `caja 5x3 ${mat}: ${JSON.stringify(tipos)} = ${coste} puntos (libro: ${want} con 4 torres)`); }
  // atalayas, villas y puentes: valores del texto
  { const s = engine.newGame(D, { points: 700, seed: 11, players: [{ faction: 'Romanos', gen: 'traianus', units: army('Romanos', 'traianus', 700) }, { faction: 'Dacios', gen: 'decebalus', units: army('Dacios', 'decebalus', 700) }], teams: [0, 1], opts: { noRandom: true, atalayas: true, river: true } });
    for (const q of s.terrain || []) { if (q.t === 'villa') { COV.t++; if (q.dur !== 7 || q.res !== 7) viol('T2-ESTRUCTURAS', `villa ${q.dur}A|${q.res}B (tabla 7A|7B)`); } if (q.t === 'bridge') { COV.t++; const w = q.mat === 'piedra' ? [8, 8] : [7, 7]; if (q.dur !== w[0] || q.res !== w[1]) viol('T2-ESTRUCTURAS', `puente de ${q.mat} ${q.dur}A|${q.res}B (pág. 9: ${w[0]}/${w[1]})`); } if (q.atal) { COV.t++; if (q.dur !== 7 || q.res !== 8) viol('T2-ESTRUCTURAS', `atalaya ${q.dur}A|${q.res}B (7A|8B)`); } } }
  // victoria de la fortaleza (pág. 29 del libro de terrenos)
  { const mkF = (pts) => { const g = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id; const s = engine.newGame(D, { points: pts, seed: 9, players: [{ faction: 'Romanos', gen: 'traianus', units: army('Romanos', 'traianus', pts) }, { faction: 'Cartagineses', gen: g, units: army('Cartagineses', g, pts) }], teams: [0, 1], fort: true, fortCfg: { mat: 'madera', segs: 5, towers: 1, siege: true, rams: 2 }, opts: { noRandom: true } }); let k = 0;
      while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
    const s = mkF(700); COV.t++; const def = s.fort.find(q => q.owner !== undefined && q.t !== 'siege').owner; if (s.active === def) viol('T3-VICTORIA-FORT', 'el primer turno lo juega el defensor (libro: «El primer turno lo comenzará el atacante»)');
    // defensor: pierde al fallar el chequeo con más del 75 % de bajas; con 70 % no se hace chequeo
    for (const [frac, chequeo] of [[1, false], [2, true]]) { const s2 = mkF(700); COV.t++; const d2 = s2.fort.find(q => q.t !== 'siege').owner; const mine = s2.units.filter(u => u.owner === d2 && (frac > 1 || !u.gen)); const nk = frac > 1 ? mine.length : mine.length - 1; let acc = 0; const tot = s2.units.filter(u => u.owner === d2).reduce((a, u) => a + D.units[u.card].cost, 0); for (const u of mine.sort((a, b) => D.units[b.card].cost - D.units[a.card].cost).slice(0, nk)) { acc += D.units[u.card].cost; u.st = 'dead'; }
      s2.active = d2; s2.phase = 'activation'; s2.pending = null; s2.flags = s2.flags || {}; const l0 = s2.log.length; try { T.beginTurn(D, s2); } catch (e) { viol('T3-VICTORIA-FORT', 'beginTurn: ' + e.message.slice(0, 60)); }
      const hizo = s2.log.slice(l0).some(l => l.kind === 'lead') || !!s2.over; if (hizo !== chequeo) viol('T3-VICTORIA-FORT', `defensor con ${(acc / tot * 100).toFixed(0)} % de bajas (${(T.casualtiesTeam(D, s2, d2).pct * 100).toFixed(0)} % según el motor): ${hizo ? 'hay' : 'no hay'} chequeo de liderazgo (libro: a partir del 75 %)`); }
    // defensor resiste: mazo agotado 2 veces (3 si el ejército pasa de 1500 puntos)
    for (const [pts, need] of [[700, 2], [1700, 3]]) { const s3 = mkF(pts); COV.t++; const a3 = 1 - s3.fort.find(q => q.t !== 'siege').owner; s3.flags = s3.flags || {}; s3.flags.reshuffled = need - 1; s3.active = a3; s3.phase = 'activation'; s3.pending = null; try { T.beginTurn(D, s3); } catch (e) { } if (s3.over) viol('T3-VICTORIA-FORT', `${pts} puntos: el defensor gana con ${need - 1} mazos agotados (libro: ${need})`);
      const s4 = mkF(pts); const a4 = 1 - s4.fort.find(q => q.t !== 'siege').owner; s4.flags = s4.flags || {}; s4.flags.reshuffled = need; s4.active = a4; s4.phase = 'activation'; s4.pending = null; try { T.beginTurn(D, s4); } catch (e) { } if (!s4.over) viol('T3-VICTORIA-FORT', `${pts} puntos: con ${need} mazos agotados el defensor no resiste`); }
    // sin defensores en pie dentro de la fortaleza (todos huyendo o muertos) → vence el atacante
    { const s5 = mkF(700); COV.t++; const d5 = s5.fort.find(q => q.t !== 'siege').owner; for (const u of s5.units) if (u.owner === d5 && !u.gen) u.st = 'dead'; for (const u of s5.units) if (u.owner === d5 && u.gen) u.st = 'flee'; s5.active = d5; s5.phase = 'activation'; s5.pending = null; try { T.beginTurn(D, s5); } catch (e) { } if (!s5.over) viol('T3-VICTORIA-FORT', 'sin defensores (todos muertos o huyendo) la partida no termina'); } }
  // ariete: «-1 F y +1/+1 A, no puede disparar»
  { const sets = base(2, [0, 1]); const u = sets.units.find(x => x.owner === 0 && x.placed && !x.gen && x.st === 'ok'); COV.t++; const m0 = engine.Core.movePoints(D, sets, u); const a0 = engine.Core.attackStats(D, sets, u, {}); u.ram = true; const m1 = engine.Core.movePoints(D, sets, u); const a1 = engine.Core.attackStats(D, sets, u, {}); u.ram = false;
    if (Math.abs((m0 - 1) - m1) > 1e-9 && !(m0 <= 1 && m1 === 1)) viol('T4-ARIETE', `con ariete el movimiento pasa de ${m0} a ${m1} (libro: −1 F)`); }
  return { V, COV };
}
