// Oráculo 16: EVENTOS DE ELECCIÓN Y COMBINADOS (data/actions.json) que los oráculos 1 y 7 declaraban sin verificar («EV-COMBINADOS»).
// IDs: V1-ESPERAD (el defensor evita el combate sumando 1 herida, sin chequeo de moral; la ventana existe para el humano), V2-TESTUDO (activa Muro de Escudos y recibe la mitad del daño, redondeando hacia abajo; solo defensa y solo con Muro),
// V3-SUERTE (impactar: el doble de dados y se eligen los mejores n: esperanza exacta de impactos), V4-REPETIR (una sola repetición de impactar o herir; se usa la segunda tirada; ventanas rr-hit/rr-wound),
// V5-PROFUNDIDAD (si el defensor huye o muere el atacante gana media persecución; solo con el evento y solo el atacante), V6-APOYO (cada bando con tirador amigo a distancia dispara antes, sin eventos),
// V7-VIENTO (el disparo se desvía a una unidad amiga del atacante a <1 UD que elige el defensor; si no hay, se pierde), V8-SINSORPRESAS (anula todos los demás eventos del combate).
import fs from 'fs'; import path from 'path';
export const FUERA16 = [
  'General Herido, Bien Coordinados, Picas contra Monturas y Trampas en el Terreno: sus modificadores numéricos los comprueban el oráculo 7 (E2) y las sondas; aquí no se repiten',
  'Cambia el Viento: «a menos de 1 UD» (estricto) frente a «≤ 1 UD» del motor; el empate exacto en 1,000 UD se deja sin verificar (ambiguo)',
  'Suerte con Profesionales (repetir 1 tras elegir los mejores): se comprueba el orden de selección, no la combinación exacta con las repeticiones del General',
  'Orden de Apoyo de Proyectiles cuando ambos bandos tienen tirador: se comprueba que cada uno dispara; el orden entre los dos disparos no lo fija el libro',
  'Los eventos jugados por el atacante que solo admiten defensa (Esperad, Testudo): el motor los ignora; que la mano no los deje jugar lo cubren los oráculos 3 y 7 (eventPlayable)',
];
export function runOracle16(root, { makeData, engine, K, M, C0 }) {
  const V = {}; const COV = {};
  const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } for (const u of s.units) if (u.placed) { u.x = 1; u.y = 1; } return s; };
  const copy = (s) => JSON.parse(JSON.stringify(s));
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: false, ext: { l: 0, r: 0 }, act: true, moved: 0, mode: null, forced: false, shot: false, fought: false };
  const GA = 'romanos-legionarios', PL = 'mercenarios-germanos-frisios';
  const T0 = { front: 1, back: 0, left: 0, right: 0 };
  // combate cuerpo a cuerpo preparado: a (jugador 1, atacante) contra d (jugador 0, defensor)
  const meleeSc = (seed, { aCard = PL, dCard = GA, dw = 0 } = {}) => { const s = mk(seed); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0], d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0];
    Object.assign(a, base, { card: aCard, x: 4, y: 8, a: 0 }); Object.assign(d, base, { card: dCard, x: 5.27, y: 8, a: Math.PI, wounds: dw }); s.terrain = []; s.links = []; s.pending = null; s.active = 1; s.rng = seed * 7919 + 5;
    const l = M.addLink(s, a.id, d.id, T0, { front: 0, back: 0, left: 0, right: 0 }); l.init = a.id; l.fresh = true; return { s, a, d, l }; };
  const fight = (s, a, d, l, evs, ask, dec) => { s.ask = ask || []; s._dec = dec || []; s._di = 0; const f = { type: 'melee', atk: a.id, def: d.id, link: l, rand: null, evs, stage: 'atk', playedBy: {}, who: a.owner }; try { K.resolveMelee(D, s, f); return null; } catch (e) { return e; } };
  const R = (s, l0) => s.log.slice(l0);
  // ---- V1: Esperad ----
  for (let seed = 1; seed <= 10; seed++) for (const evita of [true, false]) {
    const { s, a, d, l } = meleeSc(seed); const L0 = s.log.length; const ex = fight(s, a, d, l, [{ id: 'esperad', by: d.owner }], [d.owner], [evita]); if (ex) { viol('V1-ESPERAD', 'excepción: ' + String(ex.message || ex).slice(0, 60)); continue; } cov('v1');
    const lg = R(s, L0); const hubo = lg.some(x => x.kind === 'melee'); const moral = lg.some(x => x.kind === 'moral');
    if (evita) { if (d.wounds !== 1) viol('V1-ESPERAD', `el defensor evita el combate y tiene ${d.wounds} heridas (libro: suma 1)`); if (a.wounds !== 0) viol('V1-ESPERAD', 'el atacante recibe heridas aunque el combate se evitó'); if (hubo) viol('V1-ESPERAD', 'hay combate aunque el defensor lo evitó'); if (moral) viol('V1-ESPERAD', 'hay chequeo de moral tras evitar el combate (libro: «No hay chequeo de moral»)'); }
    else if (!hubo) viol('V1-ESPERAD', 'el defensor decide combatir y no hay combate'); }
  { const { s, a, d, l } = meleeSc(3); const ex = fight(s, a, d, l, [{ id: 'esperad', by: d.owner }], [d.owner], []); if (!ex || ex.d?.key !== 'esperad') viol('V1-ESPERAD', 'el defensor humano no recibe la ventana «esperad»'); }
  // ---- V2: Testudo ----
  for (let seed = 1; seed <= 120; seed++) { const { s, a, d, l } = meleeSc(seed + 50, { aCard: GA }); const L0 = s.log.length; const ex = fight(s, a, d, l, [{ id: 'testudo', by: d.owner }]); if (ex) { viol('V2-TESTUDO', String(ex.message || ex).slice(0, 60)); continue; } cov('v2');
    if (d.form !== 'muro') viol('V2-TESTUDO', 'el defensor con Muro de Escudos no queda en Muro de Escudos');
    const m = R(s, L0).find(x => x.kind === 'melee'); if (m) { const raw = m.ra?.wounds ?? null; if (raw != null && m.wa !== Math.floor(raw / 2)) viol('V2-TESTUDO', `daño sin Testudo ${raw}; recibido ${m.wa}; libro: la mitad redondeando hacia abajo (${Math.floor(raw / 2)})`); else if (raw != null) cov('v2_dano', raw ? 1 : 0); } }
  { const { s, a, d, l } = meleeSc(5, { dCard: PL }); const ok = Object.keys(D.units).includes(PL) && !(D.units[PL].ab || D.units[PL].abil || []).includes?.('muro'); const L0 = s.log.length; fight(s, a, d, l, [{ id: 'testudo', by: d.owner }]); if (ok && d.form === 'muro' && !JSON.stringify(D.units[PL]).includes('"muro"')) viol('V2-TESTUDO', 'una unidad sin Muro de Escudos adopta la formación'); }
  { const { s, a, d, l } = meleeSc(6, { aCard: GA }); const ex = fight(s, a, d, l, [{ id: 'testudo', by: a.owner }]); if (a.form === 'muro') viol('V2-TESTUDO', 'el atacante adopta Muro de Escudos con Testudo (la carta es solo de defensa)'); }
  // ---- V3: Suerte (esperanza exacta de impactos) ----
  { const s = mk(9); const sd = (suerte) => ({ att: [2, 2], who: null, prof: false, suerte }); const od = { def: [3, 3] }; const okR = (r, A, Dd) => r === 6 || (r !== 1 && r + A > Dd); const p = [1, 2, 3, 4, 5, 6].filter(r => okR(r, 2, 3)).length / 6;
    for (const n of [3, 5]) { const N = 6000; let sum0 = 0, sum1 = 0; for (let i = 0; i < N; i++) { sum0 += K.attackRoll(D, s, sd(false), od, n, 'melee').hits; sum1 += K.attackRoll(D, s, sd(true), od, n, 'melee').hits; }
      // E[min(n, X)] con X~Bin(2n,p)
      const binom = (m, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (m - k + i) / i; return r; }; let e1 = 0; for (let k = 0; k <= 2 * n; k++) e1 += Math.min(n, k) * binom(2 * n, k) * p ** k * (1 - p) ** (2 * n - k);
      const sd1 = Math.sqrt(n * p * (1 - p) / N) * 3.5 + 0.02; cov('v3', 1); if (Math.abs(sum0 / N - n * p) > sd1) viol('V3-SUERTE', `sin evento: impactos medios ${(sum0 / N).toFixed(3)} y esperados ${(n * p).toFixed(3)} (n=${n})`);
      if (Math.abs(sum1 / N - e1) > sd1) viol('V3-SUERTE', `con Suerte: impactos medios ${(sum1 / N).toFixed(3)} y esperados ${e1.toFixed(3)} con el doble de dados y los mejores n (n=${n})`); } }
  // ---- V4: Repetir tirada ----
  { const d6 = (s) => 1 + Math.floor(((s.rng = (s.rng + 0x6D2B79F5) >>> 0), (() => { let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })()) * 6); void d6;
    for (let seed = 1; seed <= 12; seed++) { const s = mk(20 + seed); s.rng = seed * 7919 + 1; const n = 4; const sdv = { att: [2, 2], who: 1, prof: false, rrHit: true, rrWound: true }; const od = { def: [3, 3] };
      // rastro de dados: 1ª tirada = los n primeros dados; 2ª = los n siguientes (se obtiene consumiendo el generador con una copia)
      const pr = copy(s); const first = []; for (let i = 0; i < n; i++) first.push(C0.d6(pr)); const second = []; for (let i = 0; i < n; i++) second.push(C0.d6(pr));
      for (const rep of [true, false]) { const c = copy(s); c.ask = [1]; c._dec = [rep, false]; c._di = 0; let r; try { r = K.attackRoll(D, c, sdv, od, n, 'melee'); } catch (e) { viol('V4-REPETIR', 'excepción ' + String(e.message || e.d?.key).slice(0, 50)); continue; } cov('v4');
        const exp = rep ? second : first; if (JSON.stringify(r.hitRolls) !== JSON.stringify(exp)) viol('V4-REPETIR', `${rep ? 'repetir' : 'no repetir'}: dados de impactar ${JSON.stringify(r.hitRolls)}, esperados ${JSON.stringify(exp)} (se usa la segunda tirada si se repite)`); }
      // solo una repetición: tras repetir impactar no se ofrece repetir herir; si no se repitió, sí
      { const c = copy(s); c.ask = [1]; c._dec = [true]; c._di = 0; try { K.attackRoll(D, c, sdv, od, n, 'melee'); } catch (e) { viol('V4-REPETIR', 'tras repetir impactar se ofrece repetir también herir (libro: una tirada)'); } }
      { const c = copy(s); c.ask = [1]; c._dec = [false]; c._di = 0; let key = null; try { const r0 = K.attackRoll(D, c, sdv, od, n, 'melee'); if (r0.hits > 0) key = 'no-pregunta'; } catch (e) { key = e.d?.key; } if (key === 'no-pregunta') viol('V4-REPETIR', 'si no se repite impactar no se ofrece repetir herir'); } } }
  // ---- V5: Ataque en profundidad ----
  for (let seed = 1; seed <= 40; seed++) for (const mode of ['atk', 'def', 'none']) { const { s, a, d, l } = meleeSc(seed + 100, { dw: 99 }); const life = D.units[GA].life; d.wounds = life - 1; a.wounds = 0; const evs = mode === 'none' ? [] : [{ id: 'ataque-en-profundidad', by: mode === 'atk' ? a.owner : d.owner }]; const ex = fight(s, a, d, l, evs); if (ex) continue;
    const venc = a.st !== 'dead' && (d.st === 'dead' || d.st === 'flee'); if (!venc) { if (mode === 'atk' && a.st !== 'dead' && (a.pursuit || 0) > 0) viol('V5-PROFUNDIDAD', 'persecución sin que el defensor huya ni muera'); continue; } if (mode === 'atk' && a.pursuitMove) viol('V5-PROFUNDIDAD', 'con Ataque en Profundidad el atacante no puede cargar tras mover (libro: «e incluso cargar»)'); cov('v5_' + mode); const tiene = (a.pursuit || 0) === 0.5; if (mode === 'atk' && !tiene) viol('V5-PROFUNDIDAD', 'el atacante vence con Ataque en Profundidad y no gana media persecución'); if (mode !== 'atk' && tiene && !D.units[PL].ab?.includes?.('embestir')) viol('V5-PROFUNDIDAD', `persecución sin el evento del atacante (${mode})`); }
  // ---- V6: Apoyo proyectiles ----
  for (let seed = 1; seed <= 12; seed++) for (const con of [true, false]) { const { s, a, d, l } = meleeSc(seed + 200); const sh = s.units.filter(u => u.owner === 1 && u.placed && !u.gen && u !== a)[0]; Object.assign(sh, base, { card: 'partos-arqueros-a-caballo', x: 2.0, y: 9.5, a: 0 }); if (!con) { sh.x = 1; sh.y = 1; } sh.shot = false; const L0 = s.log.length; const ex = fight(s, a, d, l, [{ id: 'apoyo-proyectiles', by: a.owner }]); if (ex) { viol('V6-APOYO', String(ex.message || ex).slice(0, 60)); continue; }
    const lg = R(s, L0); const shots = lg.filter(x => x.kind === 'shoot' && x.atk === sh.id); const mel = lg.findIndex(x => x.kind === 'melee'); const shi = lg.findIndex(x => x.kind === 'shoot' && x.atk === sh.id); cov('v6_' + (con ? 'con' : 'sin'));
    if (con && !shots.length) viol('V6-APOYO', 'con tirador amigo a distancia no hay disparo de apoyo'); if (!con && shots.length) viol('V6-APOYO', 'dispara un tirador fuera de alcance'); if (con && shi >= 0 && mel >= 0 && shi > mel) viol('V6-APOYO', 'el disparo de apoyo se resuelve después del combate (libro: primero los disparos)'); }
  // ---- V7: Cambia el viento ----
  for (let seed = 1; seed <= 16; seed++) { const s = mk(300 + seed); const a = s.units.filter(u => u.owner === 1 && u.placed && !u.gen)[0], d = s.units.filter(u => u.owner === 0 && u.placed && !u.gen)[0]; const fr = s.units.filter(u => u.owner === 1 && u.placed && !u.gen && u !== a); Object.assign(a, base, { card: 'partos-arqueros-a-caballo', x: 3, y: 8, a: 0 }); Object.assign(d, base, { card: GA, x: 6.2, y: 8, a: Math.PI }); const near = fr[0], far = fr[1];
    Object.assign(near, base, { card: PL, x: 6.2, y: 9.5, a: Math.PI }); Object.assign(far, base, { card: PL, x: 11, y: 14, a: Math.PI }); s.terrain = []; s.links = []; s.pending = null; s.active = 1; s.rng = seed * 31 + 7; const conCand = seed % 2 === 0; if (!conCand) { near.x = 1; near.y = 1; }
    s.ask = [d.owner]; s._dec = conCand ? [near.id] : []; s._di = 0; const wd = d.wounds, wn = near.wounds; const L0 = s.log.length; const f = { type: 'shoot', atk: a.id, def: d.id, link: null, rand: null, evs: [{ id: 'cambia-el-viento', by: d.owner }], stage: 'atk', playedBy: {}, who: a.owner };
    try { K.resolveFight(D, s, f); } catch (e) { viol('V7-VIENTO', String(e.message || e.d?.key).slice(0, 60)); continue; } cov('v7_' + (conCand ? 'desvia' : 'pierde')); const lg = R(s, L0);
    if (d.wounds !== wd) viol('V7-VIENTO', 'con Cambia el Viento el objetivo original recibe heridas'); if (!conCand) { if (!lg.some(x => /se pierde/.test(x.msg || ''))) viol('V7-VIENTO', 'sin unidad amiga cerca el disparo no se pierde'); } else { const sh = lg.find(x => x.kind === 'shoot'); if (!sh) viol('V7-VIENTO', 'el disparo desviado no se resuelve contra la unidad elegida'); else if (sh.def !== near.id && !(sh.def == null)) viol('V7-VIENTO', 'el disparo se desvía a otra unidad distinta de la elegida'); if (far.wounds) viol('V7-VIENTO', 'recibe el disparo una unidad a más de 1 UD'); } }
  // ---- V8: Sin sorpresas ----
  for (let seed = 1; seed <= 10; seed++) { const A1 = meleeSc(seed + 400), B1 = meleeSc(seed + 400); fight(A1.s, A1.a, A1.d, A1.l, [{ id: 'sin-sorpresas', by: A1.d.owner }, { id: 'carniceria', by: A1.a.owner }, { id: 'ataque-furioso', by: A1.a.owner }]); fight(B1.s, B1.a, B1.d, B1.l, []); cov('v8');
    if (A1.a.wounds !== B1.a.wounds || A1.d.wounds !== B1.d.wounds || A1.a.st !== B1.a.st || A1.d.st !== B1.d.st) viol('V8-SINSORPRESAS', `con Sin Sorpresas el resultado difiere del combate sin eventos (${A1.a.wounds}/${A1.d.wounds} frente a ${B1.a.wounds}/${B1.d.wounds})`); }
  return { V, COV };
}
