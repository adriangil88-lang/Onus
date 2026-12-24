// Oráculo 14: DECISIONES DEL JUGADOR en cargas Impetuosas y en Ataque Combinado (libro p.38 «Impetuosas»; evento «Ataque Combinado»: «El defensor decide a quién ataca»).
// IDs: I1-ORDEN (varias impetuosas: ventana para que el jugador elija cuál carga primero; la IA no pregunta; se respeta el orden elegido), I2-OBLIGA (cargan estén o no activadas),
// I3-MAXSEC (cargan «con el máximo número de secciones» posible contra el objetivo), I4-ESTRUCTURA (no se carga contra unidades dentro de estructuras), I5-OBJETIVO (con varios enemigos a distancia el jugador elige: ventana),
// C1-COMBO (Ataque Combinado: ventana al defensor con las dos opciones; las heridas van solo a la elegida; la aliada queda sin combatir), C2-COMBO-IA (sin humano: el defensor ataca a una de las dos y se anuncia).
import fs from 'fs'; import path from 'path';
export const FUERA14 = [
  'El orden de varias cargas impetuosas de la IA es por identificador (el libro no lo aclara y no cambia el resultado salvo bloqueos entre cargas): no sale del autoaprendizaje todavía',
  'Ataque Combinado jugado por el DEFENSOR: el atacante enemigo elige entre la principal y la aliada; solo se prueba jugado por el atacante; jugado por el defensor usa el mismo código pero no se verifica por separado',
  'Moral de la unidad aliada herida por el ataque del defensor: el motor hace chequeo normal sin modificadores de lado; el libro no detalla penalizadores para ese caso (sin verificar)',
  'Impetuosas con varias variantes de contacto del mismo número de secciones: el motor elige la primera (IA: muestreo por pesos); el libro no distingue entre ellas',
];
export function runOracle14(root, { makeData, engine, K, M, T }) {
  const V = {}; const COV = { i: 0, c: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const mk = (seed) => { const pts = 1000; const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const copy = (s) => JSON.parse(JSON.stringify(s));
  const plain = (s, o) => s.units.filter(u => u.owner === o && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele);
  const T0 = { front: 1, back: 0, left: 0, right: 0 };
  // ---- C1/C2: Ataque Combinado ----
  for (let seed = 1; seed <= 12; seed++) {
    const s0 = mk(seed); const a1 = plain(s0, 0)[0], a2 = plain(s0, 0)[1], d = plain(s0, 1)[0]; if (!a1 || !a2 || !d) continue;
    d.x = 10; d.y = 10; d.a = Math.PI / 2; a1.x = 9.7; a1.y = 9.3; a1.a = -Math.PI / 2; a2.x = 10.3; a2.y = 9.3; a2.a = -Math.PI / 2; for (const u of s0.units) if (![a1, a2, d].includes(u) && u.placed) { u.x = 2; u.y = 2; }
    const l1 = M.addLink(s0, a1.id, d.id, T0, T0); M.addLink(s0, a2.id, d.id, T0, T0);
    const fightOf = (s) => ({ type: 'melee', atk: a1.id, def: d.id, evs: [{ id: 'ataque-combinado', by: 0 }], rand: null, link: s.links.find(l => l.a === a1.id && l.b === d.id) });
    // ventana
    { const s = copy(s0); s.ask = [1]; s._dec = []; s._di = 0; let ex = null; try { K.resolveMelee(D, s, fightOf(s)); } catch (e) { ex = e; }
      if (!(ex instanceof K.NeedDecision) || ex.d.key !== 'combo') viol('C1-COMBO', 'el defensor humano no recibe la ventana «combo» para elegir a quién ataca');
      else if (ex.d.who !== 1 || JSON.stringify([...ex.d.info.opts].sort()) !== JSON.stringify([a1.id, a2.id].sort())) viol('C1-COMBO', 'la ventana no ofrece exactamente la unidad principal y la aliada al jugador defensor: ' + JSON.stringify(ex.d.info)); }
    for (const [pick, other] of [[a2, a1], [a1, a2]]) { const s = copy(s0); s.ask = [1]; s._dec = [pick.id]; s._di = 0; COV.c++; try { K.resolveMelee(D, s, fightOf(s)); } catch (e) { viol('C1-COMBO', e.message.slice(0, 80)); continue; }
      const P = s.units.find(u => u.id === pick.id), O = s.units.find(u => u.id === other.id), A2 = s.units.find(u => u.id === a2.id);
      if (O.wounds > 0 && O.st !== 'dead' || O.st === 'dead' && O.id !== d.id) viol('C1-COMBO', `el defensor ataca a ${pick.id} pero ${other.id} recibe heridas (${O.wounds})`);
      if (!A2.fought) viol('C1-COMBO', 'la unidad aliada que suma su ataque queda libre para otro combate');
      const k = pick.id === a2.id ? 'hiere_aliada' : 'hiere_principal'; COV[k] = (COV[k] || 0) + (P.wounds > 0 || P.st === 'dead' ? 1 : 0); }
    // IA: sin humano
    { const s = copy(s0); s.ask = []; try { K.resolveMelee(D, s, fightOf(s)); } catch (e) { viol('C2-COMBO-IA', 'sin humano no debe preguntar: ' + e.message.slice(0, 60)); continue; } if (!s.log.some(l => /dirige su ataque contra/.test(l.msg || ''))) viol('C2-COMBO-IA', 'la decisión del defensor no se anuncia en el registro'); }
  }
  // ---- I1..I5: cargas impetuosas ----
  for (let seed = 1; seed <= 8; seed++) {
    const s0 = mk(seed + 40); const r = plain(s0, 0), e = plain(s0, 1); if (r.length < 3 || e.length < 3) continue;
    r[0].card = 'mercenarios-gaesatai'; r[1].card = 'mercenarios-berserkir'; for (const u of s0.units) if (u.placed && ![r[0], r[1], e[0], e[1]].includes(u)) { u.x = 3; u.y = 2; }
    r[0].x = 4; r[0].y = 11; r[0].a = -Math.PI / 2; r[1].x = 9; r[1].y = 11; r[1].a = -Math.PI / 2; e[0].x = 4; e[0].y = 8.8; e[0].a = Math.PI / 2; e[1].x = 9; e[1].y = 8.8; e[1].a = Math.PI / 2;
    for (const u of [r[0], r[1], e[0], e[1]]) { u.wounds = 0; u.st = 'ok'; u.act = false; u.mode = null; u.forced = false; } s0.active = 0; s0.phase = 'activation'; s0.pending = null;
    const ids = [r[0].id, r[1].id];
    // IA / sin humano: no pregunta, ambas cargan aunque no estén activadas
    { const s = copy(s0); s.ask = []; try { engine.apply(D, s, { t: 'next' }); } catch (x) { viol('I1-ORDEN', 'sin humano no debe preguntar el orden: ' + x.message.slice(0, 60)); continue; } COV.i++;
      for (const id of ids) { if (!s.links.some(l => l.a === id || l.b === id)) viol('I2-OBLIGA', `${id} (impetuosa, no activada) no carga obligatoriamente`); } }
    // humano: ventana de orden, orden respetado, máximo de secciones
    for (const first of ids) { const s = copy(s0); s.ask = [0]; try { engine.apply(D, s, { t: 'next' }); } catch (x) { viol('I1-ORDEN', x.message.slice(0, 60)); continue; }
      if (s.pending?.key !== 'impOrder') { viol('I1-ORDEN', 'con dos impetuosas obligadas a cargar el humano no elige el orden'); continue; }
      if (JSON.stringify([...s.pending.info.opts].sort()) !== JSON.stringify([...ids].sort())) viol('I1-ORDEN', 'la ventana de orden no ofrece las dos unidades');
      const maxOf = {}; { const c = copy(s0); const mv = (x) => x; for (const id of ids) { const u = c.units.find(x => x.id === id); const o = M.chargeOptions(D, c, u, 99); for (const q of o) maxOf[id + '>' + q.target] = Math.max(maxOf[id + '>' + q.target] || 0, q.dice); } }
      try { engine.apply(D, s, { t: 'decide', v: first }); } catch (x) { viol('I1-ORDEN', 'tras elegir: ' + x.message.slice(0, 60)); continue; }
      let g = 0; while (s.pending?.kind === 'decide' && g++ < 5) { const p = s.pending; engine.apply(D, s, { t: 'decide', v: p.info.opts[0].id ?? p.info.opts[0] }); }
      const firstIdx = s.log.findIndex(l => JSON.stringify(l).includes(first)); const secondId = ids.find(x => x !== first); const secondIdx = s.log.findIndex(l => JSON.stringify(l).includes(secondId) && /carg/i.test(JSON.stringify(l)));
      if (firstIdx >= 0 && secondIdx >= 0 && secondIdx < s.log.findIndex(l => JSON.stringify(l).includes(first) && /carg/i.test(JSON.stringify(l)))) viol('I1-ORDEN', `se eligió que cargue ${first} primero pero cargó antes ${secondId}`);
      for (const id of ids) { const ln = s.links.find(l => l.a === id || l.b === id); if (!ln) { viol('I2-OBLIGA', `${id} no carga`); continue; } const other = ln.a === id ? ln.b : ln.a; const na = ln.a === id ? ln.na : ln.nb; const mx = maxOf[id + '>' + other]; if (mx && na < mx) viol('I3-MAXSEC', `${id} carga con ${na} secciones y podía con ${mx} (libro: «con el máximo número de secciones»)`); } }
    // I4: una unidad dentro de una estructura no es objetivo de carga
    { const s = copy(s0); s.ask = []; const g = s.units.find(x => x.id === e[0].id); g.garr = 'xx'; try { engine.apply(D, s, { t: 'next' }); } catch (x) { viol('I4-ESTRUCTURA', x.message.slice(0, 60)); continue; } if (s.links.some(l => l.a === e[0].id || l.b === e[0].id)) viol('I4-ESTRUCTURA', 'una impetuosa carga contra una unidad dentro de una estructura (libro: «No se aplica contra unidades dentro de estructuras»)'); }
    // I5: varios objetivos a distancia: ventana de objetivo al humano
    { const s = copy(s0); const f2 = s.units.find(x => x.id === e[1].id); f2.x = 6.2; f2.y = 8.8; s.units.find(x => x.id === r[1].id).x = 13; const c0 = M.chargeOptions(D, s, s.units.find(x => x.id === r[0].id), 99); const tg = new Set(c0.map(q => q.target));
      if (tg.size > 1) { COV.i5 = (COV.i5 || 0) + 1; s.ask = [0]; let vis = false; try { engine.apply(D, s, { t: 'next' }); let g = 0; while (s.pending?.kind === 'decide' && g++ < 6) { const p = s.pending; if (p.key === 'imp') vis = true; engine.apply(D, s, { t: 'decide', v: p.key === 'impOrder' ? p.info.opts[0] : p.info.opts[0].id }); } } catch (x) { viol('I5-OBJETIVO', x.message.slice(0, 60)); }
        if (!vis) viol('I5-OBJETIVO', 'con varios enemigos a distancia de carga el propietario no elige objetivo (ventana «imp»)'); } }
  }
  return { V, COV };
}
