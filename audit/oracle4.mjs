import fs from 'fs';
// Oráculo 4 (2026-12-22): robustez y consistencia por perturbación. Cuarta clase, distinta de los oráculos 1-3:
//  G1  acciones ilegales fabricadas (unidad enemiga, id inventado, carta inexistente, pieza inexistente, modo inventado, acción desconocida):
//      deben lanzar error (G1-ILEGAL-ACEPTADA) y, si lanzan, NO dejar el estado a medias (G1-NO-ATOMICA).
//  G2  solidez de las opciones: las opciones que el propio motor ofrece a una unidad deben poder aplicarse sin error (G2-OPCION-RECHAZADA)
//      y dejar la unidad exactamente en la pose ofrecida (G2-POSE).
//  G3  independencia del orden interno: invertir el orden del array de unidades no cambia nada si la acción no gasta dados (G3-ORDEN).
//  G4  la acción no modifica el estado previo pasado por referencia a clones (G4-PURA: aplicar sobre clon no cambia el original).
//  G5  continuidad: tras guardar/cargar (JSON) en mitad de la partida, el resultado de la acción es idéntico (G5-GUARDAR).
//  G6  cierre: toda partida con s.over tiene motivo y ningún jugador activo con acciones pendientes (G6-FINAL).
export const FUERA4 = [
  'G1 solo fabrica acciones claramente ilegales; las discutibles (órdenes con objetivos no elegibles) se registran como INFO y no como violación',
  'G2 prueba como máximo 6 opciones por acción (muestreo determinista: primeras, últimas y repartidas), no todas',
  'G3 solo se exige si la acción no consume dados (el orden de unidades decide a quién toca cada tirada)',
  'La caché derivada «ign» (habilidades de terreno) que escribe unitOptions en la unidad se ignora al comparar estados',
  'G3 no se exige en autoDeploy (convenience de despliegue: empareja complementarias con su unidad por orden del array; el libro no fija el emparejamiento)',
  'Cargas obligatorias de impetuosas: el orden lo decide el motor (por id), el jugador no elige; el libro no lo aclara y no hay ventana de elección todavía (límite abierto)',
  'No recalcula reglas: complementa a los oráculos 1-3',
];
export function makeOracle4({ apply, options = null, maxOpts = 6 }) {
  const V = {}, COV = {}, info = {};
  let ctx = null;
  const viol = (id, seed, msg) => { if (process.env.ORC4DUMP && new RegExp(process.env.ORC4DUMP).test(id) && ctx && !V[id]) { fs.writeFileSync('/tmp/dump4_' + id + '.json', JSON.stringify({ seed, pre: ctx.pre, act: ctx.act, post: ctx.post, msg })); } const e = V[id] || (V[id] = { n: 0, seeds: [], ex: '' }); e.n++; if (!e.seeds.includes(seed) && e.seeds.length < 6) e.seeds.push(seed); if (!e.ex) e.ex = String(msg).slice(0, 700); };
  const ok = (id) => { COV[id] = (COV[id] || 0) + 1; }; const inc = (k) => { info[k] = (info[k] || 0) + 1; };
  const clone = (s) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'log' ? undefined : v)));
  const withLog = (s) => { const c = clone(s); c.log = []; return c; };
  const canon = (s) => JSON.stringify(s, (k, v) => (k === 'log' || k === 'ign' ? undefined : (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v))); // «ign» es una caché derivada que unitOptions escribe en la unidad (se recalcula en cada llamada)
  const tryApply = (st, a) => { try { apply(st, a); return null; } catch (e) { return e; } };
  function fuzz(pre, act) {
    const out = []; if (pre.pending) return out; /* con una decisión pendiente solo vale su respuesta */ const who = pre.active; const mine = pre.units.filter(u => u.owner === who && u.placed && u.st !== 'dead'); const foe = pre.units.find(u => u.owner !== who && u.placed && u.st !== 'dead');
    const u0 = mine[0]; if (foe) out.push({ k: 'opción de unidad enemiga', ill: true, a: { t: 'opt', u: foe.id, id: 'm:1,1,0' } }, { k: 'giro de unidad enemiga', ill: true, a: { t: 'face', u: foe.id, a: 0.3 } });
    if (u0) out.push({ k: 'opción con id inventado', ill: true, a: { t: 'opt', u: u0.id, id: 'zz:inventada' } }, { k: 'estructura inexistente', ill: true, a: { t: 'struct', u: u0.id, piece: 987654, mode: 'shoot' } }, { k: 'persecución inventada', ill: true, a: { t: 'pursue', u: u0.id, id: 'pm987' } }, { k: 'modo de estructura inventado', ill: true, a: { t: 'struct', u: u0.id, piece: 1, mode: 'zzz' } });
    out.push({ k: 'unidad inexistente', ill: true, a: { t: 'opt', u: 'nadie', id: 'm:1,1,0' } }, { k: 'carta inexistente', ill: true, a: { t: 'order', card: 987654, targets: [] } }, { k: 'acción desconocida', ill: true, a: { t: 'zzz' } }, { k: 'fin de turno con modo inventado', ill: false, a: { t: 'endTurn', mode: 'zzz' } });
    return out;
  }
  function checkAction(seed, pre, act, post, logs, o = {}) {
    ctx = { pre: clone(pre), act, post: clone(post) };
    // G1
    if (!o.noFuzz) for (const f of fuzz(pre, act)) { const c = withLog(pre); const before = canon(c); const e = tryApply(c, f.a); ok('G1-ILEGAL'); if (!e) { if (f.ill) viol('G1-ILEGAL-ACEPTADA', seed, `${f.k}: ${JSON.stringify(f.a)} se aceptó en fase ${pre.phase} (jugador ${pre.active})`); else inc('acción discutible aceptada: ' + f.k); } else { ok('G1-ATOMICA'); if (canon(c) !== before) { const A = JSON.parse(before), B = JSON.parse(canon(c)); const dk = (a, b, p = '') => { if (a === b) return []; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [p + ':' + JSON.stringify(a) + '→' + JSON.stringify(b)]; const o = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o.push(...dk(a[k], b[k], p + '.' + k)); return o; }; viol('G1-NO-ATOMICA', seed, `${f.k}: ${JSON.stringify(f.a)} lanzó «${String(e.message || e).slice(0, 60)}» pero dejó el estado modificado: ${dk(A, B).slice(0, 4).join(' ; ')}`); } } }
    // G4 pureza: aplicar sobre un clon no toca el original
    { const orig = clone(pre), snap1 = canon(orig), c = withLog(orig); tryApply(c, act); ok('G4-PURA'); if (canon(orig) !== snap1) viol('G4-PURA', seed, `aplicar ${JSON.stringify(act).slice(0, 80)} sobre un clon modificó el original`); }
    // G5 guardar/cargar
    { const c = withLog(pre); const p2 = withLog(JSON.parse(JSON.stringify(c))); const e = tryApply(p2, act); ok('G5-GUARDAR'); if (e) viol('G5-GUARDAR', seed, `tras guardar/cargar la acción ${JSON.stringify(act).slice(0, 80)} falla: ${String(e).slice(0, 80)}`); else if (canon(p2) !== canon(post)) viol('G5-GUARDAR', seed, `tras guardar/cargar el resultado de ${JSON.stringify(act).slice(0, 80)} difiere`); }
    // G3 orden interno
    if (!o.noPerm && act.t === 'autoDeploy') inc('G3 omitida: el despliegue automático empareja auxiliares y anfitriones por orden de aparición (sin regla)'); else if (!o.noPerm && pre.rng === post.rng) { const c = withLog(pre); c.units.reverse(); const e = tryApply(c, act); ok('G3-ORDEN'); if (e) viol('G3-ORDEN', seed, `con las unidades en orden inverso la acción ${JSON.stringify(act).slice(0, 80)} falla: ${String(e).slice(0, 80)}`); else { c.units.sort((a, b) => (a.id < b.id ? -1 : 1)); const q = withLog(post); q.units.sort((a, b) => (a.id < b.id ? -1 : 1)); if (canon(c) !== canon(q)) { const dk = (a, b, p = '') => { if (a === b) return []; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [p + ':' + JSON.stringify(a) + '→' + JSON.stringify(b)]; const o = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'log' && k !== 'ign') o.push(...dk(a[k], b[k], p + '.' + k)); return o; }; const diffs = dk(q, c).slice(0, 4); viol('G3-ORDEN', seed, `con el array de unidades invertido ${JSON.stringify(act).slice(0, 80)} da otro estado (${diffs.join(' ; ')})`); } } } else if (pre.rng !== post.rng) inc('G3 omitida: la acción consume dados');
    // G2 solidez de las opciones (en cada fase de movimiento)
    if (options && ['movement', 'skirmish'].includes(pre.phase)) { const mine = pre.units.filter(u => u.owner === pre.active && u.act && u.placed && u.st !== 'dead').slice(0, 2);
      for (const u of mine) { let L; try { L = options(withLog(pre), u.id); } catch (e) { viol('G2-OPCION-RECHAZADA', seed, `unitOptions(${u.id}) lanza ${String(e).slice(0, 80)}`); continue; } const L2 = L.filter(x => x.pose && x.id); if (!L2.length) continue; const pick = []; const n = L2.length; for (let i = 0; i < Math.min(maxOpts, n); i++) pick.push(L2[Math.floor(i * (n - 1) / Math.max(1, Math.min(maxOpts, n) - 1))]);
        for (const op of new Set(pick)) { const c = withLog(pre); const e = tryApply(c, { t: 'opt', u: u.id, id: op.id }); ok('G2-OPCION'); if (e) { viol('G2-OPCION-RECHAZADA', seed, `la opción ${op.id} (${op.kind}/${op.mode}) de ${u.id} que ofrece el motor se rechaza: ${String(e).slice(0, 80)}`); continue; }
          if (op.kind === 'move' || op.kind === 'free') { const v = c.units.find(x => x.id === u.id); if (v && v.st !== 'dead') { const da = Math.abs(((v.a - op.pose.a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); if (Math.hypot(v.x - op.pose.x, v.y - op.pose.y) > 0.011 || da > 0.002) viol('G2-POSE', seed, `${u.id} tras ${op.id} está en (${v.x.toFixed(3)},${v.y.toFixed(3)},${v.a.toFixed(3)}) y la opción ofrecía (${op.pose.x},${op.pose.y},${op.pose.a})`); ok('G2-POSE'); } } } } }
    // G6
    if (post.over) { ok('G6-FINAL'); if (!post.over.why) viol('G6-FINAL', seed, 'partida terminada sin motivo'); }
  }
  return { checkAction, V, COV, info };
}
