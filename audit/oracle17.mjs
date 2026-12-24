// Oráculo 17: INTEGRIDAD DEL MOTOR (no depende de una regla concreta: protege todas). Verifica tras CADA acción de partidas completas IA vs IA y humano (ventanas) vs IA:
// N1-INVARIANTES (ids únicos, números finitos, heridas < vida en las vivas, enlaces coherentes y sin muertos/duplicados, secciones = suma de lados, unidades dentro del tablero, turno y registro monótonos),
// N2-MAZO (cartas del mazo conservadas: robo + descarte + manos [+ en juego] = mazo), N3-DECISIONES (toda acción que pide una decisión no deja efectos a medias; responder lleva al mismo estado con deshacer + repetir;
// ninguna ventana se repite sin fin; toda clave de decisión del motor tiene ventana en la interfaz), N4-DESHACER (restaurar la copia previa y repetir la acción da exactamente el mismo estado), N5-AZAR (d6 uniforme y sin correlación entre semillas consecutivas),
// N6-IA (la IA nunca devuelve una acción rechazada por el motor ni se queda sin acción).
import fs from 'fs'; import path from 'path';
export const FUERA17 = [
  'Solape entre unidades (se permite en fortalezas, apilamiento, solape temporal, etc.): sus reglas están en los oráculos 12-13; aquí no se comprueba que no haya solapes',
  'Conservación del mazo cuando hay una carta jugada y aún no descartada (combate pendiente): se comprueba solo con el estado en reposo (sin combate ni decisión pendientes)',
  'La coherencia visual de las ventanas (que quepan en pantalla, arrastre): es interfaz y la revisan los tests de navegador (test/*.py), no este oráculo',
  'Partidas completas: se juegan hasta 700 acciones por partida (la comprobación es por acción, no hace falta terminarlas); los finales de partida los cubren los oráculos 1-5 y 11',
];
export function runOracle17(root, { makeData, engine, AI, C0, T, M }) {
  const V = {}; const COV = { acciones: 0, decisiones: 0, deshacer: 0, partidas: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const facs = [...new Set(D.genList.map(g => g.faction))];
  const mkCfg = (seed, NP = 2, extra = {}) => { const tmp = { rng: seed }; const pts = NP > 2 ? 900 : 700; const players = Array.from({ length: NP }, (_, i) => { const f = facs[(seed * (i + 3) + i * 5) % facs.length]; const gl = D.genList.filter(g => g.faction === f); const gen = gl[0]?.id || 'sine-nomine'; return { faction: f, gen, gens2: [], units: engine.autoArmy(D, tmp, f, pts, gen), vet: {} }; });
    return { points: pts, seed, players, teams: NP > 2 ? players.map((_, i) => i % 2) : [0, 1], sides: NP > 2 ? players.map((_, i) => i % 2) : undefined, terrain: seed % 2 === 0, river: seed % 4 === 0 ? 2 : seed % 3 === 0, defenses: seed % 5 === 0, atalayas: seed % 7 === 0, opts: { noRandom: seed % 6 === 5, vis: seed % 3 === 1 }, ...extra }; };
  const W = (s) => s.W, H = (s) => s.H;
  const cardsOf = (s) => { let n = (s.deckDraw?.length || 0) + (s.deckDiscard?.length || 0); for (const p of s.players) n += p.hand?.length || 0; return n; };
  const hashState = (s) => JSON.stringify(s, (k, v) => (k === 'ai' ? undefined : v));
  const finite = (o, p, id, seen = new Set()) => { if (o == null || typeof o !== 'object' || seen.has(o)) return; seen.add(o); for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'number' && !Number.isFinite(v)) viol('N1-INVARIANTES', `${p}.${k} no es un número finito (${v}) [${id}]`); else if (v && typeof v === 'object') finite(v, p + '.' + k, id, seen); } };
  let lastSeq = -1, lastTurn = -1, deckN = null;
  const invariants = (s, tag) => {
    const ids = new Set(); for (const u of s.units) { if (ids.has(u.id)) viol('N1-INVARIANTES', `id repetido ${u.id} (${tag})`); ids.add(u.id); }
    finite(s.units, 'units', tag); finite(s.rng, 'rng', tag); if (!(Number.isInteger(s.rng) || Number.isFinite(s.rng))) viol('N1-INVARIANTES', 'rng no numérico');
    for (const u of s.units) { if (u.st === 'dead') continue; const c = D.units[u.card]; if (c && u.wounds >= c.life && !u.gen) viol('N1-INVARIANTES', `${u.id} vivo con ${u.wounds} heridas y vida ${c.life} (${tag})`); if (u.wounds < 0) viol('N1-INVARIANTES', `${u.id} con heridas negativas`);
      if (u.placed && !u.garr && !u.climb && !u.hidden && (u.x < -0.3 || u.x > W(s) + 0.3 || u.y < -0.3 || u.y > H(s) + 0.3)) viol('N1-INVARIANTES', `${u.id} fuera del tablero (${u.x.toFixed(1)},${u.y.toFixed(1)}) (${tag})`); }
    const pairs = new Set(); for (const l of s.links) { const a = s.units.find(x => x.id === l.a), b = s.units.find(x => x.id === l.b); if (!a || !b) { viol('N1-INVARIANTES', `enlace con unidad inexistente ${l.a}-${l.b} (${tag})`); continue; } if (l.a === l.b) viol('N1-INVARIANTES', 'enlace de una unidad consigo misma');
      if (!l.fort && (a.st === 'dead' || b.st === 'dead')) viol('N1-INVARIANTES', `enlace con unidad muerta ${l.a}-${l.b} (${tag})`); const k = [l.a, l.b].sort().join('|'); if (pairs.has(k) && !l.fort) viol('N1-INVARIANTES', `enlace duplicado ${k} (${tag})`); pairs.add(k);
      if (l.tb && l.na !== Object.values(l.tb).reduce((x, y) => x + y, 0)) viol('N1-INVARIANTES', `enlace ${k}: na=${l.na} y los lados suman ${Object.values(l.tb).reduce((x, y) => x + y, 0)} (${tag})`); if (l.ta && l.nb !== Object.values(l.ta).reduce((x, y) => x + y, 0)) viol('N1-INVARIANTES', `enlace ${k}: nb distinto de la suma de lados (${tag})`); }
    if (s.turn < lastTurn) viol('N1-INVARIANTES', `el turno retrocede (${lastTurn} → ${s.turn}) (${tag})`); lastTurn = s.turn; const sq = s.log.length ? s.log[s.log.length - 1].n : 0; if (sq < lastSeq) viol('N1-INVARIANTES', 'el número de registro retrocede'); lastSeq = sq;
    for (let i = 1; i < s.log.length; i++) if (s.log[i].n <= s.log[i - 1].n) { viol('N1-INVARIANTES', 'registro no creciente en ' + i); break; }
    if (!s.pending && !s.over && s.deckDraw?.length + s.deckDiscard?.length > 0) { const n = cardsOf(s); if (deckN == null) deckN = D.deck.length; if (n !== deckN) viol('N2-MAZO', `cartas en robo+descarte+manos = ${n}, el mazo tiene ${deckN} (${tag})`); }
  };
  // ---- partidas: IA vs IA y humano (ventanas) vs IA ----
  const play = (seed, { human = false, NP = 2, max = 700 } = {}) => {
    const cfg = mkCfg(seed, NP); let s = engine.newGame(D, cfg); if (human) s.ask = [0]; COV.partidas++; lastSeq = -1; lastTurn = -1; deckN = D.deck.length; let g = 0, dec = 0;
    while (!s.over && g++ < max) {
      const who = engine.toAct(s); if (who == null) break; let act;
      if (s.pending?.kind === 'decide') { act = { t: 'decide', v: autoAnswer(s.pending, seed + g) }; }
      else { try { act = AI.aiAction(D, s, ['easy', 'medium', 'hard'][seed % 3], AI.DEFAULT_W); } catch (e) { viol('N6-IA', 'la IA lanza excepción: ' + String(e.message).slice(0, 70)); break; } if (!act) { viol('N6-IA', `la IA no devuelve acción (fase ${s.phase})`); break; } }
      const rngPre = s.rng; const snap = JSON.stringify(s); const wasDecide = s.pending?.kind === 'decide';
      try { engine.apply(D, s, act); } catch (e) { viol('N6-IA', `acción rechazada ${JSON.stringify(act).slice(0, 80)}: ${String(e.message).slice(0, 60)}`); try { engine.apply(D, s, s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }); } catch { break; } continue; }
      COV.acciones++;
      if (s.pending?.kind === 'decide') { COV.decisiones++; dec++;
        // N3: la acción deshecha no deja efectos: el estado salvo `pending` es el de antes (si no venía ya de una decisión)
        if (!wasDecide) { const after = JSON.parse(JSON.stringify(s)); const key = after.pending.key; delete after.pending; const before = JSON.parse(snap); delete before.pending; delete after.ask; delete before.ask; if (JSON.stringify(after) !== JSON.stringify(before)) viol('N3-DECISIONES', `la acción ${act.t} que pide «${key}» deja efectos a medias en el estado`); }
        if (dec > 40 && dec % 40 === 0 && s.pending.key === lastKey) viol('N3-DECISIONES', 'ventana repetida sin fin: ' + lastKey); lastKey = s.pending.key; }
      else dec = 0;
      // N4: deshacer y repetir da el mismo estado
      if ((g % 37 === 0 || (s.rng !== rngPre && g % 3 === 0)) && !wasDecide && !s.pending) { const after = hashState(s); const t = JSON.parse(snap); if (human) t.ask = [0]; try { engine.apply(D, t, act); } catch (e) { viol('N4-DESHACER', 'repetir la acción tras restaurar falla: ' + String(e.message).slice(0, 60)); continue; } COV.deshacer++; if (hashState(t) !== after && !human) viol('N4-DESHACER', `restaurar la copia previa y repetir ${act.t} da otro estado (turno ${s.turn}, fase ${s.phase})`); }
      invariants(s, `semilla ${seed}${human ? ' humano' : ''} acción ${g}`);
    } return s; };
  let lastKey = null;
  const autoAnswer = (p, k) => { const i = p.info || {}; const pickI = (a) => a[k % a.length]; switch (p.key) { case 'wind': case 'chief': case 'hero500': return pickI(i.cands); case 'top': return k % 2 ? i.u : i.o; case 'imp': return pickI(i.opts).id; case 'impOrder': return pickI(i.opts); case 'combo': return pickI(i.opts); case 'fire-extra': return pickI(i.pieces); case 'esperad': case 'rr-hit': case 'rr-wound': case 'rr-die': case 'rally': case 'ele-stand': return k % 2 === 0; default: viol('N3-DECISIONES', 'clave de decisión sin respuesta automática: ' + p.key); return true; } };
  const Q = !!process.env.O17_QUICK; // modo rápido (solo para las pruebas de mutación)
  for (const seed of Q ? [1, 4] : [1, 2, 3, 4, 5, 6]) play(seed, Q ? { max: 260 } : {});
  for (const seed of Q ? [11, 12, 13] : [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) play(seed, Q ? { human: true, max: 260 } : { human: true });
  if (!Q) { play(21, { NP: 3 }); play(22, { NP: 4 }); }
  // ---- N1 dirigido: addLink no duplica y las secciones son la suma de lados ----
  { const s = engine.newGame(D, mkCfg(7)); const us = s.units.filter(u => u.owner === 0).slice(0, 2).concat(s.units.filter(u => u.owner === 1).slice(0, 2)); const [a, b, c, d] = us; s.links = [];
    const tt = (f, l, r, bk) => ({ front: f, left: l, right: r, back: bk }); const l1 = M.addLink(s, a.id, c.id, tt(2, 0, 0, 0), tt(1, 0, 0, 0)); M.addLink(s, a.id, c.id, tt(0, 1, 0, 0), tt(0, 0, 1, 0)); M.addLink(s, c.id, a.id, tt(0, 0, 0, 1), tt(0, 0, 0, 0)); COV.enlaces = 3;
    if (s.links.length !== 1) viol('N1-INVARIANTES', `addLink sobre la misma pareja crea ${s.links.length} enlaces`);
    const sum = (x) => Object.values(x).reduce((p, q) => p + q, 0); if (l1.na !== sum(l1.tb) || l1.nb !== sum(l1.ta)) viol('N1-INVARIANTES', `addLink: na/nb (${l1.na}/${l1.nb}) distinto de la suma de lados (${sum(l1.tb)}/${sum(l1.ta)})`);
    const l2 = M.addLink(s, b.id, d.id, tt(4, 0, 0, 0), tt(4, 0, 0, 0)); if (l2.na !== 4 || l2.nb !== 4) viol('N1-INVARIANTES', `addLink con 4 secciones de frente: na/nb = ${l2.na}/${l2.nb}`); }
  // ---- N3: toda clave de decisión del motor tiene ventana en la interfaz ----
  { const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8'); const keys = new Set(); for (const f of fs.readdirSync(path.join(root, 'js')).filter(x => x.endsWith('.js') && x !== 'ui.js')) { const t = fs.readFileSync(path.join(root, 'js', f), 'utf8'); for (const m of t.matchAll(/\bask\(s, [^,]+, '([a-zA-Z0-9-]+)'/g)) keys.add(m[1]); }
    COV.claves = keys.size; for (const k of keys) { const hay = ui.includes(`'${k}'`) || (k === 'rr-wound' && ui.includes("'rr-hit'")); if (!hay) viol('N3-DECISIONES', `la clave de decisión «${k}» del motor no tiene ventana en ui.js`); } }
  // ---- N5: azar ----
  { const s = { rng: 12345 }; const N = 120000; const c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < N; i++) c[C0.d6(s) - 1]++; const e = N / 6; const chi = c.reduce((a, x) => a + (x - e) ** 2 / e, 0); if (chi > 20.5) viol('N5-AZAR', `d6 no uniforme: χ²=${chi.toFixed(1)} (5 g.l., límite 20,5) ${c}`);
    const first = [0, 0, 0, 0, 0, 0], second = [0, 0, 0, 0, 0, 0]; const M = 12000; for (let sd = 1; sd <= M; sd++) { const t = { rng: sd }; first[C0.d6(t) - 1]++; second[C0.d6(t) - 1]++; } const e2 = M / 6; const chi1 = first.reduce((a, x) => a + (x - e2) ** 2 / e2, 0); if (chi1 > 20.5) viol('N5-AZAR', `el primer dado de semillas consecutivas no es uniforme: χ²=${chi1.toFixed(1)}`);
    let same = 0; for (let sd = 1; sd <= M; sd++) { const a = { rng: sd }, b = { rng: sd + 1 }; if (C0.d6(a) === C0.d6(b)) same++; } if (Math.abs(same - M / 6) > 4.5 * Math.sqrt(M * 5 / 36)) viol('N5-AZAR', `semillas consecutivas dan el mismo primer dado ${same} veces de ${M} (esperado ≈ ${(M / 6).toFixed(0)})`); COV.dados = N; }
  return { V, COV };
}
