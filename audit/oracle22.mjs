// Oráculo 22: ATAQUE A DISTANCIA (libro pág. 7, 25-28, 48 y resumen de modificadores pág. 52). Independiente del motor: la geometría, los dados y la moral se recalculan aquí.
// IDs: S1-ELEGIBILIDAD (fase, jugador, activa, una vez, trabadas, huida, movimiento normal/forzado, artillería, carga), S2-ALCANCE (centro del borde frontal → parte más cercana; ≤ alcance; corta ≤ mitad),
// S3-ARCO (media unidad frontal, 180º), S4-LDV (cualquier unidad en la línea → −1/−1, una sola vez), S5-LADO (flanco −1, retaguardia −2, forzada/huida −2, esquina y empate),
// S6-DADOS (4 corta / 2 larga; impacto = d+A > D1, 6 siempre, 1 nunca; herida con los impactos y D2), S7-MODIFICADORES (−1 por 3 heridas, oficial, LdV; cuadro −1, muro +1, héroe +1, oficial),
// S8-CONSECUENCIAS (heridas acumuladas, eliminación, chequeo de moral con sus modificadores, 1 siempre éxito, rota→huida), S9-UNA-VEZ (marca disparada y objetivo único).
export const FUERA22 = [
  'Terreno y altura en el disparo (bosque, montaña, villa, colinas, vado, fortaleza): lo cubren los oráculos 1, 12, 13 y 15',
  'Visibilidad limitada/niebla y unidades ocultas: lo cubre el oráculo 1 (opciones de escenario)',
  'Obstrucción parcial de la línea de visión (obstáculo que tapa solo parte del objetivo): el libro no precisa si basta ver una parte; el motor aplica «basta una parte sin obstáculo» y el oráculo solo prueba obstrucción total y línea despejada',
  'Origen de la línea de visión: el semiplano de los 180º pasa por el centro de la carta del tirador (mitad frontal); no se prueba cada punto de origen posible dentro de esa mitad',
  'Esquina del objetivo: el libro dice «lado más cercano» sin definirlo; el oráculo (y el motor) toman el lado cuyo eje presenta mayor separación al atacante (el que más «mira» al tirador) y el empate lo decide el defensor',
  'Marcha forzada o huida combinadas con retaguardia: el libro (pág. 28) da un único −2 en la defensa y el motor aplica el mismo criterio sin acumular en la moral aunque el resumen las liste por separado',
  'Eventos aleatorios y de mano en el disparo (Disparos certeros, Mala visión, A cubierto, Cambia el viento…): los comprueba el oráculo 7',
  'Habilidades Profesionales (repetir 1), Precisión (6 doble), Jabalinas y generales con repetición: oráculos 1, 7 y 8',
  'Disparo desde fortalezas y a estructuras (piedras, fuego): oráculo 13',
  'Marcadores de formación ampliada del objetivo para medir el alcance: se prueba que ampliar nunca reduce el alcance y que a veces lo amplía, no la geometría exacta de cada sección',
];
import fs from 'fs'; import path from 'path';
export function runOracle22(root, { makeData, engine, T, K, G }) {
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
  // ---------- geometría propia ----------
  const UW = 2.0, UD = 1.27; const hd = UD / 2, hw = UW / 2;
  const fw = (a) => ({ x: Math.cos(a), y: Math.sin(a) }), rt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
  const front = (p) => { const f = fw(p.a); return { x: p.x + f.x * hd, y: p.y + f.y * hd }; };
  const local = (r, P) => { const f = fw(r.a), s = rt(r.a); const dx = P.x - r.x, dy = P.y - r.y; return { f: dx * f.x + dy * f.y, s: dx * s.x + dy * s.y }; };
  const nearest = (P, r) => { const l = local(r, P); const lf = Math.max(-hd, Math.min(hd, l.f)), ls = Math.max(-hw, Math.min(hw, l.s)); const f = fw(r.a), s = rt(r.a); return { x: r.x + f.x * lf + s.x * ls, y: r.y + f.y * lf + s.y * ls, l, lf, ls }; };
  const corners = (r) => { const f = fw(r.a), s = rt(r.a); const o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) o.push({ x: r.x + f.x * hd * a + s.x * hw * b, y: r.y + f.y * hd * a + s.y * hw * b }); return o; };
  const PEN = { front: 0, left: 1, right: 1, back: 2 };
  const sideInfo = (P, r) => { const n = nearest(P, r); const { f, s } = n.l; const eps = 1e-6; const inF = Math.abs(f) <= hd + eps, inS = Math.abs(s) <= hw + eps; if (inF && inS) return { inside: true };
    if (!inF && inS) return { pen: f > 0 ? 0 : 2 }; if (inF && !inS) return { pen: 1 };
    const pf = Math.abs(f) - hd, ps = Math.abs(s) - hw; if (Math.abs(pf - ps) < 0.05) return { pen: Math.min(f > 0 ? 0 : 2, 1), tie: true }; return { pen: pf > ps ? (f > 0 ? 0 : 2) : 1 }; };
  const segHitsRect = (p, q, r) => { // segmento p→q corta el rectángulo r (muestreo fino, independiente del motor)
    for (let i = 0; i <= 120; i++) { const k = i / 120; const P = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; const l = local(r, P); if (Math.abs(l.f) < hd - 1e-3 && Math.abs(l.s) < hw - 1e-3) return true; } return false; };
  // ================= S1: ELEGIBILIDAD =================
  { const E = (nombre, esp, ed) => { const { s, a, t } = world(1, ed?.card || ARQ, PAS, A0, T0, ed?.a, ed?.t); if (ed?.f) ed.f(s, a, t); const got = tg(s, a).some(x => x.target === t.id); cov('s1'); if (got !== esp) viol('S1-ELEGIBILIDAD', `${nombre}: el motor ${got ? 'permite' : 'impide'} disparar y el libro ${esp ? 'lo permite' : 'lo impide'}`); };
    E('base: tirador activo sin moverse', true);
    E('fase de movimiento', false, { f: (s) => { s.phase = 'movement'; } }); E('fase de combate', false, { f: (s) => { s.phase = 'combat'; } });
    E('jugador no activo', false, { f: (s) => { s.active = 1; } }); E('unidad no activada', false, { a: { act: false } });
    E('ya disparó', false, { a: { shot: true } }); E('tirador en huida', false, { a: { st: 'flee' } });
    E('movimiento reducido (permitido)', true, { a: { mode: 'reduced', moved: 1 } }); E('movimiento normal sin hostigadores', false, { a: { mode: 'normal', moved: 2 } });
    E('marcha forzada', false, { a: { mode: 'forced', forced: true, moved: 4 } }); E('hostigadores con movimiento normal', true, { card: HOS, a: { mode: 'normal', moved: 2 } });
    E('hostigadores con marcha forzada', false, { card: HOS, a: { mode: 'forced', forced: true, moved: 6 } });
    E('balista sin mover', true, { card: BAL }); E('balista tras mover (reducido)', false, { card: BAL, a: { mode: 'reduced', moved: 1 } });
    E('tras cargar', false, { a: { charged: true } });
    E('tirador trabado', false, { f: (s, a, t) => { const e = s.units.find(x => x.owner === 1 && x !== t && !x.gen); Object.assign(e, base, { card: LEG, x: 7, y: 13.3, a: Math.PI / 2, st: 'ok' }); s.links.push({ a: a.id, b: e.id, init: e.id, fresh: false, touchA: { front: 2, back: 0, left: 0, right: 0 }, touchB: { front: 2, back: 0, left: 0, right: 0 } }); } });
    E('objetivo trabado', false, { f: (s, a, t) => { const e = s.units.find(x => x.owner === 0 && x !== a && !x.gen); Object.assign(e, base, { card: LEG, x: 7, y: 6.7, a: -Math.PI / 2, st: 'ok' }); s.links.push({ a: t.id, b: e.id, init: e.id, fresh: false, touchA: { front: 2, back: 0, left: 0, right: 0 }, touchB: { front: 2, back: 0, left: 0, right: 0 } }); } });
    E('objetivo muerto', false, { t: { st: 'dead' } }); E('objetivo aliado', false, { t: { owner: 0 } });
    { const { s, a } = world(1, LEG, PAS, A0, T0); cov('s1'); if (tg(s, a).length) viol('S1-ELEGIBILIDAD', 'una unidad sin ataque a distancia (legionarios) tiene objetivos de disparo'); } }
  // ================= S2/S3/S5: GEOMETRÍA (aleatoria, motor vs. cálculo propio) =================
  { let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 700; i++) { const pa = { x: 7 + (rnd() - 0.5) * 2, y: 10 + rnd() * 3, a: -Math.PI / 2 + (rnd() - 0.5) * 1.2 }; const pt = { x: 1.5 + rnd() * 11, y: 3 + rnd() * 9, a: (rnd() - 0.5) * 2 * Math.PI };
      const { s, a, t } = world(2 + (i % 5), ARQ, PAS, pa, pt); const P = front(pa); const n = nearest(P, pt); const dist = Math.hypot(n.x - P.x, n.y - P.y); const si = sideInfo(P, pt); if (si.inside) continue;
      if (corners(pt).some(c => c.x < 0 || c.x > 14 || c.y < 0 || c.y > 18)) continue; if (Math.hypot(pa.x - pt.x, pa.y - pt.y) < 2.2) continue; // sin solapes
      const fa = fw(pa.a); const inFront = corners(pt).concat([{ x: pt.x, y: pt.y }, { x: n.x, y: n.y }]).some(c => (c.x - pa.x) * fa.x + (c.y - pa.y) * fa.y >= -1e-9); // media unidad frontal: semiplano que pasa por el centro de la carta
      const row = tg(s, a).find(x => x.target === t.id); const exp = inFront && dist <= RNG + 1e-9; cov('s2'); const near = Math.abs(dist - RNG) < 0.02; if (near) continue;
      if (!!row !== exp) { if (process.env.DBG) console.log(JSON.stringify({ pa, pt, inFront })); viol(inFront ? 'S2-ALCANCE' : 'S3-ARCO', `dist ${dist.toFixed(2)} (alcance ${RNG}), delante ${inFront}: el motor ${row ? 'permite' : 'impide'} el disparo y el libro ${exp ? 'lo permite' : 'lo impide'}`); continue; }
      if (!row) continue; cov('s2b');
      if (Math.abs(row.dist - dist) > 0.011) viol('S2-ALCANCE', `distancia medida ${row.dist} y la correcta ${dist.toFixed(2)}`);
      if (Math.abs(dist - RNG / 2) > 0.02 && row.short !== (dist <= RNG / 2)) viol('S2-ALCANCE', `dist ${dist.toFixed(2)}: ataque a ${row.short ? 'corta' : 'larga'} distancia con alcance ${RNG} (corta ≤ ${RNG / 2})`);
      if (!si.tie) { const pe = PEN[row.side]; cov('s5'); if (pe !== si.pen) viol('S5-LADO', `lado ${row.side} (penalización ${pe}) y el libro da ${si.pen}`); } else if (PEN[row.side] !== si.pen) viol('S5-LADO', `empate de esquina: el motor da ${PEN[row.side]} y decide el defensor (${si.pen})`); } }
  // alcance exacto en el borde (frontal): ≤ alcance sí, > alcance no
  for (const [d, esp] of [[RNG - 0.01, true], [RNG, true], [RNG + 0.02, false], [RNG / 2 - 0.01, 'short'], [RNG / 2 + 0.02, 'long']]) { const { s, a, t } = world(3, ARQ, PAS, A0, { x: 7, y: 12 - hd - d - hd, a: Math.PI / 2 }); const row = tg(s, a).find(x => x.target === t.id); cov('s2c');
    if (typeof esp === 'boolean') { if (!!row !== esp) viol('S2-ALCANCE', `objetivo a ${d.toFixed(2)} UD (alcance ${RNG}): el motor ${row ? 'permite' : 'impide'}`); } else if (!row || row.short !== (esp === 'short')) viol('S2-ALCANCE', `objetivo a ${d.toFixed(2)} UD: debería ser ataque a ${esp === 'short' ? 'corta' : 'larga'} distancia`); }
  { let only = 0, bad = 0; for (let dx = 0; dx <= 7; dx += 0.25) { const ty = 12 - hd - 7.4 - hd; const pt = { x: 7 + dx, y: ty, a: Math.PI / 2 }; const r0 = world(3, ARQ, PAS, A0, pt); const r1 = world(3, ARQ, PAS, A0, pt, null, { ext: { l: 1, r: 1 } }); const g0 = !!tg(r0.s, r0.a).find(x => x.target === r0.t.id), g1 = !!tg(r1.s, r1.a).find(x => x.target === r1.t.id); cov('s2c'); if (g0 && !g1) bad++; if (g1 && !g0) only++; }
    if (bad) viol('S2-ALCANCE', 'un objetivo con secciones ampliadas deja de alcanzarse aunque sin ellas sí (se mide a cualquier parte, también a los marcadores de ampliación)'); if (!only) viol('S2-ALCANCE', 'las secciones ampliadas del objetivo nunca amplían el alcance: el libro mide hasta «sus marcadores de formación ampliada»'); }
  // ================= S4: LÍNEA DE VISIÓN =================
  const blockers = (n, side, kind) => (s, a, t) => { const es = s.units.filter(x => x !== a && x !== t && !x.gen).slice(0, n); es.forEach((e, i) => { Object.assign(e, base, { card: LEG, owner: kind === 'foe' ? 1 : 0, x: 7 + (side || 0), y: 10.2 - i * 1.5, a: -Math.PI / 2, st: 'ok', placed: true }); }); };
  for (const [nom, n, side, kind, obs] of [['sin obstáculos', 0, 0, 'friend', false], ['una amiga en la línea', 1, 0, 'friend', true], ['una enemiga en la línea', 1, 0, 'foe', true], ['dos en la línea', 2, 0, 'friend', true], ['una amiga fuera de la línea', 1, 4, 'friend', false]]) { const { s, a, t } = world(4, ARQ, DUR, A0, { x: 7, y: 6.5, a: Math.PI / 2 }); blockers(n, side, kind)(s, a, t); const row = tg(s, a).find(x => x.target === t.id); cov('s4'); if (!row) { viol('S4-LDV', `${nom}: sin objetivo disponible`); continue; } if (row.obstructed !== obs) viol('S4-LDV', `${nom}: línea ${row.obstructed ? 'obstruida' : 'libre'}; el libro la da ${obs ? 'obstruida' : 'libre'}`);
    // efecto en las tiradas: −1/−1 una sola vez (independiente del número de obstáculos)
    let bad = 0, tot = 0; for (let k = 0; k < 24; k++) { const c = clone(s); const lg = fire(c, a.id, t.id, 100 + k); const L = lg.find(x => x.kind === 'shoot'); if (!L) continue; const Aatk = Math.max(1, ATK - (obs ? 1 : 0)); const Hh = (L.rolls || []).filter(r => r === 6 || (r !== 1 && r + Aatk > card(DUR).def[0])).length; tot++; if (Hh !== L.hits) bad++; }
    if (bad) viol('S4-LDV', `${nom}: ${bad}/${tot} disparos con un número de impactos incompatible con ataque ${ATK}${obs ? '−1' : ''} contra defensa ${card(DUR).def[0]}`); }
  // ================= S6/S7/S8: DADOS, MODIFICADORES Y CONSECUENCIAS =================
  const check = (nom, w, atkMod, defMod, moralExtra, N, opt = {}) => { const dTarget = card(opt.tc || DUR); // w: función (seed) → escenario; esperado: ataque ATK+atkMod (mín. 1), defensa dTarget.def + defMod (mín. 1)
    for (let k = 0; k < N; k++) { const { s, a, t } = w(k); const c = clone(s); const lg = fire(c, a.id, t.id, 500 + k); const L = lg.find(x => x.kind === 'shoot'); if (!L) { viol('S6-DADOS', `${nom}: no se resolvió el disparo`); return; } cov('s6');
      const dist = opt.dist; const short = dist <= RNG / 2 + 1e-9; const nd = short ? 4 : 2; if (L.dice !== nd || (L.rolls || []).length !== nd) viol('S6-DADOS', `${nom}: ${L.dice} dados a ${short ? 'corta' : 'larga'} distancia (${dist} UD, alcance ${RNG}): el libro da ${nd}`);
      const Ah = Math.max(1, ATK + atkMod), D1 = Math.max(1, dTarget.def[0] + defMod), D2 = Math.max(1, dTarget.def[1] + defMod);
      const hits = (L.rolls || []).filter(r => r === 6 || (r !== 1 && r + Ah > D1)).length; if (hits !== L.hits) viol('S7-MODIFICADORES', `${nom}: ${L.hits} impactos con tiradas ${JSON.stringify(L.rolls)}; con ataque ${Ah} y defensa ${D1} son ${hits}`);
      if ((L.wr || []).length !== L.hits) viol('S6-DADOS', `${nom}: ${L.hits} impactos pero ${(L.wr || []).length} dados de herida`);
      const wd = (L.wr || []).filter(r => r === 6 || (r !== 1 && r + Ah > D2)).length; if (wd !== L.wounds) viol('S7-MODIFICADORES', `${nom}: ${L.wounds} heridas con tiradas ${JSON.stringify(L.wr)}; con ataque ${Ah} y defensa ${D2} son ${wd}`);
      const tt = c.units.find(x => x.id === t.id); const wasW = opt.wounds0 || 0; const exW = wasW + wd; const life = dTarget.life;
      if (exW >= life) { if (tt.st !== 'dead') viol('S8-CONSECUENCIAS', `${nom}: ${exW} heridas acumuladas (vida ${life}) y la unidad no es eliminada`); if (lg.some(x => x.kind === 'moral' && x.u === t.id)) viol('S8-CONSECUENCIAS', `${nom}: la unidad eliminada hace chequeo de moral`); continue; }
      if (tt.wounds !== exW) viol('S8-CONSECUENCIAS', `${nom}: heridas ${tt.wounds} y deberían ser ${exW}`);
      const mor = lg.find(x => x.kind === 'moral' && x.u === t.id);
      if (opt.st0 === 'flee') { if (mor) viol('S8-CONSECUENCIAS', `${nom}: una unidad en huida hace otro chequeo de moral (no hay estado peor que huida)`); if (tt.st !== 'flee') viol('S8-CONSECUENCIAS', `${nom}: la unidad en huida cambia de estado a ${tt.st}`); continue; }
      if (!wd) { if (mor) viol('S8-CONSECUENCIAS', `${nom}: chequeo de moral sin heridas en este ataque`); continue; }
      if (!mor) { viol('S8-CONSECUENCIAS', `${nom}: heridas y no hay chequeo de moral`); continue; }
      cov('s8'); const stBefore = opt.st0 || 'ok'; let m = dTarget.moral - exW - (stBefore !== 'ok' ? 1 : 0) - (opt.sidePenMoral || 0) - (opt.moralFlee || 0) - (opt.noOffMoral || 0) + (moralExtra || 0) + (opt.moralExtra || 0);
      if (mor.m !== m) viol('S8-CONSECUENCIAS', `${nom}: moral ${mor.m} y el resumen del libro da ${m} (moral ${dTarget.moral}, heridas ${exW}, lado −${opt.sidePenMoral || 0})`);
      const pass = mor.roll === 1 || mor.roll <= mor.m; if (!!mor.pass !== pass) viol('S8-CONSECUENCIAS', `${nom}: tirada ${mor.roll} contra ${mor.m}: el motor da ${mor.pass ? 'éxito' : 'fallo'}`);
      const exSt = pass ? stBefore : (stBefore === 'ok' ? 'broken' : 'flee'); if (tt.st !== exSt) viol('S8-CONSECUENCIAS', `${nom}: estado ${tt.st} tras el chequeo y el libro da ${exSt}`); } };
  const W = (ca, pa, pt, ea, et, ct) => (k) => world(10 + (k % 7), ca, ct || DUR, pa, pt, ea, et);
  const front0 = (d) => ({ x: 7, y: 12 - hd - d - hd, a: Math.PI / 2 }); // objetivo de frente a d UD del borde frontal
  check('corta distancia, de frente', W(ARQ, A0, front0(3)), 0, 0, 0, 30, { dist: 3 });
  check('larga distancia, de frente', W(ARQ, A0, front0(6)), 0, 0, 0, 30, { dist: 6 });
  check('justo a la mitad (corta)', W(ARQ, A0, front0(RNG / 2)), 0, 0, 0, 20, { dist: RNG / 2 });
  check('flanco (derecha)', W(ARQ, A0, { x: 7, y: 8.5, a: 0 }), 0, -1, 0, 30, { dist: 12 - hd - 8.5 - hw, sidePenMoral: 1 });
  check('retaguardia', W(ARQ, A0, { x: 7, y: 8.5, a: -Math.PI / 2 }), 0, -2, 0, 30, { dist: 12 - hd - 8.5 - hd, sidePenMoral: 2 });
  check('objetivo en marcha forzada', W(ARQ, A0, front0(3), null, { forced: true, mode: 'forced' }), 0, -2, 0, 30, { dist: 3, moralFlee: 2 });
  check('objetivo en huida', W(ARQ, A0, front0(3), null, { st: 'flee', wounds: 1 }), 0, -2, 0, 30, { dist: 3, wounds0: 1, st0: 'flee' });
  check('tirador con 3 heridas', W(ARQ, A0, front0(3), { wounds: 3 }), -1, 0, 0, 30, { dist: 3 });
  check('tirador con 6 heridas', W(ARQ, A0, front0(3), { wounds: 5 }), -1, 0, 0, 30, { dist: 3 });
  check('tirador con 2 heridas', W(ARQ, A0, front0(3), { wounds: 2 }), 0, 0, 0, 20, { dist: 3 });
  check('tirador sin oficial', W(ARQ, A0, front0(3), { noOff: true }), -1, 0, 0, 30, { dist: 3 });
  check('objetivo sin oficial', W(ARQ, A0, front0(3), null, { noOff: true }), 0, -1, 0, 30, { dist: 3, noOffMoral: 1 });
  check('objetivo con héroe', W(ARQ, A0, front0(3), null, { hero: true }), 0, 1, 0, 30, { dist: 3, moralExtra: 1 }); 
  check('objetivo en Muro de Escudos', W(ARQ, A0, front0(3), null, { form: 'muro' }), 0, 1, 0, 30, { dist: 3 });
  check('objetivo en cuadro', W(ARQ, A0, front0(3), null, { form: 'cuadro' }), 0, -1, 0, 30, { dist: 3 });
  check('objetivo con 4 heridas acumuladas', W(ARQ, A0, front0(3), null, { wounds: 4 }), 0, 0, 0, 40, { dist: 3, wounds0: 4 });
  check('objetivo rota', W(ARQ, A0, front0(3), null, { st: 'broken', wounds: 1 }), 0, 0, 0, 40, { dist: 3, wounds0: 1, st0: 'broken' });
  check('objetivo con 1 vida restante', W(ARQ, A0, front0(3), null, { wounds: 6 }), 0, 0, 0, 40, { dist: 3, wounds0: 6 });
  // críticos y pifias: objetivos donde el 6 y el 1 deciden por sí solos (defensa alta: 6 siempre hiere; defensa baja por retaguardia: 1 siempre falla)
  check('crítico: defensa de herida 9', W(ARQ, A0, front0(3), null, null, 'mercenarios-catafractos-partos'), 0, 0, 0, 60, { dist: 3, tc: 'mercenarios-catafractos-partos' });
  check('pifia: defensa baja por la retaguardia', W(ARQ, A0, { x: 7, y: 8.5, a: -Math.PI / 2 }, null, null, PAS), 0, -2, 0, 60, { dist: 12 - hd - 8.5 - hd, sidePenMoral: 2, tc: PAS });
  check('pifia: defensa mínima 1 (marcha forzada y retaguardia)', W(ARQ, A0, { x: 7, y: 8.5, a: -Math.PI / 2 }, null, { forced: true, mode: 'forced' }, 'mercenarios-civiles-armados'), 0, -2, 0, 60, { dist: 12 - hd - 8.5 - hd, sidePenMoral: 0, moralFlee: 2, tc: 'mercenarios-civiles-armados' });
  // ================= S9: UNA VEZ =================
  { const { s, a, t } = world(5, ARQ, PAS, A0, T0); const e2 = s.units.find(x => x.owner === 1 && x !== t && !x.gen); Object.assign(e2, base, { card: PAS, x: 9.5, y: 8, a: Math.PI / 2, st: 'ok', placed: true }); fire(s, a.id, t.id, 9); cov('s9'); const aa = s.units.find(x => x.id === a.id); if (!aa.shot) viol('S9-UNA-VEZ', 'la unidad no queda marcada como que ha disparado');
    if (tg(s, aa).length) viol('S9-UNA-VEZ', 'la unidad puede disparar una segunda vez en el mismo turno'); try { engine.apply(D, s, { t: 'shoot', u: a.id, target: e2.id }); viol('S9-UNA-VEZ', 'el motor acepta un segundo disparo'); } catch (e) { /* esperado */ } }
  return { V, COV };
}
