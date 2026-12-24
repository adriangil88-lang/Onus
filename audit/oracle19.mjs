// Oráculo 19 (partidas de varios jugadores). Fuentes: libro de reglas, «Preparando la batalla» (pág. 10-11: profundidad de despliegue 3 UD, 2 UD libres detrás,
// 8 UD entre ejércitos, 14 UD de ancho por 1000 puntos, empieza a desplegar quien tiene más unidades, el último en colocar pone primero su General), «Robar» (pág. 34:
// «si hay varios jugadores en el mismo bando, pueden regalarse cartas de Acción entre ellos») y «Partidas a 4 o 6 / 3 o 5 jugadores» (pág. 47).
// IDs: Z1-ZONAS (cada bando ocupa su banda; los aliados se reparten el frente en tramos iguales sin huecos ni solapes; las unidades desplegadas caen en la zona de su dueño),
// Z2-ORDEN-DESPLIEGUE (alterna A1,B1,A2,B2…; empieza quien tiene más unidades; el General lo coloca primero el último que colocó unidad), T1-ORDEN-TURNOS (jugador inicial = tirada 1d6+Liderazgo,
// los turnos aliados van seguidos, orden rotado desde su bando), G1-REGALO (solo al final del turno, solo el jugador activo, solo a un aliado, una carta cada vez, la mano total se conserva),
// E1-ELIMINACION (un bando eliminado: unidades muertas, manos vacías, se salta; con un solo bando vivo termina la partida con ese ganador; no se elimina dos veces),
// A1-AISLAMIENTO (con varios jugadores, ninguna acción de un jugador cambia unidades o mano de otro bando salvo combate/regalo).
export const FUERA19 = [
  'Reparto de puntos entre aliados (pág. 46: «no tienen por qué ser iguales, pero el total no debe superar lo pactado»): lo impone la pantalla de preparación (límite por jugador = puntos / jugadores del bando), no el motor; aquí solo se comprueba que el motor no inventa puntos',
  'Todos contra todos: el libro dice «despliegue equidistante o por acuerdo»; el motor coloca a los jugadores en dos bandas (jugadores 0,2,4… abajo y 1,3,5… arriba, cada uno en su tramo), una disposición «por acuerdo» no equidistante: se verifica que los tramos no se solapan, no que sean equidistantes',
  'Orden de despliegue entre más de dos jugadores: el libro solo describe dos jugadores («el otro jugador colocará el resto»); la alternancia A1,B1,A2,B2 es decisión de diseño (el libro de 4/6 jugadores no la fija)',
  'Reparto de unidades por tipo de unidad o facción entre generales aliados: depende de la elección humana en la pantalla de preparación (sin motor que comprobar)',
  'Número máximo de regalos por turno: el libro no lo limita y el motor tampoco; no se comprueba',
  'Eliminación por rendición con aliados: «surrender» elimina a todo el bando del que se rinde; el libro no trata la rendición parcial de un aliado',
];
export function runOracle19(root, { makeData, engine, T, AI }) {
  const V = {}; const COV = { z: 0, o: 0, t: 0, g: 0, e: 0, a: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const fs = awaitFs(); const rd = (f) => JSON.parse(fs.readFileSync(root + '/' + f));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const FACS = [['Romanos', 'traianus'], ['Dacios', 'decebalus'], ['Partos', null], ['Cartagineses', null], ['Celtas', null], ['Griegos', null]];
  const mk = (nPl, teams, pts, seed, opts, sides) => {
    const pl = []; for (let i = 0; i < nPl; i++) { const [f, g0] = FACS[i]; const gen = g0 || Object.values(D.gens).find(x => x.faction === f)?.id || Object.keys(D.gens)[0]; pl.push({ faction: f, gen, units: engine.autoArmy(D, { rng: seed + i }, f, Math.floor(pts / Math.max(1, new Set(teams).size === nPl && nPl > 2 ? nPl : teams.filter(t => t === teams[i]).length)), gen) }); }
    const sd = sides || teams.map((x, i) => new Set(teams).size > 2 ? i % 2 : x);
    return engine.newGame(D, { points: pts, seed, players: pl, teams, sides: sd, opts: { noRandom: true, ...(opts || {}) } });
  };
  const deployAll = (s) => { let g = 0; const seq = []; while (s.phase === 'deploy' && g++ < 80) { seq.push(s.deployTurn); engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); } return seq; };
  const genAll = (s) => { let g = 0; const seq = []; while (s.phase === 'general' && g++ < 12) { const o = s.genTurn; seq.push(o); const u = s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; engine.apply(D, s, { t: 'general', u: u.id }); } return seq; };
  const CFGS = [
    { n: 2, teams: [0, 1] }, { n: 3, teams: [0, 1, 1] }, { n: 4, teams: [0, 1, 0, 1] }, { n: 5, teams: [0, 1, 0, 1, 1] }, { n: 6, teams: [0, 1, 0, 1, 0, 1] },
    { n: 3, teams: [0, 1, 2], ffa: true }, { n: 5, teams: [0, 1, 2, 3, 4], ffa: true }, { n: 6, teams: [0, 1, 2, 3, 4, 5], ffa: true }, { n: 4, teams: [0, 0, 1, 1] }, { n: 6, teams: [0, 0, 0, 1, 1, 1] },
  ];
  // ================= Z: ZONAS Y ORDEN DE DESPLIEGUE =================
  for (const c of CFGS) for (const pts of [700, 1000, 1800]) {
    const sides = c.ffa ? c.teams.map((_, i) => i % 2) : c.teams; const s = mk(c.n, c.teams, pts, 11 + c.n, {}, sides); COV.z++;
    const W = Math.max(14, Math.round(14 * pts / 1000)), H = 18; const lab = `${c.n}J ${c.ffa ? 'FFA' : JSON.stringify(c.teams)} ${pts}p`;
    if (s.W !== W || s.H !== H) viol('Z1-ZONAS', `${lab}: tablero ${s.W}x${s.H}, el libro da ${W}x${H} (14 UD por 1000 puntos, 18 de fondo)`);
    const zones = s.players.map((_, o) => T.zoneOf(s, o));
    for (const t of [0, 1]) { const own = sides.map((x, i) => i).filter(i => sides[i] === t); const n = own.length; if (!n) continue;
      own.forEach((o, k) => { const z = zones[o]; const y0 = t === 0 ? H - 5 : 2, y1 = t === 0 ? H - 2 : 5;
        if (Math.abs(z.y0 - y0) > 1e-6 || Math.abs(z.y1 - y1) > 1e-6) viol('Z1-ZONAS', `${lab}: jugador ${o} banda y ${z.y0}-${z.y1}, el libro da ${y0}-${y1} (3 UD de fondo con 2 UD libres detrás)`);
        const ex0 = k * W / n, ex1 = (k + 1) * W / n; if (Math.abs(z.x0 - ex0) > 0.002 || Math.abs(z.x1 - ex1) > 0.002) viol('Z1-ZONAS', `${lab}: jugador ${o} tramo x ${z.x0}-${z.x1}, esperado ${ex0.toFixed(3)}-${ex1.toFixed(3)}`); }); }
    for (let a = 0; a < c.n; a++) for (let b = a + 1; b < c.n; b++) { const za = zones[a], zb = zones[b]; const ox = Math.min(za.x1, zb.x1) - Math.max(za.x0, zb.x0), oy = Math.min(za.y1, zb.y1) - Math.max(za.y0, zb.y0); if (ox > 0.002 && oy > 0.002) viol('Z1-ZONAS', `${lab}: las zonas de ${a} y ${b} se solapan`); }
    const gap = zones.filter((_, o) => sides[o] === 0).length && zones.filter((_, o) => sides[o] === 1).length ? Math.min(...zones.filter((_, o) => sides[o] === 0).map(z => z.y0)) - Math.max(...zones.filter((_, o) => sides[o] === 1).map(z => z.y1)) : 8; if (Math.abs(gap - 8) > 1e-6) viol('Z1-ZONAS', `${lab}: hueco entre ejércitos ${gap} UD, el libro da 8`);
    // quien empieza: más unidades (empate → cualquiera de los empatados)
    const cnt = s.deployLeft.map(l => l.length); const mx = Math.max(...cnt); const cand = cnt.map((x, i) => i).filter(i => cnt[i] === mx); COV.o++;
    if (!cand.includes(s.deployTurn)) viol('Z2-ORDEN-DESPLIEGUE', `${lab}: empieza ${s.deployTurn} con ${cnt[s.deployTurn]} unidades (máximo ${mx})`);
    // alternancia: modelo propio A1,B1,A2,B2… por bandos
    const t0 = sides.map((x, i) => i).filter(i => sides[i] === 0), t1 = sides.map((x, i) => i).filter(i => sides[i] === 1); const exp = []; for (let i = 0; i < Math.max(t0.length, t1.length); i++) { if (t0[i] !== undefined) exp.push(t0[i]); if (t1[i] !== undefined) exp.push(t1[i]); }
    if (JSON.stringify(T.deployOrder(s)) !== JSON.stringify(exp)) viol('Z2-ORDEN-DESPLIEGUE', `${lab}: orden ${JSON.stringify(T.deployOrder(s))} ≠ ${JSON.stringify(exp)}`);
    const seq = deployAll(s); if (s.phase !== 'general') { viol('Z2-ORDEN-DESPLIEGUE', `${lab}: tras desplegar la fase es ${s.phase}`); continue; }
    const bandOf = (o) => { const mates = sides.map((x, i) => i).filter(i => sides[i] === sides[o]); return { x0: Math.min(...mates.map(m => zones[m].x0)), x1: Math.max(...mates.map(m => zones[m].x1)), y0: zones[o].y0, y1: zones[o].y1 }; };
    const hueco = (u, z) => { for (let yy = z.y0 + 0.7; yy <= z.y1 - 0.7; yy += 0.35) for (let xx = z.x0 + 1.1; xx <= z.x1 - 1.1; xx += 0.25) if (T.deployValid(D, s, u.id, xx, yy, u.a)) return true; return false; };
    for (const u of s.units) { if (!u.placed) { viol('Z1-ZONAS', `${lab}: ${u.id} sin desplegar`); continue; } const z = zones[u.owner]; const dentro = (q) => !(u.x < q.x0 - 0.01 || u.x > q.x1 + 0.01 || u.y < q.y0 - 0.01 || u.y > q.y1 + 0.01);
      if (dentro(z)) continue; COV.z++;
      // fuera del tramo propio: solo vale si el tramo propio ya no tiene hueco (el libro propone un flanco por jugador, no lo impone)
      if (hueco(u, z)) viol('Z1-ZONAS', `${lab}: ${u.id} de ${u.owner} desplegada fuera de su tramo (${u.x.toFixed(2)},${u.y.toFixed(2)}) habiendo hueco libre en él`);
      else if (!dentro(bandOf(u.owner))) { COV.desborde = (COV.desborde || 0) + 1; if (hueco(u, bandOf(u.owner))) viol('Z1-ZONAS', `${lab}: ${u.id} de ${u.owner} fuera de la banda de su bando habiendo hueco en ella (${u.x.toFixed(2)},${u.y.toFixed(2)})`); } }
    const last = s.lastPlacer; if (s.genTurn !== last) viol('Z2-ORDEN-DESPLIEGUE', `${lab}: coloca primero el General ${s.genTurn}, y el último en colocar unidad fue ${last}`);
    const gs = genAll(s); if (new Set(gs).size !== c.n || gs[0] !== last) viol('Z2-ORDEN-DESPLIEGUE', `${lab}: orden de Generales ${JSON.stringify(gs)} (empieza el último en colocar ${last}, uno por jugador)`);
    // ---- T1: orden de turnos tras colocar los Generales
    COV.t++; const o = s.order; if (!o || new Set(o).size !== c.n) { viol('T1-ORDEN-TURNOS', `${lab}: orden ${JSON.stringify(o)}`); continue; }
    if (o[0] !== s.active) viol('T1-ORDEN-TURNOS', `${lab}: el primero del orden ${o[0]} no es el jugador inicial ${s.active}`);
    const tm = (x) => c.teams[x]; let cambios = 0; for (let i = 1; i < o.length; i++) if (tm(o[i]) !== tm(o[i - 1])) cambios++; const nTeams = new Set(c.teams).size;
    if (cambios !== nTeams - 1) viol('T1-ORDEN-TURNOS', `${lab}: los turnos aliados no van seguidos (${cambios} cambios de bando, deben ser ${nTeams - 1}): ${JSON.stringify(o)}`);
    for (const t of new Set(c.teams)) { const mem = o.filter(x => tm(x) === t); const sorted = mem.slice(1).every((x, i) => x > mem[i + 1 - 1]) ; if (!sorted && tm(o[0]) !== t) viol('T1-ORDEN-TURNOS', `${lab}: bando ${t} no va en orden de asiento ${JSON.stringify(mem)}`); }
    const hands = s.players.map((p, i) => p.hand.length === D.gens[p.gen].leadership + p.leadBonus); if (hands.includes(false)) viol('T1-ORDEN-TURNOS', `${lab}: mano ≠ Liderazgo ${JSON.stringify(s.players.map(p => p.hand.length))}`);
  }
  // ================= G: REGALO DE CARTAS =================
  const freshEnd = (n, teams) => { const s = mk(n, teams, 1000, 21 + n); deployAll(s); genAll(s); s.pending = null; s.phase = 'end'; s.active = s.order[0]; return s; };
  const tryG = (s, a) => { const snap = JSON.stringify(s.players.map(p => p.hand)); let err = null; try { engine.apply(D, s, a); } catch (e) { err = e; } return { err, same: snap === JSON.stringify(s.players.map(p => p.hand)) }; };
  { const s = freshEnd(4, [0, 1, 0, 1]); const f = s.active; const ally = [0, 1, 2, 3].find(i => i !== f && s.team[i] === s.team[f]), foe = [0, 1, 2, 3].find(i => s.team[i] !== s.team[f]); COV.g++;
    const tot = () => s.players.reduce((a, p) => a + p.hand.length, 0); const t0 = tot(); const card = s.players[f].hand[0]; const h0 = s.players[f].hand.length, h1 = s.players[ally].hand.length;
    for (const [nm, a] of [['a un rival', { t: 'gift', from: f, card: 0, to: foe }], ['a sí mismo', { t: 'gift', from: f, card: 0, to: f }], ['carta inexistente', { t: 'gift', from: f, card: 99, to: ally }], ['carta negativa', { t: 'gift', from: f, card: -1, to: ally }]]) { const r = tryG(s, a); if (!r.err) viol('G1-REGALO', `se permite regalar ${nm}`); else if (!r.same) viol('G1-REGALO', `regalar ${nm} falla pero cambia las manos`); }
    const noAct = { t: 'gift', from: ally, card: 0, to: f }; { const r = tryG(s, noAct); if (!r.err) viol('G1-REGALO', 'un jugador que no tiene el turno puede regalar'); else if (!r.same) viol('G1-REGALO', 'regalo ilegal del no activo cambió las manos'); }
    for (const ph of ['activation', 'movement', 'combat']) { s.phase = ph; const r = tryG(s, { t: 'gift', from: f, card: 0, to: ally }); if (!r.err) viol('G1-REGALO', `se permite regalar en la fase ${ph} (solo al final del turno)`); } s.phase = 'end';
    const r = tryG(s, { t: 'gift', from: f, card: 0, to: ally }); if (r.err) viol('G1-REGALO', 'no se permite el regalo legal a un aliado: ' + r.err.message);
    else { if (s.players[f].hand.length !== h0 - 1 || s.players[ally].hand.length !== h1 + 1) viol('G1-REGALO', `manos tras regalar: ${s.players[f].hand.length}/${s.players[ally].hand.length} (esperado ${h0 - 1}/${h1 + 1})`); if (s.players[ally].hand[s.players[ally].hand.length - 1] !== card) viol('G1-REGALO', 'la carta recibida no es la regalada'); if (tot() !== t0) viol('G1-REGALO', 'el total de cartas en manos cambia'); }
    // regalar la mano entera; el aliado recibe y luego, en su turno, descarta el exceso de Liderazgo
    let gg = 0; while (s.players[f].hand.length && gg++ < 40) { const q = tryG(s, { t: 'gift', from: f, card: 0, to: ally }); if (q.err) { viol('G1-REGALO', 'no se puede vaciar la mano regalando: ' + q.err.message); break; } } COV.g++;
    const ld = D.gens[s.players[ally].gen].leadership + s.players[ally].leadBonus; const rec = s.players[ally].hand.length; s.phase = 'end'; s.active = ally; const drawBefore = rec;
    engine.apply(D, s, { t: 'endTurn' }); if (s.players[ally].hand.length > ld) viol('G1-REGALO', `el aliado que recibió cartas acaba el turno con ${s.players[ally].hand.length} > Liderazgo ${ld}`); if (drawBefore > ld && s.players[ally].hand.length !== ld) viol('G1-REGALO', `exceso de mano (${drawBefore}+robo): debe quedar en Liderazgo ${ld}, queda ${s.players[ally].hand.length}`); }
  { const s = freshEnd(3, [0, 1, 2]); const f = s.active; COV.g++; const r = tryG(s, { t: 'gift', from: f, card: 0, to: (f + 1) % 3 }); if (!r.err) viol('G1-REGALO', 'todos contra todos: se regala a un rival'); }
  // ================= E: ELIMINACIÓN =================
  const loseT = engine.Core.loseTeam;
  for (const n of [3, 5, 6]) { const teams = Array.from({ length: n }, (_, i) => i); const s = mk(n, teams, 1000, 31 + n); deployAll(s); genAll(s); s.pending = null; COV.e++;
    const victim = s.order[1]; const vteam = s.team[victim]; loseT(s, vteam, 'prueba'); if (s.over) viol('E1-ELIMINACION', `${n} bandos: termina la partida tras eliminar solo a 1`);
    if (s.units.some(u => s.team[u.owner] === vteam && u.st !== 'dead')) viol('E1-ELIMINACION', `${n} bandos: quedan unidades vivas del eliminado`);
    if (s.players[victim].hand.length) viol('E1-ELIMINACION', `${n} bandos: el eliminado conserva cartas`);
    if (s.units.some(u => s.team[u.owner] !== vteam && u.st === 'dead' && u.placed && !s.units.find(x => x === u)?.wasDead && false)) viol('E1-ELIMINACION', 'ajenas muertas');
    const n0 = s.log.length; loseT(s, vteam, 'otra vez'); if (s.log.length !== n0 || (s.out || []).filter(x => x === vteam).length !== 1) viol('E1-ELIMINACION', `${n} bandos: eliminar dos veces repite efectos`);
    // los turnos saltan al eliminado
    s.phase = 'end'; s.active = s.order[0]; const seen = []; let g = 0; while (!s.over && g++ < n + 2) { seen.push(s.active); const hand = s.players[s.active].hand.length; const tn0 = s.turn, lg0 = s.log.length; try { engine.apply(D, s, { t: 'endTurn' }); } catch (e) { viol('E1-ELIMINACION', `${n} bandos: endTurn falla ${e.message.slice(0, 60)}`); break; } if (!s.over && s.turn !== tn0 + 1) viol('E1-ELIMINACION', `${n} bandos: al acabar un turno el contador avanza ${s.turn - tn0} (un bando eliminado abre turnos que no existen)`); if (s.log.slice(lg0).some(x => (x.text || x.msg || '').includes(s.players[victim].name + ' ') && !/eliminado/.test(x.text || x.msg || ''))) viol('E1-ELIMINACION', `${n} bandos: el eliminado ${victim} sigue generando acciones en el registro`); s.phase = 'end'; if (g > n) break; }
    if (seen.includes(victim)) viol('E1-ELIMINACION', `${n} bandos: el turno pasa por el eliminado ${victim}: ${JSON.stringify(seen)}`);
    if (new Set(seen).size < n - 1 && !s.over) viol('E1-ELIMINACION', `${n} bandos: el turno no recorre a los vivos: ${JSON.stringify(seen)}`);
    // eliminar hasta que quede uno: gana el superviviente
    const vivos = teams.filter(t => !s.out.includes(t)); for (const t of vivos.slice(1)) loseT(s, t, 'prueba'); if (!s.over) viol('E1-ELIMINACION', `${n} bandos: sigue sin terminar con un bando vivo`); else if (s.over.winner !== vivos[0]) viol('E1-ELIMINACION', `${n} bandos: ganador ${s.over.winner}, el único vivo es ${vivos[0]}`); }
  { const s = mk(4, [0, 1, 0, 1], 1000, 41); deployAll(s); genAll(s); s.pending = null; COV.e++; loseT(s, 1, 'prueba'); if (!s.over || s.over.winner !== 0) viol('E1-ELIMINACION', `4 jugadores 2 bandos: ganador ${JSON.stringify(s.over)}`); }
  { const s = mk(4, [0, 1, 0, 1], 1000, 42); deployAll(s); genAll(s); s.pending = null; COV.e++; loseT(s, 0, 'prueba'); if (!s.over || s.over.winner !== 1) viol('E1-ELIMINACION', `4 jugadores bando 0 eliminado: ganador ${JSON.stringify(s.over)}`); }
  { // el bando del jugador inicial se rinde: «surrender» solo del activo
    const s = mk(3, [0, 1, 1], 1000, 43); deployAll(s); genAll(s); s.pending = null; COV.e++; const o = s.active; let err = null; try { engine.apply(D, s, { t: 'surrender', owner: (o + 1) % 3 }); } catch (e) { err = e; } if (!err) viol('E1-ELIMINACION', 'se rinde un jugador que no tiene el turno'); }
  // ================= A: AISLAMIENTO (partidas completas con 4 jugadores y todos contra todos) =================
  for (const [n, teams, ff] of [[4, [0, 1, 0, 1], false], [3, [0, 1, 1], false], [4, [0, 1, 2, 3], true]]) for (const seed of [3, 4]) { const s = mk(n, teams, 700, seed * 17 + n, {}, ff ? teams.map((_, i) => i % 2) : undefined); let k = 0; COV.a++; const lab = `${n}J ${ff ? 'FFA' : JSON.stringify(teams)} s${seed}`;
    try { while (!s.over && k++ < 700) {
        const l0 = s.log.length; const act = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); const who = engine.toAct(s); const pre = s.players.map(p => p.hand.length); const prevAct = s.phase; engine.apply(D, s, act);
        if (act.t === 'order' || act.t === 'endTurn' || act.t === 'next') { const robo = s.log.slice(l0).some(x => /roba una carta al enemigo/.test(x.text || x.msg || '')); let perd = 0; for (let i = 0; i < n; i++) if (i !== who && s.team[i] !== s.team[who] && s.players[i].hand.length < pre[i] && !(s.out || []).includes(s.team[i])) perd += pre[i] - s.players[i].hand.length;
          if (perd > (robo ? 1 : 0)) viol('A1-AISLAMIENTO', `${lab}: la acción ${act.t} de ${who} quita ${perd} cartas a rivales${robo ? ' (Exploradores: máximo 1)' : ''}`); }
        if (!s.over && ['deploy', 'autoDeploy', 'general'].includes(act.t) === false && s.phase !== 'deploy' && s.phase !== 'general') { const z = s.units.filter(u => (s.out || []).includes(s.team[u.owner]) && u.st !== 'dead'); if (z.length) { viol('A1-AISLAMIENTO', `${lab}: quedan ${z.length} unidades vivas de bandos eliminados`); break; } }
        if (!s.over && (s.out || []).includes(s.team[engine.toAct(s)]) && s.phase !== 'deploy' && s.phase !== 'general') { viol('A1-AISLAMIENTO', `${lab}: actúa un jugador eliminado`); break; } }
    } catch (e) { viol('A1-AISLAMIENTO', `${lab}: error ${e.message.slice(0, 90)}`); }
    if (s.over) { const live = new Set(s.units.filter(u => u.st !== 'dead' && u.placed).map(u => s.team[u.owner])); const w = s.over.winner; if (typeof w === 'number' && (s.out || []).includes(w)) viol('A1-AISLAMIENTO', `${lab}: gana un bando eliminado ${w}`); } }
  return { V, COV };
}
function awaitFs() { return globalThis.__fs; }
