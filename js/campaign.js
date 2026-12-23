// ONUS! — Modo campaña oficial (libro de campañas). Lógica pura: sin DOM.
// Estado: { id, human:0|1, army:[[{uid,card,vet,hero}],[...]], vp:[0,0], wins:[0,0], node, col, hist:[], over:null, uid, dead:{} }
// Definición (data/campaigns.json): { id, name, desc, sides:[{name,faction}], start:[pts,pts]|null, mode:'linear'|'ladder', battles:[...], mult }
import { allowUnit, autoArmy } from './core.js';
const R10 = (n) => Math.ceil(n / 10) * 10;
export const LOSS_VP = (d) => d >= 6 ? 0 : d >= 4 ? 1 : d >= 2 ? 2 : d === 1 ? 4 : d === 0 ? 6 : 8;
export const VET_MUL = [1, 1, 1]; // el coste de reclutamiento no cambia con la experiencia

export function newCampaign(def, human, armies) {
  const st = { id: def.id, human, army: [[], []], vp: [0, 0], wins: [0, 0], node: 0, col: 1, hist: [], over: null, uid: 1, dead: {}, pending: null, mult: def.mult || 1 };
  (armies || [[], []]).forEach((ids, side) => ids.forEach(c => st.army[side].push({ uid: st.uid++, card: c, vet: 0, hero: false })));
  return st;
}
// Unidades que no podrán usarse en ninguna de las batallas que quedan (restricciones de escenario): se pueden reemplazar por otras de igual o menor coste
const rulesOf = (b, side) => (side ? b.rb : b.ra) || {};
export function unusable(D, def, st, side) {
  const rest = def.battles.slice(st.node); if (!rest.length) return [];
  return st.army[side].filter(u => { const du = D.list.find(x => x.id === u.card); return du && rest.every(b => !allowUnit(D, du, rulesOf(b, side))); });
}
export function swapChoices(D, def, st, side, uid) {
  const u = st.army[side].find(x => x.uid === uid); if (!u) return []; const cost = D.units[u.card].cost, rest = def.battles.slice(st.node); const fs = def.sides[side].factions || [def.sides[side].faction];
  return D.list.filter(x => (fs.includes(x.faction) || x.faction === 'Mercenarios') && !D.units[x.id].art && x.cost <= cost && rest.some(b => allowUnit(D, x, rulesOf(b, side)))).sort((a, b) => b.cost - a.cost);
}
export function swapUnit(D, def, st, side, uid, card) {
  const u = st.army[side].find(x => x.uid === uid); if (!u || !swapChoices(D, def, st, side, uid).some(x => x.id === card)) throw new Error('sustitución no válida');
  u.card = card; u.vet = 0; u.hero = false; return u;
}
export function aiSwap(D, def, st, side, rnd) { // la IA reemplaza por la unidad permitida de mayor coste que no supere el original
  for (const u of unusable(D, def, st, side)) { const ch = swapChoices(D, def, st, side, u.uid); if (ch.length) { const top = ch.filter(x => x.cost === ch[0].cost); swapUnit(D, def, st, side, u.uid, top[Math.floor((rnd ? rnd() : 0) * top.length)].id); } }
}
export const armyCost = (D, list) => list.reduce((a, u) => a + D.units[u.card].cost, 0);

// ---- Batalla actual: aplica modificadores de columna (ladder) y multiplicador ----
export function battleAt(def, st, D) {
  const b = def.battles[st.node]; if (!b) return null;
  const col = ['L', 'C', 'R'][st.col == null ? 1 : st.col];
  const m = (b.col && b.col[col]) || {};
  const mul = st.mult || 1;
  let lims = (b.lims || [0, 0]).map((v, i) => Math.round((v + ((m.lim || [0, 0])[i] || 0)) * mul));
  if (b.grow && D) lims = lims.map((v, i) => b.grow[i] != null ? Math.round(armyAvail(D, st, i) + b.grow[i] * mul) : v);
  if (st.grantedAt === st.hist.length && st.glims) return { ...b, col, lims: st.glims, lead: (b.lead || [null, null]).map((v, i) => v == null ? null : v <= 1 ? v : Math.round((v + ((m.cv || [0, 0])[1 - i] || 0)) * mul)), auto: b.auto ? b.auto.map(v => v == null ? null : v <= 1 ? v : Math.round(v * mul)) : null, side: b.order || [0, 1], points: Math.max(...st.glims, 500), notesCol: m.note || '' };
  if (b.choose) { const pk = st.pick && st.pickAt === st.hist.length ? st.pick : b.choose[1]; lims = lims.map(() => Math.round(pk * mul)); }
  if (b.give && D) lims = lims.map((v, i) => b.give[i] ? Math.round(b.give[i].reduce((a, c) => a + D.units[c].cost, 0) * (1 + (D.gens[genFor(st, b.gens[i])]?.pct || 0) / 100)) : v);
  const lead = (b.lead || [null, null]).map((v, i) => v == null ? null : v <= 1 ? v : Math.round((v + ((m.cv || [0, 0])[1 - i] || 0)) * mul));
  const auto = b.auto ? b.auto.map(v => v == null ? null : v <= 1 ? v : Math.round(v * mul)) : null;
  return { ...b, col, lims, lead, auto, side: b.order || [0, 1], points: Math.max(...lims, 500), notesCol: m.note || '' };
}

