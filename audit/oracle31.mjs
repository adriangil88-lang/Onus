// Oráculo 31: GENERALES (libro pág. 8, 44 «Varios generales», 10 «Condiciones de victoria» y modificador de puntos).
// IDs: GN-CHIEF (comandante en jefe = general operativo de mayor liderazgo; sin operativos, el de mayor liderazgo vivo), GN-LIDERAZGO (liderazgo del ejército = el del jefe + bonus, -1 si no hay general operativo, mínimo 1),
// GN-MORAL (-1 a todos los chequeos si ningún general operativo; +1 si hay un general operativo en radio, no acumulable; general muerto/herido/en huida deja de surtir efecto), GN-RADIO (alcance desde cualquier borde de la carta del general hasta cualquier parte de la carta de la unidad),
// GN-ESTADO (herido o muerto no se recupera; en huida sí al recuperarse), GN-PUNTOS (valor del ejército = coste × (1 + suma de los % de todos los generales)), GN-MANO (cartas iniciales = liderazgo), GN-FIN (muerte del general termina la partida solo con la opción y con todos los generales caídos).
export const FUERA31 = [
  'Moral de la propia unidad del general (modificador de moral de la carta, y si recibe también el +1 de radio): la regla del radio dice «toda unidad propia dentro del radio»; el motor aplica solo el modificador de la carta a la unidad del general. Ambigüedad documentada: no se comprueba',
  'Varias facciones en un mismo ejército con un general por facción (el +1 solo favorece a su facción y la pérdida solo penaliza a la suya): el motor trata a todo el ejército de un jugador como una facción; no se comprueba',
  'Mutantes equivalentes documentados (mutate31.py): el mínimo 1 del liderazgo (ningún general tiene liderazgo ≤ 1 tras el −1) y «un solo general en huida termina»: exige además haber muerto alguno, así que la huida sola nunca termina la partida',
  'Habilidades especiales de cada general (carta por carta): oráculos 6, 7 y 8',
  'Reasignar el general a otra unidad con cartas de Acción y general siempre activado: oráculos 7 y 17',
  'Generales con unidades de otros jugadores del mismo bando (aliados): oráculo 19',
];
import fs from 'fs'; import path from 'path';
export function runOracle31(root, { makeData, engine, T, M, K, G, Core }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const UN = rd('data/units.json'); const D = makeData({ units: UN, generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id; const IB = 'mercenarios-infantes-iberos', EQ = 'romanos-equites', ART = 'romanos-carroballistae', PA = 'persas-arqueros-con-escudos';
  const mk = (seed, g2 = [], g1 = 'traianus') => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: g1, gens2: g2, units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, g1) }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const gensAll = Object.values(D.gens);
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: true, moved: 0, mode: null, forced: false, shot: false, fought: false, noCharge: false, noShoot: false, charged: false, hidden: false, ram: false, placed: true, mvLeft: 0, coveredBy: null, vet: 0, noMove: false, crossed: false };
  const world = (seed, ca, terr, o = {}) => { const s = mk(seed); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner);
    for (const q of s.units) if (q !== a && q !== b) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
    Object.assign(a, base, { card: ca, owner: 0, x: o.ax ?? 7, y: o.ay ?? 13, a: o.aa ?? -Math.PI / 2, isArt: !!D.units[ca]?.art }, o.ua || {}); Object.assign(b, base, { card: o.cb || IB, owner: 1, x: o.bx ?? 7, y: o.by ?? 1.5, a: o.ba ?? Math.PI / 2, act: false }, o.ub || {});
    s.phase = 'movement'; s.active = 0; s.terrain = terr.map(q => ({ ...q })); s.links = []; s.pending = null; s.turn = 3; return { s, a, b }; };
  const fw = (a) => ({ x: Math.cos(a), y: Math.sin(a) }), rt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
  const polyOf = (p, hw = 1.0, hd = 0.635, off = 0) => { const f = fw(p.a), r = rt(p.a); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => ({ x: p.x + f.x * hd * i + r.x * (hw * j + off), y: p.y + f.y * hd * i + r.y * (hw * j + off) })); };
  const rectPoly = (q, m = 0) => [{ x: q.x - m, y: q.y - m }, { x: q.x + q.w + m, y: q.y - m }, { x: q.x + q.w + m, y: q.y + q.h + m }, { x: q.x - m, y: q.y + q.h + m }];
  const overlapDepth = (A, B) => { let best = Infinity; for (const P of [A, B]) for (let i = 0; i < 4; i++) { const e = { x: P[(i + 1) % 4].x - P[i].x, y: P[(i + 1) % 4].y - P[i].y }; const l = Math.hypot(e.x, e.y); const n = { x: -e.y / l, y: e.x / l }; const pr = (Q) => { const v = Q.map(p => p.x * n.x + p.y * n.y); return [Math.min(...v), Math.max(...v)]; }; const [a0, a1] = pr(A), [b0, b1] = pr(B); const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; best = Math.min(best, o); } return best; };
  const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
  const opts = (s, u) => T.unitOptions(D, s, u.id); const clone = (s) => JSON.parse(JSON.stringify(s));
  const straight = (a, o) => o.kind === 'move' && o.pose && Math.abs(norm(o.pose.a - a.a)) < 1e-3 && Math.abs(o.pose.x - a.x) < 1e-6;
  const sweepOverlap = (a, to, q, n = 300) => { let tot = 0; const L = Math.hypot(to.x - a.x, to.y - a.y); let any = false; for (let i = 0; i <= n; i++) { const t = i / n; if (overlapDepth(polyOf({ x: a.x, y: a.y + (to.y - a.y) * t, a: a.a }), rectPoly(q)) > 1e-4) { tot += L / n; any = true; } } return { any, len: tot }; };
  let rs = 4242; const rnd = () => { rs = (rs * 1664525 + 1013904223) % 4294967296; return rs / 4294967296; };
  const mv = (c) => UN.find(x => x.id === c).move;
  const live = (s, o) => s.units.filter(x => x.owner === o && x.gen && x.st !== 'dead');
  const oper = (u) => u.gen && u.st !== 'dead' && u.st !== 'flee' && (u.gstat || 'ok') === 'ok';
  const gcardOf = (s, u) => D.gens[u.gcard || s.players[u.owner].gen];
  const polyDist = (A, B) => { if (overlapDepth(A, B) > 0) return 0; let best = Infinity; const sd = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }; for (const P of [A, B]) { const Q = P === A ? B : A; for (const p of P) for (let i = 0; i < 4; i++) best = Math.min(best, sd(p, Q[i], Q[(i + 1) % 4])); } return best; };
  // arma un mundo con n generales del jugador 0 sobre sus unidades; devuelve s, gens (unidades general) y una unidad corriente u
  const gworld = (seed, ids) => { const s = mk(seed, ids.slice(1), ids[0]); const mine = s.units.filter(x => x.owner === 0 && x.placed); const gens = mine.filter(x => x.gen); const others = mine.filter(x => !x.gen); for (const q of s.units) { if (q.owner === 1 && !q.gen && q.placed) { q.x = 7; q.y = 1; } }
    // generales colocados por el motor; fijamos tarjetas
    gens.forEach((g, i) => { g.gcard = ids[i] || ids[0]; g.gstat = 'ok'; g.st = 'ok'; }); s.phase = 'movement'; s.active = 0; s.terrain = []; s.links = []; s.fort = undefined; return { s, gens, others }; };
  const placeAt = (q, x, y, a = -Math.PI / 2) => { q.x = x; q.y = y; q.a = a; };
  const lowM = gensAll.filter(g => g.radius <= 3).slice(0, 12);
  // ---------- GN-CHIEF / GN-LIDERAZGO / GN-MORAL / GN-ESTADO ----------
  for (let k = 0; k < 40; k++) { const n = 1 + (k % 3); const ids = []; for (let i = 0; i < n; i++) ids.push(gensAll[(k * 7 + i * 13) % gensAll.length].id); if (ids[0] === ids[1] || ids[0] === ids[2] || ids[1] === ids[2]) continue; const { s, gens, others } = gworld(1100 + k, ids); if (gens.length !== ids.length) { viol('GN-CHIEF', `se esperaban ${ids.length} generales colocados (${ids}) y hay ${gens.length}`); continue; } cov('gn', 1);
    const u = others[0]; for (const [i, g] of gens.entries()) placeAt(g, 3 + i * 3, 14 - i);
    for (const st of [0, 1, 2, 3, 4, 5, 6, 7]) { // estados de cada general: bit i = caído
      const sims = gens.map((g, i) => { const mode = (st >> i) & 1 ? ['dead', 'flee', 'hurt'][(k + i) % 3] : 'ok'; g.st = mode === 'dead' ? 'dead' : mode === 'flee' ? 'flee' : 'ok'; g.gstat = mode === 'dead' ? 'dead' : mode === 'hurt' ? 'hurt' : 'ok'; return mode; });
      if (st >> gens.length) continue; const lv = gens.filter(g => g.st !== 'dead'); const op = gens.filter(oper); const pool = op.length ? op : lv; const cards = (gg) => gg.map(g => D.gens[g.gcard]);
      const p = s.players[0]; p.leadBonus = k % 2; p.genStatus = op.length ? 'ok' : lv.length ? 'hurt' : 'dead'; cov('gn_s');
      if (pool.length) { const mx = Math.max(...pool.map(g => D.gens[g.gcard].leadership)); const cc = Core.genUnit(s, 0, D); if (!cc || D.gens[cc.gcard].leadership !== mx || (op.length && !oper(cc))) viol('GN-CHIEF', `${ids.join('+')} estados ${sims}: jefe ${cc?.gcard} (esperado liderazgo ${mx}, operativo=${op.length > 0})`); }
      if (pool.length) { const mx = Math.max(...pool.map(g => D.gens[g.gcard].leadership)); const exp = Math.max(1, mx + p.leadBonus - (op.length ? 0 : 1)); const got = Core.leadership(D, s, 0); if (got !== exp) viol('GN-LIDERAZGO', `${ids.join('+')} estados ${sims}: liderazgo ${got} (esperado ${exp})`); }
      // moral de una unidad corriente fuera de todo radio y dentro del radio de cada general
      for (const near of [false, true]) { const g0 = gens[0]; u.wounds = k % 3; u.st = 'ok'; u.hero = false; u.noOff = false; u.ext = { l: 0, r: 0 }; u.forced = false; u.form = null; u.x = near ? g0.x + (g0.y > 0 ? 0 : 0) : 12.5; u.y = near ? g0.y - 1.3 : 6; u.a = -Math.PI / 2; if (near && (u === g0)) continue; for (const q of s.units) if (q !== u && q.owner === 0 && !q.gen && q.placed && q !== g0) { q.x = 0.5; q.y = 0.5; }
        const inRad = op.some(g => polyDist(polyOf(g), polyOf(u)) <= D.gens[g.gcard].radius + 1e-9); const exp = D.units[u.card].moral - u.wounds + (inRad ? 1 : 0) - (op.length ? 0 : 1); const got = Core.moralValue(D, s, u, {}); cov('gn_m');
        if (got !== exp) viol('GN-MORAL', `${ids.join('+')} estados ${sims} ${near ? 'junto al general' : 'lejos'}: moral ${got} (esperado ${exp}; en radio ${inRad}, operativos ${op.length})`); if (g0 === u) continue; } } }
  // ---------- GN-RADIO: umbral exacto ----------
  for (const gd of lowM.slice(0, 8)) for (const mode of ['frente', 'lado']) { const { s, gens, others } = gworld(1200 + lowM.indexOf(gd), [gd.id]); const g = gens[0]; const u = others[0]; for (const q of others) if (q !== u) { q.x = 0.5; q.y = 0.5; } placeAt(g, 7, 14); const R = gd.radius;
    for (const dlt of [-0.1, -0.03, 0.03, 0.1]) { if (mode === 'frente') { placeAt(u, 7, 14 - 0.635 * 2 - R - dlt); } else { placeAt(u, 7 + 1.0 + 1.0 + R + dlt, 14); } const dd = polyDist(polyOf(g), polyOf(u)); const exp = D.units[u.card].moral + (dd <= R ? 1 : 0); const got = Core.moralValue(D, s, u, {}); cov('gn_r'); if (got !== exp) viol('GN-RADIO', `${gd.id} radio ${R}: distancia ${dd.toFixed(3)} (${mode}) moral ${got} esperado ${exp}`); } }
  // ---------- GN-ESTADO: herido/muerto no se recupera, huida sí ----------
  { const { s, gens } = gworld(1300, ['traianus']); const g = gens[0]; K.hurtGeneral(D, s, g); cov('gn_e'); if (Core.genActive(s, 0)) viol('GN-ESTADO', 'general herido sigue operativo'); g.st = 'ok'; if (Core.genActive(s, 0)) viol('GN-ESTADO', 'general herido se recupera al volver el estado ok'); K.hurtGeneral(D, s, g);
    const { s: s2, gens: g2 } = gworld(1301, ['traianus']); g2[0].st = 'flee'; if (Core.genActive(s2, 0)) viol('GN-ESTADO', 'general en huida opera'); g2[0].st = 'ok'; if (!Core.genActive(s2, 0)) viol('GN-ESTADO', 'general en huida recuperado no opera'); }
  // ---------- GN-PUNTOS ----------
  for (let k = 0; k < 12; k++) { const ids = [gensAll[(k * 5) % gensAll.length].id, gensAll[(k * 5 + 9) % gensAll.length].id, gensAll[(k * 5 + 21) % gensAll.length].id].slice(0, 1 + (k % 3)); if (new Set(ids).size !== ids.length) continue; const s = mk(1400 + k, ids.slice(1), ids[0]); const p = s.players[0]; const raw = engine.autoArmy(D, { rng: 1400 + k }, 'Romanos', 1000, ids[0]).reduce((a, id) => a + D.units[id].cost, 0); /* el motor añade unidades gratuitas de algunos generales (no cuentan al valor) */ const pct = ids.reduce((a, i) => a + D.gens[i].pct, 0); const exp = Math.round(Math.round(raw) * (1 + pct / 100)); cov('gn_p'); if (Math.abs(p.army - exp) > 1) viol('GN-PUNTOS', `${ids.join('+')}: valor ${p.army} esperado ${exp} (unidades ${Math.round(raw)}, raw motor ${p.raw}, generales ${pct}%)`); }
  // ---------- GN-MANO ----------
  for (let k = 0; k < 10; k++) { const ids = [gensAll[(k * 11) % gensAll.length].id, gensAll[(k * 11 + 4) % gensAll.length].id].slice(0, 1 + (k % 2)); if (new Set(ids).size !== ids.length) continue; const s = mk(1500 + k, ids.slice(1), ids[0]); const mx = Math.max(...ids.map(i => D.gens[i].leadership)); cov('gn_h'); const extra = s.active === 0 ? 1 : 0; if (s.players[0].hand.length !== mx && s.players[0].hand.length !== mx + extra) viol('GN-MANO', `${ids.join('+')}: mano inicial ${s.players[0].hand.length} y liderazgo del jefe ${mx}`); }
  // ---------- GN-FIN: muerte del general ----------
  for (const victory of ['gen', 'bajas']) for (const n of [1, 2]) { const ids = ['traianus', 'sine-nomine'].slice(0, n); const s = mk(1600, ids.slice(1), ids[0]); s.cfg.victory = victory; const gs = s.units.filter(x => x.owner === 0 && x.gen); cov('gn_f');
    K.kill(D, s, gs[0], 'prueba'); const over1 = !!s.over; const expOver1 = victory === 'gen' && n === 1; if (over1 !== expOver1) viol('GN-FIN', `victoria ${victory}, ${n} generales: tras morir el primero over=${over1} (esperado ${expOver1})`);
    if (n === 2) { K.kill(D, s, gs[1], 'prueba'); const over2 = !!s.over; if (over2 !== (victory === 'gen')) viol('GN-FIN', `victoria ${victory}, 2 generales: tras morir ambos over=${over2} (esperado ${victory === 'gen'})`); } }
  // GN-FIN con huida: con varios generales deben morir o huir todos ellos; con uno solo, la huida no termina la partida
  { const s = mk(1700, ['sine-nomine'], 'traianus'); s.cfg.victory = 'gen'; const gs = s.units.filter(x => x.owner === 0 && x.gen); cov('gn_f'); K.kill(D, s, gs[0], 'prueba'); if (s.over) viol('GN-FIN', 'termina la partida con un general muerto y otro vivo'); K.startFlee(D, s, gs[1], { voluntary: true }); const fl = gs[1].st === 'flee';
    if (fl && !s.over) viol('GN-FIN', 'un general muerto y el otro en huida: deben morir o huir todos y la partida debe terminar');
    const s2 = mk(1701, [], 'traianus'); s2.cfg.victory = 'gen'; const g2 = s2.units.find(x => x.owner === 0 && x.gen); K.startFlee(D, s2, g2, { voluntary: true }); if (s2.over) viol('GN-FIN', 'un único general en huida termina la partida (solo la muerte lo hace)'); }
  return { V, COV };
}
