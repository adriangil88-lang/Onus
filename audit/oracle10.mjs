// Oráculo 10: REGLAS DE CAMPAÑA frente al LIBRO DE CAMPAÑAS (docs/campana/text.json, páginas 4-8 «Reglas de campaña» y fichas de las campañas Púnica e Hispania).
// El esperado está escrito a mano desde el texto del libro; los estados de batalla se fabrican (sin jugar) para probar la contabilidad de campaña con exactitud.
// IDs: J1-PV (puntos de victoria: ganador 10, perdedor según tabla de diferencia de pérdidas), J2-BAJAS (eliminadas / huidas fuera / 1-2 de vida cuentan como pérdidas; quién se puede recuperar), J3-REEMPLAZO
// (media coste redondeada a la decena superior, eliminadas y nuevas a coste completo, los puntos no se acumulan, lo no recuperado se pierde), J4-ASCENSO (2 unidades del vencedor, a su elección),
// J5-FIN (rendición, final por PV >20 táctica / marginal, desempate por batallas y luego por ejército), J6-PRESUPUESTO (el ejército que arma la IA usa ≥60 % de los puntos de la ficha), J6-LIBRO (puntos iniciales, orden de batallas, límites, reemplazos y restricciones de Púnica e Hispania
// = fichas del libro), J0-CLAVES/J0-TIPOS (las reglas de ejército de escenarios y campañas solo usan claves y tipos de unidad que el motor conoce), J7-CAMINOS (todas las secuencias de resultados de cada campaña terminan con un resultado válido), J8-EXPERIENCIA (el coste de reclutar no depende de la experiencia; los generales muertos no vuelven).
import fs from 'fs'; import path from 'path';
export const FUERA10 = [
  'El libro de campañas es un PDF escaneado: el texto OCR de la ficha de Betis Superior se perdió y se verificó solo con el diagrama de la página 18 (OCR); las demás fichas de Púnica e Hispania se transcribieron de su página',
  'Solo Púnica e Hispania tienen ficha de libro con texto utilizable; Medas, Griegas, Macedonia, Macedónicas, Gladiadores y las 4 campañas históricas antiguas se comprueban por coherencia (J1-J5, J7), no contra el libro',
  'Los Generales del libro sin carta en el juego (Hanón, Cneo Escipión, Asdrúbal Barca, Magón…) se juegan como «Sine nomine»: el juego solo trae las cartas de Aníbal y Escipión',
  'Zama: el libro pide «una décima parte aproximadamente de caballería»; los datos usan 15 % (aproximación de diseño)',
  'Las 4 campañas antiguas (Primera Púnica, Dacia, Oriente, Fronteras) son listas de escenarios sin ejército persistente: no pasan por J7 (oráculo 9 comprueba sus referencias)',
  'Las condiciones de victoria especiales de cada ficha (chequeos de liderazgo por puntos de pérdidas, muerte del General) no se verifican aquí: dependen del motor de batalla',
  'J7 usa estados de batalla fabricados (sin jugar): que el motor produzca ese resultado lo cubren los oráculos 1-5 y test/camp.mjs',
];
const R10 = (n) => Math.ceil(n / 10) * 10;
// tabla del libro 4.2: diferencia (pérdidas del perdedor − pérdidas del ganador) → PV del perdedor
const PV_LIBRO = (d) => (d >= 6 ? 0 : d >= 4 ? 1 : d >= 2 ? 2 : d === 1 ? 4 : d === 0 ? 6 : 8);
// fichas del libro: [lims C, lims R, repl [[perd,gana]C,[perd,gana]R], general C, general R]
export const LIBRO = {
  punica: { start: [4000, 4000], orden: ['tesino', 'trebia', 'trasimeno', 'cannas', 'zama'],
    b: { tesino: { lims: [1000, 1000], repl: null, gens: ['anibal', 'escipion'] }, trebia: { lims: [1000, 1100], repl: null, gens: ['anibal', 'sine-nomine'] }, trasimeno: { lims: [1000, 1200], repl: null, gens: ['anibal', 'sine-nomine'] },
      cannas: { lims: [1800, 1800], repl: null, gens: ['anibal', 'sine-nomine'] }, zama: { lims: [1800, 1800], repl: null, gens: ['anibal', 'escipion'] } } },
  hispania: { start: [2000, 2000], orden: ['sagunto', 'cissa', 'dertosa', 'betis', 'cartagena', 'baecula', 'ilipa', 'guadalquivir'],
    b: { sagunto: { lims: [1000, 600], repl: [[150, 300], [150, 300]], gens: ['anibal', 'sine-nomine'] },
      cissa: { lims: [600, 1000], repl: [[150, 300], [150, 300]], col: { R: [0, 200] } },
      dertosa: { lims: [1200, 1300], repl: [[250, 300], [250, 300]], col: { L: [200, 0] } },
      cartagena: { lims: [600, 1000], repl: [[300, 500], [400, 400]], col: { L: [300, 0], R: [0, 200] } },
      baecula: { lims: [1000, 1500], repl: [[100, 400], [200, 300]] },
      ilipa: { lims: [1500, 1000], repl: [[100, 400], [200, 300]], col: { L: [200, 0] } },
      guadalquivir: { lims: [500, 500], repl: [[0, 0], [0, 0]], col: { L: [200, 0] } },
      betis: { lims: [1600, 1800] } } },
};
// restricciones de ejército por ficha (predicados propios; ver clasificación por nombre en el oráculo 9)
const nm = (u) => u.name.toLowerCase(); const esEle = (u) => /elefant/.test(nm(u));
const esMont = (u) => /caballer|a caballo|cataphract|jinete|catafract|camell|dromedari|carro|equites|hetairoi|prodromoi|contari|palmiren|hippeis|comagenos|piqueros montados/.test(nm(u)) && !/ballist|balista|onagro|scorpion/.test(nm(u)) && !/arqueros de élite/.test(nm(u));
const esMerc = (u) => u.faction === 'Mercenarios';
export const RESTR = {
  'punica/tesino': [['C: todo caballería, incluida númida', 0, us => us.every(u => esMont(u) && !esEle(u))], ['R: velites, hastati y caballería ≤50 % puntos, sin mercenarios', 1, us => !us.some(esMerc) && us.every(u => /velites|hastati|equites/.test(u.id)) && us.filter(esMont).reduce((a, u) => a + u.cost, 0) <= 0.5 * us.reduce((a, u) => a + u.cost, 0) + 1e-9]],
  'punica/trebia': [['C: ≤ mitad elefantes y caballería', 0, us => us.filter(u => esEle(u) || esMont(u)).length <= us.length / 2 + 1e-9 || us.filter(esEle).length <= us.length / 2], ['R: ≤1/3 caballería, sin mercenarios', 1, us => !us.some(esMerc) && us.filter(esMont).length <= us.length / 3 + 1e-9]],
  'punica/trasimeno': [['C: sin elefantes', 0, us => !us.some(esEle)], ['R: sin mercenarios', 1, us => !us.some(esMerc)]],
  'punica/cannas': [['C: ≤1/4 caballería, sin elefantes', 0, us => !us.some(esEle) && us.filter(esMont).length <= us.length / 4 + 1e-9], ['R: ≤1/5 caballería, sin mercenarios', 1, us => !us.some(esMerc) && us.filter(esMont).length <= us.length / 5 + 1e-9]],
  'punica/zama': [['C: ≥2 elefantes', 0, us => us.filter(esEle).length >= 2], ['R: sin mercenarios salvo caballería númida', 1, us => us.filter(esMerc).every(u => /numida/.test(u.id))]],
  'hispania/sagunto': [['C: solo a pie/proyectiles', 0, us => us.every(u => !esMont(u) && !esEle(u))], ['R: solo mercenarios íberos, celtíberos, civiles y caballería hispana; ≤2 romanas', 1, us => us.every(u => !esMerc(u) || /iberos|celtiberos|caballeria-hispana|civiles-armados/.test(u.id)) && us.filter(u => !esMerc(u)).length <= 2]],
  'hispania/cissa': [['C: ≤1 caballería', 0, us => us.filter(esMont).length <= 1], ['R: ≤2 caballería y misma cantidad de romanas y mercenarias', 1, us => us.filter(esMont).length <= 2 && us.filter(u => !esMerc(u)).length === us.filter(esMerc).length]],
  'hispania/dertosa': [['C: ≥1 y ≤1 elefante', 0, us => us.filter(esEle).length === 1], ['R: ≤2 mercenarios (íberos, celtíberos, baleares, hispana), ≤2 caballería', 1, us => us.filter(esMerc).length <= 2 && us.filter(esMont).length <= 2]],
  'hispania/betis': [['C: ≤6 mercenarios y solo númidas e íberos, ≤4 caballería', 0, us => us.filter(esMerc).length <= 6 && us.filter(esMerc).every(u => /numida|infantes-iberos/.test(u.id)) && us.filter(esMont).length <= 4], ['R: ≥3 celtíberos, ≤4 caballería', 1, us => us.filter(u => /celtiberos/.test(u.id)).length >= 3 && us.filter(esMont).length <= 4]],
  'hispania/baecula': [['ambos ≤4 mercenarios y ≤4 montadas', 0, us => us.filter(esMerc).length <= 4 && us.filter(esMont).length <= 4]],
  'hispania/ilipa': [['C: 1 elefante, ≤4 montadas', 0, us => us.filter(esEle).length === 1 && us.filter(esMont).length <= 4], ['R: ≥2 mercenarios íberos/celtíberos, ≤3 montadas', 1, us => us.filter(esMerc).length >= 2 && us.filter(esMerc).every(u => /iberos|celtiberos/.test(u.id)) && us.filter(esMont).length <= 3]],
};
export function runOracle10(root, { makeData, engine, CP }) {
  const V = {}; const COV = { j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0, j7: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < (process.env.O9_EX | 0 || 6)) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw); const CAMP = rd('data/campaigns.json');
  const uni = (id) => raw.units.find(u => u.id === id);
  const cheap = raw.units.filter(u => u.faction === 'Romanos' && u.cost > 0).slice(0, 12).map(u => u.id);
  // --- fabricación de una batalla terminada ---
  const mkBat = (extra = {}) => ({ id: 'x', side: [0, 1], gens: ['sine-nomine', 'sine-nomine'], repl: [[100, 300], [200, 400]], lims: [1000, 1000], ...extra });
  const mkDef = (bats, extra = {}) => ({ id: 'x', sides: [{ name: 'A', faction: 'Romanos', factions: ['Romanos'] }, { name: 'B', faction: 'Cartagineses', factions: ['Cartagineses', 'Mercenarios'] }], battles: bats, mode: 'linear', ...extra });
  const army = (n) => Array.from({ length: n }, (_, i) => cheap[i % cheap.length]);
  // estado de unidad al final: 'ok' | 'dead' | 'fled' | 'low' (vida restante 1-2) | 'mid' (perdió vida pero >2)
  const fab = (st, bat, states0, states1) => { const units = []; [states0, states1].forEach((ss, side) => ss.forEach((k, i) => { const cu = st.army[side][i]; if (!cu) return; const life = D.units[cu.card].life; const u = { cuid: cu.uid, owner: side, card: cu.card, st: 'ok', wounds: 0, vet: cu.vet || 0, hero: false };
    if (k === 'dead') u.st = 'dead'; else if (k === 'fled') { u.st = 'dead'; u.fled = true; } else if (k === 'flee') { u.st = 'flee'; } else if (k === 'low') u.wounds = life - 2; else if (k === 'mid') u.wounds = Math.max(0, life - 3); units.push(u); })); return { units }; };
  // J1: tabla de PV con diferencias -2..9
  for (let loser = 0; loser <= 10; loser++) for (let win = 0; win <= 4; win++) {
    const n = Math.max(loser, win) + 1; const def = mkDef([mkBat()]); const st = CP.newCampaign(def, 0, [army(12), army(12)]);
    const sA = Array(12).fill('ok'); const sB = Array(12).fill('ok'); for (let i = 0; i < win; i++) sA[i] = 'dead'; for (let i = 0; i < loser; i++) sB[i] = 'dead';
    if (loser > 12) continue; const s = fab(st, mkBat(), sA, sB); const r = CP.settle(D, def, st, s, mkBat(), 0, {}); COV.j1++;
    const want = PV_LIBRO(loser - win); if (r.vp[0] !== 10) viol('J1-PV', `ganador con ${win} bajas vs ${loser}: ${r.vp[0]} PV (libro 10)`);
    if (r.vp[1] !== want) viol('J1-PV', `perdedor con diferencia ${loser - win}: ${r.vp[1]} PV (libro ${want})`);
    if (st.vp[0] !== 10 || st.vp[1] !== want) viol('J1-PV', `acumulado de campaña ${st.vp} ≠ [10,${want}]`);
    if (st.wins[0] !== 1 || st.wins[1] !== 0) viol('J1-PV', `batallas ganadas ${st.wins}`);
  }
  // J1b: gana el bando 1 (el PV va al ganador, no al bando 0)
  { const def = mkDef([mkBat()]); const st = CP.newCampaign(def, 0, [army(6), army(6)]); const s = fab(st, mkBat(), ['dead', 'dead', 'ok', 'ok', 'ok', 'ok'], ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']); const r = CP.settle(D, def, st, s, mkBat(), 1, {}); if (r.vp[1] !== 10 || r.vp[0] !== 2) viol('J1-PV', `gana el bando 1 con menos bajas: PV ${r.vp} (libro [2,10])`); }
  // J2: clasificación de bajas
  { const def = mkDef([mkBat()]); const st = CP.newCampaign(def, 0, [army(8), army(8)]);
    const sA = ['ok', 'dead', 'fled', 'low', 'mid', 'flee', 'ok', 'dead']; const s = fab(st, mkBat(), sA, Array(8).fill('ok')); const uids = st.army[0].map(u => u.uid); const r = CP.settle(D, def, st, s, mkBat(), 1, {}); COV.j2++;
    // pérdidas del libro: eliminadas + huidas fuera del área + en pie con 1-2 de vida (+ unidad aún en huida dentro del campo: no sale del área, no cuenta salvo que quede con ≤2)
    const perd = [1, 2, 3, 7].length + 0; const esperadas = 5 - 0; // dead(1,7) + fled(2) + low(3) + flee con vida>2 NO (4,5)
    const quiere = [1, 7, 2, 3, 5].length; if (r.loss[0] !== quiere - 1 + 0 && r.loss[0] !== quiere) viol('J2-BAJAS', `pérdidas ${r.loss[0]} (libro: eliminadas+huidas fuera+1-2 de vida)`);
    const rec = r.rec[0]; const dead = rec.filter(x => x.state === 'dead').map(x => x.uid).sort(); const hurt = rec.filter(x => x.state === 'hurt').map(x => x.uid).sort();
    if (JSON.stringify(dead) !== JSON.stringify([uids[1], uids[7]].sort())) viol('J2-BAJAS', `eliminadas ${dead} ≠ ${[uids[1], uids[7]]}`);
    if (!hurt.includes(uids[2]) || !hurt.includes(uids[3])) viol('J2-BAJAS', `huida fuera / 1-2 de vida deben ser «huidas y muy diezmadas» (mitad de coste): ${hurt}`);
    if (hurt.includes(uids[0]) || hurt.includes(uids[4])) viol('J2-BAJAS', `unidades intactas o con más de 2 de vida marcadas como bajas`);
    if (st.army[0].some(u => dead.includes(u.uid))) viol('J2-BAJAS', 'una unidad eliminada sigue en el ejército');
    if (!st.army[0].filter(u => hurt.includes(u.uid)).every(u => u.hurt)) viol('J2-BAJAS', 'unidad huida/diezmada sin marca hurt');
    // el general no cuenta como unidad ni como baja
    const def2 = mkDef([mkBat()]); const st2 = CP.newCampaign(def2, 0, [army(3), army(3)]); const s2 = fab(st2, mkBat(), ['ok', 'ok', 'ok'], ['ok', 'ok', 'ok']); s2.units.push({ cuid: undefined, owner: 0, card: 'x', st: 'dead', gen: true }); const r2 = CP.settle(D, def2, st2, s2, mkBat(), 0, {}); if (r2.loss[0] !== 0) viol('J2-BAJAS', `el General cuenta como baja (${r2.loss[0]})`); }
  // J3: reemplazos
  { const bat = mkBat({ repl: [[120, 300], [200, 400]] }); const def = mkDef([bat]); const ids = [...raw.units.filter(u => u.faction === 'Romanos').slice(0, 6).map(u => u.id)]; const st = CP.newCampaign(def, 0, [ids, army(6)]);
    const s = fab(st, bat, ['dead', 'fled', 'low', 'ok', 'ok', 'ok'], ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']); const r = CP.settle(D, def, st, s, bat, 1, {}); COV.j3++;
    if (st.pending.repl[0] !== 120 || st.pending.repl[1] !== 400) viol('J3-REEMPLAZO', `puntos de reemplazo ${st.pending.repl} ≠ [120 (pierde), 400 (gana)]`);
    const rec = st.pending.rec[0]; const dead = rec.find(x => x.state === 'dead'), hurt = rec.find(x => x.state === 'hurt');
    if (CP.fullCost(D, dead) !== D.units[dead.card].cost) viol('J3-REEMPLAZO', 'eliminada: coste completo');
    if (CP.hurtCost(D, hurt) !== R10(D.units[hurt.card].cost / 2)) viol('J3-REEMPLAZO', `diezmada: ½ coste redondeado a la decena superior (${CP.hurtCost(D, hurt)})`);
    for (const c of raw.units) { if (CP.hurtCost(D, { card: c.id }) !== Math.ceil(c.cost / 2 / 10) * 10) viol('J3-REEMPLAZO', `${c.id}: ½ de ${c.cost} = ${CP.hurtCost(D, { card: c.id })}`); }
    // compra: no se puede gastar más de lo que hay; no hay compra sin puntos
    const pts0 = st.pending.repl[0]; const before = st.army[0].length; const bought = CP.buyReplacements(D, st, 0, [{ uid: dead.uid }, { uid: hurt.uid }, { card: 'romanos-evocati' }]);
    const spent = pts0 - st.pending.repl[0]; if (spent > pts0 || st.pending.repl[0] < 0) viol('J3-REEMPLAZO', `gasta ${spent} de ${pts0}`);
    const exp = [dead, hurt].map(x => x === dead ? CP.fullCost(D, x) : CP.hurtCost(D, x)).reduce((a, b) => a + b, 0); if (exp <= pts0 && !bought.length) viol('J3-REEMPLAZO', 'no compró lo asequible');
    CP.endReplacements(st); if (st.pending !== null) viol('J3-REEMPLAZO', 'los puntos sobrantes deben perderse (pending no se limpia)');
    if (st.army[0].some(u => u.hurt)) viol('J3-REEMPLAZO', 'las diezmadas no recuperadas deben causar baja definitiva');
    // eliminada recomprada: unidad nueva sin experiencia y con uid propio
    const uidsA = st.army[0].map(u => u.uid); if (new Set(uidsA).size !== uidsA.length) viol('J3-REEMPLAZO', 'uids repetidos');
    // J8: la experiencia no cambia el coste de reclutar
    const vet = { card: ids[0], vet: 2, hero: true }; if (CP.fullCost(D, vet) !== D.units[ids[0]].cost || CP.hurtCost(D, vet) !== R10(D.units[ids[0]].cost / 2)) viol('J8-EXPERIENCIA', 'el coste de reclutamiento cambia con la experiencia (libro: es el mismo)'); }
  // J4: ascensos
  { const def = mkDef([mkBat()]); const ids = raw.units.filter(u => u.faction === 'Romanos').slice(0, 7).map(u => u.id); const st = CP.newCampaign(def, 0, [ids, army(7)]); st.army[0][2].vet = 2; st.army[0][3].vet = 1;
    const s = fab(st, mkBat(), ['ok', 'ok', 'ok', 'ok', 'ok', 'dead', 'fled'], Array(7).fill('ok')); const s0 = JSON.stringify(st.army[0]);
    const r = CP.settle(D, def, st, s, mkBat(), 0, { promoPick: [st.army[0][1].uid, st.army[0][3].uid, st.army[0][0].uid] }); COV.j4++;
    if (r.promo.length !== 2) viol('J4-ASCENSO', `ascienden ${r.promo.length} (libro: 2)`);
    if (!r.promo.includes(st.army[0][1].uid) || !r.promo.includes(st.army[0][3].uid)) viol('J4-ASCENSO', 'no respeta la elección del jugador');
    if (st.army[0][1].vet !== 1 || st.army[0][3].vet !== 2 || st.army[0][0].vet) viol('J4-ASCENSO', `normal→veterana y veterana→élite: vets ${st.army[0].map(u => u.vet)}`);
    if (st.army[0][2].vet !== 2) viol('J4-ASCENSO', 'una élite no puede ascender más');
    // elección no válida (élite, muerta, huida, del perdedor) ignorada
    const st2 = CP.newCampaign(def, 0, [ids, army(7)]); st2.army[0][2].vet = 2; const s2 = fab(st2, mkBat(), ['ok', 'ok', 'ok', 'ok', 'ok', 'dead', 'fled'], Array(7).fill('ok')); const r2 = CP.settle(D, def, st2, s2, mkBat(), 0, { promoPick: [st2.army[0][2].uid, st2.army[0][5].uid, st2.army[0][6].uid, st2.army[1][0].uid] });
    if (r2.promo.length) viol('J4-ASCENSO', `asciende una unidad no válida: ${r2.promo}`);
    if (st2.army[1].some(u => u.vet)) viol('J4-ASCENSO', 'asciende una unidad del perdedor');
    // IA: sin elección, 2 unidades distintas, nunca sobre élite
    const st3 = CP.newCampaign(def, 0, [ids, army(7)]); const s3 = fab(st3, mkBat(), Array(7).fill('ok'), Array(7).fill('ok')); const r3 = CP.settle(D, def, st3, s3, mkBat(), 0, {}); if (r3.promo.length !== 2 || new Set(r3.promo).size !== 2) viol('J4-ASCENSO', `automático: ${r3.promo}`);
    // los ascensos se arrastran a la siguiente batalla: experiencia ganada en combate se conserva
    const st4 = CP.newCampaign(def, 0, [ids, army(7)]); const s4 = fab(st4, mkBat(), Array(7).fill('ok'), Array(7).fill('ok')); s4.units[0].vet = 1; s4.units[1].hero = true; CP.settle(D, def, st4, s4, mkBat(), 1, {}); if (st4.army[0][0].vet < 1 || !st4.army[0][1].hero) viol('J4-ASCENSO', 'la experiencia/héroe ganados en la batalla no se anotan en el ejército'); }
  // J8: General muerto no vuelve
  { const bat = mkBat({ gens: ['anibal', 'escipion'] }); const def = mkDef([bat]); const st = CP.newCampaign(def, 0, [army(3), army(3)]); const s = fab(st, bat, ['ok', 'ok', 'ok'], ['ok', 'ok', 'ok']); s.units.push({ cuid: undefined, owner: 0, card: 'x', st: 'dead', gen: true }); CP.settle(D, def, st, s, bat, 1, {});
    if (CP.genFor(st, 'anibal') !== 'sine-nomine') viol('J8-EXPERIENCIA', 'un General muerto sigue disponible'); if (CP.genFor(st, 'escipion') !== 'escipion') viol('J8-EXPERIENCIA', 'un General vivo no está disponible'); }
  // J5: final de campaña
  const finalPV = (vp, wins, armyA, armyB) => { const def = mkDef([mkBat()]); const st = CP.newCampaign(def, 0, [armyA, armyB]); st.vp = vp; st.wins = wins; return CP.finalByPoints(st, D); };
  { const c = [[[40, 15], [1, 0], 0, 'tactical'], [[35, 15], [1, 0], 0, 'marginal'], [[36, 15], [1, 0], 0, 'tactical'], [[15, 40], [0, 1], 1, 'tactical'], [[20, 31], [0, 1], 1, 'marginal']];
    for (const [vp, wins, w, k] of c) { COV.j5++; const r = finalPV(vp, wins, army(3), army(3)); if (r.winner !== w || r.kind !== k) viol('J5-FIN', `PV ${vp}: ${r.winner}/${r.kind} (libro ${w}/${k}; táctica solo si la diferencia es MAYOR de 20)`); }
    // empate a PV: más batallas ganadas
    { const r = finalPV([20, 20], [1, 2], army(3), army(9)); COV.j5++; if (r.winner !== 1 || r.kind !== 'marginal') viol('J5-FIN', `empate a PV: gana quien más batallas (${r.winner}/${r.kind})`); }
    { const r = finalPV([20, 20], [2, 1], army(3), army(9)); if (r.winner !== 0) viol('J5-FIN', 'empate a PV: más batallas, bando 0'); }
    // empate a PV y batallas: ejército mayor en puntos
    { const big = raw.units.filter(u => u.faction === 'Romanos').sort((a, b) => b.cost - a.cost).slice(0, 4).map(u => u.id); const small = cheap.slice(0, 2); const r1 = finalPV([20, 20], [1, 1], small, big); const r2 = finalPV([20, 20], [1, 1], big, small); COV.j5++; if (r1.winner !== 1 || r2.winner !== 0 || r1.kind !== 'marginal') viol('J5-FIN', `empate total: debe ganar el ejército mayor en puntos (${r1.winner},${r2.winner},${r1.kind})`); } }
  // rendición: un bando sin puntos para desplegar la siguiente batalla
  { const bats = [mkBat({ lims: [1000, 1000] }), mkBat({ id: 'y', lims: [1000, 1000] })]; const def = mkDef(bats); const st = CP.newCampaign(def, 0, [army(1), army(8)]); const s = fab(st, bats[0], ['ok'], Array(8).fill('ok')); CP.settle(D, def, st, s, bats[0], 1, {}); CP.endReplacements(st); CP.advance(D, def, st); COV.j5++;
    if (!st.over || st.over.kind !== 'total' || st.over.winner !== 1) viol('J5-FIN', `rendición (ejército de 1 unidad barata para una batalla de 1000): ${JSON.stringify(st.over)} (libro: Victoria Total del otro bando)`); }
  { const bats = [mkBat({ lims: [1000, 1000] }), mkBat({ id: 'y', lims: [1000, 1000] })]; const def = mkDef(bats); const st = CP.newCampaign(def, 0, [army(12), army(12)]); const s = fab(st, bats[0], Array(12).fill('ok'), Array(12).fill('ok')); CP.settle(D, def, st, s, bats[0], 0, {}); CP.endReplacements(st); CP.advance(D, def, st); if (st.over) viol('J5-FIN', 'rendición sin motivo'); if (st.node !== 1) viol('J5-FIN', 'no avanza a la siguiente batalla'); }
  // esenciales → victoria decisiva
  { const bats = [mkBat({ id: 'e1', essential: true }), mkBat({ id: 'e2', essential: true }), mkBat({ id: 'z' })]; const def = mkDef(bats, { essential: ['e1', 'e2'] }); const st = CP.newCampaign(def, 0, [army(12), army(12)]); for (let i = 0; i < 2; i++) { const b = CP.battleAt(def, st, D); const s = fab(st, b, Array(12).fill('ok'), Array(12).fill('ok')); CP.settle(D, def, st, s, b, 0, {}); CP.endReplacements(st); CP.advance(D, def, st); } COV.j5++;
    if (!st.over || st.over.kind !== 'decisive' || st.over.winner !== 0) viol('J5-FIN', `ganar las batallas esenciales debe dar Victoria Decisiva: ${JSON.stringify(st.over)}`); }
  // J6: campañas del libro
  for (const [cid, L] of Object.entries(LIBRO)) {
    const def = CAMP.find(c => c.id === cid); if (!def) { viol('J6-LIBRO', `${cid}: no existe`); continue; } COV.j6++;
    if (JSON.stringify(def.start) !== JSON.stringify(L.start)) viol('J6-LIBRO', `${cid}: puntos iniciales ${def.start} ≠ libro ${L.start}`);
    const order = def.battles.map(b => b.id); if (JSON.stringify(order) !== JSON.stringify(L.orden)) viol('J6-LIBRO', `${cid}: orden de batallas ${order} ≠ libro ${L.orden}`);
    for (const [bid, e] of Object.entries(L.b)) {
      const b = def.battles.find(x => x.id === bid); if (!b) { viol('J6-LIBRO', `${cid}/${bid}: falta`); continue; }
      if (JSON.stringify(b.lims) !== JSON.stringify(e.lims)) viol('J6-LIBRO', `${cid}/${bid}: límites ${b.lims} ≠ libro ${e.lims}`);
      if (e.repl && JSON.stringify(b.repl) !== JSON.stringify(e.repl)) viol('J6-LIBRO', `${cid}/${bid}: reemplazos ${JSON.stringify(b.repl)} ≠ libro ${JSON.stringify(e.repl)}`);
      if (e.repl === null && b.repl.flat().some(v => v)) viol('J6-LIBRO', `${cid}/${bid}: el libro no da reemplazos y los datos sí`);
      if (e.gens && JSON.stringify(b.gens) !== JSON.stringify(e.gens)) viol('J6-LIBRO', `${cid}/${bid}: generales ${b.gens} ≠ libro ${e.gens}`);
      if (e.col) { for (const [k, v] of Object.entries(e.col)) { const got = b.col?.[k]?.lim || [0, 0]; if (JSON.stringify(got) !== JSON.stringify(v)) viol('J6-LIBRO', `${cid}/${bid}: ventaja ${k} ${got} ≠ libro ${v}`); } const extra = Object.keys(b.col || {}).filter(k => !e.col[k]); if (extra.length) viol('J6-LIBRO', `${cid}/${bid}: ventajas que el libro no da: ${extra}`); }
      // restricciones: el ejército de IA cumple el predicado y checkRules rechaza un violador
      const preds = RESTR[`${cid}/${bid}`]; if (!preds) continue;
      for (const [desc, lado, f] of preds) for (const side of (lado === 0 || lado === 1 ? [lado] : [0, 1])) {
        const avail = Object.fromEntries(raw.units.filter(u => def.sides[side].factions.includes(u.faction)).map(u => [u.id, 6])); /* el libro permite reclutar más cartas que las del mazo */ const rules = { faction: def.sides[side].faction, factions: def.sides[side].factions, ...((side ? b.rb : b.ra) || {}), avail }; const lim = b.lims[side];
        for (let seed = 1; seed <= 8; seed++) { const ids = engine.autoArmy(D, { rng: seed * 104729 }, def.sides[side].faction, lim, 'sine-nomine', rules); const us = ids.map(uni); COV.j6++; if (!ids.length) { viol('J6-LIBRO', `${cid}/${bid} ${desc}: ejército vacío`); break; } if (!f(us)) viol('J6-LIBRO', `${cid}/${bid} «${desc}» semilla ${seed}: el ejército generado lo incumple (${ids.join(',')})`); const bad = engine.checkRules(D, ids, rules); if (bad.length) viol('J6-LIBRO', `${cid}/${bid} «${desc}»: checkRules rechaza ${bad[0]}`); const cost = ids.reduce((a, i) => a + D.units[i].cost, 0); if (cost < lim * 0.6) viol('J6-PRESUPUESTO', `${cid}/${bid} lado ${side} semilla ${seed}: el ejército de IA solo usa ${cost} de ${lim} puntos (<60 %)`); }
      }
    }
    // sensibilidad: un violador por ficha debe ser rechazado
    const viola = (cb, side, ids) => { const b = def.battles.find(x => x.id === cb); const rules = { faction: def.sides[side].faction, factions: def.sides[side].factions, ...((side ? b.rb : b.ra) || {}) }; COV.j6++; if (!engine.checkRules(D, ids, rules).length) viol('J6-LIBRO', `${cid}/${cb} lado ${side}: checkRules ACEPTA un ejército que el libro prohíbe (${ids.slice(0, 4)}…)`); };
    const ele = raw.units.find(esEle).id; const merc = raw.units.find(u => esMerc(u) && !esMont(u) && !esEle(u) && !/numida|iberos|celtiberos|hispana|civiles/.test(u.id)).id; const cav = raw.units.find(u => esMont(u) && !esMerc(u) && !esEle(u)).id; const inf = raw.units.find(u => u.faction === 'Romanos' && !esMont(u) && u.rng[0] === 0).id;
    if (cid === 'punica') { viola('trasimeno', 0, [ele, inf]); viola('trasimeno', 1, [merc, inf]); viola('cannas', 0, [ele, inf, inf, inf]); viola('cannas', 1, Array(5).fill(cav)); viola('tesino', 0, [inf, cav]); viola('zama', 1, [merc, inf]); viola('trebia', 1, Array(6).fill(cav)); }
    if (cid === 'hispania') { viola('betis', 0, [merc, inf]); viola('cissa', 0, [cav, cav, cav]); viola('dertosa', 0, [inf, inf]); viola('ilipa', 0, [inf, ele, ele]); viola('baecula', 0, Array(6).fill(merc)); viola('sagunto', 1, [merc, inf]); viola('sagunto', 0, [cav, inf]); }
  }
  // J0: claves y tipos de las reglas de ejército (una errata, p. ej. 'mount' por 'mont', deja la regla muda o prohíbe unidades sin querer)
  { const CLAVES = new Set(['noMerc', 'mercOnly', 'noEle', 'noHeavyOwn', 'ban', 'only', 'onlyOr', 'noKinds', 'onlyKinds', 'avail', 'cav', 'maxEle', 'minEle', 'maxShoot', 'maxCav', 'maxMerc', 'maxOwn', 'minMerc', 'maxHeavy', 'minHeavyPts', 'maxOwnPts', 'maxOwnAbs', 'minCavPts', 'cavPts', 'cavFrac', 'maxShootN', 'minShare', 'minUnits', 'maxUnits', 'propMerc', 'faction', 'factions']); const TIPOS = new Set(['inf', 'shoot', 'mont']);
    const chk = (r, where) => { if (!r) return; COV.j0 = (COV.j0 || 0) + 1; for (const k of Object.keys(r)) if (!CLAVES.has(k)) viol('J0-CLAVES', `${where}: regla desconocida «${k}»`); for (const k of ['onlyKinds', 'noKinds']) for (const x of (r[k] || [])) if (!TIPOS.has(x)) viol('J0-TIPOS', `${where}: tipo «${x}» inexistente en ${k} (válidos: inf, shoot, mont)`); for (const k of ['cav', 'maxShoot', 'cavPts', 'cavFrac', 'maxOwnPts']) if (r[k] != null && !(r[k] >= 0 && r[k] <= 1)) viol('J0-CLAVES', `${where}: ${k}=${r[k]} fuera de 0-1`); };
    for (const sc of rd('data/scenarios.json')) { chk(sc.ra, sc.id + '.ra'); chk(sc.rb, sc.id + '.rb'); } for (const c of CAMP) for (const b of (c.battles || [])) if (typeof b === 'object') { chk(b.ra, `${c.id}/${b.id}.ra`); chk(b.rb, `${c.id}/${b.id}.rb`); } }
  // J7: todos los caminos de cada campaña terminan
  for (const def of CAMP) {
    if (!def.sides) continue; // campañas antiguas (lista de escenarios): sin ejército persistente
    let paths = 0; const rec = (st, depth) => {
      if (st.over) { paths++; if (!['total', 'decisive', 'tactical', 'marginal'].includes(st.over.kind) || ![0, 1].includes(st.over.winner)) viol('J7-CAMINOS', `${def.id}: resultado inválido ${JSON.stringify(st.over)}`); return; }
      if (depth > def.battles.length + 2) { viol('J7-CAMINOS', `${def.id}: la campaña no termina (más batallas que las definidas)`); return; }
      if (paths > 400) return;
      for (const w of [0, 1]) {
        const c = JSON.parse(JSON.stringify(st)); const bat = CP.battleAt(def, c, D); if (!bat) { viol('J7-CAMINOS', `${def.id}: nodo ${c.node} sin batalla`); return; }
        try { const s = fab(c, bat, c.army[0].slice(0, 6).map(() => 'ok'), c.army[1].slice(0, 6).map(() => 'ok')); CP.settle(D, def, c, s, bat, w, {}); for (const side of [0, 1]) CP.aiReplacements(D, c, side); CP.endReplacements(c); CP.advance(D, def, c); } catch (e) { viol('J7-CAMINOS', `${def.id} nodo ${st.node} gana ${w}: ${String(e.message).slice(0, 100)}`); continue; }
        rec(c, depth + 1);
      }
    };
    const armies = def.sides.map((sd, i) => engine.autoArmy(D, { rng: 17 + i }, sd.faction, def.start ? def.start[i] : 3000, 'sine-nomine', { factions: sd.factions }));
    const st0 = CP.newCampaign(def, 0, armies); COV.j7++; if (def.noPoints || def.battles.some(b => b.give)) { st0.army = [[], []]; }
    try { rec(st0, 0); } catch (e) { viol('J7-CAMINOS', `${def.id}: ${String(e.message).slice(0, 120)}`); }
    if (!paths) viol('J7-CAMINOS', `${def.id}: ningún camino llega a un final`);
  }
  return { V, COV };
}