// ---- Resultado de la batalla: s = estado final del motor ----
// Devuelve el reparto de bajas por bando (por uid) y las pérdidas
export function readBattle(D, s, bat) {
  const piles = [{ dead: [], fled: [], low: [], ok: [], used: [] }, { dead: [], fled: [], low: [], ok: [], used: [] }];
  for (const u of s.units) {
    if (!u.cuid || u.gen) continue; const side = bat.side[u.owner]; const P = piles[side]; P.used.push(u.cuid);
    const c = D.units[u.card]; const left = c.life + (u.reinf ? 2 : 0) - (u.wounds || 0);
    if (u.st === 'dead' && !u.fled) P.dead.push(u.cuid);
    else if (u.st === 'dead' && u.fled || u.st === 'flee') P.fled.push(u.cuid);
    else if (left <= 2) P.low.push(u.cuid);
    else P.ok.push({ uid: u.cuid, vet: u.vet || 0, hero: !!u.hero });
  }
  return piles;
}

// ---- Cierra la batalla: PV, pérdidas, ascensos. Deja st.pending con la fase de reemplazos ----
export function settle(D, def, st, s, bat, winnerSide, extra = {}) {
  const piles = readBattle(D, s, bat); const loss = piles.map(p => p.dead.length + p.fled.length + p.low.length);
  if (bat.refugeTo) { st.flags = st.flags || {}; const sd = bat.refugeSide ?? 0; st.flags['refug_' + bat.refugeTo] = piles[sd].fled.map(uid => st.army[sd].find(x => x.uid === uid)).filter(Boolean).map(cu => ({ card: cu.card, vet: cu.vet || 0, hero: !!cu.hero })); }
  const loser = 1 - winnerSide; const vp = [0, 0];
  vp[winnerSide] = 10; vp[loser] = LOSS_VP(loss[loser] - loss[winnerSide]);
  if (bat.vpDefer) { st.flags = st.flags || {}; st.flags[bat.vpDefer] = winnerSide; vp[0] = vp[1] = 0; }
  if (bat.vpPair) { const w1 = (st.flags || {})[bat.vpPair]; if (w1 === winnerSide) { vp[winnerSide] = 15; } else { vp[0] = vp[1] = 0; vp[bat.persianSide ?? 0] = 7; } }
  st.vp[0] += vp[0]; st.vp[1] += vp[1]; st.wins[winnerSide]++;
  // experiencia obtenida en la batalla (todas las unidades que sobreviven en el montón 3, o en 1-2 de vida y siguen)
  for (let side = 0; side < 2; side++) for (const u of s.units) {
    if (bat.side[u.owner] !== side || !u.cuid || u.gen) continue; const cu = st.army[side].find(x => x.uid === u.cuid); if (!cu) continue;
    if (u.st !== 'dead') { cu.vet = Math.max(cu.vet || 0, u.vet || 0); if (u.hero) cu.hero = true; }
  }
  // generales muertos no se reutilizan
  const deadGen = [null, null];
  for (const u of s.units) if (u.gen && u.st === 'dead') { const side = bat.side[u.owner]; const g = bat.gens[side]; if (g && g !== 'sine-nomine') { st.dead[g] = true; deadGen[side] = g; } }
  // unidades que no pueden volver: eliminadas → fuera del ejército (recomprables a coste completo); huidas/diezmadas → "indisponibles" (recuperables a mitad de coste)
  const rec = [[], []];
  for (let side = 0; side < 2; side++) {
    const P = piles[side];
    for (const uid of P.dead) { const i = st.army[side].findIndex(x => x.uid === uid); if (i >= 0) { rec[side].push({ ...st.army[side][i], state: 'dead' }); st.army[side].splice(i, 1); } }
    for (const uid of [...P.fled, ...P.low]) { const cu = st.army[side].find(x => x.uid === uid); if (cu) { cu.hurt = true; rec[side].push({ ...cu, state: 'hurt' }); } }
  }
  // ascenso del vencedor: 2 unidades (normal → veterana → élite) entre las que han combatido y siguen en pie
  // «El vencedor de cada batalla puede ascender 2 unidades normales a veteranas, o de veteranas a élites, a su elección»: elige el jugador (extra.promoPick); la IA, la de mayor coste
  const eligible = piles[winnerSide].ok.map(o => st.army[winnerSide].find(x => x.uid === o.uid)).filter(Boolean);
  const promo = [];
  if (extra.promoPick) { for (const uid of extra.promoPick) { if (promo.length >= 2) break; const cu = eligible.find(x => x.uid === uid); if (cu && (cu.vet || 0) < 2 && !promo.includes(uid)) { cu.vet = (cu.vet || 0) + 1; promo.push(uid); } } }
  else { eligible.sort((a, b) => (D.units[b.card].cost - D.units[a.card].cost)); for (const cu of eligible) { if (promo.length >= 2) break; if ((cu.vet || 0) < 2) { cu.vet = (cu.vet || 0) + 1; promo.push(cu.uid); } } }
  const repl = bat.repl.map((r, side) => (side === winnerSide ? r[1] : r[0]) || 0).map(v => Math.round(v * (st.mult || 1)));
  if (bat.replDyn != null && winnerSide === bat.replDyn) { const f = 1 - winnerSide; const val = piles[f].dead.length || piles[f].fled.length ? [...piles[f].dead, ...piles[f].fled.map(u => ({ half: u }))] : []; let pts = 0; for (const u of s.units) if (bat.side[u.owner] === f && !u.gen && u.st === 'dead') pts += D.units[u.card].cost * (u.fled ? 0.5 : 1); repl[winnerSide] = Math.round(pts / 10) * 10; }
  st.last = { node: st.node, winner: winnerSide, loss, vp, repl, rec, promo, deadGen, why: extra.why || '' };
  st.pending = { repl: repl.slice(), rec };
  st.hist.push({ node: st.node, battle: bat.id, winner: winnerSide, loss, vp, col: bat.col });
  return st.last;
}
// Unidades del vencedor entre las que se puede elegir el ascenso (en pie, sin ser ya élite)
export function promoOptions(D, st, s, bat, winnerSide) { const piles = readBattle(D, s, bat); return piles[winnerSide].ok.map(o => st.army[winnerSide].find(x => x.uid === o.uid)).filter(cu => cu && (cu.vet || 0) < 2); }
export const hurtCost = (D, u) => R10(D.units[u.card].cost / 2);
export const fullCost = (D, u) => D.units[u.card].cost;

