import fs from 'fs'; import path from 'path';
// Oráculo 6 (2026-12-23): integridad de los DATOS y de los ACTIVOS. Sexta clase: los oráculos 1-5 auditan el motor y su plataforma; este audita lo que el motor consume.
//  D1 referencias cruzadas: escenarios→facción/general/hist, campañas→escenarios, despliegues históricos→unidades, mazo→órdenes/eventos, ids únicos.
//  D2 coherencia de cartas: rangos de atributos, tiradores con alcance, habilidades conocidas, textos sin caracteres corruptos.
//  D3 implementación: toda habilidad, efecto de general, orden y evento definidos en los datos se nombra en el código del motor (D3-NO-IMPLEMENTADO).
//  D4 activos: cada unidad/general tiene su imagen, cada archivo de precache.json existe, y todo archivo del proyecto referenciado por index.html/js/css está en la caché sin conexión.
//  D5 documentos: docs/index.json coincide con docs/*/text.json y con el tamaño del paquete de páginas.
//  D6 ejércitos: cada facción puede formar un ejército válido (checkRules) con el generador automático.
export const FUERA6 = [
  'D3 busca el nombre en el código (literal o prefijo); que se nombre no prueba que el efecto sea correcto: eso lo auditan los oráculos 1-3',
  'D1 no compara las cifras de las cartas con la carta impresa: lo hace el oráculo 8 (audit/oracle8.mjs, a partir de las imágenes)',
  'D4 comprueba existencia y nombre de los archivos, no su contenido visual (el oráculo 8 verifica las cartas contra su imagen)',
  'Las cartas de evento/orden cuyo efecto es genérico por tipo (act) se aceptan sin literal propio solo si figuran en la lista TIPO_GENERICO de este oráculo',
  'D6 usa un único presupuesto (700 puntos) por facción',
  'data/ai_weights.json (pesos entrenados) no se distribuye: solo existen champion/candidate/rejected; la IA arranca con DEFAULT_W y el 404 es esperado (PROGRESS.md). D4 lo trata como activo opcional',
  'Sauromates I: las unidades Sármatas reclutadas no cuentan como mercenarias en los límites de checkRules (el libro no fija límite para ellas)',
  'Shimon ben Koseba: la IA de despliegue automático no aprovecha la UD adicional de sus Hostigadores (el humano sí)',
  'D7-GENERALES prueba cada habilidad con escenarios construidos y semillas fijas; no explora todas las combinaciones con otras cartas',
];
const OPCIONAL = ['data/ai_weights.json']; // activos que el código intenta cargar y cuya ausencia es esperada (ver FUERA6)
const TIPO_GENERICO = []; // órdenes que funcionan por tipo sin literal propio (vacío: todas se exigen con su id)
export function auditData(root, { checkRules, autoArmy, makeData, scen, engine }) {
  const V = {}, COV = {}; const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); const ex = (f) => fs.existsSync(path.join(root, f));
  const viol = (id, msg) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 4) e.ex.push(String(msg).slice(0, 220)); }; const ok = (id) => { COV[id] = (COV[id] || 0) + 1; };
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') };
  const sc = rd('data/scenarios.json'), cp = rd('data/campaigns.json'), hist = rd('data/hist.json');
  const uid = new Set(raw.units.map(u => u.id)), gid = new Map(raw.generals.map(g => [g.id, g])), sid = new Set(sc.map(s => s.id));
  const facs = new Set(raw.units.map(u => u.faction));
  const orders = new Set(raw.actions.orders.map(o => o.id)), events = new Set(raw.actions.events.map(o => o.id));
  const uniq = (id, arr, what) => { const seen = new Set(); for (const x of arr) { if (seen.has(x)) viol(id, `${what} duplicado: ${x}`); seen.add(x); } ok(id); };
  // ---- D1
  uniq('D1-ID-UNICO', raw.units.map(u => u.id), 'unidad'); uniq('D1-ID-UNICO', raw.generals.map(g => g.id), 'general'); uniq('D1-ID-UNICO', sc.map(s => s.id), 'escenario'); uniq('D1-ID-UNICO', cp.map(c => c.id), 'campaña'); uniq('D1-ID-UNICO', raw.actions.orders.map(o => o.id), 'orden'); uniq('D1-ID-UNICO', raw.actions.events.map(o => o.id), 'evento');
  for (const s of sc) for (const k of ['a', 'b']) if (s[k]) { const [f, g] = s[k]; ok('D1-ESCENARIO'); if (!facs.has(f)) viol('D1-ESCENARIO', `${s.id}.${k}: facción «${f}» sin unidades`); const G = gid.get(g); if (!G) viol('D1-ESCENARIO', `${s.id}.${k}: general «${g}» inexistente`); else if (G.faction !== '*' && G.faction !== f) viol('D1-ESCENARIO', `${s.id}.${k}: general «${g}» es de ${G.faction}, no de ${f}`); }
  for (const s of sc) { if (s.hist) { ok('D1-HIST'); for (const h of [].concat(s.hist)) if (!hist[h]) viol('D1-HIST', `${s.id}: despliegue histórico «${h}» inexistente`); } if (s.first != null && ![0, 1].includes(s.first)) viol('D1-ESCENARIO', `${s.id}: first=${s.first}`); if (!(s.points > 0)) viol('D1-ESCENARIO', `${s.id}: puntos ${s.points}`); }
  for (const c of cp) { ok('D1-CAMPAÑA'); const ids = c.battles.map(b => typeof b === 'string' ? b : b.id); uniq('D1-ID-UNICO', ids, `batalla de ${c.id}`); if (!c.battles.length) viol('D1-CAMPAÑA', `${c.id}: sin batallas`); for (const f of c.hero || []) if (!facs.has(f)) viol('D1-CAMPAÑA', `${c.id}: facción héroe «${f}» inexistente`);
    c.battles.forEach((b, i) => { if (typeof b === 'string') { if (!sid.has(b)) viol('D1-CAMPAÑA', `${c.id}: batalla «${b}» no es un escenario`); return; } const w = (m) => viol('D1-CAMPAÑA', `${c.id}/${b.id}: ${m}`); ok('D1-BATALLA');
      for (const g of b.gens || []) if (!gid.has(g)) w(`general «${g}» inexistente`); for (const h of [].concat(b.hist || [])) if (!hist[h]) w(`despliegue histórico «${h}» inexistente`);
      for (const k of ['vpDefer', 'refugeTo', 'vpPair', 'refugeFrom']) if (b[k] && !ids.includes(b[k])) w(`${k}=«${b[k]}» no es una batalla de la campaña`);
      if (b.next) for (const n of b.next) if (!(n === -1 || (Number.isInteger(n) && n >= 0 && n < c.battles.length))) w(`next=${n} fuera de rango`);
      for (const L of [...(b.give || []), ...(b.extra || [])]) for (const u of L) if (!uid.has(u)) w(`unidad «${u}» inexistente en give/extra`);
      if (b.lims && !(b.lims.length === 2)) w('lims no tiene 2 valores'); if (b.first != null && ![0, 1].includes(b.first)) w(`first=${b.first}`); if (b.deckEnd && !(b.deckEnd.n >= 1)) w('deckEnd.n<1'); }); }
  for (const [k, h] of Object.entries(hist)) { ok('D1-HIST'); if (!Array.isArray(h.sides) || h.sides.length !== 2) { viol('D1-HIST', `${k}: no tiene 2 bandos`); continue; } for (const side of h.sides) for (const e of side) { if (!uid.has(e[0])) viol('D1-HIST', `${k}: unidad «${e[0]}» inexistente`); if (!(e[1] >= 1 && Number.isInteger(e[1]))) viol('D1-HIST', `${k}: cantidad ${e[1]} de ${e[0]}`); } }
  const dk = raw.actions.deck; for (const c of dk) { ok('D1-MAZO'); if (!Array.isArray(c) || c.length !== 2 || !orders.has(c[0]) || !events.has(c[1])) viol('D1-MAZO', `carta del mazo ${JSON.stringify(c)} no es [orden, evento] válidos`); }
  for (const id of orders) if (!dk.some(c => c[0] === id)) viol('D1-MAZO', `la orden «${id}» no está en el mazo`); for (const id of events) if (!dk.some(c => c[1] === id)) viol('D1-MAZO', `el evento «${id}» no está en el mazo`);
  // ---- D2
  const BAD = /Ã|Â|�|\?\?|undefined|null/; const ABILOK = new Set(['maniobrables', 'terror', 'jabalinas', 'embestir', 'profesionales', 'mortal', 'muro', 'precision', 'atletas', 'lanceros', 'romboidales', 'hostigadores', 'montaneses', 'montaraces', 'impetuosas', 'falange', 'cuadro', 'punta', 'bravura', 'firmeza', 'complementarias', 'sarissas', 'anfibios']);
  for (const u of raw.units) { ok('D2-CARTA'); const bad = (m) => viol('D2-CARTA', `${u.id}: ${m}`);
    for (const k of ['att', 'rng', 'def']) if (!Array.isArray(u[k]) || u[k].length !== 2 || !u[k].every(Number.isInteger) || u[k].some(v => v < 0 || v > 12)) bad(`${k}=${JSON.stringify(u[k])}`);
    for (const k of ['cost', 'moral', 'life', 'move', 'copies']) if (!Number.isInteger(u[k]) || u[k] < 1) bad(`${k}=${u[k]}`);
    if (u.moral > 12) bad('moral>12'); for (const a of u.abilities) if (!ABILOK.has(a)) bad(`habilidad desconocida «${a}»`);
    if (new Set(u.abilities).size !== u.abilities.length) bad('habilidad repetida'); if (BAD.test(u.name) || !u.name.trim()) bad('nombre corrupto'); if (!u.faction?.trim()) bad('sin facción'); if (u.rng[0] > 0 && !(u.rng[1] > 0)) bad('tirador sin segundo valor de alcance'); if (u.rng[0] === 0 && u.rng[1] > 0) bad('alcance sin ataque a distancia'); }
  for (const g of raw.generals) { ok('D2-GENERAL'); const bad = (m) => viol('D2-GENERAL', `${g.id}: ${m}`); for (const k of ['att', 'def', 'moral', 'radius', 'leadership']) if (!Number.isInteger(g[k]) || g[k] < 0) bad(`${k}=${g[k]}`); if (!(g.leadership >= 1)) bad('liderazgo<1'); if (BAD.test(g.name + g.text)) bad('texto corrupto'); if (g.faction !== '*' && !facs.has(g.faction)) bad(`facción «${g.faction}» sin unidades`); }
  for (const o of [...raw.actions.orders, ...raw.actions.events]) { ok('D2-TEXTO'); if (BAD.test(o.name + o.text) || !o.text.trim()) viol('D2-TEXTO', `${o.id}: texto vacío o corrupto`); }
  // ---- D3
  const jsDir = path.join(root, 'js'); const src = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(jsDir, f), 'utf8')]);
  const code = src.map(([f, t]) => t).join('\n'); const codeNoAbil = code.replace(/export const ABIL = \[[^\]]*\];/, '');
  const named = (w) => new RegExp(`['"\`/]${w.replace(/[-_]/g, '[-_]')}`).test(codeNoAbil) || new RegExp(`\\b${w}\\b`).test(codeNoAbil);
  const abilUsed = new Set(raw.units.flatMap(u => u.abilities)); for (const a of abilUsed) { ok('D3-HABILIDAD'); if (!named(a)) viol('D3-NO-IMPLEMENTADO', `habilidad «${a}» (usada por ${raw.units.filter(u => u.abilities.includes(a)).length} cartas) no aparece en el motor`); }
  const fxs = new Set(); for (const g of raw.generals) for (const t of String(g.fx || '').split(';')) { const b = t.split(':')[0].trim(); if (b) fxs.add(b); } for (const f of fxs) { ok('D3-GENERAL'); if (!named(f)) viol('D3-NO-IMPLEMENTADO', `efecto de general «${f}» no aparece en el motor`); }
  for (const o of raw.actions.orders) { ok('D3-ORDEN'); if (!TIPO_GENERICO.includes(o.id) && !named(o.id)) viol('D3-NO-IMPLEMENTADO', `orden «${o.id}» no aparece en el motor`); }
  for (const e of raw.actions.events) { ok('D3-EVENTO'); if (!named(e.id)) viol('D3-NO-IMPLEMENTADO', `evento «${e.id}» no aparece en el motor`); }
  // ---- D4
  const pre = rd('precache.json'); const pset = new Set(pre.files); for (const f of pre.files) { ok('D4-PRECACHE'); if (!ex(f)) viol('D4-PRECACHE-FALTA', `precache lista «${f}» que no existe`); }
  for (const u of raw.units) { ok('D4-IMG'); for (const f of [`img/u/${u.id}.webp`, `img/u/${u.id}-full.webp`]) if (!ex(f)) viol('D4-IMAGEN', `falta ${f}`); }
  const gimgs = ex('img/g') ? new Set(fs.readdirSync(path.join(root, 'img/g'))) : new Set(); for (const g of raw.generals) { ok('D4-IMG'); if (![...gimgs].some(f => f.startsWith(g.id + '.') || f.startsWith(g.id + '-'))) viol('D4-IMAGEN', `falta imagen del general ${g.id}`); }
  const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const refs = new Set(); const grab = (t) => { for (const m of t.matchAll(/['"`(=]\s*((?:img|assets|docs|data|icons|css|js)\/[A-Za-z0-9_\-./]+\.(?:webp|png|jpg|jpeg|json|js|css|svg|ico|mp3|ogg|wav))/g)) refs.add(m[1]); };
  grab(fs.readFileSync(path.join(root, 'index.html'), 'utf8')); for (const [f, t] of src) grab(t); for (const f of ex('css') ? fs.readdirSync(path.join(root, 'css')) : []) grab(fs.readFileSync(path.join(root, 'css', f), 'utf8'));
  for (const r of refs) { ok('D4-REF'); if (!ex(r)) { if (OPCIONAL.includes(r)) COV['D4-OPCIONAL'] = (COV['D4-OPCIONAL'] || 0) + 1; else if (!/\$\{|\+/.test(r)) viol('D4-REF-ROTA', `se referencia «${r}» y no existe`); } else if (!pset.has(r)) viol('D4-SIN-CACHE', `«${r}» se usa y no está en la caché sin conexión`); }
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js']) { ok('D4-BASE'); if (!pset.has(f) && f !== 'sw.js') viol('D4-SIN-CACHE', `«${f}» no está en la caché sin conexión`); }
  // ---- D5
  if (ex('docs/index.json')) { const idx = rd('docs/index.json'); for (const d of idx) { ok('D5-DOCS'); const dir = `docs/${d.id === 'reglas' ? 'reglas' : d.id}`; const t = `${dir}/text.json`; const pk = `${dir}/pack.jpg`; if (!ex(t) || !ex(pk)) { viol('D5-DOCS', `${d.id}: faltan ${t} o ${pk}`); continue; } const tx = rd(t); const pages = Array.isArray(tx) ? tx : (tx.pages || []); if (pages.length !== d.pages) viol('D5-DOCS', `${d.id}: índice dice ${d.pages} páginas y el texto tiene ${pages.length}`); if (d.offs.length !== d.pages + 1 && d.offs.length !== d.pages) viol('D5-DOCS', `${d.id}: ${d.offs.length} desplazamientos para ${d.pages} páginas`); const sz = fs.statSync(path.join(root, pk)).size; const last = d.offs[d.offs.length - 1]; if (d.offs.length === d.pages + 1 ? last !== sz : last >= sz) viol('D5-DOCS', `${d.id}: el paquete mide ${sz} y los desplazamientos acaban en ${last}`); for (let i = 1; i < d.offs.length; i++) if (d.offs[i] <= d.offs[i - 1]) { viol('D5-DOCS', `${d.id}: desplazamientos no crecientes en ${i}`); break; } } }
  // ---- D6
  try { const D = makeData(raw); for (const f of facs) { ok('D6-EJERCITO'); const tmp = { rng: 7 }; const g = raw.generals.find(x => x.faction === f)?.id || 'sine-nomine'; let ids; try { ids = autoArmy(D, tmp, f, 700, g); } catch (e) { viol('D6-EJERCITO', `${f}: autoArmy falla: ${e.message}`); continue; } if (!ids.length) { viol('D6-EJERCITO', `${f}: ejército vacío`); continue; } const r = checkRules(D, ids, { faction: f }); if (r && r.length) viol('D6-EJERCITO', `${f}: ${JSON.stringify(r).slice(0, 120)}`); } } catch (e) { viol('D6-EJERCITO', 'no se pudo ejecutar: ' + e.message); }
  // ---- D7 estático: los ids de unidad son cadenas ('a1'); Number() sobre ellos da NaN
  try { const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8'); ok('D7-ID-NUMERICO'); const m = ui.match(/\bu:\s*Number\(/g); if (m) viol('D7-ID-NUMERICO', `ui.js convierte un id de unidad con Number() (${m.length} sitios): los ids son cadenas`); } catch (e) { viol('D7-ID-NUMERICO', e.message); }
  // ---- D7 dinámico: habilidades de General construidas escenario a escenario
  if (scen) { try { const D = makeData(raw); const fl = scen(D, engine); ok('D7-GENERALES'); for (const m of fl) viol('D7-GENERALES', m); } catch (e) { viol('D7-GENERALES', 'escenarios fallan: ' + e.message); } }
  return { V, COV };
}
