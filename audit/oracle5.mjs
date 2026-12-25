import fs from 'fs';
// Oráculo 5 (2026-12-23): contrato de plataforma. Quinta clase, distinta de los oráculos 1-4 (que auditan el motor aislado):
//  H1  sincronía online (lockstep): dos copias del estado, una por navegador, reciben las mismas acciones por JSON como en js/ui.js
//      (con el ajuste personal «fe» que el rival inyecta en players[rival]); no deben divergir (H1-DESINCRONIA) ni en el hash de red (H1-HASH).
//  H2  deshacer: restaurar la instantánea previa (JSON, con el azar vigente) deja el estado idéntico al anterior salvo rng (H2-DESHACER)
//      y repetir la acción con el azar original reproduce el resultado (H2-REPETIR).
//  H3  pesos de la IA: los entrenados están acotados y son conocidos (H3-PESOS), cada peso se usa en el código (H3-PESO-MUERTO),
//      una IA con pesos perturbados (x1/3..x3) nunca produce acciones rechazadas (H3-W-ILEGAL) y es determinista (H3-DETERMINISTA).
//  H4  vivacidad: ninguna partida se atasca (misma situación repetida sin avance: H4-ATASCO) y las que no acaban dentro del tope se registran con su causa.
//  H5b con decisiones humanas activas (s.ask) ninguna acción deja escapar la excepción interna de decisión (H5-ASK-ESCAPE).
//  H5  decisiones del jugador: lo que el motor decide con ajustes previos del jugador (campos de players[] que solo escribe la interfaz)
//      en vez de preguntar en el momento (Core.ask → popup) se detecta por lectura estática del motor (H5-AJUSTE-PREVIO).
export const FUERA5 = [
  'Deshacer: el azar NO se conserva por diseño (el modal lo avisa con 🎲), de modo que repetir una acción con tirada puede dar otro resultado; el oráculo solo exige reproducibilidad con el azar original',
  'H1 usa 2 jugadores (una copia por navegador); el transporte WebRTC/fragmentación (net.js) y la compresión gzip no se ejecutan en Node: se simula solo el JSON',
  'H3 comprueba el aprendizaje en navegador (learn()/adaptW() de ui.js, que usa localStorage) solo en sus cotas numéricas replicadas aquí; no se ejecuta la interfaz',
  'H3-DETERMINISTA se comprueba en las primeras acciones de cada partida (no en la partida completa)',
  'H4 usa un tope de turnos: una partida sin final dentro del tope se informa con su causa, no se considera fallo por sí sola',
  'H5 solo detecta ajustes previos leyendo el código del motor; una decisión opcional que no pasa por ask() ni por un campo de players[] no se descubre',
  'No recalcula reglas: complementa a los oráculos 1-4',
];
export function makeOracle5() {
  const V = {}, COV = {}, info = {};
  const viol = (id, seed, msg) => { const e = V[id] || (V[id] = { n: 0, seeds: [], ex: '' }); e.n++; if (!e.seeds.includes(seed) && e.seeds.length < 6) e.seeds.push(seed); if (!e.ex) e.ex = String(msg).slice(0, 400); };
  const ok = (id) => { COV[id] = (COV[id] || 0) + 1; }; const inc = (k) => { info[k] = (info[k] || 0) + 1; };
  const canon = (s, skip = ['log', 'ign', 'ai', 'aiQuiet', 'fightEle']) => JSON.stringify(s, (k, v) => (skip.includes(k) ? undefined : (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v)));
  const stripMemo = (s) => JSON.parse(JSON.stringify(s, function (k, v) { return k === 'ai' && this === s ? undefined : v; })); // igual que ui.js
  const hashState = (s) => { let h = (s.turn * 31 + (s.rng >>> 0)) >>> 0; for (const u of s.units) { h = (Math.imul(h ^ Math.round(u.x * 100), 16777619) + Math.round(u.y * 100) * 7 + Math.round((u.a || 0) * 100) * 13 + (u.wounds | 0) * 17) >>> 0; } for (const c of String(s.phase) + s.active) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; }; // copia de net.js (sin WebRTC)
  const firstDiff = (a, b) => { const x = JSON.parse(a), y = JSON.parse(b); const w = (p, u, v) => { if (JSON.stringify(u) === JSON.stringify(v)) return null; if (u && v && typeof u === 'object' && typeof v === 'object') { for (const k of new Set([...Object.keys(u), ...Object.keys(v)])) { const r = w(p + '.' + k, u[k], v[k]); if (r) return r; } } return `${p}: ${JSON.stringify(u)} ≠ ${JSON.stringify(v)}`; }; return (w('s', x, y) || '').slice(0, 300); };

  // ---------- H1 + H2: por acción ----------
  // twin = { host, guest, hp, gp } ; el actor aplica en su copia y el otro recibe {a, fe, h} como en ui.js
  function lockstep(seed, twin, act, who, apply) {
    const host = who % 2 === 0; const A = host ? twin.host : twin.guest, B = host ? twin.guest : twin.host; const fe = host ? twin.hp : twin.gp;
    if (twin.host._W) for (const S of [twin.host, twin.guest]) Object.defineProperty(S, '_W', { value: twin.host._W, enumerable: false, configurable: true, writable: true }); // pesos de la IA: canal de decisión del motor que solo existe donde juega la IA (no hay IA en una partida online entre humanos)
    { const c1 = canon(A), c2 = canon(B); if (c1 !== c2) { viol('H1-PREVIA', seed, 'las copias ya diferían antes de la acción: ' + firstDiff(c1, c2)); } }
    let e1 = null, e2 = null; const snapA = JSON.stringify(A);
    try { apply(A, JSON.parse(JSON.stringify(act))); } catch (e) { e1 = e; }
    const h = hashState(A); const msg = JSON.parse(JSON.stringify({ a: act, fe, h }));
    if (B.players[host ? 0 : 1]) B.players[host ? 0 : 1].fightEle = msg.fe; // ui.js onNetMsg: «preferencia del rival que afecta al motor»
    if (A._W) Object.defineProperty(B, '_W', { value: A._W, enumerable: false, configurable: true, writable: true }); // pesos de la IA: canal de decisión del motor que solo existe donde juega la IA (no hay IA en una partida online entre humanos)
    try { apply(B, msg.a); } catch (e) { e2 = e; }
    ok('H1');
    if (!!e1 !== !!e2) { viol('H1-DESINCRONIA', seed, `una copia aceptó y la otra rechazó ${act.t}: ${e1?.message || '—'} / ${e2?.message || '—'}`); return false; }
    if (e1) { viol('H3-W-ILEGAL', seed, `la acción ${act.t} elegida por la IA se rechazó en las dos copias: ${e1.message}`); return false; }
    undoCheck(seed, snapA, act, A, apply);
    const ca = canon(A), cb = canon(B);
    if (ca !== cb) { viol('H1-DESINCRONIA', seed, `tras ${JSON.stringify(act).slice(0,150)} (jugador ${who}) las copias divergen en ${firstDiff(ca, cb)}`); return false; }
    if (hashState(B) !== msg.h) viol('H1-HASH', seed, `hash distinto tras ${act.t}`);
    return true;
  }
  function undoCheck(seed, snapJSON, act, post, apply) { // snapJSON: JSON.stringify(s) previo, como guarda ui.js en A.undo
    const prev = JSON.parse(snapJSON); const pre = JSON.parse(snapJSON); prev.rng = post.rng; // restaurar con el azar vigente
    ok('H2');
    const c1 = canon(prev, ['log', 'ign', 'ai', 'aiQuiet', 'fightEle', 'rng']), c2 = canon(pre, ['log', 'ign', 'ai', 'aiQuiet', 'fightEle', 'rng']);
    if (c1 !== c2) { viol('H2-DESHACER', seed, 'el estado restaurado difiere del previo: ' + firstDiff(c1, c2)); return; }
    const again = JSON.parse(snapJSON); try { apply(again, JSON.parse(JSON.stringify(act))); } catch (e) { viol('H2-REPETIR', seed, `repetir ${act.t} sobre el estado previo falla: ${e.message}`); return; }
    if (canon(again) !== canon(post)) viol('H2-REPETIR', seed, `repetir ${act.t} con el azar original da otro estado: ` + firstDiff(canon(post), canon(again)));
  }

  // ---------- H4 vivacidad ----------
  function liveness(seed, s, hist) { // hist: {last:string, rep:number}; se llama tras cada acción
    const key = canon(s, ['log', 'ign', 'ai', 'aiQuiet', 'fightEle', 'rng', 'seq']);
    if (hist.last === key) hist.rep++; else { hist.last = key; hist.rep = 0; }
    ok('H4'); if (hist.rep >= 6) viol('H4-ATASCO', seed, `6 acciones seguidas sin cambiar el estado (fase ${s.phase}, turno ${s.turn}, activo ${s.active})`);
  }
  function endCause(s, turnsCap) { if (s.over) return 'final: ' + String(s.over.why).replace(/\d+/g, 'N').slice(0, 40); if (s.turn > turnsCap) return 'tope de turnos'; return 'sin acción posible'; }

  // ---------- H3 pesos ----------
  function pesos(DEFAULT_W, trained, aiSrc) {
    const keys = Object.keys(DEFAULT_W); ok('H3');
    for (const lv of Object.keys(trained || {})) for (const [k, v] of Object.entries(trained[lv])) {
      if (!(k in DEFAULT_W)) { viol('H3-PESOS', 'static', `peso entrenado desconocido «${lv}.${k}»`); continue; }
      if (!Number.isFinite(v) || v < 0) viol('H3-PESOS', 'static', `peso «${lv}.${k}» no válido (${v})`);
      else { const d = DEFAULT_W[k]; if (v > d * 3 + 1e-9 || v < d / 3 - 1e-9) inc(`peso entrenado fuera de [d/3,3d] (cota de adaptW): ${lv}.${k}`); }
    }
    for (const k of keys) { const re = new RegExp('\\b(_?W[A-Za-z0-9]*|w)\\.' + k + '\\b|\\[\'' + k + '\'\\]|\\{[^}]*\\b' + k + '\\b[^}]*\\}\\s*=\\s*(W|Wt)|:\\s*[\'"]' + k + '[\'"]'); if (!re.test(aiSrc)) viol('H3-PESO-MUERTO', 'static', `el peso «${k}» no se lee en ningún sitio de la IA`); }
  }

  // ---------- H5 ajustes previos ----------
  function ajustes(srcs, playerKeys) { // srcs: {archivo: texto} del motor; playerKeys: campos que crea createGame
    const reads = new Map(), writes = new Set(); ok('H5');
    for (const [f, t] of Object.entries(srcs)) {
      for (const m of t.matchAll(/\bs\.players\[[^\]]+\]\.([A-Za-z_]\w*)\s*(=(?!=)|\+\+|--|\+=|-=)?/g)) { if (m[2]) writes.add(m[1]); else reads.set(m[1], (reads.get(m[1]) || new Set()).add(f)); }
      for (const m of t.matchAll(/\bp\.([A-Za-z_]\w*)\s*(=(?!=)|\+=|-=)/g)) writes.add(m[1]); // p.campo = … sobre un jugador
      for (const m of t.matchAll(/(?:const|let)\s+\{([^}]*)\}\s*=\s*s\.players\[/g)) for (const x of m[1].split(',')) reads.set(x.trim().split(':')[0], (reads.get(x.trim().split(':')[0]) || new Set()).add(f));
    }
    for (const [k, fs_] of reads) if (!playerKeys.includes(k) && !writes.has(k)) viol('H5-AJUSTE-PREVIO', 'static', `el motor (${[...fs_].join(', ')}) decide con players[].${k}, un ajuste que no crea ni escribe el motor (lo inyecta la interfaz): debe preguntarse con ask() en el momento`);
  }
  return { V, COV, info, canon, stripMemo, hashState, lockstep, undoCheck, liveness, endCause, pesos, ajustes, viol, ok, inc };
}
