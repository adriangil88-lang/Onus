// Oráculo 30: VILLAS (libro de terrenos pág. 11-12).
// IDs: V1-ENTRAR-SALIR (entrar o salir de la villa = movimiento limitado, coste doble; atravesarla sin ocuparla = terreno difícil solo en el tramo dentro),
// V2-DEFENSA (+1/+1 C cuerpo a cuerpo y +2/+2 C contra proyectiles; el atacante que ataca desde dentro a otro dentro pierde la bonificación; sin villa no hay bonus),
// V3-UNA-UNIDAD (dos unidades no ocupan la misma mitad; no se termina solapada), V4-HUECO-PASO (se puede pasar sobre villa ocupada por unidad propia sin desorganizarla pero no terminar solapada),
// V5-ENEMIGOS-CONTACTO (dos enemigos en la villa: solo hay combate si lo desea el activo, que pierde la bonificación).
export const FUERA30 = [
  'Derrumbe, daño e incendio de la villa (Dureza 7 / Resistencia 7 por mitad) y muerte del ocupante: oráculos 12 y 13 (estructuras)',
  'Sin flancos ni retaguardia dentro de la villa: la penalización lateral se prueba solo de forma indirecta (oráculo 24 de combate); aquí no se aísla',
  'La ocupación se define por el centro de la unidad dentro de la mitad; los casos con el centro a menos de 0,15 UD del borde se descartan (la regla «completamente dentro de la marca» deja ese borde a criterio del jugador)',
  'Línea de visión sobre villas (una altura): oráculo 22 (ataque a distancia)',
  'Unidades ocultas dentro de la villa: la regla es de fortaleza (oráculo 13)',
  'Recorrido con giro (pivote): se barre con posición y ángulo interpolados linealmente, igual que el motor; giros de ~180º excluidos',
];
import fs from 'fs'; import path from 'path';
export function runOracle30(root, { makeData, engine, T, M, K, G, Core }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const UN = rd('data/units.json'); const D = makeData({ units: UN, generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id; const IB = 'mercenarios-infantes-iberos', EQ = 'romanos-equites', ART = 'romanos-carroballistae', PA = 'persas-arqueros-con-escudos';
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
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
  const straight = (a, o) => o.kind === 'move' && o.pose && Math.abs(norm(o.pose.a - a.a)) < 1e-3 && Math.abs(o.pose.x - a.x) < 0.006;
  const sweepOverlap = (a, to, q, n = 300) => { let tot = 0; const L = Math.hypot(to.x - a.x, to.y - a.y); let any = false; for (let i = 0; i <= n; i++) { const t = i / n; if (overlapDepth(polyOf({ x: a.x, y: a.y + (to.y - a.y) * t, a: a.a }), rectPoly(q)) > 1e-4) { tot += L / n; any = true; } } return { any, len: tot }; };
  let rs = 4242; const rnd = () => { rs = (rs * 1664525 + 1013904223) % 4294967296; return rs / 4294967296; };
  const mv = (c) => UN.find(x => x.id === c).move;
  const VIL = (x, y) => [{ t: 'villa', half: true, id: 'v1', x, y, w: 1.5, h: 2.6, mat: 'madera', dur: 7, res: 7, dmg: 0, alive: true, neutral: true }, { t: 'villa', half: true, id: 'v2', x: x + 1.5, y, w: 1.5, h: 2.6, mat: 'madera', dur: 7, res: 7, dmg: 0, alive: true, neutral: true }];
  const inHalf = (q, p) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h; const edgeDist = (q, p) => Math.min(Math.abs(p.x - q.x), Math.abs(p.x - q.x - q.w), Math.abs(p.y - q.y), Math.abs(p.y - q.y - q.h));
  const inAny = (vs, p) => vs.some(q => inHalf(q, p)); const nearEdge = (vs, p) => vs.some(q => edgeDist(q, p) < 0.15 && p.x >= q.x - 0.15 && p.x <= q.x + q.w + 0.15 && p.y >= q.y - 0.15 && p.y <= q.y + q.h + 0.15);
  // ---------- V1 ----------
  for (const ca of [IB, EQ, PA]) for (let k = 0; k < 14; k++) for (const startIn of [false, true]) { const vx = 4.5 + rnd() * 3, vy = 8 + rnd() * 2.5; const vs = VIL(vx, vy); const ay = startIn ? vy + 1.3 : 13; const ax = startIn ? vx + 0.75 : 7; const { s, a } = world(600 + k, ca, vs, { ax, ay });
    const os = opts(s, a).filter(o => straight(a, o) && o.mode !== 'forced'); cov('v1', os.length);
    for (const o of os) { const L = Math.hypot(o.pose.x - a.x, o.pose.y - a.y); if (!L) continue; if (nearEdge(vs, a) || nearEdge(vs, o.pose)) continue; const sIn = inAny(vs, a), eIn = inAny(vs, o.pose); let exp;
      if (sIn || eIn) exp = 2 * L; else { let dl = 0; for (let i = 0; i < 400; i++) { const t = (i + 0.5) / 400; const p = { x: a.x, y: a.y + (o.pose.y - a.y) * t, a: a.a }; if (vs.some(q => overlapDepth(polyOf(p), rectPoly(q)) > 1e-4)) dl += L / 400; } exp = L + dl; }
      if (Math.abs(exp - o.cost) > 0.06) viol('V1-ENTRAR-SALIR', `${ca}: ${startIn ? 'sale de' : 'avanza hacia'} la villa: avance ${L.toFixed(2)} ${sIn || eIn ? 'ocupa (limitado)' : 'atraviesa (difícil)'} cuesta ${o.cost} (esperado ${exp.toFixed(2)})`); } }
  // ---------- V2 ----------
  { const vs = VIL(5.5, 7); const mkd = (ain, bin) => world(700, IB, vs, { ax: ain ? 6.5 : 6.5, ay: ain ? 8.3 : 11.5, aa: Math.PI / 2, bx: 6.5, by: bin ? 8.3 : 4, ba: -Math.PI / 2, cb: IB }); // a = defensor, b = atacante
    const dfn = (ain, bin, extra) => { const { s, a, b } = mkd(ain, bin); b.y = bin ? 8.3 : 10.2; if (ain && bin) { b.x = 7.5; } return Core.defStats(D, s, a, { vs: b, ...extra }); };
    const base0 = (extra) => { const { s, a, b } = mkd(false, false); s.terrain = []; b.y = 10.2; return Core.defStats(D, s, a, { vs: b, ...extra }); }; cov('v2');
    const m0 = base0({}), r0 = base0({ shooting: true }); const m1 = dfn(true, false, {}), r1 = dfn(true, false, { shooting: true });
    if (m1[0] - m0[0] !== 1 || m1[1] - m0[1] !== 1) viol('V2-DEFENSA', `cuerpo a cuerpo en villa: ${m0} → ${m1} (esperado +1/+1)`); if (r1[0] - r0[0] !== 2 || r1[1] - r0[1] !== 2) viol('V2-DEFENSA', `contra proyectiles en villa: ${r0} → ${r1} (esperado +2/+2)`);
    const m2 = dfn(true, true, { atk: true }); if (m2[0] !== m0[0] || m2[1] !== m0[1]) viol('V2-DEFENSA', `atacante dentro de la villa debe perder la bonificación: ${m0} → ${m2}`);
    const m3 = dfn(false, false, {}); if (m3[0] !== m0[0]) viol('V2-DEFENSA', `fuera de la villa hay bonificación ${m0} → ${m3}`); }
  // ---------- V3 / V4 ----------
  for (const ca of [IB, EQ]) for (let k = 0; k < 10; k++) { const vx = 4.5 + rnd() * 3, vy = 7.5 + rnd() * 2; const vs = VIL(vx, vy); const { s, a, b } = world(800 + k, ca, vs, { ax: vx + 0.75, ay: vy + 3.6, cb: IB, bx: vx + 0.75, by: vy + 0.5, ba: Math.PI / 2, ub: { owner: 0, act: false } });
    const os = opts(s, a).filter(o => o.pose); cov('v3', os.length); const hb = vs.find(q => inHalf(q, b));
    for (const o of os) { if (nearEdge(vs, o.pose)) continue; const h = vs.find(q => inHalf(q, o.pose)); if (h && h === hb) viol('V3-UNA-UNIDAD', `${ca}: termina en la misma mitad de villa ocupada por otra unidad (${o.kind})`); if (overlapDepth(polyOf(o.pose), polyOf(b)) > 0.05) viol('V4-HUECO-PASO', `${ca}: termina solapada con la unidad propia de la villa (${o.kind})`); }
    // se puede pasar por encima: debe existir alguna opción que cruce el hueco (la villa ocupada por unidad propia) sin terminar solapada
    const through = os.filter(o => straight(a, o) && o.pose.y < b.y - 1.4 && Math.abs(o.pose.x - b.x) < 0.9); cov('v4', through.length); if (through.length === 0 && ca === EQ) viol('V4-HUECO-PASO', `${ca}: no puede pasar por encima de villa ocupada por unidad propia`); }
  // ---------- V5 ----------
  { const vs = VIL(5.5, 7); const { s, a, b } = world(900, IB, vs, { ax: 6.25, ay: 8.3, aa: -Math.PI / 2, bx: 7.75, by: 8.3, ba: Math.PI / 2, ua: { act: true } }); cov('v5');
    const ds = Core.defStats(D, s, b, { vs: a, atk: true }); s.terrain = []; const d0 = Core.defStats(D, s, b, { vs: a, atk: true }); if (ds[0] !== d0[0]) viol('V5-ENEMIGOS-CONTACTO', `el activo que ataca dentro de la villa conserva bonificación (${d0} → ${ds})`); }
  return { V, COV };
}