// ---- Reemplazos: compra del jugador (o voraz de la IA). choices: [{uid, mode:'hurt'|'dead'}], news: [cardId] ----
export function buyReplacements(D, st, side, picks) {
  let pts = st.pending.repl[side]; const rep = [];
  for (const k of picks) {
    if (k.uid != null) {
      const r = st.pending.rec[side].find(x => x.uid === k.uid); if (!r) continue;
      const c = r.state === 'hurt' ? hurtCost(D, r) : fullCost(D, r); if (c > pts) continue; pts -= c;
      if (r.state === 'hurt') { const cu = st.army[side].find(x => x.uid === r.uid); if (cu) { delete cu.hurt; rep.push(r.uid); } }
      else { st.army[side].push({ uid: st.uid++, card: r.card, vet: 0, hero: false }); rep.push(r.uid); }
      r.bought = true;
    } else if (k.card) { const c = D.units[k.card].cost; if (c > pts) continue; pts -= c; st.army[side].push({ uid: st.uid++, card: k.card, vet: 0, hero: false }); rep.push(k.card); }
  }
  st.pending.repl[side] = pts; return rep;
}
// Compra voraz de la IA: primero recuperar diezmadas (baratas), luego eliminadas, luego nuevas del mismo tipo
export function aiReplacements(D, st, side, avoid) {
  const picks = []; let pts = st.pending.repl[side];
  const list = st.pending.rec[side].slice().sort((a, b) => (a.state === 'hurt' ? hurtCost(D, a) : fullCost(D, a)) - (b.state === 'hurt' ? hurtCost(D, b) : fullCost(D, b)));
  const byVal = (r) => D.units[r.card].cost * (1 + (r.vet || 0) * 0.3);
  list.sort((a, b) => byVal(b) / (b.state === 'hurt' ? hurtCost(D, b) : fullCost(D, b)) - byVal(a) / (a.state === 'hurt' ? hurtCost(D, a) : fullCost(D, a)));
  for (const r of list) { const c = r.state === 'hurt' ? hurtCost(D, r) : fullCost(D, r); if (c <= pts) { picks.push({ uid: r.uid }); pts -= c; } }
  return buyReplacements(D, st, side, picks);
}
export function endReplacements(st) { // los puntos sobrantes se pierden; las unidades huidas/diezmadas no recuperadas causan baja definitiva
  for (const side of [0, 1]) st.army[side] = st.army[side].filter(u => !u.hurt);
  st.pending = null;
}

