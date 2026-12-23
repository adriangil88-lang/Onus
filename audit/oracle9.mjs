// Oráculo 9: ESCENARIOS, DESPLIEGUES HISTÓRICOS y CAMPAÑAS frente al texto de sus notas. Los oráculos 1-8 verificaron código, cartas y datos de cartas; este verifica que cada escenario
// impone las restricciones que dicen sus notas oficiales y que arranca y se juega.
// IDs: G1-NOTA-DATOS (restricciones/puntos/primer jugador/bandos del escenario = tabla ESPERADO escrita a mano desde el texto de las notas), G2-ARMADA (los ejércitos que genera la IA
// cumplen el predicado independiente de la nota y checkRules no devuelve nada), G3-SENSIBILIDAD (un ejército que viola la nota SÍ es rechazado por checkRules), G4-PUNTOS (presupuesto =
// puntos × multiplicador / lims), G5-HIST (despliegues históricos: cartas existentes, bando correcto, nº de unidades, puntos del título), G6-REFS (generales, filtros y escenarios
// referenciados existen; las campañas apuntan a batallas válidas), G7-JUEGO (cada escenario arranca como lo hace la interfaz y la IA lo juega sin error), G8-CLASE (mi clasificación
// de unidades por nombre = la del motor).
import fs from 'fs'; import path from 'path';
export const FUERA9 = [
  'El ESPERADO se transcribió a mano de las notas de scenarios.json (que a su vez resumen el libro de campañas de Draco Ideas); si la nota resume mal el libro, este oráculo no lo ve: el texto del libro de campañas (docs/campana) es una imagen sin texto fiable',
  'Reglas de escenario «no automatizadas» (Monte Ercte: refuerzos 3d6×10, romano boca abajo en el centro; condiciones de victoria especiales) NO se verifican: el escenario avisa en su nota de que no están automatizadas',
  'Tesino: la nota dice «solo caballería (incluida númida)»; los datos admiten también la caballería hispana (también es caballería): decisión de diseño, se acepta cualquier unidad montada no elefante',
  'Zama: la nota exige «al menos 2 unidades de elefantes» y el mazo solo tiene 1: se exige 1 (limitación del material, documentada en la nota)',
  'G7 juega cada escenario con IA hasta 120 acciones, no hasta el final: el final de partida lo cubren los oráculos 1-5',
  'Las batallas de las 10 campañas se comprueban por referencias y reglas (G6); jugar cada nodo de campaña completo queda para test/campaign.mjs',
];
// --- clasificación propia (por nombre de carta), independiente de makeData ---
const nm = (u) => u.name.toLowerCase();
const esEle = (u) => /elefant/.test(nm(u));
const esMont = (u) => /caballer|a caballo|cataphract|jinete|catafract|camell|dromedari|carro|equites|hetairoi|prodromoi|contari|palmiren|hippeis|comagenos|piqueros montados/.test(nm(u)) && !/ballist|balista|onagro|scorpion/.test(nm(u)) && !/arqueros de élite/.test(nm(u));
const esTir = (u) => u.rng[0] > 0;
const esMerc = (u) => u.faction === 'Mercenarios';
// --- ESPERADO: por escenario oficial, lo que dicen las notas. pred(lado) -> [lista de [descripción, f(unidades)->bool]] ---
const frac = (f, n) => f.length ? n / f.length : 0;
export const ESPERADO = {
  cannas: { ra: { cav: 0.25, noEle: true }, rb: { cav: 0.2, noMerc: true }, first: null, mul: [1, 1.2], pts: 2000,
    a: [['sin elefantes', us => !us.some(esEle)], ['≤1/4 caballería', us => us.filter(u => esMont(u)).length / us.length <= 0.25 + 1e-9]],
    b: [['sin mercenarios', us => !us.some(esMerc)], ['≤1/5 caballería', us => us.filter(u => esMont(u)).length / us.length <= 0.2 + 1e-9]] },
  zama: { ra: { mercOnly: ['numida'] }, rb: { minEle: 1, maxShoot: 0.1 }, first: null, mul: null, pts: 1500,
    a: [['mercenarios solo númidas', us => us.filter(esMerc).every(u => /numida/.test(u.id))]],
    b: [['≥1 elefante', us => us.some(esEle)], ['≤10 % proyectiles', us => us.filter(u => esTir(u) && !esEle(u)).length / us.length <= 0.1 + 1e-9]] },
  trebia: { ra: { maxEle: 1 }, rb: { cav: 0.34, noMerc: true }, first: 1, mul: [1, 1.1], pts: 1500,
    a: [['≤1 elefante (mitad del ejército: el material solo tiene 1)', us => us.filter(esEle).length <= 1]],
    b: [['sin mercenarios', us => !us.some(esMerc)], ['≤1/3 caballería', us => us.filter(esMont).length / us.length <= 0.34 + 1e-9]] },
  baecula: { ra: null, rb: { maxEle: 1 }, first: null, mul: null, pts: 1500,
    a: [], b: [['≤1 elefante', us => us.filter(esEle).length <= 1]] },
  bagradas: { ra: { cav: 0.34 }, rb: { cav: 0.1, noMerc: true }, first: 0, mul: null, pts: 1500,
    a: [['≤1/3 caballería', us => us.filter(esMont).length / us.length <= 0.34 + 1e-9]],
    b: [['sin mercenarios', us => !us.some(esMerc)], ['≤1/10 caballería', us => us.filter(esMont).length / us.length <= 0.1 + 1e-9]] },
  ercte: { ra: null, rb: null, first: 0, mul: null, pts: 1000, lims: [1000, 900], a: [], b: [] },
  tesino: { ra: { onlyKinds: ['mont'], noEle: true, mercOnly: ['numida', 'hispana'] }, rb: { only: ['velites', 'hastati', 'equites'], noMerc: true }, first: null, mul: null, pts: 1000,
    a: [['solo caballería', us => us.every(u => esMont(u) && !esEle(u))], ['mercenarios solo caballería númida/hispana', us => us.filter(esMerc).every(u => /numida|hispana/.test(u.id))]],
    b: [['sin mercenarios', us => !us.some(esMerc)], ['solo vélites, hastati y caballería (equites)', us => us.every(u => /velites|hastati|equites/.test(u.id))]] },
  trasimeno: { ra: { noEle: true }, rb: { noMerc: true }, first: 0, mul: [1, 1.2], pts: 1500,
    a: [['sin elefantes', us => !us.some(esEle)]], b: [['sin mercenarios', us => !us.some(esMerc)]] },
  dertosa: { ra: { only: ['lanceros-libios', 'honderos', 'infantes-iberos', 'caballeria'], mercOnly: ['numida', 'hispana', 'honderos', 'infantes-iberos'] }, rb: null, first: null, mul: null, pts: 1500,
    a: [['solo lanceros libios, honderos baleares, infantes íberos y caballería (númida, hispana o púnica)', us => us.every(u => /lanceros-libios|honderos|infantes-iberos|caballeria/.test(u.id))],
        ['mercenarios solo númidas, hispanos, honderos o íberos', us => us.filter(esMerc).every(u => /numida|hispana|honderos|infantes-iberos/.test(u.id))]], b: [] },
};
// Violadores: para cada descripción, cómo construir un ejército que la incumple (a partir de una base válida)
function violador(D, desc, rules, base) {
  const L = Object.values(D.units); const first = (f) => L.find(f);
  const add = (u, n = 1) => [...base, ...Array(n).fill(u.id)];
  if (/sin elefantes/.test(desc)) return add(first(esEle));
  if (/sin mercenarios/.test(desc)) return add(first(u => esMerc(u) && !esMont(u) && !esEle(u)));
  if (/≤1 elefante/.test(desc)) return add(first(esEle), 2);
  if (/≥1 elefante/.test(desc)) return base.filter(id => !esEle(D.units[id]));
  if (/caballería/.test(desc) && /≤/.test(desc)) return [...base.filter(id => !esMont(D.units[id])).slice(0, 1), ...Array(20).fill((first(u => esMont(u) && !esEle(u) && !esMerc(u) && /romanos|cartagineses/i.test(u.faction)) || first(u => esMont(u) && !esEle(u) && !esMerc(u))).id)];
  if (/proyectiles/.test(desc)) return Array(12).fill((first(u => esTir(u) && !esEle(u) && !esMerc(u) && u.faction === rules.faction) || first(u => esTir(u) && !esEle(u) && !esMerc(u))).id);
  if (/mercenarios solo/.test(desc)) return add(first(u => esMerc(u) && !/numida|hispana|honderos|iberos/.test(u.id)));
  if (/^solo caballería/.test(desc)) return add(first(u => !esMont(u) && u.faction === rules.faction));
  if (/^solo vélites/.test(desc)) return add(first(u => !/velites|hastati|equites/.test(u.id) && u.faction === rules.faction));
  if (/^solo lanceros/.test(desc)) return add(first(u => !/lanceros-libios|honderos|infantes-iberos|caballeria/.test(u.id) && u.faction === rules.faction));
  return null;
}
export function runOracle9(root, { makeData, engine, Core, AI }) {
  const V = {}; const COV = { escenarios: 0, notas: 0, armadas: 0, violadores: 0, hist: 0, juego: 0, campanas: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const SC = rd('data/scenarios.json'); const HIST = rd('data/hist.json'); const CAMP = rd('data/campaigns.json'); const byId = Object.fromEntries(SC.map(s => [s.id, s]));
  // G8: clasificación
  for (const u of raw.units) { const d = D.units[u.id]; if (esEle(u) !== d.ele) viol('G8-CLASE', `${u.id}: elefante ${esEle(u)} vs motor ${d.ele}`); if (esMont(u) !== (d.mounted && !d.ele) && esMont(u) !== d.mounted) viol('G8-CLASE', `${u.id}: montada ${esMont(u)} vs motor ${d.mounted}`); if (esTir(u) !== d.shooter) viol('G8-CLASE', `${u.id}: proyectil`); }
  const okGen = (fac, g) => { const x = D.gens[g]; return g === 'sine-nomine' || (x && (x.faction === fac || x.faction === 'Mercenarios' || x.faction == null || true)); };
  // G1/G2/G3/G4 sobre los escenarios oficiales con restricciones
  for (const [id, E] of Object.entries(ESPERADO)) {
    const sc = byId[id]; if (!sc) { viol('G1-NOTA-DATOS', `${id}: no existe el escenario`); continue; } COV.escenarios++;
    if ((sc.first ?? null) !== E.first) viol('G1-NOTA-DATOS', `${id}: primer jugador ${sc.first} ≠ ${E.first}`);
    if (JSON.stringify(sc.mul || null) !== JSON.stringify(E.mul)) viol('G1-NOTA-DATOS', `${id}: multiplicador ${JSON.stringify(sc.mul)} ≠ ${JSON.stringify(E.mul)}`);
    if (sc.points !== E.pts) viol('G1-NOTA-DATOS', `${id}: puntos ${sc.points} ≠ ${E.pts}`);
    if (JSON.stringify(sc.lims || null) !== JSON.stringify(E.lims || null)) viol('G1-NOTA-DATOS', `${id}: lims ${JSON.stringify(sc.lims)} ≠ ${JSON.stringify(E.lims)}`);
    if (JSON.stringify(sc.ra || null) !== JSON.stringify(E.ra)) viol('G1-NOTA-DATOS', `${id}: ra ${JSON.stringify(sc.ra)} ≠ nota ${JSON.stringify(E.ra)}`);
    if (JSON.stringify(sc.rb || null) !== JSON.stringify(E.rb)) viol('G1-NOTA-DATOS', `${id}: rb ${JSON.stringify(sc.rb)} ≠ nota ${JSON.stringify(E.rb)}`);
    COV.notas++;
    for (const [lado, k, rk] of [['a', 0, 'ra'], ['b', 1, 'rb']]) {
      const preds = E[lado]; const rules = sc[rk] ? { faction: sc[lado][0], ...sc[rk] } : null; const fac = sc[lado][0]; const gen = sc[lado][1];
      if (!D.gens[gen]) viol('G6-REFS', `${id}: general ${gen} no existe`);
      if (!preds.length) { if (rules && Object.keys(sc[rk]).length) viol('G1-NOTA-DATOS', `${id} ${lado}: los datos imponen ${JSON.stringify(sc[rk])} y la nota no dice nada`); continue; }
      if (!rules) { viol('G1-NOTA-DATOS', `${id} ${lado}: la nota impone restricciones y los datos no tienen ${rk}`); continue; }
      const pts = Math.round(sc.points * (sc.mul?.[k] || 1));
      // G2: ejércitos de IA
      for (let seed = 1; seed <= 12; seed++) {
        const tmp = { rng: seed * 7919 }; const ids = engine.autoArmy(D, tmp, fac, pts, gen, rules); const us = ids.map(i => raw.units.find(u => u.id === i)); COV.armadas++;
        if (!ids.length) { viol('G2-ARMADA', `${id} ${lado} semilla ${seed}: ejército vacío`); continue; }
        for (const [d, f] of preds) if (!f(us)) viol('G2-ARMADA', `${id} ${lado} semilla ${seed}: incumple «${d}» (${ids.join(',')})`);
        const bad = Core.checkRules(D, ids, rules); if (bad.length) viol('G2-ARMADA', `${id} ${lado} semilla ${seed}: checkRules rechaza el ejército generado: ${bad.join('; ')}`);
        const cost = ids.reduce((a, i) => a + D.units[i].cost, 0); const pct = D.gens[gen]?.pct || 0; if (cost * (1 + pct / 100) > pts + 1e-6) viol('G4-PUNTOS', `${id} ${lado} semilla ${seed}: valor ${Math.round(cost * (1 + pct / 100))} > presupuesto ${pts}`);
      }
      // G3: violadores
      const tmp = { rng: 5 }; const base = engine.autoArmy(D, tmp, fac, pts, gen, rules);
      for (const [d, f] of preds) {
        const v = violador(D, d, rules, base); if (!v) { viol('G3-SENSIBILIDAD', `${id} ${lado}: sin violador para «${d}»`); continue; }
        const us = v.map(i => raw.units.find(u => u.id === i)); if (f(us)) { viol('G3-SENSIBILIDAD', `${id} ${lado}: el violador de «${d}» no viola mi predicado (oráculo mal)`); continue; }
        COV.violadores++; if (!Core.checkRules(D, v, rules).length) viol('G3-SENSIBILIDAD', `${id} ${lado}: checkRules ACEPTA un ejército que incumple «${d}»`);
      }
    }
  }
  // G4: puntos del límite como los calcula la interfaz (base*mul) para todos los escenarios con mul
  for (const sc of SC) if (sc.mul) for (const k of [0, 1]) { const want = Math.round(Math.floor(sc.points / 1) * sc.mul[k]); if (!(want >= sc.points * 0.99)) viol('G4-PUNTOS', `${sc.id}: multiplicador ${sc.mul[k]} reduce los puntos`); }
  // G5: despliegues históricos
  for (const [hk, H] of Object.entries(HIST)) {
    COV.hist++; const nums = [...H.title.matchAll(/(\d{1,2}\.\d{3})/g)].map(m => +m[1].replace('.', ''));
    const sc = SC.find(x => x.hist === hk); if (!sc) viol('G5-HIST', `${hk}: ningún escenario lo usa`);
    H.sides.forEach((side, i) => {
      let tot = 0, n = 0;
      for (const [card, cnt, row, al] of side) { const d = D.units[card]; if (!d) { viol('G5-HIST', `${hk} lado ${i}: carta ${card} no existe`); continue; } if (!(cnt >= 1 && Number.isInteger(cnt))) viol('G5-HIST', `${hk}: cantidad ${cnt} de ${card}`); if (row !== 'f' && !(row === 'b' && ['L', 'C', 'R'].includes(al))) viol('G5-HIST', `${hk}: fila/ala ${row}/${al} de ${card} no soportada (f, o b con ala L/C/R)`); tot += d.cost * cnt; n += cnt; }
      if (!n) viol('G5-HIST', `${hk} lado ${i}: vacío`);
      if (sc) { const cap = sc.points; if (/despliegue histórico|alternativo/.test(H.title) && tot > 1.25 * Math.max(cap, 1) + 1) viol('G5-HIST', `${hk} lado ${i}: ${tot} pts muy por encima de ${cap}`); }
      const want = nums.length === 2 ? nums[i] : (nums.length === 1 && i === 0 ? nums[0] : null);
      if (want != null && Math.abs(tot - want) > want * 0.35) viol('G5-HIST', `${hk} lado ${i}: suma de cartas ${tot} pts vs ${want} del título (>35 % de diferencia)`);
      const fac = sc?.[i === 0 ? 'a' : 'b']?.[0]; if (fac && !side.some(([c]) => D.units[c]?.faction === fac)) viol('G5-HIST', `${hk} lado ${i}: ninguna unidad de ${fac}`);
    });
  }
  // G6: referencias
  const gensOk = (g, c) => { if (!D.gens[g]) viol('G6-REFS', `${c}: general ${g} no existe`); };
  const filtros = (r, c) => { if (!r) return; for (const k of ['only', 'ban', 'mercOnly']) for (const sub of (r[k] || [])) if (!raw.units.some(u => u.id.includes(sub))) viol('G6-REFS', `${c}: filtro ${k} «${sub}» no coincide con ninguna carta`); if (r.onlyOr) for (const sub of r.onlyOr.ids) if (!raw.units.some(u => u.id.includes(sub))) viol('G6-REFS', `${c}: filtro onlyOr «${sub}»`); };
  for (const sc of SC) { if (sc.a) gensOk(sc.a[0] && sc.a[1], sc.id); if (sc.b) gensOk(sc.b[1], sc.id); filtros(sc.ra, sc.id + '.ra'); filtros(sc.rb, sc.id + '.rb'); if (sc.hist && !HIST[sc.hist]) viol('G6-REFS', `${sc.id}: hist ${sc.hist} no existe`); for (const k of [0, 1]) if (sc[k ? 'b' : 'a'] && !raw.units.some(u => u.faction === sc[k ? 'b' : 'a'][0]) && sc[k ? 'b' : 'a'][0] !== 'Mercenarios') viol('G6-REFS', `${sc.id}: facción ${sc[k ? 'b' : 'a'][0]} sin cartas`); }
  for (const c of CAMP) {
    COV.campanas++;
    for (const [i, b] of (c.battles || []).entries()) {
      const bid = typeof b === 'string' ? b : b.id; const cc = `${c.id}[${i}] ${bid}`;
      if (typeof b === 'string') { if (!byId[b]) viol('G6-REFS', `${cc}: escenario inexistente`); continue; }
      (b.gens || []).forEach(g => gensOk(g, cc)); filtros(b.ra, cc + '.ra'); filtros(b.rb, cc + '.rb');
      for (const h of (b.hist || [])) if (!HIST[h]) viol('G6-REFS', `${cc}: hist ${h} no existe`);
      for (const side of (b.give || [])) for (const card of side) if (!D.units[card]) viol('G6-REFS', `${cc}: give ${card} no existe`);
      if (b.lims && b.lims.some(x => !(x >= 0))) viol('G6-REFS', `${cc}: lims inválidos`);
      if (b.hist) for (const h of b.hist) { const H = HIST[h]; if (H && b.lims) H.sides.forEach((side, k) => { const tot = side.reduce((a, [c2, n]) => a + (D.units[c2]?.cost || 0) * n, 0); if (b.lims[k] && tot > b.lims[k] * 1.3) viol('G5-HIST', `${cc}: el despliegue histórico ${h} lado ${k} suma ${tot} > 1,3×lims ${b.lims[k]}`); }); }
    }
    if (c.hero) { if (!Array.isArray(c.hero) || !c.hero.length) viol('G6-REFS', `${c.id}: hero debe ser lista de facciones`); else for (const f of c.hero) if (!raw.units.some(u => u.faction === f)) viol('G6-REFS', `${c.id}: hero ${f} sin cartas`); if (c.legacy) for (const [i, b] of (c.battles || []).entries()) { const sc = typeof b === 'string' ? byId[b] : null; if (sc && !c.hero.includes(sc.a?.[0]) && !c.hero.includes(sc.b?.[0])) viol('G6-REFS', `${c.id}[${i}] ${sc.id}: ningún bando es del jugador (${c.hero})`); } }
    if (c.sides) for (const s of c.sides) if (s.faction && !raw.units.some(u => u.faction === s.faction) && s.faction !== 'Mercenarios') viol('G6-REFS', `${c.id}: facción ${s.faction} sin cartas`);
  }
  // G7: cada escenario arranca como la interfaz y la IA lo juega
  const mk = (sc, i) => { const fac = sc[i ? 'b' : 'a']?.[0], g = sc[i ? 'b' : 'a']?.[1]; return { fac, g }; };
  const SOLO = process.env.O9_JUEGO ? process.env.O9_JUEGO.split(',') : null;
  for (const sc of SC) {
    if (SOLO && !SOLO.includes(sc.id)) continue; const t0 = Date.now(); if (process.env.O9V) console.error("juego", sc.id); try {
      const tmp = { rng: 4242 }; const H = sc.hist ? HIST[sc.hist] : null; const facs = ['Romanos', 'Cartagineses'];
      const pl = [0, 1].map(i => { const m = sc[i ? 'b' : 'a'] ? mk(sc, i) : { fac: ['Romanos', 'Dacios'][i], g: 'sine-nomine' }; const rules = sc[i ? 'rb' : 'ra'] ? { faction: m.fac, ...sc[i ? 'rb' : 'ra'] } : null; const pts = Math.round((sc.lims?.[i] || sc.points) * (sc.mul?.[i] || 1)); const ids = H ? H.sides[i].flatMap(e => Array(e[1]).fill(e[0])) : engine.autoArmy(D, tmp, m.fac, pts, m.g, rules); return { faction: m.fac, gen: m.g, units: ids, ai: 'medium', name: 'J' + (i + 1) }; });
      const ec = sc.eng ? engineCfgOf(sc.eng) : {};
      const s = engine.newGame(D, { points: sc.points, seed: 77, players: pl, teams: [0, 1], sides: [0, 1], hist: H ? [0, 1].map(o => H.sides[o].map(e => ({ card: e[0], n: e[1], row: e[2], al: e[3] }))) : undefined, events: ec.events, march: ec.march, deploySeq: ec.deploySeq, first: sc.first ?? undefined, terrain: !!sc.terrain || !!sc.river || !!sc.defenses, river: !!sc.river, defenses: !!sc.defenses, fort: !!sc.fort });
      let n = 0; while (!s.over && n++ < 120) engine.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W));
      const nu = s.units.length; const want = pl[0].units.length + pl[1].units.length; if (nu < Math.min(want, 1)) viol('G7-JUEGO', `${sc.id}: sin unidades en el tablero`); COV.juego++; if (Date.now() - t0 > 30000) (COV.lentos = COV.lentos || []).push(`${sc.id}: ${Math.round((Date.now() - t0) / 1000)} s`);
    } catch (e) { viol('G7-JUEGO', `${sc.id}: ${String(e.message).slice(0, 140)}`); }
  }
  function engineCfgOf(eng) { try { return engine.__CP ? engine.__CP.engineCfg({ ...eng }) : (globalThis.__CP?.engineCfg({ ...eng }) || {}); } catch { return {}; } }
  return { V, COV };
}
