export const FUERA36 = [
  'Los dados reales del arrollo (impactos y heridas) y la moral posterior se verifican estadísticamente con los oráculos 24 y 34; aquí se comprueba el número de dados (secciones atravesadas), la trayectoria, el estado resultante y la huida posterior',
  'El giro previo a la línea de retaguardia («realizan los giros y movimientos necesarios»): el motor orienta al elefante sobre su centro sin barrer el giro; el libro no da regla geométrica del giro y el oráculo toma la trayectoria recta desde el centro',
  'Huecos entre dos unidades menores de 0,12 UD (rendija donde el elefante cabría solo con el solape de tolerancia de 0,02): sin interpretación en el libro; se descartan del muestreo (contador el_rendija) y el motor las resuelve con una malla de 0,05 UD',
  'Combate contra el elefante (plantarse): se verifica el aviso al humano (quién lo recibe), el punto exacto de parada, el número de dados (secciones en contacto) y que no hay eventos ni más arrollos; la orientación de las secciones del enlace creado (frente/lados del defensor) sigue la regla general de enlaces verificada por los oráculos 23 y 24',
  'Elefantes en fortalezas, sobre muros o con huida hacia la puerta de la ciudad (fleeGate): cubiertos por los oráculos 6 y 13',
  'Casos de borde de secciones (proyección a menos de 0,02 UD del límite de una franja): se omiten (contador el_ambiguo) por depender de la tolerancia de contacto',
];
import fs from 'fs'; import path from 'path';
export function runOracle36(root, { makeData, engine, K, M, T, G }) {
  const V = {}; const COV = {};
  const cov = (k, n = 1) => { COV[k] = (COV[k] || 0) + n; };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); }
    for (const u of s.units) if (u.placed) { u.x = 1 + Math.random() * 0; u.y = 1; } s.terrain = []; s.links = []; s.pending = null; s.rng = seed * 7919 + 3; return s; };
  const base = { wounds: 0, st: 'ok', form: null, brav: false, hero: false, noOff: false, reinf: false, stack: null, stackWith: null, ext: { l: 0, r: 0 }, act: false, moved: 0, mode: null, forced: false, shot: false, fought: false, fledTurn: -9 };
  const GA = 'romanos-legionarios', CAV = 'partos-catafractos', ELE = 'cartagineses-elefantes', BAL = 'mercenarios-balistas';
  const cardOk = (id) => D.units[id] ? id : Object.keys(D.units)[0];
  const pick = (s, o, n) => s.units.filter(u => u.owner === o && u.placed && !u.gen).slice(n, n + 1)[0];
  const put = (s, u, card, x, y, a, extra) => Object.assign(u, base, { card: cardOk(card), x, y, a, placed: true }, extra || {});
  const HOME = (o) => (o === 0 ? Math.PI / 2 : -Math.PI / 2);   // el jugador 0 despliega abajo y huye hacia y creciente; el 1 al revés (libro: línea de retaguardia = su borde de despliegue)
  const ov = (a, b) => G.unitsOverlap(a, b, 0.05);
  const mvOf = (card) => D.units[card].move;
  const fw = (a) => ({ x: Math.cos(a), y: Math.sin(a) }), rt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
  const polyOf = (p, hw = 1.0, hd = 0.635, off = 0) => { const f = fw(p.a), r = rt(p.a); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => ({ x: p.x + f.x * hd * i + r.x * (hw * j + off), y: p.y + f.y * hd * i + r.y * (hw * j + off) })); };
  const rectPoly = (q, m = 0) => [{ x: q.x - m, y: q.y - m }, { x: q.x + q.w + m, y: q.y - m }, { x: q.x + q.w + m, y: q.y + q.h + m }, { x: q.x - m, y: q.y + q.h + m }];
  const overlapDepth = (A, B) => { let best = Infinity; for (const P of [A, B]) for (let i = 0; i < 4; i++) { const e = { x: P[(i + 1) % 4].x - P[i].x, y: P[(i + 1) % 4].y - P[i].y }; const l = Math.hypot(e.x, e.y); const n = { x: -e.y / l, y: e.x / l }; const pr = (Q) => { const v = Q.map(p => p.x * n.x + p.y * n.y); return [Math.min(...v), Math.max(...v)]; }; const [a0, a1] = pr(A), [b0, b1] = pr(B); const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; best = Math.min(best, o); } return best; };
  const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };

  const EL = D.units[ELE]; const MOVE = EL.move; const TOL = 0.02;
  const OTHERS = ['romanos-legionarios', 'partos-catafractos', 'mercenarios-balistas', 'romanos-velites', 'cartagineses-honderos-baleares'].filter(c => D.units[c]);
  let rs = 91; const rnd = () => { rs = (rs * 1664525 + 1013904223) % 4294967296; return rs / 4294967296; };
  const poly = (u) => polyOf({ x: u.x, y: u.y, a: u.a });
  const at = (el, d, f) => ({ x: el.x + f.x * d, y: el.y + f.y * d, a: Math.atan2(f.y, f.x) });
  // escenario aleatorio: un elefante del jugador `ow` en (7,y0) y 1-3 unidades en su camino, sin solapes iniciales
  const scenario = (seed, ow, pool = OTHERS) => { const s = mk(seed); const el = pick(s, ow, 0); const home = HOME(ow); const f = fw(home); const y0 = (seed % 5 === 0) ? (ow === 0 ? 15.2 + rnd() * 1.6 : 2.8 - rnd() * 1.6) : (ow === 0 ? 4 + rnd() * 1.5 : 14 - rnd() * 1.5);
    put(s, el, ELE, 6.5 + rnd() * 1.5, y0, -home, { st: 'broken' }); const placed = [el]; const others = s.units.filter(u => u.placed && !u.gen && u !== el);
    for (const q of others) { q.x = 1; q.y = 17; q.st = 'dead'; }
    const n = 1 + Math.floor(rnd() * 3); const tgt = [];
    for (let i = 0; i < n; i++) { const q = others[i]; const card = pool[Math.floor(rnd() * pool.length)]; const dist = 1.8 + rnd() * (MOVE + 0.5), lat = (rnd() - 0.5) * 3.0; const r = rt(home); const ang = [0, Math.PI / 2, Math.PI, -Math.PI / 2, rnd() * 6.28][Math.floor(rnd() * 5)];
      put(s, q, card, el.x + f.x * dist + r.x * lat, el.y + f.y * dist + r.y * lat, ang, { st: ['ok', 'ok', 'broken', 'flee'][Math.floor(rnd() * 4)], form: [null, null, 'falange', 'cuadro'][Math.floor(rnd() * 4)] }); q.owner = Math.floor(rnd() * 2); if (q.st === 'flee') q.fledTurn = 1;
      if ([el, ...tgt].some(o => overlapDepth(poly(q), poly(o)) > 0 || Math.hypot(q.x - o.x, q.y - o.y) < 1.45) || q.x < 0.8 || q.x > 13.2 || q.y < 0.8 || q.y > 17.2) { q.x = 1; q.y = 17; q.st = 'dead'; continue; } tgt.push(q); }
    for (const q of s.units) if (q.placed && !q.gen && q !== el && !tgt.includes(q)) { q.x = 1.3; q.y = 17.3; q.st = 'dead'; }
    s.turn = 3; s.ask = []; s._W = { eleYes: 1e-6, eleNo: 1e6 }; s.pending = null; return { s, el, tgt, home, f }; };
  // expectativas independientes
  const expStop = (el, tgt, f) => { for (let d = MOVE; d >= 0; d = Math.round((d - 0.002) * 1e6) / 1e6) { if (d < 0) break; const p = at(el, d, f); if (tgt.every(q => q.st === 'dead' || overlapDepth(polyOf(p), poly(q)) <= TOL)) return d; } return -1; };
  const expCrossed = (el, tgt, f, dStop) => tgt.filter(q => { if (q.st === 'dead') return false; for (let d = 0; d <= dStop + 1e-9; d += 0.01) if (overlapDepth(polyOf(at(el, d, f)), poly(q)) > TOL + 1e-6) return true; return false; });
  const expSecs = (el, q, f, dStop, shrink) => { let n = 0; for (let k = 0; k < 4; k++) { let hit = false; for (let d = 0; d <= dStop + 1e-9 && !hit; d += 0.01) { const sp = polyOf(at(el, d, f), 0.25 + shrink, 0.635, (k - 1.5) * 0.5); if (overlapDepth(sp, poly(q)) > 1e-4) hit = true; } if (hit) n++; } return n; };
  let nCasos = 0;
  for (let seed = 1; seed <= 700; seed++) { const ow = seed % 2; const { s, el, tgt, home, f } = scenario(700 + seed, ow); if (!D.units[ELE]) break;
    const pre = new Map(tgt.map(q => [q.id, { x: q.x, y: q.y, st: q.st, w: q.wounds }])); const ex = { x: el.x, y: el.y };
    const ex0 = { x: el.x, y: el.y, a: el.a }; const dExp = expStop(el, tgt, f); if (dExp < 0.3) { cov('el_sin_espacio'); continue; } if (dExp < MOVE - 1e-6 && !tgt.every(q => q.st === 'dead' || overlapDepth(polyOf(at(el, Math.max(0, dExp - 0.12), f)), poly(q)) <= TOL)) { cov('el_rendija'); continue; } /* posición libre solo en una rendija < 0,12 UD entre dos unidades: caso límite sin interpretación en el libro */ const crossedE = expCrossed(el, tgt, f, dExp);
    const secsA = new Map(crossedE.map(q => [q.id, expSecs(el, q, f, dExp, -0.02)])), secsB = new Map(crossedE.map(q => [q.id, expSecs(el, q, f, dExp, 0.02)])); const ambig = crossedE.some(q => secsA.get(q.id) !== secsB.get(q.id));
    const L0 = s.log.length; try { K.startFlee(D, s, el, {}); } catch (e) { viol('EL-EXCEPCION', String(e.message || e).slice(0, 100)); continue; } nCasos++; cov('el_casos'); const lg = s.log.slice(L0);
    // EL-RECTO: línea recta hacia la retaguardia, orientado a ella, hasta el punto previo al contacto
    const dEng = (el.x - ex.x) * f.x + (el.y - ex.y) * f.y, lat = Math.hypot(el.x - ex.x - f.x * dEng, el.y - ex.y - f.y * dEng);
    { const P = polyOf({ x: el.x, y: el.y, a: home }); const fuera = P.some(c => c.x < -0.05 || c.x > 14.05 || c.y < -0.05 || c.y > 18.05); const dEx = expStop(ex0, tgt, f); void dEx; if (fuera && el.st !== 'dead') viol('EL-BORDE', `el elefante termina con parte de la unidad fuera del campo (${el.x.toFixed(2)}, ${el.y.toFixed(2)}) y sigue vivo`); if (!fuera && el.st === 'dead') viol('EL-BORDE', 'el elefante muere sin salir del campo'); if (el.st === 'dead') { cov('el_muerto'); continue; } }
    if (lat > 1e-6) viol('EL-RECTO', `el elefante se desvía ${lat.toFixed(3)} UD de su trayectoria`); if (Math.abs(norm(el.a - home)) > 1e-6) viol('EL-RECTO', 'el elefante no queda orientado a su retaguardia');
    if (Math.abs(dEng - dExp) > 0.03) viol('EL-PARADA', `el elefante avanza ${dEng.toFixed(3)} UD y el máximo sin solape (hasta el punto previo al contacto) es ${dExp.toFixed(3)} (movimiento ${MOVE})`);
    if (dEng > MOVE + 1e-6) viol('EL-RECTO', `avanza ${dEng.toFixed(2)} y su movimiento es ${MOVE}`);
    if (el.wounds !== 0) viol('EL-SIN-REPLICA', 'el elefante recibe heridas al arrollar');
    // EL-ARROLLADAS: exactamente las unidades atravesadas (cualquier bando, estado y formación), una vez cada una, con tantos dados como secciones
    const tr = lg.filter(x => /arrolla a/.test(x.text || x.msg || '')); const byName = new Map();
    for (const q of crossedE) { const nm = D.units[q.card].name; const mine = tr.filter(x => (x.def === q.id)); if (mine.length !== 1) { viol('EL-ARROLLADAS', `${q.id} (${q.card}, ${q.st}) atravesada: ${mine.length} arrollos registrados (esperado 1)`); continue; } cov('el_arrollos');
      const m = /\((\d+) secciones\)/.exec(mine[0].text || mine[0].msg || ''); const sec = m ? +m[1] : NaN; if (!ambig && sec !== secsA.get(q.id)) viol('EL-SECCIONES', `${q.id}: ${sec} dados y las secciones del elefante que la atraviesan son ${secsA.get(q.id)} (franjas de 0,5 UD)`); else if (ambig) cov('el_ambiguo'); void nm; }
    for (const x of tr) if (!crossedE.some(q => q.id === x.def)) viol('EL-ARROLLADAS', `se arrolla a ${x.def}, que no está en la trayectoria`);
    for (const q of tgt) { if (crossedE.includes(q)) { const st = q.st; if (st === 'ok') viol('EL-ROTA', `${q.id} arrollada sigue operativa (debe quedar rota, en huida o destruida)`); if (pre.get(q.id).st === 'flee' || pre.get(q.id).st === 'broken') { if (!(st === 'dead' || st === 'flee' || st === 'broken')) viol('EL-ROTA', `${q.id}: ya rota/en huida y cambia a ${st}`); if (pre.get(q.id).st === 'broken' && st === 'flee' && q.wounds === pre.get(q.id).w) viol('EL-ROTA', `${q.id}: rota sin heridas pasa a huida`); }
        const w = q.wounds - pre.get(q.id).w; const row = tr.find(x => x.def === q.id); const mm = /(\d+) impactos, (\d+) heridas/.exec(row?.text || row?.msg || ''); if (mm && (+mm[2] > +mm[1])) viol('EL-ARROLLADAS', `${q.id}: ${mm[2]} heridas con ${mm[1]} impactos`); if (mm && st !== 'dead' && w !== +mm[2]) viol('EL-ARROLLADAS', `${q.id}: el registro dice ${mm[2]} heridas y la unidad pierde ${w}`);
        if (st === 'flee' && pre.get(q.id).st !== 'flee' && Math.hypot(q.x - pre.get(q.id).x, q.y - pre.get(q.id).y) < 1e-6) viol('EL-HUIDA-SEGUIDA', `${q.id}: arrollada y en huida no realiza su movimiento de huida`); }
      else { const p0 = pre.get(q.id); if (q.st !== p0.st || q.wounds !== p0.w || Math.hypot(q.x - p0.x, q.y - p0.y) > 1e-9) { if (q.st !== 'dead' || p0.st === 'dead') viol('EL-FUERA', `${q.id} no atravesada resulta afectada (${p0.st}→${q.st})`); } } }
    if (s.pending) viol('EL-SIN-EVENTOS', 'el arrollo abre un evento (el libro: sin eventos)'); }
  if (nCasos < 300) viol('EL-COBERTURA', `solo ${nCasos} escenarios útiles`);

  // ---------- EL-STAND: combatir elefantes en huida (popup opcional del arrollado) ----------
  const flee2 = (s0, elId, ansFn) => { const asks = []; const answers = []; for (let g = 0; g < 12; g++) { const s = JSON.parse(JSON.stringify(s0)); s.ask = [0, 1]; s._dec = answers.slice(); s._di = 0; try { K.startFlee(D, s, s.units.find(x => x.id === elId), {}); delete s._dec; delete s._di; return { s, asks }; } catch (e) { if (!(e instanceof K.NeedDecision)) throw e; asks.push(e.d); answers.push(ansFn(e.d)); } } throw new Error('demasiadas decisiones'); };
  const POOL2 = Object.keys(D.units).filter(id => !D.units[id].shooter && !D.units[id].art && !D.units[id].ele).slice(0, 14);
  let nStand = 0, nAsk = 0;
  for (let seed = 1; seed <= 1800; seed++) { const ow = seed % 2; const { s, el, tgt, home, f } = scenario(1700 + seed, ow, seed % 4 === 0 ? OTHERS : POOL2); for (const q of tgt) if (q.st !== 'dead') { q.st = 'ok'; q.form = null; }
    const dMax = expStop(el, tgt, f); if (dMax < 0.3) continue; if (dMax < MOVE - 1e-6 && !tgt.every(q => q.st === 'dead' || overlapDepth(polyOf(at(el, Math.max(0, dMax - 0.12), f)), poly(q)) <= TOL)) continue; const cr = expCrossed(el, tgt, f, dMax); if (!cr.length) continue; const elig = cr.filter(q => !D.units[q.card].shooter && !D.units[q.card].art);
    if (seed % 3 === 0 && elig.length) { /* ya trabada: no puede plantarse */ M.addLink(s, elig[0].id, 'zz', { front: 1, back: 0, left: 0, right: 0 }, { front: 1, back: 0, left: 0, right: 0 }, { init: elig[0].id, fresh: false }); s.links = []; }
    cov('el_stand_esc'); cov('el_stand_elig', elig.length); const yes = new Set(); const pickIdx = seed % 4; const askedIds = []; const r = flee2(s, el.id, (d) => { askedIds.push(d.info.u); const ok = elig.length > 0 && d.info.u === elig[seed % elig.length].id && seed % 5 !== 4; if (ok) yes.add(d.info.u); return ok; }); nAsk += askedIds.length;
    const expAsk = elig.map(q => q.id).sort(); const gotAsk = [...new Set(askedIds)].sort(); if (JSON.stringify(expAsk) !== JSON.stringify(gotAsk) && !(yes.size && gotAsk.length < expAsk.length)) viol('EL-STAND', `popups de «combatir al elefante» a ${JSON.stringify(gotAsk)}; deben recibirlo las unidades operativas atravesadas que no disparan ni son máquinas: ${JSON.stringify(expAsk)}`);
    const e2 = r.s.units.find(x => x.id === el.id); const lg = r.s.log.filter(x => /se planta y combate/.test(x.text || x.msg || ''));
    if (yes.size) { nStand++; cov('el_stand'); if (lg.length !== 1) { viol('EL-STAND', `se planta ${yes.size} unidad(es) y hay ${lg.length} combates registrados`); continue; } const fid = lg[0].def; if (!yes.has(fid)) viol('EL-STAND', 'combate contra una unidad que no quiso plantarse');
      // el elefante se detiene en el punto exacto previo al contacto con el primer combatiente en su trayectoria
      const fighters = [...yes].map(id => tgt.find(x => x.id === id)); let dc = 0; for (let d = 0; d <= dMax + 1e-9; d += 0.002) { if (fighters.some(q => overlapDepth(polyOf(at(el, d, f)), poly(q)) > TOL + 1e-6)) break; dc = d; }
      const dE = (e2.x - el.x) * f.x + (e2.y - el.y) * f.y; if (Math.abs(dE - dc) > 0.03) viol('EL-STAND', `el elefante avanza ${dE.toFixed(3)} y el punto previo al contacto está a ${dc.toFixed(3)}`);
      const q = tgt.find(x => x.id === fid); const secsF = expSecs(el, q, f, dc + 0.05, 0); const secsG = expSecs(el, q, f, dc + 0.05, 0.02); const secsH = expSecs(el, q, f, dc + 0.05, -0.02); if (secsG === secsH && lg[0].dice !== Math.max(1, secsF) && secsF > 0) viol('EL-STAND', `combate con ${lg[0].dice} dados y las secciones en contacto son ${secsF}`); void secsF;
      if (r.s.log.some(x => /arrolla a/.test(x.text || x.msg || ''))) viol('EL-STAND', 'se arrolla a otra unidad en el mismo movimiento en que otra se planta'); if (r.s.pending) viol('EL-SIN-EVENTOS', 'el combate contra el elefante abre un evento (el libro: sin eventos)'); }
    else if (!r.s.log.some(x => /arrolla a/.test(x.text || x.msg || '')) && cr.length) viol('EL-ARROLLADAS', 'nadie se planta y no se arrolla a las unidades atravesadas (popup rechazado)'); }
  cov('el_stand_asks', nAsk);
  if (nStand < 25) viol('EL-COBERTURA', `solo ${nStand} escenarios con unidad que se planta`);
  // ---------- EL-MATAR: recuperación y muerte voluntaria de los elefantes ----------
  { let equal = 0, tot = 0, wrong = 0; for (let seed = 1; seed <= 2500; seed++) { const s = mk(3000 + seed); const el = pick(s, 0, 0); const isE = seed % 2 === 1; put(s, el, isE ? ELE : GA, 7, 5, -Math.PI / 2, { st: 'flee', wounds: seed % 3 }); for (const q of s.units) if (q.placed && !q.gen && q !== el) { q.x = 1; q.y = 17; q.st = 'dead'; } s.turn = 4; s.faceQ = []; const L0 = s.log.length; const pass = K.recoverFlee(D, s, el, {}); const lg = s.log.slice(L0).find(x => x.kind === 'moral'); const m = /chequeo (\d) vs (-?\d+)/.exec(lg.text || lg.msg || ''); if (!m) { viol('EL-MATAR', 'no se registra el chequeo'); break; } const rr = +m[1], mm = +m[2]; tot++;
      const expEle = isE && rr === mm && rr !== 1 && pass; const fq = (s.faceQ || []).find(x => x.u === el.id); if (rr === mm && rr !== 1 && !isE) cov('el_igual_no_elefante'); if (expEle) equal++; if (!!(fq && fq.ele) !== expEle) { wrong++; viol('EL-MATAR', `chequeo ${rr} vs moral ${mm}: ${fq?.ele ? 'se ofrece' : 'no se ofrece'} matar a los elefantes y el libro dice ${expEle ? 'sí' : 'no'} (solo si iguala exactamente la moral)`); } cov('el_matar_tiradas'); }
    if (equal < 25) viol('EL-COBERTURA', `solo ${equal} igualaciones exactas de la moral`);
    // respuesta del jugador: matar solo es posible con elefantes y los destruye; no matar los orienta
    const s2 = mk(3999); const e2 = pick(s2, 0, 0); put(s2, e2, ELE, 7, 5, -Math.PI / 2, { st: 'ok' }); s2.pending = { kind: 'face', u: e2.id, ele: true, face: false }; s2.ask = []; engine.apply(D, s2, { t: 'face', kill: true }); if (e2.st !== 'dead') viol('EL-MATAR', 'los conductores no matan a los elefantes al elegirlo'); cov('el_matar_resp');
    const s3 = mk(3998); const e3 = pick(s3, 0, 0); put(s3, e3, GA, 7, 5, -Math.PI / 2, { st: 'ok' }); s3.pending = { kind: 'face', u: e3.id, ele: false, face: true }; let thr = false; try { engine.apply(D, s3, { t: 'face', kill: true }); } catch (e) { thr = true; } if (!thr || e3.st === 'dead') viol('EL-MATAR', 'se puede matar a una unidad que no son elefantes'); }
  return { V, COV };
}