// ---- Avanza: siguiente batalla o final ----
export function advance(D, def, st) {
  const last = st.hist[st.hist.length - 1]; const w = last.winner; const b = def.battles[last.node];
  // rendición: un bando sin puntos para desplegar
  const need = (side) => { const nb = nextNode(def, st, w, b); return nb == null ? 0 : (battleAt(def, { ...st, node: nb.node, col: nb.col }).lims[side] || 0); };
  const nn = nextNode(def, st, w, b);
  st.essW = st.essW || {}; if (b.essential) st.essW[b.id] = w;
  if (def.essential && def.essential.every(id => st.essW[id] === w) && def.essential.includes(b.id)) return finish(def, st, { kind: 'decisive', winner: w, why: 'Ha ganado todas las batallas esenciales de la campaña.' });
  if (b.endIf && b.endIf[w] != null) { return finish(def, st, { kind: 'decisive', winner: w, why: b.endIf[w] }); }
  if (nn && nn.end) return finish(def, st, { kind: 'decisive', winner: nn.end.winner, why: nn.end.why });
  if (nn) {
    if (def.noPoints) { st.node = nn.node; st.col = nn.col; return null; }
    for (let side = 0; side < 2; side++) { const lim = battleAt(def, { ...st, node: nn.node, col: nn.col }).lims[side]; if (lim > 0 && armyAvail(D, st, side) < Math.min(lim, 300)) return finish(def, st, { kind: 'total', winner: 1 - side, why: 'Rendición: no hay puntos de ejército para desplegar la siguiente batalla.' }); }
    st.node = nn.node; st.col = nn.col; return null;
  }
  if (def.winLast) return finish(def, st, { kind: 'decisive', winner: w, why: 'Quien gana la última batalla gana la campaña.' });
  return finish(def, st, finalByPoints(st, D));
}
export const armyAvail = (D, st, side) => st.army[side].filter(u => !u.hurt).reduce((a, u) => a + D.units[u.card].cost, 0);
function nextNode(def, st, winner, b) {
  if (def.mode === 'ladder') {
    // Cartago (lado 0) gana → columna izquierda; Roma (lado 1) → derecha
    let col = st.col; if (st.node === 0) col = winner === 0 ? 0 : 2; else col = Math.max(0, Math.min(2, col + (winner === 0 ? -1 : 1)));
    const node = st.node + 1; const nb = def.battles[node]; if (!nb) return null;
    if (nb.onlyCols && !nb.onlyCols.includes(['L', 'C', 'R'][col])) { const endW = nb.endCol?.[['L', 'C', 'R'][col]]; if (endW) return { end: endW }; col = Math.max(0, Math.min(2, col)); }
    if (nb.endCol && nb.endCol[['L', 'C', 'R'][col]]) return { end: nb.endCol[['L', 'C', 'R'][col]] };
    return { node, col };
  }
  const nx = b.next ? b.next[winner] : st.node + 1; if (nx == null || nx < 0 || !def.battles[nx]) return null; return { node: nx, col: b.setCol ? (winner === 1 ? 2 : 0) : 1 };
}
export function finalByPoints(st, D) {
  const d = st.vp[0] - st.vp[1];
  let w = d > 0 ? 0 : d < 0 ? 1 : st.wins[0] > st.wins[1] ? 0 : st.wins[1] > st.wins[0] ? 1 : null;
  if (w == null) { const av = D ? [0, 1].map(i => armyAvail(D, st, i)) : [0, 0]; w = av[1] > av[0] ? 1 : 0; return { kind: 'marginal', winner: w, why: 'Empate a puntos y batallas: gana el mayor ejército.', tie: true }; }
  return { kind: Math.abs(d) > 20 ? 'tactical' : 'marginal', winner: w, why: `Puntos de victoria ${st.vp[0]}–${st.vp[1]}` };
}
export function finish(def, st, r) { st.over = r; return r; }
export const KIND_NAME = { total: 'Victoria Total', decisive: 'Victoria Decisiva', tactical: 'Victoria Táctica', marginal: 'Victoria Marginal' };

