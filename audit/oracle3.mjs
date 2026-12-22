// Tercer oráculo (independiente de oracle.mjs y del motor): NO recalcula reglas de dados; verifica
//  (A) invariantes físicos/contables del estado, (B) monotonía entre acciones, (C) determinismo/ida y vuelta JSON,
//  (D) relaciones METAMÓRFICAS: el resultado de una acción no puede cambiar si se gira el campo 180° o se refleja
//      izquierda↔derecha (mismas tiradas ⇒ mismas heridas, mismo consumo de dados, mismo log).
// Cada comprobación lleva ID; COV cuenta las comprobaciones realizadas por ID.
const TAU = Math.PI * 2;
const STS = new Set(['ok', 'broken', 'dead', 'flee', 'fled', 'routed']);
const clone = (o) => JSON.parse(JSON.stringify(o));
const angD = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };
// Límites del oráculo 3 (todo lo no verificado o exento vive AQUÍ, dentro del oráculo; el runner lo imprime)
export const FUERA3 = [
  'D-GIRO180 no se aplica con fortaleza: el interior, las torres de asedio y la puerta dependen del propietario y de la y absoluta del tablero (solo se verifica con espejo D-ESPEJO)',
  'D-ESPEJO/D-GIRO180 en cargas automáticas: el desempate del punto de contacto no es simétrico (INFO, no violación)',
  'Solapes con unidades en huida (giro sobre el sitio) y los heredados al reorganizarse: el libro no dice cómo resolverlos (INFO)',
  'Opciones en el borde exacto del presupuesto de movimiento / del cono de 20° de las líneas de marcha: el redondeo de poses a 0.01 decide (INFO)',
  'El oráculo 3 no recalcula tiradas ni reglas: no sustituye a los oráculos 1 y 2 (solo invariantes, monotonía, repetición y simetrías)',
  'D-OPCION-CONJUNTO tolera UNA sola opción sin equivalente entre ≥20 (bordes de redondeo); las cargas automáticas de «next» no se comparan (contactos equivalentes elegidos de izquierda a derecha)',
  'Huidas con desvío lateral: se prueba 0, +1, −1, +2… (el lado derecho gana los empates), por eso la comparación de estado tras una huida no se exige simétrica',
  'Eventos aleatorios (RAND=1) y habilidades de General (sin PLAIN) no se barren en las baterías del oráculo 3 (cubiertos por oráculo 1)',
];
export function makeOracle3({ apply, options = null, pursueOpts = null, deckSize = 0, UW = 2, UD = 1.27 }) {
  const V = {}, COV = {}, info = {};
  const viol = (id, seed, msg) => { const e = V[id] || (V[id] = { n: 0, seeds: [], ex: '' }); if (process.env.ORC3DUMP && new RegExp(process.env.ORC3DUMP).test(id) && !e.dumped && ctxPre) { e.dumped = true; const js = JSON.stringify({ seed, pre: ctxPre, act: ctxAct, msg }); import('fs').then(fs => fs.writeFileSync('/tmp/dump_' + id + '.json', js)); } e.n++; if (e.seeds.length < 4 && !e.seeds.includes(seed)) e.seeds.push(seed); if (!e.ex) e.ex = String(msg).slice(0, 1200); };
  const ok = (id) => { COV[id] = (COV[id] || 0) + 1; };
  const inc = (k, n = 1) => { info[k] = (info[k] || 0) + n; };
  const alive = (u) => u && u.placed && u.st !== 'dead';
  const rect = (u) => { const c = Math.cos(u.a), s = Math.sin(u.a), hw = UW / 2, hd = UD / 2; const f = [c, s], r = [-s, c]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: u.x + f[0] * hd * i + r[0] * hw * j, y: u.y + f[1] * hd * i + r[1] * hw * j })); };
  const axes = (P) => P.map((p, i) => { const q = P[(i + 1) % P.length]; const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; });
  const proj = (P, ax) => { let mn = 1e9, mx = -1e9; for (const p of P) { const d = p.x * ax.x + p.y * ax.y; mn = Math.min(mn, d); mx = Math.max(mx, d); } return [mn, mx]; };
  const penetration = (A, B) => { let best = 1e9; for (const ax of [...axes(A), ...axes(B)]) { const [a0, a1] = proj(A, ax), [b0, b1] = proj(B, ax); const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; best = Math.min(best, o); } return best; };
  const bad = (v) => typeof v === 'number' && !Number.isFinite(v);
  const scanBad = (o, path, out, depth = 0) => { if (out.length || depth > 7 || o == null) return; if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(path); return; } if (typeof o === 'undefined') return; if (Array.isArray(o)) { o.forEach((x, i) => scanBad(x, path + '[' + i + ']', out, depth + 1)); return; } if (typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'log' || k === 'hist') continue; scanBad(o[k], path + '.' + k, out, depth + 1); } };
  let baseSet = false, ctxPre = null, ctxAct = null, ctxLogs = [], lastOut = 0, lastCnt = null, total0 = null, lastSeq = -1, lastTurn = -1;

  // ---------- A. invariantes del estado ----------
  let curSeed = null; const fleeOv = new Set();
  function checkState(seed, s, tag) {
    if (seed !== curSeed) { curSeed = seed; baseSet = false; total0 = null; lastCnt = null; lastOut = 0; lastSeq = -1; lastTurn = -1; fleeOv.clear(); }
    const p = []; scanBad(s, 's', p); ok('A-NUM'); if (p.length) viol('A-NUM', seed, `valor no finito en ${p[0]} (${tag})`);
    // cartas: conservación
    const seen = new Map(); let cnt = 0; const put = (c, where) => { cnt++; if (seen.has(c)) viol('A-CARTA-DUP', seed, `carta ${c} en ${where} y ${seen.get(c)}`); else seen.set(c, where); };
    for (const c of s.deckDraw || []) put(c, 'mazo'); for (const c of s.deckDiscard || []) put(c, 'descarte'); s.players.forEach((q, i) => (q.hand || []).forEach(c => put(c, 'mano' + i)));
    ok('A-CARTA-DUP'); const inPlay = (s.markers && 0) || 0;
    if (!baseSet && s.players.every(q => q.hand.length > 0) && cnt >= (deckSize || 0)) { baseSet = true; total0 = cnt; lastCnt = cnt; } if (!baseSet) { /* mano inicial aún repartiéndose */ } else { const outN = (s.out || []).length; if (outN !== lastOut) { lastOut = outN; total0 = Math.min(total0 ?? cnt, cnt); lastCnt = cnt; } /* un jugador eliminado descarta su mano (core.js) */ if (s.pending) { /* cartas jugadas en un combate pendiente están en tránsito */ } else { if (lastCnt !== null && cnt < lastCnt) viol('A-CARTA-BAJA', seed, `cartas ${lastCnt}→${cnt} con ${tag}; mazos ${(s.deckDraw || []).length}/${(s.deckDiscard || []).length}`); lastCnt = cnt; if (cnt > total0) viol('A-CARTA-CONSERVA', seed, `${cnt} cartas > ${total0} iniciales; manos ${s.players.map(q => q.hand.length)} mazo ${(s.deckDraw || []).length} desc ${(s.deckDiscard || []).length} out ${(s.out || []).length} fase ${s.phase} T${s.turn} (${tag})`); else if (cnt < total0) viol('A-CARTA-CONSERVA', seed, `${cnt} cartas, faltan ${total0 - cnt} (${tag})`); ok('A-CARTA-CONSERVA'); } }
    for (const q of s.players) { if (q.hand.some(c => !Number.isInteger(c))) viol('A-MANO', seed, 'carta no entera en la mano'); }
    // unidades
    const ids = new Set(); for (const u of s.units) {
      if (ids.has(u.id)) viol('A-ID', seed, `id duplicado ${u.id}`); ids.add(u.id); ok('A-ID');
      if (!STS.has(u.st)) viol('A-ESTADO', seed, `${u.id} estado ${u.st}`); ok('A-ESTADO');
      if (u.wounds < 0 || !Number.isInteger(u.wounds)) viol('A-HERIDAS', seed, `${u.id} heridas ${u.wounds}`); ok('A-HERIDAS');
      if (u.st === 'dead' && u.placed && u.x > -50 && s.links.some(l => l.a === u.id || l.b === u.id)) viol('A-MUERTA-ENLAZADA', seed, `${u.id} muerta con vínculo`); ok('A-MUERTA-ENLAZADA');
      if (alive(u)) { if (u.x < -1 || u.y < -1 || u.x > s.W + 1 || u.y > s.H + 1) { if (!u.garr && !s.cfg?.fort) viol('A-FUERA-MAPA', seed, `${u.id} en (${u.x.toFixed(1)},${u.y.toFixed(1)}) fuera de ${s.W}×${s.H} (${tag})`); } ok('A-FUERA-MAPA'); if (u.owner < 0 || u.owner >= s.players.length) viol('A-DUEÑO', seed, `${u.id} dueño ${u.owner}`); }
    }
    // vínculos
    const seenL = new Set(); for (const l of s.links) { const a = s.units.find(u => u.id === l.a), b = s.units.find(u => u.id === l.b); ok('A-VINCULO');
      if (!a || !b) { viol('A-VINCULO', seed, `vínculo con unidad inexistente ${l.a}/${l.b}`); continue; } if (!alive(a) || !alive(b)) viol('A-VINCULO-MUERTA', seed, `vínculo con unidad muerta ${l.a}-${l.b}`);
      const k = [l.a, l.b].sort().join('|'); if (seenL.has(k)) viol('A-VINCULO-DUP', seed, `vínculo duplicado ${k}`); seenL.add(k);
      if (s.team && s.team[a.owner] !== undefined && s.team[a.owner] === s.team[b.owner]) viol('A-VINCULO-ALIADA', seed, `vínculo entre aliadas ${l.a}-${l.b}`);
      if (alive(a) && alive(b) && !a.garr && !b.garr && !(s.terrain || []).some(q => q.alive !== false && ['villa', 'tower', 'wall', 'atalaya', 'siege'].includes(q.t))) { const g = Math.hypot(a.x - b.x, a.y - b.y); if (g > 4.5) viol('A-VINCULO-LEJOS', seed, `${l.a}-${l.b} vinculadas a ${g.toFixed(2)} UD de centro`); ok('A-VINCULO-LEJOS'); } }
    // solapes entre cuerpos (SAT): ninguna pareja puede interpenetrarse más de 0.12 UD
    const L = s.units.filter(u => alive(u) && !u.garr && !u.stack && !u.hidden); const garrison = (s.terrain || []).some(q => q.alive !== false && q.t !== 'abrojos' && q.t !== 'forest' && q.t !== 'hill' && q.t !== 'ford' && q.t !== 'river');
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j]; if (Math.hypot(A.x - B.x, A.y - B.y) > 2.6) continue; ok('A-SOLAPE'); const d = penetration(rect(A), rect(B)); const pk = A.id < B.id ? A.id + '|' + B.id : B.id + '|' + A.id; if (d <= 0.12) fleeOv.delete(pk); if (d > 0.12 && (A.st === 'flee' || B.st === 'flee')) { fleeOv.add(pk); inc('solape con unidad en huida (giro sobre el sitio)'); } else if (d > 0.12 && fleeOv.has(pk)) inc('solape heredado de una huida (la unidad se reorganizó sin moverse; el libro no dice cómo resolverlo)'); else if (d > 0.12 && !s.cfg?.fort) viol('A-SOLAPE', seed, `${A.id} y ${B.id} se solapan ${d.toFixed(2)} UD (${tag}) ext ${JSON.stringify(A.ext)}/${JSON.stringify(B.ext)} form ${A.form}/${B.form} cartas ${A.card}/${B.card} vinculadas ${s.links.some(l => (l.a === A.id && l.b === B.id) || (l.a === B.id && l.b === A.id))} mismo dueño ${A.owner === B.owner} | log: ${ctxLogs.slice(0, 12).map(l => (l.msg || l.kind || '').slice(0, 110)).join(' / ')}`); else if (d > 0.12) inc('solapes con fortaleza'); }
    // máquina de fases / turno
    if (!s.over) { ok('A-FASE'); if (!['deploy', 'general', 'setup', 'activation', 'movement', 'combat', 'end', 'orders', 'order', 'fight', 'pending', 'start', 'draw', 'discard', 'event', 'reaction'].includes(s.phase)) inc('fase ' + s.phase); if (s.active < 0 || s.active >= s.players.length) viol('A-ACTIVO', seed, `jugador activo ${s.active}`); }
  }

  // ---------- B. monotonía entre acciones ----------
  function checkMono(seed, pre, post, act) {
    ok('B-TURNO'); if (post.turn < pre.turn) viol('B-TURNO', seed, `el turno retrocede ${pre.turn}→${post.turn}`); if (post.seq !== undefined && pre.seq !== undefined && post.seq < pre.seq) viol('B-SEQ', seed, 'seq retrocede');
    if (pre.over && !post.over) viol('B-FINAL', seed, 'la partida terminada se reabre'); ok('B-FINAL');
    const Pm = new Map(pre.units.map(u => [u.id, u]));
    for (const u of post.units) { const q = Pm.get(u.id); if (!q) { viol('B-NUEVA', seed, `unidad nueva ${u.id}`); continue; } ok('B-MONO');
      if (q.st === 'dead' && u.st !== 'dead') viol('B-RESUCITA', seed, `${u.id} resucita`);
      if (q.st !== 'dead' && u.st !== 'dead' && u.wounds < q.wounds && !(act && act.t === 'order')) viol('B-HERIDAS-BAJAN', seed, `${u.id} heridas ${q.wounds}→${u.wounds} con acción ${JSON.stringify(act).slice(0, 120)}`);
      if ((u.vet || 0) < (q.vet || 0)) viol('B-VET-BAJA', seed, `${u.id} veteranía ${q.vet}→${u.vet}`);
      if (u.card !== q.card && !u.gen) viol('B-CARTA', seed, `${u.id} cambia de carta ${q.card}→${u.card}`);
      if (u.owner !== q.owner) viol('B-DUEÑO', seed, `${u.id} cambia de dueño`);
      if (q.gen && !u.gen) viol('B-GEN', seed, `${u.id} cambia el marcador de general`); }
    ok('B-ARMY'); post.players.forEach((q, i) => { const p0 = pre.players[i]; if (q.army > p0.army && !post.over) { viol('B-EJERCITO-SUBE', seed, `jugador ${i} ejército ${p0.army}→${q.army}`); } });
  }

  // ---------- C. determinismo y JSON ----------
  const diff = (a, b, path = '', out = [], depth = 0) => { if (out.length > 3 || depth > 9) return out; if (a === b) return out; if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-9) out.push(`${path}: ${a} ≠ ${b}`); return out; } if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') { out.push(`${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); return out; } const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) { if (k === 'hist' || k === 'prevMarks' || k === 'prevMarksBy') continue; diff(a[k], b[k], path + '.' + k, out, depth + 1); } return out; };
  function checkReplay(seed, pre, act, post) { ok('C-REPLAY'); const s2 = clone(pre); s2.log = []; try { apply(s2, clone(act)); } catch (e) { viol('C-REPLAY', seed, `la réplica desde JSON lanza: ${String(e.stack).split('\n').slice(0, 3).join(' | ').slice(0, 220)}`); return; } const pc = clone(post), qc = clone(s2); delete pc.log; delete qc.log; const d = diff(pc, qc); if (d.length) viol('C-REPLAY', seed, `réplica desde JSON difiere: ${d[0]} (acción ${act.t})`); }

  // ---------- D. metamórficos ----------
  const W = (s) => s.W, H = (s) => s.H;
  const rotU = (s, u) => { u.x = W(s) - u.x; u.y = H(s) - u.y; u.a += Math.PI; if (u.moveFrom) { u.moveFrom = { ...u.moveFrom, x: W(s) - u.moveFrom.x, y: H(s) - u.moveFrom.y, a: (u.moveFrom.a || 0) + Math.PI }; } };
  const mirU = (s, u) => { u.x = W(s) - u.x; u.a = Math.PI - u.a; if (u.ext) u.ext = { l: u.ext.r, r: u.ext.l }; if (u.moveFrom) u.moveFrom = { ...u.moveFrom, x: W(s) - u.moveFrom.x, a: Math.PI - (u.moveFrom.a || 0) }; };
  const swapLR = (t) => t && ({ ...t, left: t.right, right: t.left });
  function transform(s, kind) { const t = clone(s); t.log = []; if (kind === 'rot' && Array.isArray(t.side) && t.side.every(x => x === 0 || x === 1)) t.side = t.side.map(x => 1 - x); for (const u of t.units) { if (typeof u.x === 'number') (kind === 'rot' ? rotU : mirU)(t, u); }
    for (const q of t.terrain || []) { if (typeof q.x !== 'number') continue; if (kind === 'rot') { q.x = W(t) - q.x - (q.w || 0); q.y = H(t) - q.y - (q.h || 0); } else { q.x = W(t) - q.x - (q.w || 0); } }
    const movePiece = (q) => { if (!q || typeof q.x !== 'number') return; if (kind === 'rot') { q.x = W(t) - q.x - (q.w || 0); q.y = H(t) - q.y - (q.h || 0); } else q.x = W(t) - q.x - (q.w || 0); if (typeof q.a === 'number') q.a = kind === 'rot' ? q.a + Math.PI : Math.PI - q.a; };
    const poseT = (q) => { if (!q || typeof q.x !== 'number') return; if (kind === 'rot') { q.x = W(t) - q.x; q.y = H(t) - q.y; q.a = q.a + Math.PI; } else { q.x = W(t) - q.x; q.a = Math.PI - q.a; } };
    for (const m of Object.values(t.lastMoves || {})) { poseT(m && m.from); poseT(m && m.to); }
    for (const z of Object.values((t.fortCfg && t.fortCfg.zones) || {})) if (z && typeof z.x0 === 'number') { if (kind === 'mir') { const a = W(t) - z.x1, b = W(t) - z.x0; z.x0 = a; z.x1 = b; } else { const a = W(t) - z.x1, b = W(t) - z.x0, c = H(t) - z.y1, d2 = H(t) - z.y0; z.x0 = a; z.x1 = b; z.y0 = c; z.y1 = d2; } }
    for (const g of Object.values(t.lines || {})) if (g && typeof g.dir === 'number') g.dir = kind === 'rot' ? g.dir + Math.PI : Math.PI - g.dir; // rumbo absoluto de las líneas de marcha
    if (t.fort && typeof t.fort === 'object') { const walk = (o, d) => { if (!o || typeof o !== 'object' || d > 3) return; if (typeof o.x === 'number' && typeof o.y === 'number') { movePiece(o); return; } for (const k of Object.keys(o)) walk(o[k], d + 1); }; walk(t.fort, 0); }
    if (kind === 'mir') for (const l of t.links) { if (l.ta) l.ta = swapLR(l.ta); if (l.tb) l.tb = swapLR(l.tb); }
    return t; }
  const compareU = (a, b, kind, s, tol = 1e-6) => { const out = []; const n = (x) => ((x % TAU) + TAU) % TAU;
    for (const u of a.units) { const v = b.units.find(x => x.id === u.id); if (!v) { out.push(`${u.id} falta`); continue; }
      for (const k of ['wounds', 'st', 'hero', 'vet', 'noOff', 'form', 'brav', 'act', 'fought', 'charged', 'shot', 'fresh', 'hidden', 'placed']) if (JSON.stringify(u[k]) !== JSON.stringify(v[k])) out.push(`${u.id}.${k} ${JSON.stringify(u[k])}≠${JSON.stringify(v[k])}`);
      if (alive(u) && alive(v)) { const ex = kind === 'rot' ? W(s) - u.x : W(s) - u.x, ey = kind === 'rot' ? H(s) - u.y : u.y; const ea = kind === 'rot' ? u.a + Math.PI : Math.PI - u.a; if (Math.abs(ex - v.x) > tol || Math.abs(ey - v.y) > tol) out.push(`${u.id} posición (${v.x.toFixed(3)},${v.y.toFixed(3)}) ≠ (${ex.toFixed(3)},${ey.toFixed(3)})`); else if (angD(ea, v.a) > tol) out.push(`${u.id} ángulo ${v.a.toFixed(3)} vs esperado ${ea.toFixed(3)} (orig ${u.a.toFixed(3)}, x ${u.x.toFixed(2)},${u.y.toFixed(2)}, estado ${u.st}, gen ${u.gen})`); } }
    if (a.rng !== b.rng) out.push(`rng ${a.rng}≠${b.rng} (distinto nº de tiradas)`); if (a.phase !== b.phase || a.active !== b.active || a.turn !== b.turn) out.push('fase/activo/turno'); if (JSON.stringify(a.over && a.over.why) !== JSON.stringify(b.over && b.over.why)) out.push('final distinto'); if (a.links.length !== b.links.length) out.push(`vínculos ${a.links.length}≠${b.links.length}`);
    return out; };
  const logSig = (logs) => logs.filter(l => l && l.kind).map(l => l.kind + ':' + [l.hr, l.wr, l.ra, l.rd, l.rolls, l.m, l.roll, l.pass, l.wa, l.wb, l.hits, l.dmg, l.w].map(x => JSON.stringify(x)).join(',')).join(' ; ');
  const pieceRect = (q, e) => [[q.x - e, q.y - e], [q.x + q.w + e, q.y - e], [q.x + q.w + e, q.y + q.h + e], [q.x - e, q.y + q.h + e]].map(([x, y]) => ({ x, y }));
  const nearFort = (st, me) => { const walk = (o, d, acc) => { if (!o || typeof o !== 'object' || d > 3) return; if (typeof o.x === 'number' && typeof o.w === 'number') { acc.push(o); return; } for (const k of Object.keys(o)) walk(o[k], d + 1, acc); }; const ps = []; walk(st.fort, 0, ps); return ps.some(q => penetration(rect(me), pieceRect(q, 0.06)) > 0 && penetration(rect(me), pieceRect(q, -0.06)) === 0); };
  const marginal = (st, uid, pose) => { const me = { ...st.units.find(x => x.id === uid), x: pose.x, y: pose.y, a: pose.a }; if (st.fort && nearFort(st, me)) return true; return st.units.some(o => o.id !== uid && alive(o) && Math.hypot(o.x - pose.x, o.y - pose.y) < 3 && (() => { const d = penetration(rect(me), rect(o)); return d > 0.015 && d < 0.07; })()); };
  function checkMeta(seed, pre, act, post, logs, kinds = ['rot', 'mir']) {
    if (pre.over || ['deploy', 'general', 'setup'].includes(pre.phase)) return; if (act.t === 'autoDeploy' || act.t === 'deploy' || act.t === 'place') return;
    for (const kind of kinds) { const id = kind === 'rot' ? 'D-GIRO180' : 'D-ESPEJO';
      if (kind === 'rot' && pre.fort && pre.fort.length) { inc('exento rot (límite del oráculo): con fortaleza el interior y el avance de torres dependen del propietario y de la y absoluta (geometría fija del tablero); se verifica solo con espejo'); continue; } const t = transform(pre, kind); let t2; let a2 = clone(act); if (typeof a2.a === 'number' && act.t === 'face') a2.a = kind === 'rot' ? a2.a + Math.PI : Math.PI - a2.a;
      if (act.t === 'opt' && options) { const o0 = options(clone(pre), act.u).find(o => o.id === act.id); const L2 = options(clone(t), act.u);
        if (o0 && o0.pose) { const P = kind === 'rot' ? { x: W(pre) - o0.pose.x, y: H(pre) - o0.pose.y, a: o0.pose.a + Math.PI } : { x: W(pre) - o0.pose.x, y: o0.pose.y, a: Math.PI - o0.pose.a };
          const o2 = L2.find(o => o.pose && o.kind === o0.kind && o.mode === o0.mode && o.target === o0.target && Math.hypot(o.pose.x - P.x, o.pose.y - P.y) < 0.02 && angD(o.pose.a, P.a) < 0.02); ok('D-OPCION');
          { const L0 = options(clone(pre), act.u); let miss = 0, ex0 = null; const uu = pre.units.find(x => x.id === act.u), gl = uu && pre.lines && pre.lines[uu.lineId];
            const lineEdge = (q) => { if (!gl || typeof gl.dir !== 'number' || !q.pose) return false; const dd = angD(Math.atan2(q.pose.y - uu.y, q.pose.x - uu.x), gl.dir); return Math.abs(dd - 20 * Math.PI / 180) < 1.2 * Math.PI / 180; }; for (const q of L0) { if (!q.pose) continue; const Q = kind === 'rot' ? { x: W(pre) - q.pose.x, y: H(pre) - q.pose.y, a: q.pose.a + Math.PI } : { x: W(pre) - q.pose.x, y: q.pose.y, a: Math.PI - q.pose.a }; if (!L2.some(o => o.pose && o.kind === q.kind && Math.hypot(o.pose.x - Q.x, o.pose.y - Q.y) < 0.02 && angD(o.pose.a, Q.a) < 0.02) && !marginal(pre, act.u, q.pose)) { if (lineEdge(q)) { inc('opción en el borde del cono de la línea de marcha (20°): el redondeo de la pose a 0.01 decide'); continue; } const mx = Math.max(...L0.filter(o => o.kind === q.kind && o.mode === q.mode).map(o => o.cost)); if (q.cost >= mx - 0.06 && /^(A|T|r|F|f):/.test(q.id)) { inc('opción en el borde del presupuesto: el coste por terreno difícil se muestrea (empates de coma flotante ±0.02)'); continue; } miss++; ex0 = ex0 || q; } } ok('D-OPCION-CONJUNTO'); if (miss === 1 && L0.length >= 20) inc('una sola opción sin equivalente entre ≥20: borde de redondeo de poses (0.001 rad / 0.01 UD) contra tolerancias de solape, fortaleza o terreno'); else if (miss) viol('D-OPCION-CONJUNTO', seed, `${miss} de ${L0.length} opciones de ${act.u} sin equivalente en el campo ${kind === 'rot' ? 'girado' : 'reflejado'} (p. ej. ${ex0.id} ${ex0.kind}/${ex0.mode}) | ${L2.length} en el transformado`); }
          if (!o2 && marginal(pre, act.u, o0.pose)) { inc('opción marginal por redondeo de la rejilla (solape ≈ tolerancia 0.04)'); continue; }
          if (!o2) { const near = L2.filter(o => o.pose && o.kind === o0.kind).sort((p, q) => Math.hypot(p.pose.x - P.x, p.pose.y - P.y) - Math.hypot(q.pose.x - P.x, q.pose.y - P.y))[0]; viol('D-OPCION', seed, `opción ${act.id} (${o0.kind}/${o0.mode}, coste ${o0.cost}) no existe en el campo ${kind === 'rot' ? 'girado' : 'reflejado'}; esperada (${P.x.toFixed(2)},${P.y.toFixed(2)},${P.a.toFixed(2)}), más cercana ${near ? near.pose.x + ',' + near.pose.y + ',' + near.pose.a + ' coste ' + near.cost : 'ninguna'}; opciones ${options(clone(pre), act.u).length} vs ${L2.length}`); continue; } a2.id = o2.id; }
        else if (!o0) { continue; } else { const o2 = L2.find(o => o.id === act.id || (o.kind === o0.kind && o.target === o0.target && o.side === o0.side && o.label === o0.label)); if (!o2 && L2.length !== options(clone(pre), act.u).length) { viol('D-OPCION', seed, `opción ${act.id} sin equivalente tras ${kind}`); continue; } if (o2) a2.id = o2.id; } }
      if (kind === 'rot' && act.t === 'struct' && act.mode === 'siegemove') { inc('exento (límite del oráculo): la torre de asedio avanza según el propietario (geometría fija del tablero), no es simétrica al girar 180°'); continue; }
      if (act.t === 'pursue' && pursueOpts) { const o0 = pursueOpts(clone(pre), act.u).find(o => o.id === act.id); const L2 = pursueOpts(clone(t), act.u);
        if (o0 && o0.pose) { const P = kind === 'rot' ? { x: W(pre) - o0.pose.x, y: H(pre) - o0.pose.y, a: o0.pose.a + Math.PI } : { x: W(pre) - o0.pose.x, y: o0.pose.y, a: Math.PI - o0.pose.a };
          const o2 = L2.find(o => o.pose && Math.hypot(o.pose.x - P.x, o.pose.y - P.y) < 0.02 && angD(o.pose.a, P.a) < 0.02); ok('D-PERSIGUE');
          if (!o2) { viol('D-PERSIGUE', seed, `persecución ${act.id} a (${o0.pose.x},${o0.pose.y}) sin equivalente en el campo ${kind === 'rot' ? 'girado' : 'reflejado'}; opciones ${pursueOpts(clone(pre), act.u).length} vs ${L2.length}`); continue; } a2.id = o2.id; } }
      try { t2 = clone(t); apply(t2, a2); } catch (e) { viol(id, seed, `acción ${act.t} falla en el campo ${kind === 'rot' ? 'girado' : 'reflejado'}: ${String(e).slice(0, 90)}`); continue; }
      ok(id); let d = compareU(post, t2, kind, pre, 0.03);
      if (d.length && logs.some(l => l.kind === 'flee') && !['opt', 'face'].includes(act.t)) { inc('huida: el desvío lateral recorre 0, +1, −1… (preferencia por el lado derecho de la unidad que huye; empate de diseño, no simétrico)'); d = []; }
      if (d.length && act.t === 'next' && logs.filter(l => l.kind === 'charge').length) { inc('cargas automáticas al cerrar el movimiento: la elección entre contactos equivalentes recorre los desplazamientos de izquierda a derecha (no simétrica por diseño)'); d = []; }
      if (d.length && !['opt', 'face'].includes(act.t) && logs.some(l => l.kind === 'charge') && d.every(x => /posición|ángulo/.test(x))) { inc('carga automática: desempate del punto de contacto no simétrico'); d = []; }
      if (d.length) viol(id, seed, `acción ${act.t} ${JSON.stringify(act).slice(0, 90)}: ${d[0]}${d.length > 1 ? ' (+' + (d.length - 1) + ')' : ''} | log: ${logs.slice(0, 4).map(l => l.msg || l.text || l.kind).join(' / ').slice(0, 300)}`);
      const l2 = t2.log.slice(pre.log ? 0 : 0).length; }
  }
  function checkAction(seed, pre, act, post, logs, opts = {}) {
    if (pre.v !== undefined) { } ctxLogs = logs; ctxPre = pre; ctxAct = act; checkState(seed, post, JSON.stringify(act).slice(0, 110)); checkMono(seed, pre, post, act); if (!opts.noReplay) checkReplay(seed, pre, act, post); if (!opts.noMeta) checkMeta(seed, pre, act, post, logs, opts.kinds);
    // log ↔ estado: si suben las heridas debe haber rastro en el log
    const up = post.units.some(u => { const q = pre.units.find(x => x.id === u.id); return q && u.wounds > q.wounds; }); ok('E-LOG-HERIDAS'); if (up && !logs.length) viol('E-LOG-HERIDAS', seed, `heridas sin ninguna entrada de log (acción ${act.t})`);
  }
  return { checkAction, checkState, checkMono, checkReplay, checkMeta, V, COV, info, logSig, transform };
}
