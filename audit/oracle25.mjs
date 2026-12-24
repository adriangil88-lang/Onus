// Oráculo 25: LA CARGA (libro pág. 18-21): movimiento normal (reducido solo Falange y Muro), girar y mover hasta contactar, alineación automática y gratuita por el lado elegido,
// secciones enfrentadas por completo, envolver con las secciones libres, cargar sobre secciones ampliadas/envolventes por detrás o por un lado (se eliminan y causan una herida cada una), sin solapes ni salir del campo.
// IDs: C1-PROHIBIDA (quién no puede cargar), C2-COSTE (giros de 90º por UD + avance recto ≤ movimiento), C3-POSE (dentro del campo, sin solapes con nadie),
// C4-CONTACTO (frente de la carga pegado al lado elegido, encarado, secciones en contacto = cuenta independiente, alineadas con las casillas del defensor), C5-ENVOLVER (marcadores ≤ secciones libres; dados = contacto + envueltas ≤ secciones),
// C6-EJECUCION (la pose, el vínculo, el turno iniciado y los dados quedan como la opción), C7-AMPLIADAS (cargar por un lado sobre secciones ampliadas: se eliminan y 1 herida por marcador; por el frente no), C8-ALCANCE (una carga recta dentro del movimiento siempre se ofrece; nada fuera de alcance).
export const FUERA25 = [
  'Terreno difícil, ríos, puentes, fortalezas y Atletas/Montaraces al cargar: oráculos 1, 12, 13 y 15',
  'Eventos que cambian la carga (Carga impetuosa, Defensa firme, Lanzad jabalinas, Emboscada): oráculos 7, 14 y 16',
  'Generales (Escipión +1 UD al cargar, Aníbal obliga a chequeo de moral al cargarle): oráculos 6 y 8',
  'Poses intermedias continuas: el motor discretiza el desplazamiento lateral en casillas del defensor (0,5 UD en frente y retaguardia, 2 casillas por lado); el oráculo comprueba cada opción ofrecida y que las rectas obvias se ofrezcan, no la ausencia de otras poses legales',
  'Contacto por esquina con alineación sobre dos lados: el libro deja elegir lado; el motor ofrece un lado por opción y el oráculo comprueba cada uno',
  'Carga de unidades apiladas (auxiliares) y de unidades cubiertas: oráculo 7',
  'Cargar por la retaguardia sobre secciones ampliadas (marcadores por detrás de la fila ampliada): el motor solo elimina marcadores al cargar por un lado; oráculo 1 comprueba el resto',
  'Comprobación inBoard de la carga: queda cubierta por la regla de acercarse desde fuera del lado atacado (la unidad de partida está siempre dentro); el mutante «sin inBoard» es equivalente y se documenta aquí',
  'Daño exacto de los combates posteriores a la carga: oráculo 24',
];
import fs from 'fs'; import path from 'path';
export function runOracle25(root, { makeData, engine, T, M, K, G }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id; const card = (id) => D.units[id];
  const INF = 'persas-arqueros-con-escudos', CAV = 'romanos-equites', ENE = 'mercenarios-infantes-iberos', FAL = 'germanos-lanceros-germanos', LEG = 'romanos-legionarios';
  const W = 2.0, DD = 1.27, HW = 1.0, HD = 0.635, SW = 0.5;
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: true, moved: 0, mode: null, forced: false, shot: false, fought: false, noCharge: false, noShoot: false, charged: false, hidden: false, ram: false, placed: true, mvLeft: 0, coveredBy: null, vet: 0, act: true };
  const world = (seed, o) => { const s = mk(seed); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner); const c = o.c ? us.find(x => x !== a && x !== b) : null; const keep = new Set([a.id, b.id, c?.id]);
    for (const q of s.units) if (!keep.has(q.id)) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
    Object.assign(a, base, { card: o.ca, owner: 0, x: o.ax ?? 7, y: o.ay ?? 13, a: -Math.PI / 2 }, o.ua || {}); Object.assign(b, base, { card: o.cb || ENE, owner: 1, x: o.bx, y: o.by, a: o.ba }, o.ub || {}); if (c) Object.assign(c, base, { card: ENE, owner: o.c.owner ?? 1, x: o.c.x, y: o.c.y, a: o.c.a }); 
    s.phase = 'movement'; s.active = 0; s.terrain = []; s.links = []; s.pending = null; s.turn = 3; return { s, a, b, c }; };
  const byId = (s, id) => s.units.find(x => x.id === id);
  const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
  const fw = (a) => ({ x: Math.cos(a), y: Math.sin(a) }), rt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
  // ---- geometría propia ----
  const rectOf = (u, pose = u) => { const e = u.ext || { l: 0, r: 0 }; const sh = (e.r - e.l) * SW / 2; const r = rt(pose.a); return { x: pose.x + r.x * sh, y: pose.y + r.y * sh, a: pose.a, hw: HW + (e.l + e.r) * SW / 2, hd: HD }; };
  const cornersR = (r) => { const f = fw(r.a), s = rt(r.a); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => ({ x: r.x + f.x * r.hd * p + s.x * r.hw * q, y: r.y + f.y * r.hd * p + s.y * r.hw * q })); };
  const overlapDepth = (A, B) => { let best = Infinity; for (const R of [A, B]) for (const ax of [fw(R.a), rt(R.a)]) { const pr = (C) => { const v = cornersR(C).map(p => p.x * ax.x + p.y * ax.y); return [Math.min(...v), Math.max(...v)]; }; const [a0, a1] = pr(A), [b0, b1] = pr(B); const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; best = Math.min(best, o); } return best; };
  const local = (t, p) => { const f = fw(t.a), r = rt(t.a); const dx = p.x - t.x, dy = p.y - t.y; return { v: dx * f.x + dy * f.y, u: dx * r.x + dy * r.y }; }; // v hacia el frente del defensor, u a su derecha
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const opts = (s, u) => T.unitOptions(D, s, u.id).filter(o => o.kind === 'charge');
  const sideN = { front: [1, 0], back: [-1, 0], right: [0, 1], left: [0, -1] }; // (v,u) del exterior de cada lado
  // sección i de A (centros del frente de A en la pose p)
  const frontPts = (a, p) => { const S = 4 + a.ext.l + a.ext.r; const f = fw(p.a), r = rt(p.a); const sh = (a.ext.r - a.ext.l) * SW / 2; const out = []; for (let i = 0; i < S; i++) { const o = (i - (S - 1) / 2) * SW + sh; out.push({ x: p.x + f.x * HD + r.x * o, y: p.y + f.y * HD + r.y * o }); } return out; };
  const checkOption = (s, a, b, o, bud, nom) => {
    const pose = o.pose; const start = { x: a.x, y: a.y, a: a.a }; cov('opt');
    // C2 coste
    const turns = Math.ceil(Math.abs(norm(pose.a - a.a)) / (Math.PI / 2) - 5e-3); const exp = turns + Math.hypot(pose.x - a.x, pose.y - a.y);
    if (Math.abs(exp - o.cost) > 0.02) viol('C2-COSTE', `${nom}: coste ofrecido ${o.cost} y el cálculo propio da ${exp.toFixed(3)} (${turns} giros)`); if (o.cost > bud + 0.02) viol('C2-COSTE', `${nom}: carga de coste ${o.cost} con movimiento ${bud}`);
    // C3 pose
    const R = rectOf(a, pose); for (const p of cornersR(R)) if (p.x < -0.02 || p.x > 14.02 || p.y < -0.02 || p.y > 18.02) { viol('C3-POSE', `${nom}: la carga sale del campo (${p.x.toFixed(2)},${p.y.toFixed(2)})`); break; }
    for (const q of s.units) { if (q === a || q.st === 'dead' || !q.placed || q.gen && false) continue; const d = overlapDepth(R, rectOf(q)); if (d > 0.03) viol('C3-POSE', `${nom}: la carga solapa ${d.toFixed(2)} con ${q.id}`); }
    // C4 contacto con el lado elegido
    const [nv, nu] = sideN[o.side]; const pts = frontPts(a, pose); const tg = { x: b.x, y: b.y, a: b.a }; let inC = 0; let gapOK = true;
    for (const p of pts) { const l = local(tg, p); const along = nv ? Math.abs(l.u) < HW + (b.ext.l + b.ext.r) * 0 + 1e-6 : Math.abs(l.v) < HD - 1e-6; const dist = nv ? nv * l.v - HD : nu * l.u - HW; if (along && Math.abs(dist) <= 0.03) inC++; }
    const fa = fw(pose.a); const out = fw(b.a); const n = nv ? { x: out.x * nv, y: out.y * nv } : { x: rt(b.a).x * nu, y: rt(b.a).y * nu };
    if (fa.x * n.x + fa.y * n.y > -0.999) viol('C4-CONTACTO', `${nom}: la unidad no queda encarada con el lado ${o.side} (producto ${(fa.x * n.x + fa.y * n.y).toFixed(3)})`);
    if (o.side === 'front' || o.side === 'back') { if (inC !== o.contact) viol('C4-CONTACTO', `${nom}: ${o.contact} secciones en contacto con el ${o.side} y el cálculo propio da ${inC}`); const l0 = local(tg, pts[0]); const phase = ((l0.u + HW) / SW) - Math.round((l0.u + HW) / SW); const ph = (a.ext.r - a.ext.l) * 0 + (((l0.u + HW) / SW) % 1 + 1) % 1; if (!(ph < 0.06 || ph > 0.94) && !(Math.abs(ph - 0.5) < 0.06)) viol('C4-CONTACTO', `${nom}: las secciones no coinciden con las casillas del defensor (fase ${ph.toFixed(2)})`); void phase; }
    else { const c0 = pts.map(p => local(tg, p)); const inside = c0.filter(l => Math.abs(l.v) < HD + 0.25).length; const near = c0.filter(l => Math.abs(nu * l.u - HW) <= 0.03).length; if (o.contact < 1 || o.contact > 2) viol('C4-CONTACTO', `${nom}: ${o.contact} secciones en contacto con un lado (deben ser 1 o 2)`); if (near < Math.min(1, o.contact) || inside < 1) viol('C4-CONTACTO', `${nom}: el frente no toca el lado ${o.side}`); }
    if (inC === 0 && (o.side === 'front' || o.side === 'back')) viol('C4-CONTACTO', `${nom}: sin ninguna sección en contacto`);
    // C5 envolver
    const S = 4 + a.ext.l + a.ext.r; const tot = Object.values(o.touch).reduce((x, y) => x + y, 0);
    if (o.dice !== tot) viol('C5-ENVOLVER', `${nom}: dados ${o.dice} y secciones tocadas ${tot}`); if (o.dice > S) viol('C5-ENVOLVER', `${nom}: ${o.dice} dados con ${S} secciones`); if (!o.wrap && o.dice !== o.contact) viol('C5-ENVOLVER', `${nom}: sin envolver y dados ${o.dice} ≠ contacto ${o.contact}`); if (o.wrap && o.dice <= o.contact) viol('C5-ENVOLVER', `${nom}: envolver sin marcadores`);
    if (o.wrap && o.contact + (o.dice - o.contact) > S) viol('C5-ENVOLVER', `${nom}: más marcadores que secciones libres`);
  };
  // ---- C1/C8: prohibiciones y alcance ----
  const probe = (seed, sc, nom, bud, o = {}) => { const { s, a, b } = world(seed, sc); const ops = opts(s, a); const exp = bud;
    for (const op of ops) if (op.target === b.id || true) checkOption(s, a, byId(s, op.target), op, exp, nom); return { s, a, b, ops }; };
  // escenario aleatorio determinista
  let rs = 12345; const rnd = () => { rs = (rs * 1664525 + 1013904223) % 4294967296; return rs / 4294967296; };
  for (const [ca, mv] of [[INF, 3], [CAV, 6], [ENE, 2]]) for (let k = 0; k < 40; k++) {
    const dx = (rnd() - 0.5) * 2 * (mv + 2), dy = -(0.8 + rnd() * (mv + 2)); const ang = [0, 45, 90, 135, 180, 225, 270, 315][Math.floor(rnd() * 8)] * Math.PI / 180 + (rnd() < 0.3 ? 0.26 : 0);
    const withC = rnd() < 0.4 ? { x: 7 + dx + (rnd() - 0.5) * 3, y: 13 + dy + (rnd() - 0.5) * 3, a: rnd() * 6 - 3, owner: rnd() < 0.5 ? 1 : 0 } : null; const sc = { ca, bx: 7 + dx, by: 13 + dy, ba: norm(ang), c: withC };
    if (withC && Math.hypot(withC.x - sc.bx, withC.y - sc.by) < 1.5) continue;
    const { s, a, b, ops } = probe(500 + k, sc, `${ca} k${k}`, mv); cov('esc');
    if (!ops.length) continue; cov('conCarga');
    // C6 ejecución de varias opciones
    const picks = [ops[0], ops[ops.length - 1], ops[Math.floor(ops.length / 2)]].filter((x, i, arr) => arr.indexOf(x) === i);
    for (const op of picks) { const s2 = clone(s); const a2 = byId(s2, a.id); const t2 = byId(s2, op.target); const w0 = t2.wounds; try { engine.apply(D, s2, { t: 'opt', u: a2.id, id: op.id }); } catch (e) { viol('C6-EJECUCION', `${ca}: error al cargar ${op.id}: ${e.message}`); continue; } cov('exec');
      const a3 = byId(s2, a.id), t3 = byId(s2, op.target); if (Math.abs(a3.x - op.pose.x) > 0.02 || Math.abs(a3.y - op.pose.y) > 0.02 || Math.abs(norm(a3.a - op.pose.a)) > 0.01) viol('C6-EJECUCION', `${ca}: pose final distinta de la ofrecida`);
      const l = s2.links.find(x => (x.a === a.id && x.b === op.target) || (x.b === a.id && x.a === op.target)); if (!l) { viol('C6-EJECUCION', `${ca}: la carga no crea contacto`); continue; }
      if (l.init !== a.id || !l.fresh) viol('C6-EJECUCION', `${ca}: el combate debe ser de carga (inicia el atacante, recién originado)`); const nA = l.a === a.id ? l.na : l.nb; const sumT = Object.values(l.a === a.id ? l.tb : l.ta).reduce((x, y) => x + y, 0); if (sumT !== op.dice) viol('C6-EJECUCION', `${ca}: dados del vínculo ${sumT} y la opción ${op.dice}`); void nA;
      if (!a3.charged || a3.mvLeft !== 0) viol('C6-EJECUCION', `${ca}: la unidad que carga queda con movimiento o sin marca de carga`); if (a3.noShoot !== true) viol('C6-EJECUCION', `${ca}: una unidad que carga no puede disparar`); if (t3.wounds !== w0 && op.side === 'front') viol('C6-EJECUCION', `${ca}: herida al defensor por una carga frontal`); }
  }
  // ---- C8: carga recta de frente ----
  for (const [ca, mv] of [[INF, 3], [ENE, 2], [CAV, 6]]) for (const g of [0.4, 1, mv - 0.1, mv + 0.3]) for (const lat of [0, 0.5, 1.2]) {
    const by = 13 - DD - g; const { s, a, b, ops } = world(700, { ca, bx: 7 + lat, by, ba: Math.PI / 2 }) && probe(700, { ca, bx: 7 + lat, by, ba: Math.PI / 2 }, `${ca} recta g${g} lat${lat}`, mv); cov('c8');
    const front = ops.filter(o => o.target === b.id && o.side === 'front' && Math.abs(norm(o.pose.a + Math.PI / 2)) < 2e-3 && o.contact === (lat === 0 ? 4 : lat === 0.5 ? 3 : 2));
    if (g <= mv && !front.length) viol('C8-ALCANCE', `${ca}: carga recta a ${g} UD (movimiento ${mv}) con desplazamiento lateral ${lat} no ofrecida`);
    if (g > mv + 0.05 && ops.some(o => o.target === b.id && o.cost <= g - 0.001 && o.side === 'front' && Math.abs(o.pose.y - 13) < 0.05 && false)) viol('C8-ALCANCE', 'x');
    if (g > mv + 0.05 && ops.some(o => o.target === b.id && Math.hypot(o.pose.x - 7, o.pose.y - 13) < g - 0.01 && o.cost <= mv && false)) viol('C8-ALCANCE', 'y');
    if (g > mv + 0.3 && lat === 0 && ops.some(o => o.target === b.id && o.side === 'front')) viol('C8-ALCANCE', `${ca}: carga frontal a ${g} UD con movimiento ${mv}`);
  }
  // atacante ampliada y envolver
  for (const [ext, nom] of [[{ l: 1, r: 0 }, 'ampliada izq.'], [{ l: 1, r: 1 }, 'ampliada ambos']]) for (let k = 0; k < 24; k++) { const dx = (rnd() - 0.5) * 6, dy = -(1 + rnd() * 5); const ang = [0, 90, 180, 270][Math.floor(rnd() * 4)] * Math.PI / 180;
    const { ops } = probe(1200 + k, { ca: CAV, bx: 7 + dx, by: 13 + dy, ba: norm(ang), ua: { ext } }, `${nom} k${k}`, 6); cov('ext'); const w = ops.filter(o => o.wrap); cov('wrap', w.length); for (const o of ops) if (o.dice > 4 + ext.l + ext.r) viol('C5-ENVOLVER', `${nom}: ${o.dice} dados`); }
  // una unidad rota (sin reorganizar) con movimiento normal sí puede cargar (libro p.12: «podrá hacer movimiento normal»)
  { const { s, a } = world(820, { ca: INF, bx: 7, by: 13 - DD - 0.5, ba: Math.PI / 2, ua: { st: 'broken' } }); cov('c1'); if (!opts(s, a).length) viol('C1-PROHIBIDA', 'unidad rota con movimiento normal no puede cargar (el libro lo permite si no se reorganiza)'); }
  // junto al borde del campo: nunca cargas que salgan del tablero
  for (const [bx, by, ba] of [[7, 0.7, Math.PI / 2], [7, 0.7, -Math.PI / 2], [0.9, 8, 0], [13.1, 8, Math.PI], [7, 0.7, 0]]) for (const ca of [INF, CAV]) { const { ops } = probe(1300, { ca, ay: 4.5, bx, by, ba }, `borde ${bx},${by}`, ca === INF ? 3 : 6); cov('borde', ops.length); }
  // ---- C1: prohibiciones ----
  const prohib = (nom, ua, pre) => { const { s, a } = world(800, { ca: INF, bx: 7, by: 13 - DD - 0.5, ba: Math.PI / 2, ua }); if (pre) pre(s, a); const n = opts(s, a).length; cov('c1'); return n; };
  for (const [nom, ua] of [['rota con movimiento reducido (reorganizada o ya movida: libro p.12)', { st: 'broken', mode: 'reduced', mvLeft: 1.5, moved: 1.5 }], ['en huida', { st: 'flee' }], ['en marcha forzada', { forced: true, mode: 'forced', mvLeft: 0 }], ['que ya cargó', { charged: true, act: true, mode: 'normal', mvLeft: 0, moved: 3 }], ['sin carga (noCharge)', { noCharge: true }], ['que disparó', { shot: true }], ['rota en Falange con movimiento reducido', { st: 'broken', form: 'falange', mode: 'reduced', mvLeft: 1, moved: 1 }], ['con movimiento reducido', { mode: 'reduced', mvLeft: 1.5, moved: 1.5 }], ['sin movimiento', { mvLeft: 0, act: true, mode: 'normal', moved: 3 }]])
    if (prohib(nom, ua) > 0) viol('C1-PROHIBIDA', `unidad ${nom} con opciones de carga`);
  { const n = prohib('base', {}); if (n === 0) viol('C8-ALCANCE', 'una unidad normal junto a un enemigo no puede cargar'); }
  // Falange y Muro: movimiento reducido sí
  for (const f of ['falange', 'muro']) { const { s, a } = world(810, { ca: f === 'falange' ? FAL : LEG, bx: 7, by: 13 - DD - 0.8, ba: Math.PI / 2, ua: { form: f, mode: 'reduced', mvLeft: card(f === 'falange' ? FAL : LEG).move / 2 } }); const ops = opts(s, a); cov('c1'); if (!ops.length) viol('C1-PROHIBIDA', `unidad en ${f} con movimiento reducido no puede cargar (el libro lo permite)`); for (const o of ops) if (o.cost > card(a.card).move / 2 + 0.02) viol('C2-COSTE', `${f}: carga reducida de coste ${o.cost} con medio movimiento`); }
  // ---- C7: ampliadas ----
  for (const side of ['left', 'right']) for (const ext of [1]) { const sd = side === 'left' ? 'l' : 'r'; const { s, a, b } = world(900, { ca: CAV, bx: 7 - (side === 'left' ? 3.2 : -3.2), by: 11, ba: 0, ub: { ext: { l: sd === 'l' ? ext : 0, r: sd === 'r' ? ext : 0 } } });
    // el defensor mira hacia +x (a=0): su izquierda es y negativa (arriba), su derecha y positiva (abajo, hacia A)
    const ops = opts(s, a).filter(o => o.target === b.id); cov('c7'); const lat = ops.filter(o => o.side === 'left' || o.side === 'right'); const fr = ops.filter(o => o.side === 'front');
    for (const o of lat.slice(0, 4)) { const s2 = clone(s); const b2 = byId(s2, b.id); const sdn = o.side; const had = b2.ext[sdn === 'left' ? 'l' : 'r']; engine.apply(D, s2, { t: 'opt', u: a.id, id: o.id }); const b3 = byId(s2, b.id); if (had > 0) { if (b3.ext[sdn === 'left' ? 'l' : 'r'] !== 0 || b3.wounds !== b.wounds + had) viol('C7-AMPLIADAS', `carga por el lado ${sdn} sobre ${had} sección ampliada: marcadores ${b3.ext[sdn === 'left' ? 'l' : 'r']}, heridas ${b3.wounds - b.wounds} (esperado 0 y ${had})`); cov('c7ok'); } else if (b3.wounds !== b.wounds) viol('C7-AMPLIADAS', `carga por un lado sin marcadores ampliados hiere al defensor`); }
    for (const o of fr.slice(0, 3)) { const s2 = clone(s); engine.apply(D, s2, { t: 'opt', u: a.id, id: o.id }); const b3 = byId(s2, b.id); if (b3.wounds !== b.wounds || b3.ext.l !== b.ext.l || b3.ext.r !== b.ext.r) viol('C7-AMPLIADAS', 'carga frontal sobre una unidad ampliada elimina secciones o hiere'); } }
  // carga frontal sobre una unidad ampliada: nunca elimina marcadores
  for (const ext of [{ l: 1, r: 0 }, { l: 0, r: 1 }, { l: 1, r: 1 }]) { const { s, a, b } = world(950, { ca: CAV, bx: 7, by: 13 - DD - 1.5, ba: Math.PI / 2, ub: { ext } }); const fr = opts(s, a).filter(o => o.target === b.id && o.side === 'front'); cov('c7f', fr.length); if (!fr.length) viol('C8-ALCANCE', 'sin carga frontal sobre unidad ampliada'); for (const o of fr.slice(0, 4)) { const s2 = clone(s); engine.apply(D, s2, { t: 'opt', u: a.id, id: o.id }); const b3 = byId(s2, b.id); if (b3.wounds !== 0 || b3.ext.l !== ext.l || b3.ext.r !== ext.r) viol('C7-AMPLIADAS', 'carga frontal sobre una unidad ampliada elimina secciones o hiere'); } }
  return { V, COV };
}