// ---- Ejército IA / selección de unidades para la batalla ----
// rules.avail = unidades disponibles por carta (excluye las indisponibles)
export function availMap(st, side) { const m = {}; for (const u of st.army[side]) if (!u.hurt) m[u.card] = (m[u.card] || 0) + 1; return m; }
// elige uids concretos (preferencia: veteranas/élite/héroes) para una lista de cartas
export function pickUids(st, side, cards) {
  const pool = st.army[side].filter(u => !u.hurt).slice().sort((a, b) => ((b.vet || 0) * 2 + (b.hero ? 1 : 0)) - ((a.vet || 0) * 2 + (a.hero ? 1 : 0)));
  const used = new Set(); const out = [];
  for (const c of cards) { const u = pool.find(x => x.card === c && !used.has(x.uid)); if (u) { used.add(u.uid); out.push(u); } }
  return out;
}
export function toPlayerUnits(list) { return { units: list.map(u => u.card), exp: list.map(u => ({ vet: u.vet || 0, hero: !!u.hero, uid: u.uid })) }; }

// ---- General: si el titular murió antes, se usa Sine nomine ----
export const genFor = (st, g) => (g && st.dead[g] ? 'sine-nomine' : g || 'sine-nomine');

// Ejército inicial de la IA (valor aleatorio dentro del tope)
export function initialArmy(D, rnd, faction, pts, avoidRules) {
  const pool = D.list.filter(u => (u.faction === faction || u.faction === 'Mercenarios') && !D.units[u.id].art);
  const out = []; let cost = 0, g = 0;
  while (g++ < 400) { const c = pool.filter(u => cost + u.cost <= pts); if (!c.length) break; const u = c[Math.floor(rnd() * c.length)]; out.push(u.id); cost += u.cost; }
  return out;
}

// Recluta gratuita (campañas sin ejército inicial o refuerzos fijos del libro)
export function recruit(D, st, side, def, pts, rnd, cards) {
  const add = []; if (cards) cards.forEach(c => add.push(c));
  if (pts > 0) { const pool = D.list.filter(u => def.sides[side].factions.includes(u.faction) && !D.units[u.id].art); let left = pts, g = 0; while (g++ < 200) { const c = pool.filter(u => u.cost <= left); if (!c.length) break; const u = c[Math.floor(rnd() * c.length)]; add.push(u.id); left -= u.cost; } }
  for (const c of add) st.army[side].push({ uid: st.uid++, card: c, vet: 0, hero: false });
  return add;
}

