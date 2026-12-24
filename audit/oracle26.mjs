// Oráculo 26: FASE DE FIN DE TURNO, MAZO, NIEBLA DE GUERRA y FLANCOS PROTEGIDOS (libro: «7. Fase de Fin de turno», pág. 35, y reglas opcionales pág. 45).
// IDs: E1-ROBAR (con alguna orden jugada: 1 carta; Traianus +1), E2-SIN-ORDEN (descartar k y robar k+1, o robar 3), E3-LIMITE (mano ≤ liderazgo; el exceso se descarta a elección), E4-MAZO (se baraja el descarte al agotarse; ninguna carta se pierde ni se duplica),
// E5-REGALO (solo a aliados, solo al final de turno), E6-TURNO (pasa al siguiente jugador; las unidades quedan desactivadas), F1-NIEBLA (oculta a más de la distancia; se revela dentro y para siempre), P1-FLANCOS (+1 de moral por flanco protegido).
export const FUERA26 = [
  'Reparto de cartas entre varios aliados con límite de mano y la decisión de la IA de a quién regalar: oráculos 19 y 18',
  '«Menos de 2 cm» de los flancos protegidos: el libro da una medida física; el motor usa 0,4 UD entre cartas y el oráculo comprueba esa misma distancia como contrato (no se puede contrastar con una regla en UD)',
  'Fin de partida por mazo agotado (escenarios con deckEnd y asedios): oráculos 10, 11 y 13; aquí solo se comprueba el contador de barajados',
  'Orden «Coordinar» (robar hasta el liderazgo): oráculo 7; aquí solo se comprueba que el límite de mano la respeta',
  'Disparo y revelado de unidades ocultas (−1/−1 al disparar contra ocultas, revelar al recibir un impacto): oráculo 22',
  'Barajado concreto: el motor baraja con su semilla; el oráculo comprueba el conjunto de cartas, no el orden tras el barajado',
];
import fs from 'fs'; import path from 'path';
export function runOracle26(root, { makeData, engine, T, M, K, G, Core }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const GEN = rd('data/generals.json'); const gen = (id) => GEN.find(g => g.id === id);
  const cart = GEN.find(x => x.faction === 'Cartagineses')?.id;
  const mkN = (seed, gens, opts = {}, teams) => { const pts = 1000; const pl = gens.map((g, i) => { const f = gen(g).faction; return { faction: f, gen: g, units: engine.autoArmy(D, { rng: seed + i }, f, pts, g) }; }); const s = engine.newGame(D, { points: pts, seed, players: pl, teams: teams || pl.map((_, i) => i % 2), opts: { noRandom: true, ...opts } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 200) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 20) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const ms = (a) => [...a].sort((x, y) => x - y).join(','); const all = (s) => [...s.deckDraw, ...s.deckDiscard, ...s.players.flatMap(p => p.hand)];
  // ================= E: fin de turno =================
  const GENS = ['traianus', 'escipion', 'laberius-maximus'];
  for (const g of GENS) for (const orders of [0, 1, 2]) for (const hand of [0, 3, 6, 9]) for (const deck of [0, 1, 2, 4, 40]) for (const disc of [0, 3, 12]) for (const mode of (orders ? ['x'] : ['draw3', 'discard', 'discard2'])) {
    const s0 = mkN(40 + hand, [g, cart]); s0.phase = 'end'; s0.active = 0; s0.over = false; s0.pending = null; const p = s0.players[0]; const mkc = (n, b) => Array.from({ length: n }, (_, i) => b + i);
    p.hand = mkc(hand, 100); s0.deckDraw = mkc(deck, 200); s0.deckDiscard = mkc(disc, 300); s0.players[1].hand = mkc(2, 400); for (const u of s0.units) if (u.owner === 0 && !u.gen) u.act = true; p.ordersPlayed = orders; p.leadBonus = 0; p.coord = false; s0.flags.reshuffled = 0;
    const gdef = gen(g); const ld0 = Math.max(1, gdef.leadership - (Core.genDown(s0, 0) ? 1 : 0)); const extra = gdef.fx === 'extra_draw:1' && Core.genActive(s0, 0) ? 1 : 0; const kdisc = mode === 'discard' ? Math.min(2, hand) : mode === 'discard2' ? Math.min(4, hand) : 0;
    const choice = orders ? {} : mode === 'draw3' ? { mode: 'draw3' } : { mode: 'discard', discard: Array.from({ length: kdisc }, (_, i) => i) };
    const before = all(s0); const sB = clone(s0); const s = clone(s0); try { engine.apply(D, s, { t: 'endTurn', ...choice }); } catch (e) { viol('E1-ROBAR', `${g} o${orders} m${hand} d${deck}/${disc} ${mode}: error ${e.message}`); continue; } cov('e');
    const nom = `${g} órdenes ${orders} mano ${hand} mazo ${deck}/${disc} ${mode}`;
    // conservación
    if (ms(before) !== ms(all(s))) viol('E4-MAZO', `${nom}: las cartas no se conservan (antes ${before.length}, después ${all(s).length})`);
    // número a robar (modelo propio)
    const nDraw = (orders > 0 ? 1 : mode === 'draw3' ? 3 : kdisc + 1) + extra; const pool = deck + (orders === 0 && kdisc ? disc + kdisc : disc); const drawn = Math.min(nDraw, pool); const afterDraw = hand - (orders === 0 ? kdisc : 0) + drawn; const expH = Math.min(afterDraw, ld0);
    const h = s.players[0].hand.length; if (h !== expH) viol(orders === 0 ? 'E2-SIN-ORDEN' : afterDraw > ld0 ? 'E3-LIMITE' : 'E1-ROBAR', `${nom}: mano final ${h} y el libro da ${expH} (robar ${nDraw}, disponibles ${pool}, liderazgo ${ld0})`);
    if (afterDraw > ld0 && h > ld0) viol('E3-LIMITE', `${nom}: la mano supera el liderazgo ${ld0}`);
    // las cartas robadas vienen de la parte superior del mazo (sin barajado cuando alcanza)
    if (deck >= nDraw && h === afterDraw) { const top = sB.deckDraw.slice(-nDraw).reverse(); const kept = sB.players[0].hand.slice(orders === 0 ? kdisc : 0); const exp = [...kept, ...top]; const got = s.players[0].hand; if (ms(exp) !== ms(got)) viol('E1-ROBAR', `${nom}: cartas robadas/conservadas distintas (esperado ${ms(exp)} y hay ${ms(got)})`); if (orders === 0 && kdisc) { const dd = sB.players[0].hand.slice(0, kdisc); for (const c of dd) if (!s.deckDiscard.includes(c)) viol('E2-SIN-ORDEN', `${nom}: la carta descartada ${c} no está en el descarte`); } }
    if (deck < nDraw + (orders === 0 ? 0 : 0) && pool > deck && (s.flags.reshuffled || 0) < 1) viol('E4-MAZO', `${nom}: el mazo se agota y no se baraja el descarte`);
    if (deck >= nDraw && (s.flags.reshuffled || 0) !== 0) viol('E4-MAZO', `${nom}: se baraja con cartas en el mazo`);
    // E6 turno
    if (s.active !== 1) viol('E6-TURNO', `${nom}: pasa el turno al jugador ${s.active}`); if (s.units.some(u => u.owner === 0 && u.act)) viol('E6-TURNO', `${nom}: quedan unidades activadas del que acaba el turno`);
  }
  // límite de mano con descarte elegido por el jugador
  for (const sel of [[0], [2, 3], [5]]) { const s0 = mkN(60, ['escipion', cart]); s0.phase = 'end'; s0.active = 0; s0.pending = null; const p = s0.players[0]; p.hand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; p.ordersPlayed = 1; s0.deckDraw = [50, 51, 52]; s0.deckDiscard = []; p.leadBonus = 0;
    const ld = Math.max(1, gen('escipion').leadership); const need = 11 - ld; const pick = sel.slice(0, need); const s = clone(s0); engine.apply(D, s, { t: 'endTurn', extraDiscard: pick }); cov('limite'); const hand = s.players[0].hand;
    const full = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 52]; const dropped = pick.map(i => full[i]); for (const c of dropped) if (hand.includes(c) || !s.deckDiscard.includes(c)) viol('E3-LIMITE', `descarte elegido ${c} no se descartó`); if (hand.length !== ld) viol('E3-LIMITE', `mano ${hand.length} y liderazgo ${ld}`); }
  // E5 regalo (4 jugadores: equipos 0,1,0,1)
  { const s0 = mkN(70, ['escipion', cart, 'regulo', cart], {}, [0, 1, 0, 1]); s0.phase = 'end'; s0.active = 0; s0.pending = null; s0.players[0].hand = [1, 2, 3]; s0.players[2].hand = [9];
    const t = (to, from = 0) => { const s = clone(s0); try { engine.apply(D, s, { t: 'gift', from, card: 0, to }); return s; } catch (e) { return null; } };
    const ok = t(2); cov('gift'); if (!ok || ok.players[2].hand.length !== 2 || ok.players[0].hand.length !== 2) viol('E5-REGALO', 'regalo a un aliado no mueve la carta');
    if (t(1)) viol('E5-REGALO', 'regalo a un enemigo permitido'); if (t(0)) viol('E5-REGALO', 'regalo a uno mismo permitido'); if (t(2, 2)) viol('E5-REGALO', 'regala quien no es el jugador activo');
    const s1 = clone(s0); s1.phase = 'movement'; try { engine.apply(D, s1, { t: 'gift', from: 0, card: 0, to: 2 }); viol('E5-REGALO', 'regalo fuera de la fase de fin de turno'); } catch { } }
  // ================= F: niebla de guerra =================
  { const dist = (a, b) => { const poly = (u) => { const f = { x: Math.cos(u.a), y: Math.sin(u.a) }, r = { x: -Math.sin(u.a), y: Math.cos(u.a) }; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => ({ x: u.x + f.x * 0.635 * p + r.x * 1.0 * q, y: u.y + f.y * 0.635 * p + r.y * 1.0 * q })); };
      const PA = poly(a), PB = poly(b); const segd = (p, q, r, s2) => { let best = Infinity; const pd = (P, A2, B2) => { const dx = B2.x - A2.x, dy = B2.y - A2.y; const t = Math.max(0, Math.min(1, ((P.x - A2.x) * dx + (P.y - A2.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(P.x - A2.x - t * dx, P.y - A2.y - t * dy); }; for (const P of [p, q]) best = Math.min(best, pd(P, r, s2)); for (const P of [r, s2]) best = Math.min(best, pd(P, p, q)); return best; };
      let best = Infinity; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) best = Math.min(best, segd(PA[i], PA[(i + 1) % 4], PB[j], PB[(j + 1) % 4])); return best; };
    for (const N of [6, 4]) for (const gap of [N - 1.5, N - 0.3, N + 0.3, N + 1.5]) { const s = mkN(80, ['escipion', cart], { fog: true, fogDist: N }); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner);
      for (const q of s.units) if (q !== a && q !== b) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } } a.x = 7; a.y = 9.5; a.a = -Math.PI / 2; b.x = 7; b.y = 9.5 - 1.27 - gap; b.a = Math.PI / 2; for (const q of s.units) if (q.gen) { q.hidden = true; q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } a.hidden = true; b.hidden = true; s.phase = 'movement'; s.active = 0; s.links = []; s.pending = null; s.terrain = [];
      engine.apply(D, s, { t: 'noop' }); cov('fog'); const d = dist(a, b); const exp = d <= N; const ra = !byH(s, a), rb = !byH(s, b);
      if (ra !== exp || rb !== exp) viol('F1-NIEBLA', `distancia ${d.toFixed(2)} con niebla ${N}: reveladas ${ra}/${rb}, esperado ${exp}`);
      if (exp) { b.y += 6; a.hidden = false; b.hidden = false; engine.apply(D, s, { t: 'noop' }); if (a.hidden || b.hidden) viol('F1-NIEBLA', 'una unidad revelada vuelve a ocultarse al alejarse'); } }
    function byH(s, u) { return s.units.find(x => x.id === u.id).hidden; } }
  // ================= P: flancos protegidos =================
  { const mkP = (seed, o) => { const s = mkN(seed, ['escipion', cart], { flancos: o.flancos !== false }); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner), c = us.find(x => x !== a && x !== b && x.owner === a.owner); const f = us.find(x => x !== a && x !== b && x !== c && x.owner === a.owner);
      for (const q of s.units) if (![a, b, c, f].includes(q)) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
      Object.assign(a, { x: 7, y: 10, a: -Math.PI / 2, st: 'ok', wounds: 0, ext: { l: 0, r: 0 }, form: null }); Object.assign(b, { x: 7, y: 10 - 1.27, a: Math.PI / 2, st: 'ok', wounds: 0, ext: { l: 0, r: 0 } });
      // aliados pegados: a la izquierda de a (y mirando arriba la izquierda es x menor) y a la derecha
      if (o.left) Object.assign(c, { x: 7 - 2.0 - 0.1, y: 10, a: -Math.PI / 2, st: 'ok' }); else Object.assign(c, { x: 3, y: 15, a: -Math.PI / 2 }); if (o.right) Object.assign(f, { x: 7 + 2.0 + 0.1, y: 10, a: -Math.PI / 2, st: 'ok' }); else Object.assign(f, { x: 11, y: 15, a: -Math.PI / 2 });
      s.phase = 'combat'; s.active = 0; s.links = []; s.pending = null; s.terrain = []; M.addLink(s, a.id, b.id, { front: 2, back: 0, left: 0, right: 0 }, { front: 2, back: 0, left: o.eLeft ? 1 : 0, right: 0 }, { init: a.id, fresh: false }); return { s, a }; };
    for (const [left, right, eLeft] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1]]) { const { s, a } = mkP(90 + left * 2 + right, { left, right, eLeft }); const on = Core.moralValue(D, s, a, {}); s.cfg.opts.flancos = false; const off = Core.moralValue(D, s, a, {}); s.cfg.opts.flancos = true; cov('flancos');
      const exp = eLeft ? 0 : (left ? 1 : 0) + (right ? 1 : 0); if (on - off !== exp) viol('P1-FLANCOS', `aliados izq ${left}, der ${right}, ataque al flanco ${eLeft}: bonus ${on - off} y el libro da +${exp}`); } }
  return { V, COV };
}
