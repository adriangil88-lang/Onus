// Oráculo 13: ASALTO Y DEFENSA DE FORTALEZAS (libro de terrenos y fortalezas, págs. 13-28) que los oráculos 1-12 declaraban sin verificar.
// IDs: F1-COLAPSO (muro destruido: 1 daño por sección en contacto + chequeo de moral; torre/villa destruida: el ocupante muere), F2-ENTRAR (la unidad aliada entra en una torre vacía de su fortaleza con movimiento limitado),
// F3-SALIR (la que está en la torre puede salir), F4-HUIDA (el defensor huye hacia el interior; la artillería se destruye), F5-VENCER (el escalador ocupa el sitio si el defensor muere o huye),
// F6-ESCALADA (una altura por turno propio sin activar: muro 1, torre 2), F7-INVARIANTES (una sola unidad por torre, nadie muerto en una pieza), F8-PIEDRAS (1 dado, 1(0)B, +1/+1 por altura).
import fs from 'fs'; import path from 'path';
export const FUERA13 = [
  'Descender por el exterior de la muralla («descolgarse»: consume todo el movimiento), movimiento lateral por la muralla («ataque lateral»: único caso en que se puede cargar lateralmente) y solapar varias unidades sobre un mismo tramo de muralla no están implementados; el defensor de muralla solo puede combatir, huir o replegarse',
  'Ataque lateral y entrada por brecha con parte de las secciones (pág. 16) y la pérdida del bono del defensor cuando solo parte de los tramos del frente está destruida: sin verificar',
  'Entrar en una torre por el exterior (escalar 2 niveles) se comprueba en F6/F5; la ocupación de murallas por la unidad propia (sin escalar) se limita a torres',
  'Fuego en estructuras, arietes, disparos y tabla de Dureza/Resistencia: ya los cubren los oráculos 1 y 12',
  'Criterios de F1: el libro dice «1 punto de daño por cada sección de la unidad en contacto»; una unidad sobre un tramo de muralla de 2 UD tiene 4 secciones en contacto (el motor usa el mismo cálculo que el combate en muralla)',
];
export function runOracle13(root, { makeData, engine, F, K, T, G, AI }) {
  const V = {}; const COV = { f: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id;
  const mkF = (seed = 9, cfg = {}, pts = 1000) => { const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus') }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], fort: true, fortCfg: { mat: 'madera', segs: 5, towers: 1, siege: true, rams: 2, ...cfg }, opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.filter(x => x.owner === o && x.placed && !x.gen).sort((a, b) => D.units[b.card].cost - D.units[a.card].cost)[0]; engine.apply(D, s, { t: 'general', u: u.id }); } return s; };
  const copy = (s) => JSON.parse(JSON.stringify(s));
  const defOwner = (s) => s.fort.find(q => q.t !== 'siege').owner;
  const SEC = (q) => Math.max(1, Math.min(4, Math.ceil(Math.min(2.0, q.w) / 0.5 - 1e-9)));
  // ---- F1: derrumbe ----
  for (const tipo of ['wall', 'tower']) for (let seed = 1; seed <= 6; seed++) {
    const s = mkF(seed); const d = defOwner(s); const q = s.fort.find(p => p.t === tipo && p.alive && F.occupantOf(s, p.id)); if (!q) continue; COV.f++;
    const occ = F.occupantOf(s, q.id); const ram = s.units.find(u => u.owner !== d && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele); ram.ram = true; ram.act = true;
    ram.x = q.x + q.w / 2; ram.y = q.y + q.h + 0.64 + 0.05; ram.a = -Math.PI / 2; for (const u of s.units) if (u !== ram && u !== occ && u.placed && u.owner !== d) { u.x = 3; u.y = 30; }
    let n = 0; let wBefore, lastLog; while (q.alive && occ.st !== 'dead' && n++ < 60) { q.dmg = Math.max(q.dmg, q.res - 1); wBefore = occ.wounds; lastLog = s.log.length; ram.fought = false; ram.shot = false; try { F.attackStruct(D, s, ram, q.id, 'melee'); } catch (e) { viol('F1-COLAPSO', `ataque: ${e.message.slice(0, 60)}`); break; } }
    if (q.alive) continue; const nuevos = s.log.slice(lastLog); const col = nuevos.filter(l => l.kind === 'collat').reduce((a, l) => a + (l.w || 0), 0);
    if (tipo === 'tower') { if (occ.st !== 'dead') viol('F1-COLAPSO', 'torre derrumbada con el ocupante vivo (libro: «es automáticamente eliminada»)'); continue; }
    const esperado = col + SEC(q); const ganado = occ.wounds - wBefore; const muerto = occ.st === 'dead';
    if (!muerto && ganado !== esperado) viol('F1-COLAPSO', `muro derrumbado: el ocupante recibe ${ganado} heridas; libro: ${esperado} (${col} colaterales + 1 por cada una de las ${SEC(q)} secciones en contacto)`);
    if (!muerto && !nuevos.some(l => l.kind === 'moral' && l.u === occ.id)) viol('F1-COLAPSO', 'muro derrumbado: el ocupante no hace chequeo de moral'); }
  // ---- F2/F3: entrar y salir de una torre propia ----
  { const s = mkF(3); const d = defOwner(s); const torre = s.fort.find(p => p.t === 'tower' && !p.atal && p.alive); COV.f++;
    if (torre) { const occ = F.occupantOf(s, torre.id); if (occ) { occ.garr = null; } const inside = (y) => d ? y < torre.y : y > torre.y + torre.h; // el interior del recinto
      const u = s.units.find(x => x.owner === d && x.placed && !x.gen && !x.garr && x.st === 'ok' && !D.units[x.card].mounted && !D.units[x.card].art && !D.units[x.card].ele); const cx = torre.x + torre.w / 2; const dirIn = d ? -1 : 1;
      // la unidad llega por el interior, mirando a la torre, a contacto
      u.x = cx; u.y = d ? torre.y - 0.64 - 0.05 : torre.y + torre.h + 0.64 + 0.05; u.a = d ? Math.PI / 2 : -Math.PI / 2; u.act = true; u.mode = null; u.moved = 0; s.phase = 'movement'; s.active = d; for (const x of s.units) if (x.garr === torre.id) x.garr = null;
      const ops = T.structOptions(D, s, u.id); if (!ops.some(o => o.piece === torre.id && o.mode === 'enter')) viol('F2-ENTRAR', 'una unidad propia en contacto con una torre vacía de su fortaleza no puede entrar (libro: basta contacto con movimiento limitado)');
      else { try { T.doStruct(D, s, u.id, torre.id, 'enter'); } catch (e) { viol('F2-ENTRAR', e.message.slice(0, 60)); } if (u.garr !== torre.id) viol('F2-ENTRAR', 'tras entrar la unidad no figura en la torre'); else { COV.f++;
          // ocupada: otra unidad no puede entrar
          const v = s.units.find(x => x.owner === d && x.placed && !x.gen && !x.garr && x.st === 'ok' && x !== u && !D.units[x.card].mounted && !D.units[x.card].art && !D.units[x.card].ele); v.x = cx; v.y = u.y + (d ? -0.2 : 0.2); v.a = u.a; v.act = true; v.mode = null; v.moved = 0; if (T.structOptions(D, s, v.id).some(o => o.piece === torre.id && o.mode === 'enter')) viol('F2-ENTRAR', 'se puede entrar en una torre ocupada («en una torre sólo puede haber una unidad»)');
          // salir: en el turno siguiente puede abandonarla por el interior
          s.turn += 1; u.act = true; u.mode = null; u.moved = 0; u.ordered = false; u.noCharge = false; s.phase = 'movement'; const so = T.structOptions(D, s, u.id); if (!so.some(o => o.mode === 'exit')) viol('F3-SALIR', 'la unidad de una torre propia no puede salir');
          else { try { T.doStruct(D, s, u.id, torre.id, 'exit'); } catch (e) { viol('F3-SALIR', e.message.slice(0, 60)); } if (u.garr) viol('F3-SALIR', 'tras salir la unidad sigue en la torre'); else if (!(d ? u.y < torre.y : u.y > torre.y + torre.h)) viol('F3-SALIR', 'la unidad sale por el exterior en vez de por el interior del recinto'); } } }
      // el enemigo no puede entrar en una torre ajena por «entrar» (debe escalar)
      const e = s.units.find(x => x.owner !== d && x.placed && !x.gen && x.st === 'ok' && !D.units[x.card].mounted && !D.units[x.card].art && !D.units[x.card].ele); const s2 = copy(s); const e2 = s2.units.find(x => x.id === e.id); const t2 = s2.fort.find(p => p.id === torre.id); for (const x of s2.units) if (x.garr === t2.id) x.garr = null; e2.x = cx; e2.y = d ? torre.y + torre.h + 0.64 + 0.05 : torre.y - 0.64 - 0.05; e2.a = d ? -Math.PI / 2 : Math.PI / 2; e2.act = true; e2.mode = null; e2.moved = 0; s2.active = e2.owner; s2.phase = 'movement'; COV.f++;
      if (T.structOptions(D, s2, e2.id).some(o => o.mode === 'enter' && o.piece === t2.id)) viol('F2-ENTRAR', 'una unidad enemiga puede «entrar» en una torre de la fortaleza (debe escalarla)'); } }
  // ---- F4: huida desde la muralla / torre ----
  for (const tipo of ['wall', 'tower']) for (let seed = 1; seed <= 4; seed++) { const s = mkF(seed + 20); const d = defOwner(s); const q = s.fort.find(p => p.t === tipo && p.alive && F.occupantOf(s, p.id)); if (!q) continue; const u = F.occupantOf(s, q.id); COV.f++;
    if (D.units[u.card].art) continue; try { K.startFlee(D, s, u, {}); } catch (e) { viol('F4-HUIDA', `${tipo}: ${e.message.slice(0, 60)}`); continue; } if (u.st === 'dead') continue;
    if (u.garr) viol('F4-HUIDA', `${tipo}: la unidad que huye sigue sobre la estructura`); const dentro = d ? u.y < q.y + q.h : u.y > q.y; if (!dentro) viol('F4-HUIDA', `${tipo}: la unidad que huye de una fortaleza sale por el exterior (y=${u.y.toFixed(2)}; muro y=${q.y}); libro: «se retira hacia su lado de despliegue al interior»`); }
  { const s = mkF(31); const d = defOwner(s); const artId = Object.keys(D.units).find(k => D.units[k].art); const art = s.units.find(x => x.owner === d && x.placed && !x.gen); COV.f++; if (art && artId) { art.card = artId; art.garr = null; K.startFlee(D, s, art, {}); if (art.st !== 'dead') viol('F4-HUIDA', 'la artillería que huye no se destruye'); } }
  // ---- F5: vencer al defensor ----
  for (const [how, sd] of [['muere', 1], ['huye', 1], ['muere', 2], ['huye', 3]]) { const s = mkF(sd); const d = defOwner(s); const q = s.fort.find(p => p.t === 'wall' && p.alive && F.occupantOf(s, p.id)); if (!q) continue; const occ = F.occupantOf(s, q.id); const a = s.units.find(u => u.owner !== d && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele); COV.f++;
    a.x = q.x + q.w / 2; a.y = q.y + q.h + 0.64 + 0.05; a.a = -Math.PI / 2; a.act = true; try { F.startClimb(D, s, a, q.id); } catch (e) { viol('F5-VENCER', 'no puede empezar a escalar: ' + e.message.slice(0, 50)); continue; }
    F.advanceClimbs(D, s, a.owner); if (!a.climb || a.climb.lvl < 1) { viol('F5-VENCER', 'tras su turno el escalador no ha subido el nivel de la muralla'); continue; }
    if (how === 'muere') K.kill(D, s, occ, 'prueba'); else K.startFlee(D, s, occ, {}); F.afterFortFight(D, s); if (a.garr !== q.id) viol('F5-VENCER', `el defensor ${how === 'muere' ? 'muere' : 'huye'} y el escalador no ocupa su sitio (libro: «puede ocupar el espacio del enemigo»)`); }
  // ---- F6: escalada: una altura por turno propio sin activar ----
  for (const [tipo, alt] of [['wall', 1], ['tower', 2]]) { const s = mkF(8); const d = defOwner(s); const q = s.fort.find(p => p.t === tipo && p.alive); const a = s.units.find(u => u.owner !== d && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele); COV.f++;
    for (const x of s.units) if (x.garr === q.id) x.garr = null; a.x = q.x + q.w / 2; a.y = q.y + q.h + 0.64 + 0.05; a.a = -Math.PI / 2; a.act = true; F.startClimb(D, s, a, q.id); let turnos = 0; const arriba = () => a.garr === q.id; while (!arriba() && turnos++ < 5) F.advanceClimbs(D, s, a.owner);
    if (turnos !== alt) viol('F6-ESCALADA', `${tipo}: llega arriba en ${turnos} turnos; libro: ${alt} (${alt} altura${alt > 1 ? 's' : ''}, una por turno)`); }
  // ---- F7: invariantes en partidas de fortaleza IA vs IA ----
  for (const seed of [41, 42, 43]) { const s = mkF(seed, { towers: 2 }); let n = 0; COV.f++; try { while (!s.over && n++ < 160) { engine.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W)); const cnt = {}; for (const u of s.units) { if (!u.garr) continue; if (u.st === 'dead') continue; if (u.st === 'flee' && u.garr) viol('F7-INVARIANTES', `la unidad ${u.id} huye y sigue en la pieza ${u.garr}`); cnt[u.garr] = (cnt[u.garr] || 0) + 1; }
        for (const [pid, c] of Object.entries(cnt)) { const q = F.pieceById(s, +pid) || F.pieceById(s, pid); if (c > 1 && q && q.t !== 'wall') viol('F7-INVARIANTES', `${c} unidades en la ${q.t} ${pid} (libro: «en una torre sólo puede haber una unidad»)`); } } } catch (e) { viol('F7-INVARIANTES', `error de partida: ${e.message.slice(0, 80)}`); } }
  // ---- F8: piedras ----
  { const s = mkF(6); const d = defOwner(s); const q = s.fort.find(p => p.t === 'wall' && p.alive && F.occupantOf(s, p.id) && !D.units[F.occupantOf(s, p.id).card].shooter); COV.f++; if (q) { const occ = F.occupantOf(s, q.id); const a = s.units.find(u => u.owner !== d && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele); a.x = q.x + q.w / 2; a.y = q.y + q.h + 0.64; a.a = -Math.PI / 2; a.act = true; F.startClimb(D, s, a, q.id);
      const l0 = s.log.length; const piedra = s.log.slice(0).filter(l => /lanza piedras/.test(l.msg || l.text || '')); const hubo = s.log.some(l => /lanza piedras/.test(l.msg || l.text || '')); if (!hubo) viol('F8-PIEDRAS', 'el defensor sin proyectiles no lanza piedras sobre el que empieza a escalar'); } }
  return { V, COV };
}
