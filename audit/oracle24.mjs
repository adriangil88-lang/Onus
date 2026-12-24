// Oráculo 24: COMBATE CUERPO A CUERPO (libro pág. 29-34 y tabla de modificadores pág. 52). Independiente del motor: cada combate se simula aquí
// a partir de las tiradas registradas (ataque, defensa, dados, heridas, orden prioritario, chequeos de moral y estados) y se compara con lo que hizo el motor.
// IDs: K1-DADOS (mismo número para ambos, secciones en contacto), K2-IMPACTO-HERIDA (d+A > D, 6 y 1), K3-MODIFICADORES (heridas/3, oficial, rota, flanco, retaguardia, otros enemigos, héroe, muro, forzada, huida, formaciones),
// K4-DANIO (aplicación simultánea, eliminación, ambas pueden morir), K5-MORAL (quién chequea: más heridas, empate ambos, ninguna nadie; modificadores; 1 éxito; rota→huida), K6-PRIORITARIO (falange, embestir: ataca primero, chequeo intermedio, réplica con penalizaciones), K7-ORDEN (activo elige orden, un combate por enemigo).
export const FUERA24 = [
  'Terreno, altura, fortalezas y vados en el combate: oráculos 1, 12, 13 y 15',
  'Eventos aleatorios y de mano (Defensa firme, Carnicería, Resistid, Contraataque, Emboscada…): oráculo 7; aquí se juega siempre sin eventos',
  'Habilidades que cambian la tirada (Profesionales, Mortal, Precisión, Suerte) y generales con repetición o influencia: oráculos 1, 7, 8',
  'Sarissas (ataque único) y Lanceros contra montadas, Cuadro contra montadas, Terror y Bravura: se comprueban en los oráculos 1 y 14; aquí solo Falange, Punta de flecha, Embestir, Muro',
  'Dados cuando las secciones en contacto de ambos difieren: el libro dice que ambos tiran el mismo número (las secciones del que envuelve); el oráculo usa el mayor de los dos recuentos, que coincide con el ejemplo del libro (6 dados)',
  'Combate contra una unidad en huida (el motor la resuelve aparte: persecución, oráculo 20) con más de una unidad enemiga atacando y arrollo de elefantes: oráculo 20',
  'Combates combinados (Ataque combinado) y varias unidades enemigas a la vez: solo se comprueba el modificador −1 por otros enemigos y el orden de resolución',
];
import fs from 'fs'; import path from 'path';
export function runOracle24(root, { makeData, engine, T, M, K, G }) {
  const V = {}; const COV = {}; const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') });
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const card = (id) => D.units[id]; const UD = 1.27;
  const X = 'mercenarios-infantes-iberos', Y = 'persas-arqueros-con-escudos', F = 'germanos-lanceros-germanos', P = 'romanos-equites', CAT = 'mercenarios-catafractos-partos', LEG = 'romanos-legionarios';
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: false, moved: 0, mode: null, forced: false, shot: false, fought: false, noCharge: false, noShoot: false, charged: false, hidden: false, ram: false, placed: true, mvLeft: 0, coveredBy: null, vet: 0 };
  const Z = { front: 0, back: 0, left: 0, right: 0 }; const sum = (t) => Object.values(t).reduce((a, b) => a + b, 0);
  const sidePen = (t) => (t.left > 0 ? 1 : 0) + (t.right > 0 ? 1 : 0) + (t.back > 0 ? 2 : 0);
  // sc: {a:{card,...flags}, b:{...}, tb: lados de B tocados por A, ta: lados de A tocados por B, third: bool (otro enemigo ataca a B), fresh, init:'a'|'b'}
  const world = (seed, sc) => { const s = mk(seed); const us = s.units.filter(x => !x.gen && x.placed); const a = us[0], b = us.find(x => x.owner !== a.owner); const c = sc.third ? us.find(x => x !== a && x !== b && x.owner === a.owner) : null; const keep = new Set([a.id, b.id, c?.id]);
    for (const q of s.units) if (!keep.has(q.id)) { if (q.gen) { q.x = q.owner === 0 ? 0.8 : 13.2; q.y = 17.4; } else { q.st = 'dead'; q.x = 1; q.y = 17.5; } }
    Object.assign(a, base, { owner: 0, x: 7, y: 10, a: -Math.PI / 2 }, sc.a); Object.assign(b, base, { owner: 1, x: 7, y: 10 - UD, a: Math.PI / 2 }, sc.b); if (c) Object.assign(c, base, { card: LEG, owner: 0, x: 4.5, y: 10 - UD, a: -Math.PI / 2 }, sc.c || {});
    s.phase = 'combat'; s.active = 0; s.terrain = []; s.links = []; s.pending = null; s.turn = 3;
    const init = sc.init === 'b' ? b : a; M.addLink(s, a.id, b.id, { ...Z, ...sc.tb }, { ...Z, ...sc.ta }, { init: init.id, fresh: !!sc.fresh });
    if (c) M.addLink(s, c.id, b.id, { ...Z, front: 2 }, { ...Z, front: 2 }, { init: c.id, fresh: false }); return { s, a, b, c }; };
  const clone = (s) => JSON.parse(JSON.stringify(s)); const byId = (s, id) => s.units.find(x => x.id === id);
  const hitf = (r, A, Dd) => r === 6 || (r !== 1 && r + A > Dd);
  const fightAll = (s, seed) => { s.rng = seed * 7919 + 29; const n = s.log.length; engine.apply(D, s, { t: 'fight', i: 0 }); let q = 0; while (s.pending && s.pending.kind === 'event' && q++ < 8) engine.apply(D, s, { t: 'event', card: null }); return s.log.slice(n); };
  // ---------- modelo propio de un lado ----------
  const bonusAtt = (u, role, ctx) => { let b = 0; if (u.form === 'falange') b += 1; if (u.form === 'punta' && ctx.charging) b += 1; if (card(u.card).abilities.includes('embestir') && ctx.charging && ctx.vsInf) b += 1; return b; };
  const stats = (u, role, ctx) => { const c = card(u.card); const pw = Math.floor(u.wounds / 3); const pen = (u.noOff ? 1 : 0) + (u.st === 'broken' ? 1 : 0); const bo = bonusAtt(u, role, ctx);
    const att = [Math.max(1, c.att[0] - pw - pen + bo), Math.max(1, c.att[1] - pw - pen + bo)];
    let dd = 0; if (u.hero) dd += 1; if (u.form === 'muro') dd += 1; if (u.noOff) dd -= 1; let sp = ctx.side + (ctx.others ? 1 : 0); if (u.forced || u.st === 'flee') sp = 2 + (ctx.others ? 1 : 0);
    const def = [Math.max(1, c.def[0] + dd - sp), Math.max(1, c.def[1] + dd - sp)]; return { att, def }; };
  const moralM = (u, ctx) => { const c = card(u.card); let sp = ctx.side + (ctx.others ? 1 : 0); if (u.forced || u.st === 'flee') sp = 2 + (ctx.others ? 1 : 0); return c.moral - u.wounds - (u.st === 'broken' ? 1 : 0) - sp + (u.hero ? 1 : 0) - (u.noOff ? 1 : 0) - (u.ext.l + u.ext.r); };
  const isFal = (u) => u.form === 'falange';
  // ---------- simulación esperada con las tiradas del registro ----------
  const checkCombat = (nom, sc, N) => { for (let k = 0; k < N; k++) { const { s, a, b } = world(100 + (k % 7), sc); const c0 = clone(s); const lg = fightAll(s, 200 + k); cov('k');
      const ml = lg.filter(x => x.kind === 'melee' || x.kind === 'melee2'); if (!ml.length) { viol('K7-ORDEN', `${nom}: no hay combate`); return; }
      const A = { ...c0.units.find(x => x.id === a.id) }, B = { ...c0.units.find(x => x.id === b.id) }; const tbS = sum({ ...Z, ...sc.tb }), taS = sum({ ...Z, ...sc.ta });
      const nDice = Math.max(tbS, taS, 1); const cA = { side: sidePen({ ...Z, ...sc.ta }), others: false, charging: sc.fresh && sc.init !== 'b', vsInf: true }, cB = { side: sidePen({ ...Z, ...sc.tb }), others: !!sc.third, charging: sc.fresh && sc.init === 'b', vsInf: true };
      const cAd = { ...cA, others: false };
      const pr = (u, ch) => (isFal(u) && sc.fresh) || (card(u.card).abilities.includes('embestir') && ch.charging) ? 1 : 0; const pA = pr(A, cA), pB = pr(B, cB); const mode = pA && pB ? 'sim' : pA ? 'A' : pB ? 'B' : 'sim';
      const w = { A: A.wounds, B: B.wounds }; const st = { A: A.st, B: B.st }; let gotA = 0, gotB = 0; const moralLog = lg.filter(x => x.kind === 'moral'); let mi = 0; const dead = { A: false, B: false };
      const U = { A, B }; const CT = { A: cA, B: cB };
      const attack = (who, det) => { const me = U[who], op = U[who === 'A' ? 'B' : 'A']; const mw = { ...me, wounds: w[who], st: st[who] }, ow = { ...op, wounds: w[who === 'A' ? 'B' : 'A'], st: st[who === 'A' ? 'B' : 'A'] };
        const sm = stats(mw, who, { ...CT[who], side: 0 }), so = stats(ow, who === 'A' ? 'B' : 'A', CT[who === 'A' ? 'B' : 'A']);
        if (det.hitRolls.length !== nDice) viol('K1-DADOS', `${nom}: ${det.hitRolls.length} dados y las secciones en contacto dan ${nDice}`);
        const h = det.hitRolls.filter(r => hitf(r, sm.att[0], so.def[0])).length; if (h !== det.hits || det.woundRolls.length !== h) viol('K2-IMPACTO-HERIDA', `${nom}: ${who} ${det.hits} impactos con tiradas ${JSON.stringify(det.hitRolls)}; con ataque ${sm.att[0]} contra ${so.def[0]} son ${h}`);
        const wd = det.woundRolls.filter(r => hitf(r, sm.att[1], so.def[1])).length; if (wd !== det.wounds) viol('K3-MODIFICADORES', `${nom}: ${who} ${det.wounds} heridas con tiradas ${JSON.stringify(det.woundRolls)}; con ataque ${sm.att[1]} contra ${so.def[1]} son ${wd}`); return wd; };
      const moral = (who) => { const u = { ...U[who], wounds: w[who], st: st[who] }; if (u.st === 'flee') return; const m = moralM(u, CT[who]); const lgm = moralLog[mi++]; if (!lgm || lgm.u !== U[who].id) { viol('K5-MORAL', `${nom}: se esperaba chequeo de moral de ${who} y el registro da ${lgm ? lgm.u : 'ninguno'}`); mi--; return; } cov('k5'); if (lgm.m !== m) viol('K5-MORAL', `${nom}: moral de ${who} ${lgm.m} y el libro da ${m} (moral ${card(u.card).moral}, heridas ${u.wounds}, rota ${u.st === 'broken'}, lado ${CT[who].side}, otros ${CT[who].others})`); const pass = lgm.roll === 1 || lgm.roll <= lgm.m; if (!!lgm.pass !== pass) viol('K5-MORAL', `${nom}: tirada ${lgm.roll} contra ${lgm.m} da ${pass ? 'éxito' : 'fallo'}`); if (!pass) st[who] = st[who] === 'ok' ? 'broken' : 'flee'; };
      const apply = (who, wd) => { const o = who === 'A' ? 'B' : 'A'; w[o] += wd; if (o === 'A') gotA += wd; else gotB += wd; if (w[o] >= card(U[o].card).life) dead[o] = true; };
      if (mode === 'sim') { const m = ml.find(x => x.ra); if (!m) { viol('K6-PRIORITARIO', `${nom}: debía ser simultáneo y el motor lo resolvió como prioritario`); continue; } const wa = attack('A', m.ra), wb = attack('B', m.rb); apply('A', wa); apply('B', wb); }
      else { const f1 = mode, f2 = mode === 'A' ? 'B' : 'A'; const m1 = ml.find(x => x.prio); if (!m1) { viol('K6-PRIORITARIO', `${nom}: el combate debería ser prioritario (ataca primero ${f1}) y no lo es`); continue; } if (m1.prio !== f1) viol('K6-PRIORITARIO', `${nom}: ataca primero ${m1.prio} y debía ser ${f1}`);
        const w1 = attack(f1, m1.rd); apply(f1, w1); if (dead[f2]) { /* termina */ } else { if (w1 > 0) moral(f2); if (!dead[f2] && st[f2] !== 'flee') { const m2 = ml.find(x => x.kind === 'melee2'); if (!m2) viol('K6-PRIORITARIO', `${nom}: la unidad prioritaria no sufre réplica del defensor`); else { const w2 = attack(f2, m2.rd); apply(f2, w2); } } else if (ml.some(x => x.kind === 'melee2')) viol('K6-PRIORITARIO', `${nom}: replica una unidad que huye o está eliminada`); } }
      const fA = byId(s, a.id), fB = byId(s, b.id);
      for (const [who, u] of [['A', fA], ['B', fB]]) { if (dead[who] !== (u.st === 'dead')) viol('K4-DANIO', `${nom}: ${who} con ${w[who]} heridas (vida ${card(U[who].card).life}): ${u.st === 'dead' ? 'eliminada sin llegar a la vida' : 'no eliminada'}`); if (!dead[who] && u.wounds !== w[who]) viol('K4-DANIO', `${nom}: heridas de ${who} ${u.wounds} y deberían ser ${w[who]}`); }
      if (dead.A || dead.B) { if (moralLog.length > mi) viol('K5-MORAL', `${nom}: chequeo de moral con una unidad eliminada (la secuencia termina en el daño)`); continue; }
      const chk = gotA > gotB ? ['A'] : gotB > gotA ? ['B'] : gotA > 0 ? ['A', 'B'] : []; if (!chk.length && moralLog.length > mi) viol('K5-MORAL', `${nom}: chequeo de moral sin heridas en el combate`);
      for (const who of chk.sort((x, y) => (x === 'A' ? 0 : 1) - (y === 'A' ? 0 : 1))) moral(who); if (moralLog.length !== mi) viol('K5-MORAL', `${nom}: ${moralLog.length} chequeos y el libro da ${mi}`);
      for (const [who, u] of [['A', fA], ['B', fB]]) if (!dead[who] && u.st !== st[who]) viol('K5-MORAL', `${nom}: estado de ${who} ${u.st} y el libro da ${st[who]}`); } };
  const IB = { card: X }, AR = { card: Y };
  const fb = { front: 2 }; const both = (n) => ({ tb: { front: n }, ta: { front: n } });
  checkCombat('base 2 secciones', { a: IB, b: AR, ...both(2) }, 20); checkCombat('base 4 secciones', { a: IB, b: AR, ...both(4) }, 20); checkCombat('1 sección', { a: IB, b: AR, ...both(1) }, 12);
  checkCombat('envuelve 6 vs 2', { a: IB, b: AR, tb: { front: 2, left: 2, right: 2 }, ta: { front: 2 } }, 14); checkCombat('B envuelve a A (6 vs 2)', { a: IB, b: AR, tb: { front: 2 }, ta: { front: 2, left: 1, right: 3 }, init: 'b' }, 14);
  checkCombat('flanco', { a: IB, b: AR, tb: { front: 1, left: 1 }, ta: { front: 2 } }, 24); checkCombat('retaguardia', { a: IB, b: AR, tb: { back: 2 }, ta: { front: 2 } }, 24); checkCombat('retaguardia + flanco (libro: −3)', { a: IB, b: AR, tb: { front: 1, left: 2, back: 3 }, ta: { front: 2 } }, 24);
  checkCombat('dos flancos', { a: IB, b: AR, tb: { front: 1, left: 1, right: 1 }, ta: { front: 2 } }, 16);
  checkCombat('A con 3 heridas', { a: { ...IB, wounds: 3 }, b: AR, ...both(2) }, 24); checkCombat('B con 3 heridas', { a: IB, b: { ...AR, wounds: 3 }, ...both(2) }, 24); checkCombat('A con 5 heridas', { a: { ...IB, wounds: 5 }, b: AR, ...both(2) }, 20); checkCombat('B con 5 heridas', { a: IB, b: { ...AR, wounds: 5 }, ...both(3) }, 20);
  checkCombat('A rota', { a: { ...IB, st: 'broken' }, b: AR, ...both(2) }, 20); checkCombat('B rota', { a: IB, b: { ...AR, st: 'broken' }, ...both(2) }, 20);
  checkCombat('A sin oficial', { a: { ...IB, noOff: true }, b: AR, ...both(2) }, 20); checkCombat('B sin oficial', { a: IB, b: { ...AR, noOff: true }, ...both(2) }, 20);
  checkCombat('B con héroe', { a: IB, b: { ...AR, hero: true }, ...both(2) }, 20); checkCombat('B en Muro', { a: IB, b: { card: LEG, form: 'muro' }, ...both(2) }, 20);
  checkCombat('B en marcha forzada', { a: IB, b: { ...AR, forced: true, mode: 'forced' }, ...both(2) }, 20);

  checkCombat('otro enemigo ataca a B', { a: IB, b: AR, ...both(2), third: true }, 24);
  checkCombat('B con secciones ampliadas', { a: IB, b: { ...AR, ext: { l: 1, r: 1 } }, ...both(2) }, 16);
  checkCombat('empate de heridas posible', { a: { ...IB, card: 'persas-infanteria-pasti' }, b: { card: 'persas-infanteria-pasti' }, ...both(4) }, 30);
  checkCombat('eliminación (A a 1 vida)', { a: { ...IB, wounds: 5 }, b: AR, ...both(4) }, 20); checkCombat('eliminación (B a 1 vida)', { a: IB, b: { ...AR, wounds: 6 }, ...both(4) }, 20);
  // formaciones prioritarias
  checkCombat('falange atacando, turno de carga', { a: { card: F, form: 'falange' }, b: AR, ...both(2), fresh: true, init: 'a' }, 24); checkCombat('falange defendiendo, turno de carga', { a: IB, b: { card: F, form: 'falange' }, ...both(2), fresh: true, init: 'a' }, 24);
  checkCombat('falange sin carga (continuación): sin prioridad', { a: { card: F, form: 'falange' }, b: AR, ...both(2), fresh: false }, 14); checkCombat('dos falanges: simultáneo', { a: { card: F, form: 'falange' }, b: { card: F, form: 'falange' }, ...both(2), fresh: true }, 14);
  checkCombat('embestir cargando contra infantería', { a: { card: P }, b: { card: X }, ...both(2), fresh: true, init: 'a' }, 24); checkCombat('punta de flecha cargando', { a: { card: P, form: 'punta' }, b: { card: X }, ...both(2), fresh: true, init: 'a' }, 24);
  checkCombat('embestir sin carga (continuación): sin prioridad', { a: { card: P }, b: { card: X }, ...both(2), fresh: false }, 14);
  // K7: varios combates y orden
  { const { s, a, b, c } = world(130, { a: IB, b: AR, ...both(2), third: true }); s.phase = 'combat'; cov('k7'); const ids = s.links.map((l, i) => i); const n0 = s.log.length; let g = 0; for (const i of ids) { engine.apply(D, s, { t: 'fight', i }); let q = 0; while (s.pending && s.pending.kind === 'event' && q++ < 8) engine.apply(D, s, { t: 'event', card: null }); if (byId(s, b.id).st === 'dead') break; } const fights = s.log.slice(n0).filter(x => x.kind === 'melee'); if (fights.length < 2 && byId(s, b.id).st !== 'dead' && byId(s, a.id).st !== 'dead') viol('K7-ORDEN', 'dos unidades enemigas en contacto con una: se esperan dos combates uno detrás de otro'); void c; void g;
    const { s: s2 } = world(131, { a: IB, b: AR, ...both(2) }); engine.apply(D, s2, { t: 'fight', i: 0 }); let q2 = 0; while (s2.pending && s2.pending.kind === 'event' && q2++ < 8) engine.apply(D, s2, { t: 'event', card: null }); try { engine.apply(D, s2, { t: 'fight', i: 0 }); const again = s2.log.filter(x => x.kind === 'melee').length; if (again > 1 && s2.links[0] && s2.links[0].done === s2.turn) viol('K7-ORDEN', 'un mismo combate se resuelve dos veces en la misma fase'); } catch (e) { /* esperado */ } }
  return { V, COV };
}