// Fuerzas fijas del libro al comenzar la batalla (campañas sin ejército inicial: Gladiadores).
// give[i] = lista de cartas gratis; grow[i] = puntos libres que se reclutan para ese bando (acumulados en su ejército);
// el bando sin ejército persistente (noPoints, lado 1) se rehace en cada batalla con los límites de la batalla.
export function grants(D, def, st, bat, rnd) {
  if (st.grantedAt === st.hist.length) return null;
  const out = [[], []], levyOut = [[], []], refCost = [0, 0];
  for (const i of [0, 1]) if (i !== st.human) aiSwap(D, def, st, i, rnd);
  for (const i of [0, 1]) {
    const rules = (i ? bat.rb : bat.ra) || {};
    const ok = u => allowUnit(D, u, rules);
    if ((def.noPoints && i === 1) || (bat.fresh && bat.fresh[i] != null)) st.army[i] = [];
    const cards = bat.give && bat.give[i] ? bat.give[i] : null;
    let pts = bat.fresh && bat.fresh[i] != null ? bat.fresh[i] * (st.mult || 1) : bat.grow && bat.grow[i] != null ? bat.grow[i] * (st.mult || 1) : (def.noPoints && i === 1 && !cards ? bat.lims[1] : 0);
    if (cards) out[i].push(...recruit(D, st, i, def, 0, rnd, cards));
    if (bat.refugeFrom && i === (bat.refugeSide ?? 0)) { const R = (st.flags || {})['refug_' + bat.id] || []; for (const r of R) { st.army[i].push({ uid: st.uid++, card: r.card, vet: r.vet, hero: r.hero }); out[i].push(r.card); } refCost[i] = R.reduce((a, r) => a + D.units[r.card].cost, 0); }
    if (bat.extra && bat.extra[i]) for (const c of bat.extra[i]) { st.army[i].push({ uid: st.uid++, card: c, vet: 0, hero: false }); out[i].push(c); }
    if (pts > 0) {
      const pool = D.list.filter(u => def.sides[i].factions.includes(u.faction) && !D.units[u.id].art && ok(u)); let left = pts, g = 0;
      while (g++ < 200) { const c = pool.filter(u => u.cost <= left); if (!c.length) break; const u = c[Math.floor(rnd() * c.length)]; st.army[i].push({ uid: st.uid++, card: u.id, vet: 0, hero: false }); out[i].push(u.id); left -= u.cost; }
    }
  }
  // leva forzosa si el ejército disponible no cubre las reglas del escenario
  for (const i of [0, 1]) {
    const lim = bat.give && bat.give[i] ? 0 : bat.lims[i]; if (!(lim > 0)) continue;
    const base = { faction: def.sides[i].faction, factions: def.sides[i].factions, ...((i ? bat.rb : bat.ra) || {}) };
    const gen = genFor(st, bat.gens[i]); const sd = { rng: Math.floor(rnd() * 1e9) };
    const ids = autoArmy(D, sd, base.faction, lim, gen, { ...base, avail: availMap(st, i) });
    const cost = ids.reduce((a, c) => a + D.units[c].cost, 0);
    if (cost < lim * .6) { const alt = autoArmy(D, sd, base.faction, lim, gen, base); levyOut[i] = levy(st, i, alt); }
  }
  st.grantedAt = st.hist.length; st.glims = bat.lims.map((v, i) => v + refCost[i]);
  return { give: out, levy: levyOut };
}

// Leva forzosa: si el ejército de campaña no cubre lo que exige el escenario, las cartas que faltan se añaden gratis
export function levy(st, side, cards) {
  const have = availMap(st, side); const add = [];
  for (const c of cards) { if (have[c] > 0) { have[c]--; continue; } st.army[side].push({ uid: st.uid++, card: c, vet: 0, hero: false }); add.push(c); }
  return add;
}

// Parámetros del motor (por propietario) a partir de una batalla de campaña
export function engineCfg(bat) {
  const o = bat.side; const has = (a) => a && a.some(x => x != null);
  return { march: bat.march != null ? o.indexOf(bat.march) : undefined, cityGate: bat.cityGate != null ? o.indexOf(bat.cityGate) : undefined, unitZone: bat.unitZone ? [0, 1].map(i => bat.unitZone[o[i]] || null) : undefined, placeTerrain: bat.placeTerrain ? bat.placeTerrain.map(e => { const { side, ...r } = e; return { ...r, owner: e.dice ? -1 : o.indexOf(side) }; }) : undefined, lead: has(bat.lead) ? [0, 1].map(i => bat.lead[o[i]]) : undefined, auto: has(bat.auto) ? [0, 1].map(i => bat.auto[o[i]]) : undefined, deploySeq: bat.deploySeq != null ? o.indexOf(bat.deploySeq) : undefined, lakes: bat.lakes || undefined, dism: bat.dism ? [0, 1].map(i => !!bat.dism[o[i]]) : undefined, dismWall: bat.dismWall || undefined, zoneSet: bat.zones ? [0, 1].map(i => bat.zones[o[i]] || null) : undefined, zoneTrim: bat.trim ? [0, 1].map(i => bat.trim[o[i]] || null) : undefined, events: bat.events ? bat.events.map(e => { const { side, ...r } = e; return { ...r, owner: e.dice ? -1 : o.indexOf(side) }; }) : undefined, genDeath: bat.genDeath ? [0, 1].map(i => !!bat.genDeath[o[i]]) : undefined, deckEnd: bat.deckEnd ? { n: bat.deckEnd.n, winner: o.indexOf(bat.deckEnd.side) } : undefined };
}
