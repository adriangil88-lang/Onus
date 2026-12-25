// ONUS! — núcleo: datos derivados, RNG, estado, estadísticas, moral. Reglas según el reglamento (Draco Ideas).
import { genTerrain, inForest, onHill, inVilla, nearDefense, obstacleBetween, touches as tTouches } from './terrain.js';
import * as G from './geom.js';

export const ABIL = ['maniobrables','terror','jabalinas','embestir','profesionales','mortal','muro','precision','atletas','lanceros','romboidales','hostigadores','montaneses','montaraces','impetuosas','anfibios','firmeza','complementarias','bravura','falange','sarissas','punta','cuadro'];
export const FORMS = ['muro','falange','cuadro','punta','romb']; // formaciones especiales (marcador azul)
export const FORM_NAME = { muro: 'Muro de escudos', falange: 'Falange', cuadro: 'Cuadro', punta: 'Punta de flecha', romb: 'Romboidales', bravura: 'Bravura' };

// ---------- RNG determinista (mulberry32), el estado guarda la semilla ----------
// Decisión opcional de la IA: se muestrea (no es siempre lo mismo); los pesos aprendidos (sí/no) y el contexto fijan la probabilidad
export function pick(s, yes, no, ctx = 0) { const p = 1 / (1 + Math.exp(-(Math.log(Math.max(1e-6, yes || 1) / Math.max(1e-6, no || 1)) + ctx))); return rnd(s) < p; }
export function softIdx(s, scores, temp = 1) { const m = Math.max(...scores); const w = scores.map(v => Math.exp((v - m) / temp)); let r = rnd(s) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; } return w.length - 1; }
export function rnd(s) { s.rng = (s.rng + 0x6D2B79F5) >>> 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);
export function shuffle(s, arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

// ---------- Datos derivados ----------
const MOUNT_RE = /caballer|jinete|catafract|camell|elefant|carro|equites|hetairoi|prodromoi|palmiren|contari|cataphract|dromedari|piqueros montados|hippeis|a caballo|comagenos/i;
const ART_RE = /balista|onagro|scorpion|carroballistae/i;
export function makeData(raw) {
  const units = {}, gens = {}, orders = {}, events = {};
  for (const u of raw.units) {
    const mounted = MOUNT_RE.test(u.name) && !/arqueros de élite/i.test(u.name);
    const art = ART_RE.test(u.name);
    const ele = /elefant/i.test(u.name);
    units[u.id] = { ...u, mounted: mounted && !art, art, ele, shooter: u.rng[0] > 0, abil: new Set(u.abilities) };
  }
  for (const g of raw.generals) gens[g.id] = g;
  for (const o of raw.actions.orders) orders[o.id] = o;
  for (const e of raw.actions.events) events[e.id] = e;
  return { units, gens, orders, events, deck: raw.actions.deck, list: raw.units, genList: raw.generals };
}

// ---------- Ejércitos ----------
export function armyValue(D, ids, genId) { const base = ids.reduce((a, id) => a + D.units[id].cost, 0); const pct = D.gens[genId]?.pct || 0; return Math.round(base * (1 + pct / 100)); }
// Reglas de ejército de escenario (campaña oficial): r = { noMerc, mercOnly:[ids], noEle, maxEle, minEle, cav (fracción máx. de unidades montadas), onlyKinds:['mont'|'inf'|'shoot'], only:[subcadenas de id], maxShoot (fracción máx.) }
const kindOf = (D, u) => { const d = D.units[u.id || u]; return d.mounted || d.ele ? 'mont' : d.shooter ? 'shoot' : 'inf'; }; // a caballo (aunque disparen) = montada; «a pie» no incluye arqueros a caballo
export function allowUnit(D, u, r) {
  if (!r) return true; const d = D.units[u.id];
  if (u.faction === 'Mercenarios' && (r.noMerc || (r.mercOnly && !r.mercOnly.some(m => u.id.includes(m))))) return false;
  if (r.noEle && d.ele) return false;
  if (r.noHeavyOwn && u.faction === r.faction && !d.shooter && !d.mounted && !d.ele && !d.art && !(d.cost < 100 && d.att[0] + d.att[1] < 7)) return false;
  if (r.ban && r.ban.some(m => u.id.includes(m))) return false;
  if (r.only && !r.only.some(m => u.id.includes(m))) return false;
  if (r.onlyOr && !(r.onlyOr.ids.some(m => u.id.includes(m)) || (r.onlyOr.mount && d.mounted && !d.ele && !(r.onlyOr.noMerc && u.faction === 'Mercenarios')))) return false;
  if (r.noKinds && r.noKinds.includes(kindOf(D, u))) return false;
  if (r.onlyKinds && !r.onlyKinds.includes(kindOf(D, u)) ) return false;
  return true;
}
export function checkRules(D, ids, r) {
  const out = []; if (!r) return out; const n = ids.length || 1;
  const us = ids.map(id => D.units[id]);
  for (const u of us) if (!allowUnit(D, u, r)) out.push(`no permitida: ${u.name}`);
  if (r.avail) { const c = {}; for (const id of ids) c[id] = (c[id] || 0) + 1; for (const id in c) if (c[id] > (r.avail[id] || 0)) out.push(`no disponible en tu ejército de campaña: ${D.units[id].name} (${c[id]}/${r.avail[id] || 0})`); }
  const mont = us.filter(u => u.mounted || u.ele).length, ele = us.filter(u => u.ele).length, sh = us.filter(u => u.shooter && !u.ele).length;
  if (r.cav != null && mont / n > r.cav + 1e-9) out.push(`caballería/montadas máx. ${Math.round(r.cav * 100)}% de las unidades (${mont}/${n})`);
  if (r.maxEle != null && ele > r.maxEle) out.push(`máx. ${r.maxEle} unidad(es) de elefantes`);
  if (r.minEle != null && ele < (r.avail ? Math.min(r.minEle, Object.entries(r.avail).reduce((q, [id, n]) => q + (D.units[id].ele ? n : 0), 0)) : r.minEle)) out.push(`mín. ${r.minEle} unidad(es) de elefantes`);
  if (r.maxShoot != null && sh / n > r.maxShoot + 1e-9) out.push(`proyectiles máx. ${Math.round(r.maxShoot * 100)}% (${sh}/${n})`);
  if (r.maxCav != null) { const mc = us.filter(u => u.mounted && !u.ele).length; if (mc > r.maxCav) out.push(`caballería máx. ${r.maxCav} unidad(es) (${mc})`); }
  if (r.maxMerc != null && us.filter(u => u.faction === 'Mercenarios').length > r.maxMerc) out.push(`mercenarios máx. ${r.maxMerc} unidad(es)`);
  if (r.maxOwn != null && us.filter(u => u.faction === r.faction).length > r.maxOwn) out.push(`unidades propias máx. ${r.maxOwn}`);
  if (r.minMerc != null && us.filter(u => u.faction === 'Mercenarios').length < (r.avail ? Math.min(r.minMerc, Object.entries(r.avail).reduce((a, [id, n]) => a + (D.units[id].faction === 'Mercenarios' && allowUnit(D, D.units[id], r) ? n : 0), 0)) : r.minMerc)) out.push(`mercenarios mín. ${r.minMerc} unidad(es)`);
  if (r.maxHeavy != null && us.filter(u => !u.shooter && !u.mounted && !u.ele && !u.art && !(u.cost < 100 && u.att[0] + u.att[1] < 7)).length > r.maxHeavy) out.push(`infantería pesada máx. ${r.maxHeavy} unidad(es)`);
  if (r.minHeavyPts != null) { const isH = u => !u.shooter && !u.mounted && !u.ele && !u.art && !(u.cost < 100 && u.att[0] + u.att[1] < 7); const tot = us.reduce((a, u) => a + u.cost, 0) || 1, hv = us.filter(isH).reduce((a, u) => a + u.cost, 0); const cap = r.avail ? Object.entries(r.avail).reduce((a, [id, n]) => a + (n > 0 && isH(D.units[id]) && allowUnit(D, D.units[id], r) ? n * D.units[id].cost : 0), 0) : Infinity; const need = Math.min(r.minHeavyPts * tot, cap); if (hv < need - 1e-9) out.push(`pesada mínima: ${Math.round(r.minHeavyPts * 100)}% de los puntos en infantería pesada (${Math.round(hv / tot * 100)}%)`); }
  if (r.maxOwnPts != null || r.maxOwnAbs != null) { const tot = us.reduce((a, u) => a + u.cost, 0) || 1, ow = us.filter(u => u.faction === r.faction).reduce((a, u) => a + u.cost, 0); if (r.maxOwnPts != null && ow > r.maxOwnPts * tot + 1e-9) out.push(`unidades propias (puntos): máx. ${Math.round(r.maxOwnPts * 100)}% de los puntos (${ow}/${tot})`); if (r.maxOwnAbs != null && ow > r.maxOwnAbs) out.push(`unidades propias (puntos): máx. ${r.maxOwnAbs} pts (${ow})`); }
  if (r.minCavPts != null) { const tot = us.reduce((a, u) => a + u.cost, 0) || 1, mc = us.filter(u => u.mounted && !u.ele).reduce((a, u) => a + u.cost, 0); const cap = r.avail ? Object.entries(r.avail).reduce((a, [id, n]) => a + (n > 0 && D.units[id].mounted && !D.units[id].ele && allowUnit(D, D.units[id], r) ? n * D.units[id].cost : 0), 0) : Infinity; if (mc < Math.min(r.minCavPts * tot, cap) - 1e-9) out.push(`caballería mínima: ${Math.round(r.minCavPts * 100)}% de los puntos (${Math.round(mc / tot * 100)}%)`); }
  if (r.cavPts != null) { const tot = us.reduce((a, u) => a + u.cost, 0) || 1, mc = us.filter(u => u.mounted && !u.ele).reduce((a, u) => a + u.cost, 0); if (mc / tot > r.cavPts + 1e-9) out.push(`caballería máx. ${Math.round(r.cavPts * 100)}% de los puntos`); }
  if (r.cavFrac != null && us.filter(u => u.mounted && !u.ele).length / n > r.cavFrac + 1e-9) out.push(`caballería máx. ${Math.round(r.cavFrac * 100)}% de las unidades`);
  if (r.maxShootN != null && us.filter(u => u.shooter && !u.ele).length > r.maxShootN) out.push(`proyectiles máx. ${r.maxShootN} unidad(es)`);
  if (r.minShare && us.filter(u => r.minShare.ids.some(k => u.id.includes(k))).length / n < r.minShare.f - 1e-9) out.push(`proporción mínima: ${Math.round(r.minShare.f * 100)}% de ${r.minShare.ids.join('/')}`);
  if (r.minUnits) for (const k in r.minUnits) { const have = us.filter(u => u.id.includes(k)).length; const poss = r.avail ? Object.entries(r.avail).reduce((a, [id, n]) => a + (id.includes(k) && allowUnit(D, D.units[id], r) ? n : 0), 0) : 99; if (have < Math.min(r.minUnits[k], poss)) out.push(`mín. ${r.minUnits[k]} unidad(es) de ${k}`); }
  if (r.maxUnits) for (const k in r.maxUnits) { const n = us.filter(u => u.id.includes(k)).length; if (n > r.maxUnits[k]) out.push(`máx. ${r.maxUnits[k]} unidad(es) de ${k} (${n})`); }
  if (r.propMerc) { const mr = us.filter(u => u.faction === 'Mercenarios').length, ow = us.filter(u => u.faction === r.faction).length; if (mr !== ow) out.push(`proporción: misma cantidad de unidades romanas y mercenarias (${ow}/${mr})`); }
  return [...new Set(out)];
}
export function autoArmy(D, s, faction, points, genId, rules) {
  // construye un ejército razonable: mezcla de infantería, proyectiles y caballería dentro del presupuesto
  const g = D.gens[genId]; const budget = points / (1 + (g?.pct || 0) / 100);
  const pool = D.list.filter(u => rules?.avail ? (rules.avail[u.id] || 0) > 0 && allowUnit(D, u, rules) : ((rules?.factions ? rules.factions.includes(u.faction) : u.faction === faction) || (u.faction === 'Mercenarios' && (rules?.mercOnly || rnd(s) < 0.5)) || (g?.fx === 'recruit_sarmatas' && u.faction === 'Sármatas')) && allowUnit(D, u, rules));
  const ids = []; let cost = 0; let guard = 0;
  const cnt = {}; const cap = (u) => rules?.avail ? (rules.avail[u.id] || 0) : Math.min(u.copies, Math.max(2, Math.ceil(u.copies / 2))); // nunca más copias de las que existen (cartas físicas)
  if (rules?.minEle) { const el = pool.find(u => D.units[u.id].ele); for (let k = 0; el && k < rules.minEle && cost + el.cost <= budget && (cnt[el.id] || 0) < cap(el); k++) { ids.push(el.id); cnt[el.id] = (cnt[el.id] || 0) + 1; cost += el.cost; } }
  if (rules?.minUnits) for (const k in rules.minUnits) { const c = pool.filter(u => u.id.includes(k) && !D.units[u.id].art); for (let n = 0; c.length && n < rules.minUnits[k]; n++) { const u = c.find(x => (cnt[x.id] || 0) < cap(x) && cost + x.cost <= budget); if (!u) break; ids.push(u.id); cnt[u.id] = (cnt[u.id] || 0) + 1; cost += u.cost; } }
  if (rules?.minMerc) { const c = pool.filter(u => u.faction === 'Mercenarios' && !D.units[u.id].art); for (let n = 0; c.length && n < rules.minMerc; n++) { const u = c.filter(x => (cnt[x.id] || 0) < cap(x) && cost + x.cost <= budget); if (!u.length) break; const q = u[Math.floor(rnd(s) * u.length)]; ids.push(q.id); cnt[q.id] = (cnt[q.id] || 0) + 1; cost += q.cost; } }
  if (rules?.minHeavyPts) { const isH = d => !d.shooter && !d.mounted && !d.ele && !d.art && !(d.cost < 100 && d.att[0] + d.att[1] < 7); const hc = pool.filter(u => isH(D.units[u.id])); let hv = 0, g3 = 0; while (hc.length && hv < rules.minHeavyPts * budget && g3++ < 60) { const c = hc.filter(x => (cnt[x.id] || 0) < cap(x) && cost + x.cost <= budget); if (!c.length) break; const q = c[Math.floor(rnd(s) * c.length)]; ids.push(q.id); cnt[q.id] = (cnt[q.id] || 0) + 1; cost += q.cost; hv += q.cost; } }
  if (rules?.minCavPts) { const hc = pool.filter(u => D.units[u.id].mounted && !D.units[u.id].ele); let hv = 0, g3 = 0; while (hc.length && hv < rules.minCavPts * budget && g3++ < 60) { const c = hc.filter(x => (cnt[x.id] || 0) < cap(x) && cost + x.cost <= budget); if (!c.length) break; const q = c[Math.floor(rnd(s) * c.length)]; ids.push(q.id); cnt[q.id] = (cnt[q.id] || 0) + 1; cost += q.cost; hv += q.cost; } }
  const want = [['inf', 0.5], ['shoot', 0.25], ['mount', 0.25]];
  while (guard++ < 200) {
    const r = rnd(s); let kind = r < 0.5 ? 'inf' : r < 0.75 ? 'shoot' : 'mount';
    const cand = pool.filter(u => { const d = D.units[u.id]; const k = d.shooter ? 'shoot' : d.mounted || d.ele ? 'mount' : 'inf'; return k === kind && cost + u.cost <= budget && (cnt[u.id] || 0) < cap(u) && !D.units[u.id].art; });
    if (!cand.length) { const any = pool.filter(u => cost + u.cost <= budget && (cnt[u.id] || 0) < cap(u) && !D.units[u.id].art); if (!any.length) break; const u = any[Math.floor(rnd(s) * any.length)]; ids.push(u.id); cnt[u.id] = (cnt[u.id] || 0) + 1; cost += u.cost; continue; }
    const u = cand[Math.floor(rnd(s) * cand.length)]; ids.push(u.id); cnt[u.id] = (cnt[u.id] || 0) + 1; cost += u.cost;
    if (cost > budget * 0.93) break;
  }
  if (rules) { let g2 = 0, v; while ((v = checkRules(D, ids, rules)).length && g2++ < 80) { const m = v[0];
    if (m.startsWith('proporción:') && rules.propMerc) { // misma cantidad de propias y mercenarias: primero se AÑADE una unidad del tipo que falta (si cabe en el presupuesto); solo si no cabe se quita una del que sobra
      const mr = ids.filter(id => D.units[id].faction === 'Mercenarios').length, ow = ids.filter(id => D.units[id].faction === rules.faction).length; const want = mr > ow ? (u => u.faction === rules.faction) : (u => u.faction === 'Mercenarios'); const used = ids.reduce((a, id) => a + D.units[id].cost, 0); const cn = {}; ids.forEach(id => cn[id] = (cn[id] || 0) + 1);
      const c = pool.filter(u => want(u) && !D.units[u.id].art && used + u.cost <= budget && (cn[u.id] || 0) < cap(u)); if (c.length) { ids.push(c[Math.floor(rnd(s) * c.length)].id); continue; } }
    const pick = m.startsWith('infantería pesada') ? (d => !d.shooter && !d.mounted && !d.ele && !d.art && !(d.cost < 100 && d.att[0] + d.att[1] < 7)) : m.startsWith('proporción mínima') ? (d => !rules.minShare.ids.some(k => d.id.includes(k))) : m.startsWith('proporción') ? (() => { const mr = ids.filter(id => D.units[id].faction === 'Mercenarios').length, ow = ids.filter(id => D.units[id].faction === rules.faction).length; return mr > ow ? (d => d.faction === 'Mercenarios') : (d => d.faction === rules.faction); })() : m.startsWith('proyectiles') ? (d => d.shooter && !d.ele) : m.startsWith('caballería') ? (d => d.mounted || d.ele) : m.includes('elefantes') && m.startsWith('máx') ? (d => d.ele) : m.startsWith('mercenarios máx') ? (d => d.faction === 'Mercenarios') : m.startsWith('unidades propias') ? (d => d.faction === rules.faction) : null; if (!pick) break; const bad = ids.map((id, k) => k).filter(k => pick(D.units[ids[k]])); if (!bad.length) break; ids.splice(bad[bad.length - 1], 1); } }
  // relleno tras la reparación de reglas: la reparación quita unidades y el ejército puede quedar muy por debajo del presupuesto; se añaden unidades que mantengan todas las reglas cumplidas
  if (rules && !checkRules(D, ids, rules).length) { let g4 = 0; while (g4++ < 120) { const used = ids.reduce((a, id) => a + D.units[id].cost, 0); if (used > budget * 0.93) break; const cn = {}; ids.forEach(id => cn[id] = (cn[id] || 0) + 1); const c = pool.filter(u => !D.units[u.id].art && used + u.cost <= budget && (cn[u.id] || 0) < cap(u)); shuffle(s, c); const u = c.slice(0, 30).find(x => !checkRules(D, [...ids, x.id], rules).length); if (!u) break; ids.push(u.id); } }
  return ids;
}

// Ejército IA según las reglas del Modo Solitario: 4 mazos (distancia, ligera, pesada, montadas), 1d6 por tipo (A:-1, B-E:=, F:+1) y relleno hasta los puntos
// Tipo de unidad del Modo Solitario (libro solitario, «Crear los ejércitos»): Ataque a Distancia = valor B (disparo) igual o superior al A (ataque) sin contar las unidades con jabalinas
// (a pie o montadas); Montadas; Infantería Ligera = menos de 100 puntos y A (impactar + herir) suma menos de 7; Infantería Pesada = el resto de infantería.
export function soloKind(D, id) { const c = D.units[id]; const sum = (a) => a[0] + a[1]; if (c.rng[0] > 0 && !c.abil.has('jabalinas') && sum(c.rng) >= sum(c.att)) return 'dist'; if (c.mounted || c.ele) return 'mont'; if (c.cost < 100 && sum(c.att) < 7) return 'lig'; return 'pes'; }
const SOLO_ASEDIO = /balista|onagro|scorpion/i; // «unidades de asedio (Balistas, Onagros o Scorpiones)»: solo si el escenario lo indica
// Ejército IA según las reglas del Modo Solitario: 4 mazos (distancia, ligera, pesada, montadas), 1d6 por tipo (A: nº del jugador −1, B-E: igual, F: +1) y relleno hasta los puntos
// (se roban cartas de los 4 mazos barajados juntos, de una en una, hasta igualar o superar: no se recorta). `points` = valor del ejército del jugador incluido su General.
export function soloArmy(D, s, faction, playerIds, points) {
  const decks = { dist: [], lig: [], pes: [], mont: [] };
  for (const u of D.list.filter(u => u.faction === faction || (u.faction === 'Mercenarios' && rnd(s) < 0.5))) { if (SOLO_ASEDIO.test(u.name)) continue; const k = soloKind(D, u.id); for (let i = 0; i < Math.max(1, u.copies || 1); i++) decks[k].push(u.id); }
  for (const k in decks) decks[k] = shuffle(s, decks[k]);
  const cnt = { dist: 0, lig: 0, pes: 0, mont: 0 }; for (const id of playerIds) cnt[soloKind(D, id)]++; // el jugador cuenta TODAS sus unidades (también las de asedio: p. ej. la Carroballista del ejemplo del libro cuenta como a distancia)
  const out = []; let total = 0; const draw = (k) => { const id = decks[k].pop(); if (id == null) return false; out.push(id); total += D.units[id].cost; return true; };
  for (const k of Object.keys(decks)) { const r = 1 + Math.floor(rnd(s) * 6); const n = Math.max(0, cnt[k] + (r === 1 ? -1 : r === 6 ? 1 : 0)); for (let i = 0; i < n; i++) if (!draw(k)) break; }
  let guard = 0;
  if (total < points) { const rest = shuffle(s, Object.entries(decks).flatMap(([k, l]) => l.map(id => [k, id]))); while (total < points && rest.length && guard++ < 500) { const [k, id] = rest.pop(); const i = decks[k].lastIndexOf(id); if (i >= 0) decks[k].splice(i, 1); out.push(id); total += D.units[id].cost; } }
  return out;
}

// ---------- Estado ----------
let UID = 0;
export function makeUnit(D, cardId, owner, idx) {
  const c = D.units[cardId];
  return { id: `${'abcdef'[owner]}${idx}`, card: cardId, owner, x: 0, y: 0, a: owner % 2 ? Math.PI / 2 : -Math.PI / 2, wounds: 0, st: 'ok', form: null, brav: false, ext: { l: 0, r: 0 },
    act: false, ordered: false, mode: null, mvLeft: 0, moved: 0, noShoot: false, forced: false, vet: 0, hero: false, noOff: false, gen: false, placed: false,
    charged: false, fought: false, paso: false, special: false, retreatOnly: false, lastActed: 0, shot: false, pursuit: 0, fresh: false, noCharge: false };
}

export function createGame(D, cfg) {
  // cfg: { points, seed, players:[{faction,gen,units:[ids],name,ai:null|'easy'..}, ...], opts }
  const s = { v: 1, rng: (cfg.seed ?? Date.now()) >>> 0, cfg: JSON.parse(JSON.stringify({ ...cfg, players: cfg.players.map(p => ({ ...p })) })), units: [], links: [], players: [], turn: 1, active: 0, phase: 'setup', log: [], seq: 0, over: null, pending: null,
    hist: [], deckDraw: [], deckDiscard: [], flags: {}, W: 0, H: 0, deployLeft: cfg.players.map(() => []), cur: null };
  s.team = cfg.teams ? cfg.teams.slice() : cfg.players.map((_, i) => i % 2); s.side = cfg.sides ? cfg.sides.slice() : s.team.slice(); s.out = [];
  s.order = cfg.players.map((_, i) => i).sort((a, b) => s.team[a] - s.team[b] || a - b);
  const pts = cfg.points || 1000;
  s.W = Math.max(14, Math.round(14 * pts / 1000)); s.H = 18;
  cfg.players.forEach((p, i) => {
    const g = D.gens[p.gen] || D.gens['sine-nomine'];
    const g2 = (p.gens2 || []).map(i => D.gens[i]).filter(x => x && x.id !== g.id).slice(0, 3);
    const ids = p.units.slice();
    const vetOf = (id, k) => p.exp?.[k] ? p.exp[k].vet || 0 : (p.vet || {})[id] || 0;
    const total = Math.round(ids.reduce((a, id, k) => a + D.units[id].cost * (1 + [0, 0.3, 0.5][vetOf(id, k)]), 0));
    s.players.push({ name: p.name || `Jugador ${i + 1}`, faction: p.faction, gen: g.id, genStatus: 'ok', lead: g.leadership, hand: [], ai: p.ai || null, army: Math.round(total * (1 + [g, ...g2].reduce((a, x) => a + x.pct, 0) / 100)), gens2: g2.map(x => x.id), raw: total, usedOnce: {}, freeExtra: 0, leadBonus: 0, coord: false, played: 0, ordersPlayed: 0, buen: 0, mal: 0 });
    ids.forEach((id, k) => { const u = makeUnit(D, id, i, k + 1); if (cfg.dism?.[i] && D.units[id].mounted && !D.units[id].ele) u.dism = true; if (cfg.dismWall && /hispana/.test(id)) u.wallCav = true; u.vet = vetOf(id, k); if (p.exp?.[k]) { u.hero = !!p.exp[k].hero; u.cuid = p.exp[k].uid; } u.isArt = !!D.units[id].art; s.units.push(u); s.deployLeft[i].push(u.id); });
  });
  // mazo
  s.deckDraw = shuffle(s, D.deck.map((c, i) => i));
  if (cfg.opts?.reforzadas) s.units.forEach(u => { u.reinf = true; });
  if (cfg.terrain) s.terrain = genTerrain(s, cfg.seed ?? 1, 1, (cfg.river > 1 ? cfg.river : !!cfg.river), !!cfg.defenses);
  if (cfg.march != null) { // Trasimeno: columna de marcha del bando emboscado junto al lago (libro de campañas)
    const o = cfg.march, W = s.W, H = s.H, bottom = (cfg.sides ? cfg.sides[o] : o % 2) === 0, n = Math.max(1, (cfg.players[o].units || []).length);
    const front = bottom ? 5 + 4 : H - 5 - 4, colLen = bottom ? (H - 2) - front : front - 2, rows = Math.max(1, Math.floor(colLen / 1.4)), files = Math.ceil(n / rows), colW = files * 2.1;
    const colX1 = bottom ? W - 2 : 2 + colW, colX0 = colX1 - colW; const rom = { x0: colX0 - 0.5, x1: colX1 + 0.5, y0: bottom ? front : 2, y1: bottom ? H - 2 : front };
    const oth = bottom ? { y0: 2, y1: 5, x0: 0, x1: W } : { y0: H - 5, y1: H - 2, x0: 0, x1: W }; const flank = bottom ? { x0: 0, x1: Math.max(1, colX0 - 4), y0: 2, y1: H - 2 } : { x0: Math.min(W - 1, colX1 + 4), x1: W, y0: 2, y1: H - 2 };
    s.cfg.zoneSet = s.cfg.zoneSet ? s.cfg.zoneSet.slice() : []; s.cfg.zoneSet[o] = [rom]; s.cfg.zoneSet[1 - o] = [oth, flank]; s.cfg.marchGeo = { o, bottom, rows, files, colX0, colX1 };
    s.terrain = s.terrain || []; s.terrain.push({ t: 'lake', x: bottom ? W - 2 : 0, y: 0, w: 2, h: H });
  }
  if (cfg.cityGate != null) { const o = cfg.cityGate; const top = (cfg.sides ? cfg.sides[o] : o % 2) === 1; s.terrain = s.terrain || []; s.terrain.push({ t: 'muralla', x: 0, y: top ? 0 : s.H - 0.4, w: s.W, h: 0.4, gate: s.W / 2, owner: o }); s.cfg.fleeGate = { ...(s.cfg.fleeGate || {}), [o]: { x: s.W / 2, y: top ? 0.2 : s.H - 0.2 } }; }
  if (cfg.lakes) s.terrain = (s.terrain || []).concat(cfg.lakes.map(l => ({ t: 'lake', ...l })));
  return s;
}

// ---- Equipos: cada jugador (owner) pertenece a un bando (team). Por defecto owner 0 vs owner 1.
export const teamOf = (s, o) => (s.team ? s.team[o] : o);
export const isFoe = (s, a, b) => teamOf(s, a) !== teamOf(s, b);
export const sameTeam = (s, a, b) => teamOf(s, a) === teamOf(s, b);
// Lado físico del tablero (0 = abajo, 1 = arriba): coincide con el bando salvo en «Todos contra todos»
export const sideOf = (s, o) => (s.side ? s.side[o] : teamOf(s, o));
export const sideOwners = (s, t) => s.players.map((_, i) => i).filter(i => sideOf(s, i) === t);
export const faceAngle = (s, o) => (sideOf(s, o) ? Math.PI / 2 : -Math.PI / 2);
// Un bando pierde: si quedan dos o más bandos en pie sus unidades se retiran; si solo queda uno, gana
// ¿Termina la partida con la muerte del General de `owner`? Libro de reglas, «Condiciones de victoria»: solo con la opción MUERTE DEL GENERAL (victory 'gen') o si lo dice el escenario/la ficha de campaña (cfg.genDeath: true, o por propietario [b0, b1]).
// Con «bajas» o «aniquilación» la partida sigue (el General muerto solo hace fallar el chequeo de liderazgo y quita el +1 de moral).
// Libro solitario, «Condiciones de victoria»: si no se quiere elegir, 1d6 → A|B (1-2) por bajas (50 %), C|D (3-4) por aniquilación total, E|F (5-6) por muerte del General
export const soloVictoria = (r) => r <= 2 ? 'bajas' : r <= 4 ? 'aniq' : 'gen';
export function genDeathEnds(s, owner) { const g = s.cfg.genDeath; if (s.cfg.victory === 'gen') return true; if (g === true) return true; if (Array.isArray(g)) return !!g[owner]; return false; }
export function loseTeam(s, team, why) {
  s.out = s.out || []; if (s.out.includes(team)) return; s.out.push(team);
  const live = [...new Set(s.team || s.players.map((_, i) => i))].filter(t => !s.out.includes(t));
  if (live.length <= 1) { s.over = { winner: live[0] ?? (1 - team), why }; return; }
  for (const u of s.units) if (teamOf(s, u.owner) === team) u.st = 'dead';
  s.links = s.links.filter(l => { const a = U(s, l.a), b = U(s, l.b); return a && b && a.st !== 'dead' && b.st !== 'dead'; });
  for (const o of teamOwners(s, team)) { s.players[o].hand = []; log(s, `${s.players[o].name} queda eliminado: ${why}`, { kind: 'over' }); }
}
export const foesOf = (s, o) => s.players.map((_, i) => i).filter(i => isFoe(s, o, i));
export const teamOwners = (s, t) => s.players.map((_, i) => i).filter(i => teamOf(s, i) === t);
export const U = (s, id) => s.units.find(u => u.id === id);
export const alive = (s, o) => s.units.filter(u => u.owner === o && u.st !== 'dead' && u.placed);
export const C = (D, u) => { const c = D.units[u.card]; if (!u.reinf && !u.dism) return c; D._rf = D._rf || {}; const key = u.card + (u.reinf ? '|r' : '') + (u.dism ? '|d' : ''); return D._rf[key] || (D._rf[key] = { ...c, life: c.life + (u.reinf ? 2 : 0), ...(u.dism ? { move: 3, def: [4, c.def[1]] } : {}) }); };
// ---- Generales: un jugador puede tener varios (regla opcional). Cada unidad general tiene su carta (u.gcard) y estado (u.gstat).
const gcard = (D, s, u) => D.gens[u.gcard || s.players[u.owner].gen];
const gAct = (u) => !!u.gen && u.st !== 'dead' && u.st !== 'flee' && (u.gstat || 'ok') === 'ok';
export const gensOf = (s, o) => s.units.filter(u => u.owner === o && u.gen && u.st !== 'dead');
export class NeedDecision extends Error { constructor(d) { super('decision'); this.d = d; } }
export function ask(s, who, key, info) { // decisión del jugador humano en mitad de una resolución (ver engine.run); undefined si decide la IA
  if (who == null || !s.ask || !s.ask.includes(who)) return undefined;
  if (s._dec && s._di < s._dec.length) return s._dec[s._di++];
  throw new NeedDecision({ who, key, info });
}
// comandante en jefe: el general operativo de mayor liderazgo (si no hay operativo, el de mayor liderazgo que siga vivo)
const chiefKey = (D, s, u) => (gAct(u) ? 100 : 0) + (D ? gcard(D, s, u).leadership : 0);
export function chiefTie(D, s, o) { const L = gensOf(s, o); if (L.length < 2) return []; const m = Math.max(...L.map(u => chiefKey(D, s, u))); return L.filter(u => chiefKey(D, s, u) === m); }
export function genUnit(s, o, D) { const L = gensOf(s, o); if (!L.length) return undefined; const key = (u) => chiefKey(D, s, u); const top = L.slice().sort((a, b) => key(b) - key(a)); const pref = s.players[o].chiefId && top.find(u => u.id === s.players[o].chiefId && key(u) === key(top[0])); return pref || top[0]; }
// empate de liderazgo: elige el jugador (humano: ventana; IA: pesos de la unidad del General)
export function ensureChief(D, s, o, W) {
  const t = chiefTie(D, s, o); if (t.length < 2) return; const p = s.players[o]; if (p.chiefId && t.some(u => u.id === p.chiefId)) return;
  const an = ask(s, o, 'chief', { cands: t.map(u => u.id) }); let pick = an != null && t.find(u => u.id === an);
  if (!pick) { const w = W || s._W || {}; const sc = (u) => (C(D, u).life * 2) * (w.gLife || 1) + C(D, u).def[1] * (w.gDef || 1) - (C(D, u).mounted ? 3 : 0) * (w.gMount || 1); pick = t[softIdx(s, t.map(sc), 1.5)]; }
  p.chiefId = pick.id; log(s, `${p.name || 'Jugador'} designa comandante en jefe a ${C(D, pick).name}`, {});
}

function chiefCard(D, s, o) { const gu = genUnit(s, o, D); if (gu) return gcard(D, s, gu); const p = s.players[o]; const ids = [p.gen, ...(p.gens2 || [])].map(i => D.gens[i]).filter(Boolean); return ids.sort((a, b) => b.leadership - a.leadership)[0] || D.gens[p.gen]; }
export function genOf(D, s, x) { if (typeof x === 'number') return chiefCard(D, s, x); return x.gen ? gcard(D, s, x) : chiefCard(D, s, x.owner); }
export function genActive(s, x) { if (typeof x === 'number') return gensOf(s, x).some(gAct); return x.gen ? gAct(x) : gensOf(s, x.owner).some(gAct); }
export function genDown(s, x) { return !genActive(s, typeof x === 'number' ? x : x.owner); }
export function armyFx(D, s, o, fx) { return gensOf(s, o).some(g => gAct(g) && gcard(D, s, g).fx === fx); }
export function leadership(D, s, o) { const p = s.players[o]; const g = chiefCard(D, s, o); let l = g.leadership + p.leadBonus; if (genDown(s, o)) l -= 1; return Math.max(1, l); }
export function log(s, msg, extra) { s.seq++; s.log.push({ n: s.seq, t: s.turn, p: s.active, msg, ...(extra || {}) }); }

// ---------- Habilidades efectivas ----------
export function hasAb(D, s, u, ab, ctx = {}) {
  if (C(D, u).abil.has(ab)) return true;
  if (u.st === 'dead') return false;
  const g = genOf(D, s, u); const fx = (g.fx || '').split(';');
  if (u.gen && genActive(s, u)) {
    for (const f of fx) {
      if (f === `unit:${ab}`) return true;
      if (f.startsWith('unit:') && f.slice(5).split(',').includes(ab)) return true;
      if (f === 'unit:lanceros_if_infantry' && ab === 'lanceros' && !C(D, u).mounted) return true;
      if (f === 'unit:precision_when_shooting' && ab === 'precision' && ctx.shooting) return true;
      if (f === 'unit:hostigadores_if_no_formation' && ab === 'hostigadores' && !u.form && !u.brav) return true;
      if (f === 'unit:hostigadores' && ab === 'hostigadores') return true;
      if (f === 'unit:jabalinas' && ab === 'jabalinas') return true;
    }
    if (g.fx.includes('unit:atletas') && ab === 'atletas') return true;
    if (g.fx.includes('unit:firmeza') && ab === 'firmeza') return true;
    if (g.fx.includes('unit:any_formation') && ab === 'jabalinas') return true;
    if (g.fx.includes('legionarios')) { /* ver siguiente */ }
  }
  if (armyFx(D, s, u.owner, 'legionarios_embestir') && ab === 'embestir' && /legionarios/i.test(C(D, u).name)) return true;
  if (armyFx(D, s, u.owner, 'falange_sarissas') && ab === 'sarissas' && u.form === 'falange') return true;
  if (ab === 'bravura' && inRadius(D, s, u, 'radius_unit:bravura')) return true;
  if (ab === 'maniobrables' && inRadius(D, s, u, 'radius_unit:maniobrables')) return true;
  if (ab === 'hostigadores' && armyFx(D, s, u.owner, 'gladiators_civiles_hostigadores') && /gladiador|civiles/i.test(C(D, u).name)) return true;
  return false;
}
// ¿hay un general operativo (opcionalmente con el efecto fx) cuyo radio alcanza a la unidad? Las bonificaciones no se acumulan.
export function inRadius(D, s, u, fx) {
  for (const g of gensOf(s, u.owner)) { if (!gAct(g)) continue; const card = gcard(D, s, g); if (fx && card.fx !== fx) continue; if (g === u || G.distUnitToUnit(g, u) <= card.radius) return true; }
  return false;
}
export function canForm(D, s, u, f) {
  if (s.terrain?.length && tTouches(s, u, 'ford') && f !== 'bravura') return false; // en un vado no puede adoptarse ninguna formación
  if (u.ram && f !== 'bravura') return false;
  const ab = (k) => hasAb(D, s, u, k);
  const g = genOf(D, s, u); const gAny = u.gen && genActive(s, u);
  if (f === 'muro') return ab('muro') || (gAny && g.fx === 'muro_if_infantry' && !C(D, u).mounted) || (gAny && g.fx.includes('any_formation'));
  if (f === 'falange') return ab('falange') || (gAny && g.fx.includes('any_formation'));
  if (f === 'cuadro') return ab('cuadro') || (gAny && g.fx.includes('any_formation'));
  if (f === 'punta') return ab('punta') || (gAny && g.fx.includes('any_formation'));
  if (f === 'romb') return ab('romboidales') || (gAny && g.fx.includes('any_formation'));
  if (f === 'bravura') return ab('bravura');
  return false;
}
export const isMounted = (D, u) => C(D, u).mounted || C(D, u).ele;
export const isInf = (D, u) => !C(D, u).mounted && !C(D, u).ele && !C(D, u).art;
// ---------- Habilidades de General que dependen de la unidad donde está (u.gen) o de su radio ----------
export function selfFx(D, s, u) { return u && u.gen && genActive(s, u) ? (genOf(D, s, u).fx || '') : ''; } // efecto del General si u es su unidad
export const chargeBonus = (D, s, u) => (selfFx(D, s, u) === 'charge_move_plus1' ? 1 : 0); // Escipión: +1 UD al cargar
export const usedGen = (s, o, k) => !!s.players[o]?.usedOnce?.[k]; export const useGen = (s, o, k) => { const p = s.players[o]; p.usedOnce = p.usedOnce || {}; p.usedOnce[k] = 1; };
// Sanatruces: 2 dados adicionales al disparo de 1 unidad de arqueros activada dentro de su radio (1 vez por turno de su jugador)
export function archerBonus(D, s, u) { const k = 'sanat' + s.turn; if (!/arquer/i.test(C(D, u).name + ' ' + u.card) || !C(D, u).shooter || usedGen(s, u.owner, k) || !inRadius(D, s, u, 'archer_extra_dice:2')) return 0; useGen(s, u.owner, k); log(s, `${C(D, u).name} dispara con 2 dados adicionales (Sanatruces)`, {}); return 2; }
export function movePoints(D, s, u) {
  const c = C(D, u); let m = c.move; const g = genOf(D, s, u); const ok = genActive(s, u);
  if (armyFx(D, s, u.owner, 'cavalry_move_plus1') && c.mounted) m += 1;
  if (ok && u.gen && g.fx.includes('move_plus1') && g.fx.startsWith('unit:')) m += 1;
  if (u.stack === 'main') m += 1;
  if (u.paso) m += 1;
  if (inRadius(D, s, u, 'move_plus1_radius')) m += 1; // Rasparaganus: +1 UD de movimiento a las unidades de su radio
  if (u.ram) m = Math.max(1, m - 1);
  return m;
}
export function sectionsFront(u) { return 4 + u.ext.l + u.ext.r; }

// ---------- Estadísticas de combate ----------
// ctx: { charging, shooting, firstFight, vs (unidad contraria), sidesTouched: {front,left,right,back}, flankMod (cuando el atacante es a distancia) }
export function sidePenalty(t) { // t: conjunto de lados atacados {left,right,back,front}
  if (!t) return 0; let p = 0; if (t.left > 0) p += 1; if (t.right > 0) p += 1; if (t.back > 0) p += 2; return p;
}
export function attackStats(D, s, u, ctx = {}) {
  const c = C(D, u); let A, H;
  if (ctx.shooting) { A = H = c.rng[0] + (hasAb(D, s, u, 'jabalinas') && c.rng[0] === 0 ? 0 : 0); if (u.gen && genOf(D, s, u).fx === 'unit:jabalinas' && genActive(s, u)) { A = Math.max(A, 3); } }
  else { A = c.att[0]; H = c.att[1]; }
  const g = genOf(D, s, u);
  if (u.gen && genActive(s, u)) { A += g.att; H += g.att; }
  const gOk = genActive(s, u);
  if (u.garr && ctx.contact && ctx.vs && s.fort) { const hh = (x) => { const q = x.garr && s.fort.find(p => p.id === x.garr); return q ? (q.t === 'tower' || q.t === 'siege' ? 2 : 1) : 0; }; if (hh(u) > hh(ctx.vs)) { A += 1; H += 1; } }
  if (ctx.contact && ctx.vs && s.terrain?.length && tTouches(s, ctx.vs, 'ford') && !tTouches(s, u, 'ford')) { A += 1; H += 1; } // defensor en la orilla frente a quien sale del vado: altura = +1/+1 A (terrain p.5, p.9)
  if (u.brav && !ctx.shooting) { A += 1; H += 1; } // Bravura: +1/+1 de ataque cuerpo a cuerpo
  if (!ctx.shooting) {
    if (u.form === 'falange' && ctx.contact) { A += 1; H += 1; }
    if ((u.form === 'punta' || u.form === 'romb') && ctx.charging && ctx.firstFight) { A += 1; H += 1; }
    if (hasAb(D, s, u, 'embestir') && !u.crossed && ctx.charging && ctx.firstFight && ctx.vs && isInf(D, ctx.vs)) { A += 1; H += 1; }
    if (ctx.vs && isMounted(D, ctx.vs)) { const n = ((hasAb(D, s, u, 'lanceros') || hasAb(D, s, u, 'sarissas')) ? 1 : 0) + (u.form === 'falange' ? 1 : 0); A += n; H += n; } // Falange tiene Lanceros: modificadores acumulables contra montadas
    if (ctx.vs && onHill(s, u) && !onHill(s, ctx.vs) && !hasAb(D, s, ctx.vs, 'montaneses')) { A += 1; H += 1; } // Montañeses: sin penalización en combate en terreno inclinado → no sufren la ventaja de altura del rival
    if (u.gen && gOk && g.fx === 'charge_att_plus1' && ctx.charging) { A += 1; H += 1; }
  }
  const pen = Math.floor(u.wounds / 3) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);
  A = Math.max(1, A - pen); H = Math.max(1, H - pen);
  return [A, H];
}
export function defStats(D, s, u, ctx = {}) {
  const c = C(D, u); let Dd = c.def[0], E = c.def[1]; const g = genOf(D, s, u); const gOk = genActive(s, u);
  if (u.gen && gOk) { Dd += g.def; E += g.def; }
  if (inRadius(D, s, u, 'def_plus1_radius')) { Dd += 1; E += 1; }
  if (inRadius(D, s, u, 'def_plus1_0_radius')) { Dd += 1; } // Mebarsapes: +1/+0 de defensa (carta impresa)
  if (u.hero) { Dd += 1; E += 1; }
  if (u.noOff) { Dd -= 1; E -= 1; }
  if (u.brav) { Dd -= 1; E -= 1; }
  if (u.form === 'muro') { Dd += 1; E += 1; }
  if (inForest(s, u)) { Dd += 1; E += 1; }
  if (!ctx.shooting && (ctx.vs ? (ctx.frontOnly !== false && obstacleBetween(s, u, ctx.vs)) : nearDefense(s, u))) { Dd += 1; E += 1; } // zanja/barricada solo si se ataca a través de ella y sin ataque directo (terrain p.21)
  if (inVilla(s, u) && !(ctx.atk && ctx.vs && inVilla(s, ctx.vs))) { const b = ctx.shooting ? 2 : 1; Dd += b; E += b; } // atacar a un enemigo dentro de la villa estando en ella pierde la bonificación
  if (u.garr) { Dd += 1; E += 1; }
  if (u.garr && s.fort) { // muralla, torre, atalaya, torre de asedio: +2/+0 C al defensor (la torre lo pierde si la atacan desde el interior de la fortaleza)
    const q = s.fort.find(p => p.id === u.garr); let b = 2;
    if (q && q.t === 'tower' && ctx.vs && !ctx.shooting && !ctx.vs.climb && !ctx.vs.ram) { const mates = s.units.filter(x => x !== u && x.st !== 'dead' && x.placed && !x.garr && sameTeam(s, x.owner, u.owner)); if (mates.length) { const ay = mates.reduce((a, x) => a + x.y, 0) / mates.length; if ((ctx.vs.y - q.y) * (ay - q.y) > 0) b = 0; } }
    Dd += b;
  }
  if (u.form === 'cuadro') { if (ctx.vs && isMounted(D, ctx.vs) && !ctx.shooting) { Dd += 2; E += 2; } if (ctx.shooting) { Dd -= 1; E -= 1; } }
  // flanco/retaguardia
  let pen = 0;
  if (u.forced || u.st === 'flee') pen = 2 + (ctx.others ? 1 : 0); // p.15: forzada/huida = como retaguardia (−2), no acumulable con flanco/retaguardia; «otros enemigos atacando» (−1) es aparte
  else if (u.form === 'cuadro') pen = 0;
  else pen = ctx.sidePen || 0;
  Dd -= pen; E -= pen;
  if (u.st === 'flee' && !ctx.shooting) { /* ataque a unidad en huida: -2/-2 */ }
  return [Dd, E];
}
// nivel de altura: 0 suelo, 1 colina / muralla / villa-atalaya baja, 2 torre (atalaya, torre de asedio)
export function levelOf(s, u) { if (u.garr && s.fort) { const q = s.fort.find(p => p.id === u.garr); if (q) return q.t === 'tower' || q.t === 'siege' ? 2 : 1; } return onHill(s, u) ? 1 : 0; }
export function shootHigher(s, a, d) { return levelOf(s, a) > levelOf(s, d); }
export function moralValue(D, s, u, ctx = {}) {
  const c = C(D, u); let m = c.moral; const g = genOf(D, s, u); const p = s.players[u.owner]; const gOk = genActive(s, u);
  if (u.gen && gOk) m += g.moral;
  if (!u.gen && inRadius(D, s, u)) m += 1;
  m -= u.wounds; if (u.st !== 'ok') m -= 1; if (u.hero) m += 1; if (u.noOff) m -= 1;
  m -= u.ext.l + u.ext.r;
  if (s.cfg.opts?.flancos) { // Flancos protegidos: trabada con ataques solo al frente y amigas pegadas (<0.4 UD) en el flanco
    const ls = s.links.filter(l => l.a === u.id || l.b === u.id);
    if (ls.length && ls.every(l => { const tt = l.b === u.id ? l.tb : l.ta; return !(tt.left || tt.right || tt.back); })) {
      const sides = new Set(); for (const o of s.units) { if (o === u || isFoe(s, o.owner, u.owner) || o.st === 'dead' || !o.placed) continue; if (G.distUnitToUnit(u, o) < 0.4) { const sd = G.sideOf(u, o); if (sd === 'left' || sd === 'right') sides.add(sd); } }
      m += sides.size; }
  }
  if (genDown(s, u.owner)) m -= 1;
  { let sp = ctx.sidePen || 0; if (ctx.sidePen !== undefined && (u.forced || u.st === 'flee')) sp = 2 + (ctx.others ? 1 : 0); else if (u.form === 'cuadro') sp = 0; m -= sp; } // marcha forzada / huida: todos los lados son retaguardia (-2 moral)
  if (u.ext.l + u.ext.r) { }
  const op = s.players[s.active];
  if (s.active === u.owner) m += p.buen * 2 + (s.flags.dioses === u.owner ? 1 : 0);
  if (isFoe(s, s.active, u.owner)) m -= op.mal * 2;
  m += ctx.mod || 0;
  return m;
}
// chequeo de moral: devuelve true si PASA
export function moralCheck(D, s, u, ctx = {}) {
  const p = s.players[u.owner]; const m = moralValue(D, s, u, ctx);
  if (p.autoMoral && p.autoMoral === s.turn + ':' + s.active && inRadius(D, s, u, 'once_auto_moral_radius')) return { pass: true, r: 1, m, auto: true }; // Calgacos
  let r = d6(s);
  const g = genOf(D, s, u); const gOk = genActive(s, u);
  const ok = (r) => r === 1 || r <= m;
  if (!ok(r) && gOk && g.fx === 'reroll_moral_per_turn' && u.gen && !p.usedOnce['rm' + s.turn]) { p.usedOnce['rm' + s.turn] = 1; r = d6(s); }
  if (!ok(r) && gOk && g.fx === 'ignore_first_moral_fail' && u.gen && !p.usedOnce.ifm) { p.usedOnce.ifm = 1; return { pass: true, r, m, ignored: true }; }
  return { pass: ok(r), r, m };
}
