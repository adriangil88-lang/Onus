// ORÁCULO INDEPENDIENTE DE REGLAS (segundo oráculo, 2026-12-21)
// No importa NINGUNA función de cálculo del motor: solo los datos crudos (cartas y generales en JSON) y lo que el
// motor deja en el estado/log. Tras cada acción recalcula, a partir del texto del libro (págs. 7-12, 25-34, 52), lo
// que debía ocurrir y lo compara. Cada comprobación lleva un ID y cita la regla.
//   exacto = recomputado con todos los modificadores conocidos; omitido = hay algo (evento, terreno, habilidad, general)
//   que el oráculo no modela y no se arriesga a un falso positivo. El informe da la cobertura de ambos.
import fs from 'fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export function makeOracle(root = '.') {
  const cards = Object.fromEntries(J(root + '/data/units.json').map(c => [c.id, c]));
  const gens = Object.fromEntries(J(root + '/data/generals.json').map(g => [g.id, g]));
  const evIcons = Object.fromEntries(J(root + '/data/actions.json').events.map(e => [e.id, e.icons || []]));
  // Efectos de eventos aleatorios modelados (texto de la carta). Beneficia: icono espada → atacante, escudo → defensor (p.29); arco → el que dispara (p.26)
  const EVM = { 'carniceria': { m: { att: [2, 2] } }, 'ataque-furioso': { m: { att: [2, 3], def: [-1, -1] } }, 'resistid': { m: { def: [1, 1] }, moral: 2 }, 'arenga': { m: { att: [2, 2], def: [1, 1] } },
    'solicitar-apoyo': { dice: 2 }, 'contraataque': { dice: 2 }, 'a-cubierto': { shootDef: [2, 2] }, 'mala-vision': { shootAtt: -2 }, 'a-favor-del-viento': { shootDice: 1 } };
  let randEv = null, handEv = false; const handIds = [];   // evento aleatorio / de mano pendientes de resolverse
  const V = {}, COV = {};          // violaciones por ID / cobertura
  let DBGCTX = null; const viol = (id, seed, msg) => { if (process.env.ORCDBG === id) console.log('DBG', id, seed, msg, DBGCTX ? JSON.stringify(DBGCTX) : ''); const v = V[id] = V[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 4) v.ex.push(`seed ${seed}: ${msg}`); };
  const cov = (id, k) => { const c = COV[id] = COV[id] || { exacto: 0, omitido: 0 }; c[k]++; };
  const info = {};                 // contadores informativos
  const inc = (k, n = 1) => { info[k] = (info[k] || 0) + n; };

  // ---------- geometría propia (1 UD = 5 cm; carta 2.0 x 1.27 UD: 4 secciones de frente, p.7) ----------
  const UW = 2.0, UDp = 1.27;
  const rectPoly = (x, y, a, w, d) => { const f = [Math.cos(a), Math.sin(a)], r = [-Math.sin(a), Math.cos(a)]; const P = (sf, ss) => ({ x: x + f[0] * d / 2 * sf + r[0] * w / 2 * ss, y: y + f[1] * d / 2 * sf + r[1] * w / 2 * ss }); return [P(1, -1), P(1, 1), P(-1, 1), P(-1, -1)]; };
  const unitPolys = (u) => { // carta + marcadores de sección ampliada (p.26 «incluso a sus marcadores de formación ampliada»)
    const polys = [rectPoly(u.x, u.y, u.a, UW, UDp)]; const sw = UW / 4, sd = UDp / 2; const f = [Math.cos(u.a), Math.sin(u.a)], r = [-Math.sin(u.a), Math.cos(u.a)];
    for (const [k, sg] of [['l', -1], ['r', 1]]) if (u.ext?.[k]) polys.push(rectPoly(u.x + r[0] * sg * (UW / 2 + sw / 2) + f[0] * (UDp / 2 - sd / 2), u.y + r[1] * sg * (UW / 2 + sw / 2) + f[1] * (UDp / 2 - sd / 2), u.a, sw, sd));
    return polys;
  };
  const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y; const l2 = dx * dx + dy * dy || 1e-12; let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)); };
  const inside = (p, poly) => { let s = 0; for (let i = 0; i < 4; i++) { const a = poly[i], b = poly[(i + 1) % 4]; const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); if (c > 1e-9) s |= 1; else if (c < -1e-9) s |= 2; } return s !== 3; };
  const ptPoly = (p, poly) => inside(p, poly) ? 0 : Math.min(...[0, 1, 2, 3].map(i => segD(p, poly[i], poly[(i + 1) % 4])));
  const polyPoly = (A, B) => { let m = Infinity; for (const p of A) m = Math.min(m, ptPoly(p, B)); for (const p of B) m = Math.min(m, ptPoly(p, A)); return m; };
  const distFrontToUnit = (a, t) => { const p = { x: a.x + Math.cos(a.a) * UDp / 2, y: a.y + Math.sin(a.a) * UDp / 2 }; return Math.min(...unitPolys(t).map(q => ptPoly(p, q))); };
  const distUU = (a, b) => Math.min(...unitPolys(a).flatMap(p => unitPolys(b).map(q => polyPoly(p, q))));

  const card = (u) => cards[u.card];
  const lifeOf = (u) => card(u).life + (u.reinf ? 2 : 0); // p.46 «Unidades reforzadas»: dos vidas más
  const ab = (u, k) => card(u).abilities.includes(k);
  const U = (s, id) => s.units.find(u => u.id === id);
  const live = (s, o) => s.units.filter(u => u.owner === o && u.st !== 'dead' && u.placed);
  const teamOf = (s, o) => (s.team ? s.team[o] : o);
  const genCard = (s, o) => gens[s.players[o].gen] || gens['sine-nomine'];
  const genDown = (s, o) => { if (s.players[o].genStatus !== 'ok') return true; const g = s.units.filter(u => u.owner === o && u.gen && u.st !== 'dead'); return g.length > 0 && g.every(u => u.st === 'flee'); }; // p.9: muerto, herido o en huida (solo tras colocarlo)
  const NEUTRAL_FX = new Set(['', 'always_active', 'extra_draw:1', 'extra_activation:1', 'extra_activation_cav:2', 'once_activate_all', 'cavalry_move_plus1', 'charge_move_plus1', 'skirmisher_late_deploy', 'recruit_sarmatas', 'heroes_per_500', 'unit:hostigadores;move_plus1', 'always_active;no_flee_radius']);
  const fxPlain = (s) => s.players.every((p, o) => NEUTRAL_FX.has((genCard(s, o).fx) || ''));
  const hasMulti = (s, o) => s.units.filter(u => u.owner === o && u.gen && u.st !== 'dead').length !== 1;
  // ¿unidad dentro del radio de influencia del General de su bando? (p.9: desde cualquier extremo de la carta del General hasta cualquier parte de la unidad)
  const inRadius = (s, u) => { const g = s.units.find(x => x.owner === u.owner && x.gen && x.st !== 'dead' && x.placed); if (!g || g === u || genDown(s, u.owner)) return false; return distUU(g, u) <= (genCard(s, u.owner).radius ?? 0) + 1e-9; };

  // ---- terreno, formaciones y habilidades (terrain.txt p.5-12, rules p.36-40): modelo propio del oráculo ----
  const ART_RE = /onagro|balista|escorpi|catapult|carroballist|artiller/i;
  const isArt = (u) => ART_RE.test(card(u).name);
  const isMountedO = (u) => (mountedLike(u) || ab(u, 'maniobrables')) && !isArt(u) && !/arqueros de élite/i.test(card(u).name);
  const isInfO = (u) => !isMountedO(u) && !isArt(u);
  const inRect = (q, p) => p.x >= q.x - 1e-9 && p.x <= q.x + q.w + 1e-9 && p.y >= q.y - 1e-9 && p.y <= q.y + q.h + 1e-9;
  const TT = (pre, p) => { for (const q of pre.terrain || []) if (q.alive !== false && ['forest', 'hill', 'villa'].includes(q.t) && inRect(q, p)) return q.t; return null; }; // «el centro de la carta» (p.7-8)
  const rectDist = (q, p) => Math.hypot(Math.max(q.x - p.x, 0, p.x - q.x - q.w), Math.max(q.y - p.y, 0, p.y - q.y - q.h));
  const EXO = new Set(['ford', 'bridge', 'river', 'abrojos', 'zanja', 'barricada', 'atalaya']);
  // ¿hay algo cerca que el oráculo no modela (vados, puentes, zanjas, fortaleza...)?
  const EXO2 = new Set(['bridge', 'river', 'abrojos', 'atalaya']); const exotic = (pre, u) => (pre.terrain || []).some(q => EXO2.has(q.t) && q.alive !== false && rectDist(q, u) < 2.2) || (pre.fort || []).some(q => rectDist(q, u) < 3.2 && !(u.garr && (pieceOf(pre, u) || {}).t === 'wall')) || (u.garr && (pieceOf(pre, u) || {}).t !== 'wall') || !!u.climb;
  const gBonus = (pre, u) => (u.gen && !genDown(pre, u.owner) ? genCard(pre, u.owner) : { att: 0, def: 0, moral: 0 }); // p.9: modificadores del General mientras no esté muerto, herido o en huida
  const modUnit = (pre, u) => (!u.gen || !hasMulti(pre, u.owner)) && !u.garr && !u.climb && !u.dism && !u.stack && !(u.hidden && (u.fortHid || !pre.cfg.opts?.fog)) && !exotic(pre, u);
  const pieceOf = (pre, u) => (u.garr ? (pre.fort || []).find(q => q.id === u.garr) : null);
  const lvl = (pre, u) => { const q = pieceOf(pre, u); return q ? (q.t === 'tower' ? 2 : 1) : (TT(pre, u) === 'hill' ? 1 : 0); }; // muralla 1 altura, torre 2 (terrain p.14, 17)
  const segHits = (q, p, r) => { for (let i = 0; i <= 40; i++) { const t = i / 40; if (inRect(q, { x: p.x + (r.x - p.x) * t, y: p.y + (r.y - p.y) * t })) return true; } return false; };
  const inFord = (pre, u) => (pre.terrain || []).some(q => q.t === 'ford' && inRect(q, u));
  // obstáculo (zanja/barricada) entre el atacante y el defensor y ataque solo frontal (terrain p.21: si alguna sección ataca directo, se anula)
  const obstacle = (pre, u, vs, link) => { if (!vs || !link) return null; const t = link.b === u.id ? link.tb : link.ta; if ((t.left || 0) + (t.right || 0) + (t.back || 0) > 0) return null; for (const q of pre.terrain || []) if ((q.t === 'zanja' || q.t === 'barricada') && rectDist(q, u) < 1.0 && segHits(q, vs, u)) return q.t; return null; };
  // ataque cuerpo a cuerpo [A,H] esperado de u contra vs (rules p.36-40, terrain p.8)
  const meleeAtt = (pre, u, vs, link) => {
    const c = card(u); let A = c.att[0], H = c.att[1]; const add = (n) => { A += n; H += n; };
    const charging = link.init === u.id && link.fresh;
    add(gBonus(pre, u).att);
    if (u.brav) add(1);
    if (u.form === 'falange' && (link.na || link.nb)) add(1);
    if ((u.form === 'punta' || u.form === 'romb') && charging) add(1);
    if (ab(u, 'embestir') && charging && isInfO(vs)) add(1);
    if (isMountedO(vs)) add(((ab(u, 'lanceros') || ab(u, 'sarissas')) ? 1 : 0) + (u.form === 'falange' ? 1 : 0));
    if (TT(pre, u) === 'hill' && TT(pre, vs) !== 'hill') add(1);
    if (inFord(pre, vs) && !inFord(pre, u)) add(1); // altura: quien defiende la orilla frente a quien sale del vado (terrain p.9, p.5)
    const pen = woundsPen(u) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);
    return [Math.max(1, A - pen), Math.max(1, H - pen)];
  };
  // defensa [Esq,Arm] esperada de u frente a vs; shooting: disparo
  const defMods = (pre, u, vs, shooting, sidePen, isAtkNow, link0) => {
    const c = card(u); let Dd = c.def[0], E = c.def[1]; const add = (n) => { Dd += n; E += n; };
    add(gBonus(pre, u).def); if (u.hero) add(1); if (u.noOff) add(-1); if (u.brav) add(-1);
    if (u.form === 'muro') add(1);
    if (u.garr) { add(1); if ((pieceOf(pre, u) || {}).t === 'wall') Dd += 2; } // «+1 D todos los defensores de la fortaleza» (p.24); muralla +2/+0 C (p.14)
    if (!shooting && link0 && obstacle(pre, u, vs, link0)) add(1); // zanja/barricada +1/+1 C (p.21-22)
    if (TT(pre, u) === 'forest') add(1);
    if (TT(pre, u) === 'villa' && !(isAtkNow && vs && TT(pre, vs) === 'villa')) add(shooting ? 2 : 1);
    if (u.form === 'cuadro') { if (shooting) add(-1); else if (isMountedO(vs)) add(2); }
    Dd -= sidePen; E -= sidePen;
    return [Dd, E];
  };
  // Modificadores del resumen de la p.52 --------------------------------------------------------------------------
  const woundsPen = (u) => Math.floor(u.wounds / 3);
  const attackBase = (u, shooting) => { const c = card(u); const b = shooting ? [c.rng[0], c.rng[0]] : [c.att[0], c.att[1]]; return b; };
  const dieOk = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);  // p.27: 6 crítico, 1 pifia
  const SIDE_PEN = (side) => side === 'left' || side === 'right' ? 1 : side === 'back' ? 2 : 0; // p.28 / p.52

  // contexto "simple": solo modificadores que el oráculo conoce
  const simpleWorld = (pre) => !(pre.terrain?.length) && !pre.fort && !pre.cfg.opts?.vis && !pre.cfg.opts?.fog && !pre.cfg.opts?.flancos && !pre.cfg.opts?.dromedarios && fxPlain(pre) && pre.flags?.dioses == null; // «Por todos los dioses» (+1 moral) se anota con el índice del jugador: 0 también cuenta
  const MOUNTED_RE = /caballer|jinete|catafract|elefant|carro|camell|dromedar|equit|montad|a caballo|cabalgad|cataphr|hippe|prodromoi|hetairoi|contari|palmiren|comagenos/i; // montadas por nombre de carta (p.6); dudosas (Carroballistae, Nabateos...) cuentan como «posiblemente montadas» y se omiten
  const mountedLike = (u) => MOUNTED_RE.test(card(u).name);
  const modWorldWhy = (pre) => [pre.cfg.opts?.vis && 'vis', pre.cfg.opts?.fog && 'fog', pre.cfg.opts?.flancos && 'flancos', pre.cfg.opts?.dromedarios && 'dromed', !fxPlain(pre) && 'fx:' + pre.players.map((p, o) => genCard(pre, o).fx).join('|'), pre.flags?.dioses != null && 'dioses'].filter(Boolean).join(',');
  const modWorld = (pre) => fxPlain(pre); // visibilidad, niebla, flancos protegidos y dromedarios están modelados (p.44-46)
  const simpleUnit = (u, opp) => !u.gen && !u.form && !u.brav && !u.garr && !u.climb && !u.reinf && !u.dism && !u.stack && !u.hidden && !(opp && (ab(u, 'lanceros') || ab(u, 'sarissas')) && mountedLike(opp)) && !(opp && ab(opp, 'lanceros') && false);

  // =================================================== comprobaciones por acción ===================================================

  // ---- ESTRUCTURAS (terrain p.15-28): dureza/resistencia, daño por arietes/elefantes/artillería, fuego, apagar, escalada, daño colateral
  const TABLA = { madera: { wall: [6, 7], tower: [7, 8], gate: [5, 5], siege: [6, 7], atal: [7, 8] }, piedra: { wall: [7, 8], tower: [8, 9], gate: [6, 6], atal: [7, 8] } };
  const BR = { madera: [7, 7], piedra: [8, 8] };
  const pieces = (s) => [...(s.fort || []), ...(s.terrain || []).filter(q => q.t === 'bridge' || q.t === 'villa')];
  const pieceId = (s, id) => pieces(s).find(q => q.id === id);
  const durRes = (q) => { if (q.t === 'villa') return null; if (q.t === 'bridge') return BR[q.mat] || null; if (q.atal) return TABLA.madera.atal; if (q.t === 'siege') return TABLA.madera.siege; return (TABLA[q.mat] || {})[q.t] || null; };
  const isRamU = (u) => !!u.ram, isEleU = (u) => !!card(u).abilities?.includes('elefante') || /elefant/i.test(card(u).name);
  const frontPt = (a) => ({ x: a.x + Math.cos(a.a) * UDp / 2, y: a.y + Math.sin(a.a) * UDp / 2 });
  function checkStructTable(seed, post) {
    for (const q of pieces(post)) { if (q.t === 'villa') { inc('INFO villa: dureza/resistencia sin dato en el texto (motor 7/7)'); continue; } const e = durRes(q); if (!e) { viol('ST-TABLA', seed, `pieza ${q.id} ${q.t}/${q.mat} sin valor en las reglas`); continue; }
      if (q.dur !== e[0] || q.res !== e[1]) viol('ST-TABLA', seed, `${q.t}/${q.mat}${q.atal ? ' atalaya' : ''}: motor Dureza ${q.dur}/Resistencia ${q.res}, reglas ${e[0]}/${e[1]}`); cov('ST-TABLA', 'exacto');
      if (q.alive && q.dmg >= q.res && q.t !== 'bridge') viol('ST-DERRUMBE', seed, `${q.t} ${q.id} con daño ${q.dmg} ≥ Resistencia ${q.res} sigue en pie`);   // p.28
      if ((q.fire || q.fireNew) && q.mat === 'piedra' && q.t !== 'gate') viol('ST-FUEGO-PIEDRA', seed, `${q.t} de piedra con fuego`);   // p.17: no pueden incendiarse
      if (q.t === 'bridge' && (q.fire || q.fireNew) && q.mat === 'piedra') viol('ST-FUEGO-PIEDRA', seed, 'puente de piedra con fuego'); }
  }
  function checkStruct(seed, pre, act, post, logs, withEvent) {
    for (const L of logs.filter(l => l.kind === 'struct' && l.atk != null)) {
      const a = U(pre, L.atk), q0 = pieceId(pre, L.piece), q1 = pieceId(post, L.piece); if (!a || !q0) continue; const shoot = L.mode === 'shoot'; const c = card(a);
      // quién puede dañar estructuras (p.27): artillería de asedio (disparo); arietes y elefantes (cuerpo a cuerpo, elefantes solo madera/puerta)
      if (shoot && !isArt(a)) viol('ST-ATACANTE', seed, `${a.id} (${c.name}) dispara a una estructura sin ser máquina de asedio`);
      if (!shoot && !isRamU(a) && !(isEleU(a) && (q0.mat === 'madera' || q0.t === 'gate'))) viol('ST-ATACANTE', seed, `${a.id} (${c.name}) daña ${q0.t}/${q0.mat} sin ariete ni elefante`);
      if (!shoot && isRamU(a) && (c.cost == null ? false : isMountedO(a) || isArt(a))) viol('ST-ARIETE', seed, `${a.id} lleva ariete siendo montada o artillería`);   // p.26
      if (shoot && q0.t === 'gate') viol('ST-PUERTA-DISPARO', seed, 'se dispara a la puerta');                                // p.15
      if (shoot && a.owner !== pre.active && !a.garr) {/* fuego de apoyo: ya comprobado por DISP-TURNO */}
      if (q0.owner === teamOf(pre, a.owner) && q0.owner != null && q0.owner >= 0) viol('ST-PROPIA', seed, `${a.id} daña una estructura de su propio bando`);
      if (isRamU(a) && !shoot && L.dice !== 4) viol('ST-DADOS', seed, `ariete con ${L.dice} dados (4, p.26)`);
      if (shoot) { const d0 = rectDist(q0, frontPt(a)); const rng = c.rng[1]; const higher = false; const exp = d0 <= rng / 2 + 1e-9 ? 4 : 2; if (d0 > rng + 0.05) viol('ST-ALCANCE', seed, `${a.id} dispara a ${d0.toFixed(2)} > alcance ${rng}`); if (L.dice !== exp && !withEvent && lvl(pre, a) === 0) viol('ST-DADOS', seed, `${L.dice} dados a ${d0.toFixed(2)}/${rng}: esperado ${exp} (p.26)`); }
      else if (!isRamU(a) && L.dice > 4 + (a.ext?.l || 0) + (a.ext?.r || 0)) viol('ST-DADOS', seed, `${L.dice} dados con ${4 + (a.ext?.l || 0) + (a.ext?.r || 0)} secciones`);
      // tirada exacta: impacto superando Dureza, repetir -> daño; 6 = doble (p.25)
      const exact = !withEvent && !randEv && modWorld(pre) && !a.form && !a.brav && !a.hero && !a.gen && lvl(pre, a) === 0 && !a.garr && !a.climb;
      if (exact && q0.dur != null) {
        let A, H; if (shoot) { A = H = c.rng[0]; } else { A = c.att[0]; H = c.att[1]; }
        const wp = woundsPen(a) + (a.st === 'broken' ? 1 : 0); A = Math.max(1, A - wp); H = Math.max(1, H - wp); if (!shoot && isRamU(a)) { A = Math.min(5, A + 1); H = Math.min(5, H + 1); } // p.26: +1/+1 A, máximo 5/5 sobre el valor ya modificado
        if (L.hr.length === L.dice) { let hits = 0; for (const r of L.hr) if (dieOk(r, A, q0.dur)) hits += r === 6 ? 2 : 1; let dmg = 0; if (L.wr.length === hits) { for (const r of L.wr) if (dieOk(r, H, q0.dur)) dmg += r === 6 ? 2 : 1; }
          cov('ST-TIRADA', 'exacto'); if (hits !== L.hits && process.env.STDBG) console.log('STDBG', JSON.stringify({ u: a, L })); if (hits !== L.hits) viol('ST-IMPACTOS', seed, `${a.id} A=${A} Dureza ${q0.dur} rolls ${L.hr}: oráculo ${hits}, motor ${L.hits} [${c.name} att ${c.att} ram=${a.ram} wounds=${a.wounds} mode=${L.mode} ext=${JSON.stringify(a.ext)}]`); else { if (L.wr.length !== hits) viol('ST-2ªTIRADA', seed, `dados para dañar ${L.wr.length} ≠ impactos ${hits}`); else if (dmg !== L.dmg) viol('ST-DAÑO', seed, `${a.id} H=${H} Dureza ${q0.dur} rolls ${L.wr}: oráculo ${dmg}, motor ${L.dmg}`); } } else viol('ST-DADOS', seed, `${L.hr.length} tiradas ≠ ${L.dice} dados`);
      } else { cov('ST-TIRADA', 'omitido'); inc('OMITE ST-TIRADA: ' + [withEvent && 'evento', randEv && 'aleatorio:' + randEv, !modWorld(pre) && 'mundo', a.form && 'forma', a.brav && 'bravura', a.hero && 'heroe', a.gen && 'general', lvl(pre, a) !== 0 && 'altura', a.garr && 'guarnición', a.climb && ('escala' + (L.mode || '') + (a.ram ? 'ram' : '') + JSON.stringify(a.climb)), exotic(pre, a) && 'exótico'].filter(Boolean).join(',')); }
      // daño acumulado y derrumbe (p.28: iguala o supera la Resistencia)
      if (q1 && q0.t !== 'bridge') { if (q1.dmg !== q0.dmg + L.dmg) viol('ST-ACUMULA', seed, `${q0.t} ${q0.id}: daño ${q0.dmg}+${L.dmg} ≠ ${q1.dmg}`); const down = q0.dmg + L.dmg >= q0.res; if (down === !!q1.alive) viol('ST-DERRUMBE', seed, `${q0.t} ${q0.id}: daño ${q0.dmg + L.dmg}/${q0.res} pero alive=${q1.alive}`); }
    }
    for (const L of logs.filter(l => l.kind === 'collat')) { // p.25: un dado por daño, directamente contra la 2ª defensa (sin bono)
      const occ = U(pre, L.occ); if (!occ) continue; const def2 = card(occ).def[1] + (occ.hero ? 1 : 0); let w = 0; for (const r of L.rolls) if (r === 6 || (r !== 1 && r > def2)) w++; cov('ST-COLATERAL', 'exacto');
      if (L.rolls.length !== L.dmg) viol('ST-COLATERAL', seed, `${L.rolls.length} dados ≠ ${L.dmg} daños`); if (w !== L.w) viol('ST-COLATERAL', seed, `rolls ${L.rolls} vs Def ${def2}: oráculo ${w}, motor ${L.w}`); }
    for (const L of logs.filter(l => l.kind === 'fire' && l.atk != null)) { // prender fuego (p.27)
      const a = U(pre, L.atk), q0 = pieceId(pre, L.piece); if (!a || !q0) continue; const shoot = L.mode === 'shoot'; const c = card(a);
      if (q0.mat !== 'madera' && q0.t !== 'gate') viol('ST-FUEGO-MATERIAL', seed, `se prende fuego a ${q0.t}/${q0.mat}`);
      if (isRamU(a) || (isEleU(a) && !shoot)) viol('ST-FUEGO-ATACANTE', seed, `${a.id} (ariete/elefante) incendia`);   // p.26 «el ataque de ariete no puede ser incendiario»
      if (shoot && (/hondero/i.test(c.name) || isArt(a) || !(c.rng && c.rng[0] > 0))) viol('ST-FUEGO-ATACANTE', seed, `${c.name} dispara proyectiles incendiarios`); // p.27: los honderos no
      if (shoot && q0.t === 'gate') viol('ST-PUERTA-DISPARO', seed, 'proyectil incendiario a la puerta');
      if (shoot) { const d0 = rectDist(q0, frontPt(a)), rng = c.rng[1]; const exp = (d0 <= rng / 2 + 1e-9 ? 4 : 2) - 1; if (L.dice !== exp && lvl(pre, a) === 0 && !withEvent) viol('ST-FUEGO-DADOS', seed, `${L.dice} dados, esperado ${exp} (un dado menos, p.27)`); }
      else { const secs = 4 + (a.ext?.l || 0) + (a.ext?.r || 0); if (L.dice > secs - 1) viol('ST-FUEGO-DADOS', seed, `${L.dice} dados con ${secs} secciones (secciones − 1, p.27)`); if (L.dice < 1) viol('ST-FUEGO-DADOS', seed, 'sin dados'); }
      const exact = !withEvent && !randEv && modWorld(pre) && !a.form && !a.brav && !a.hero && !a.gen && lvl(pre, a) === 0 && !a.garr;
      if (exact && L.hr?.length === L.dice) { let A = shoot ? c.rng[0] : c.att[0], H = shoot ? c.rng[0] : c.att[1]; const wp = woundsPen(a) + (a.st === 'broken' ? 1 : 0); A = Math.max(1, A - wp); H = Math.max(1, H - wp); const hits = L.hr.filter(r => dieOk(r, A, q0.dur)).length; const f = L.wr.filter(r => dieOk(r, H, q0.dur)).length; cov('ST-FUEGO-TIRADA', 'exacto');
        if (L.wr.length !== hits || f !== L.f) viol('ST-FUEGO-TIRADA', seed, `A=${A},H=${H} Dureza ${q0.dur} hr ${L.hr} wr ${L.wr}: oráculo ${hits} imp / ${f} focos, motor ${L.f}`); } else cov('ST-FUEGO-TIRADA', 'omitido');
      const q1 = pieceId(post, L.piece); if (q1 && (q1.fireNew || 0) !== (q0.fireNew || 0) + L.f) viol('ST-FUEGO-MARCA', seed, `focos nuevos ${(q0.fireNew || 0)}+${L.f} ≠ ${q1.fireNew || 0}`);
      for (const c2 of post.units) if (c2.climb && c2.climb.piece === L.piece && L.f > 0) viol('ST-ESCALA-FUEGO', seed, `${c2.id} sigue escalando una estructura recién incendiada`);   // p.27: vuelve al suelo
    }
    for (const L of logs.filter(l => l.kind === 'fire' && l.atk == null && /apaga/.test(l.msg || ''))) { // apagar: 1 foco por turno y por sección (p.27-28)
      const q0 = pieceId(pre, L.piece), q1 = pieceId(post, L.piece); if (!q0 || !q1) continue; const before = (q0.fire || 0) + (q0.fireNew || 0), after = (q1.fire || 0) + (q1.fireNew || 0); if (before - after !== 1) viol('ST-APAGAR', seed, `focos ${before}→${after}`); cov('ST-APAGAR', 'exacto'); }
  }
  // fuego al final de cada turno de jugador (p.27): los focos activos dañan; los nuevos se activan al terminar el turno del atacante
  function checkFireTurn(seed, pre, act, post, logs) {
    if ((act.t !== 'endTurn' && act.t !== '_fire') || !(pre.fort || []).length) return; const nT = new Set(pre.team || pre.players.map((_, i) => i)).size; if (nT > 2) return;
    for (const q0 of pieces(pre)) { if (q0.t === 'bridge' || q0.t === 'villa' || (!q0.fire && !q0.fireNew) || !q0.alive) continue; const q1 = pieceId(post, q0.id); if (!q1) continue;
      const exp = q0.dmg + (q0.fire || 0); const collapsed = exp >= q0.res; cov('ST-FUEGO-TURNO', 'exacto');
      if (q1.dmg !== exp && !logs.some(l => l.kind === 'struct-down' && l.piece !== q0.id)) viol('ST-FUEGO-TURNO', seed, `${q0.t} ${q0.id}: daño ${q0.dmg}+fuego ${q0.fire || 0} ≠ ${q1.dmg}`);
      if (collapsed !== !q1.alive) viol('ST-FUEGO-TURNO', seed, `${q0.t} ${q0.id}: daño ${exp}/${q0.res} derrumbe esperado ${collapsed} motor ${!q1.alive}`);
      if (!collapsed && !logs.some(l => l.kind === 'struct-down' || /propaga/.test(l.msg || ''))) { const atkTurn = teamOf(pre, pre.active) !== q0.owner; const expFire = (q0.fire || 0) + (atkTurn ? (q0.fireNew || 0) : 0); if ((q1.fire || 0) !== expFire) viol('ST-FUEGO-TURNO', seed, `focos activos ${q0.fire || 0}→${q1.fire || 0}, esperado ${expFire} (turno ${atkTurn ? 'del atacante' : 'del defensor'})`); } }
  }
  // escalada (p.22-23): 1 nivel por turno, sin activar; sobre una estructura incendiada no se escala; torre = 2 turnos
  function checkClimb(seed, pre, act, post, logs) {
    for (const u of post.units) { if (!u.climb) continue; const p0 = U(pre, u.id); const q = pieceId(post, u.climb.piece); if (q && (q.fire || q.fireNew)) viol('ST-ESCALA-FUEGO', seed, `${u.id} escala una estructura con fuego`);
      const h = q ? (q.t === 'tower' || q.t === 'siege' ? 2 : 1) : 0; if (u.climb.lvl > h) viol('ST-ESCALA-NIVEL', seed, `${u.id} nivel ${u.climb.lvl} > altura ${h}`);
      if (p0?.climb && p0.climb.piece === u.climb.piece && u.climb.lvl - p0.climb.lvl > 1) viol('ST-ESCALA-NIVEL', seed, `${u.id} sube ${u.climb.lvl - p0.climb.lvl} niveles en una acción`);
      if (u.form) viol('ST-ESCALA-FORMA', seed, `${u.id} escalando con formación ${u.form}`);   // p.23
      cov('ST-ESCALA', 'exacto'); }
    for (const L of logs.filter(l => l.kind === 'climb' && /comienza a escalar/.test(l.msg || ''))) { const u = U(post, L.u), q = u?.climb && pieceId(post, u.climb.piece); if (q && !isArt(u) && isMountedO(u)) viol('ST-ESCALA-MONTADA', seed, `${u.id} montada escala`); }
  }


  // ---- MOVIMIENTO por terreno (terrain p.5): terreno difícil (bosque, vado, villa, abrojos) cuesta el doble SOLO en el tramo en que la unidad está dentro;
  //      zanja, barricada, puente y subir colina = movimiento limitado (mitad del movimiento). Los giros cuestan 1 UD.
  const touchesO = (pre, p, kinds) => { for (const q of pre.terrain || []) { if (!kinds.includes(q.t) || q.alive === false) continue; const f = [Math.cos(p.a), Math.sin(p.a)], r = [-Math.sin(p.a), Math.cos(p.a)];
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (inRect(q, { x: p.x + r[0] * i * UW / 2 + f[0] * j * UDp / 2, y: p.y + r[1] * i * UW / 2 + f[1] * j * UDp / 2 })) return q.t; } return null; };
  const centerVilla = (pre, p) => (pre.terrain || []).some(q => q.t === 'villa' && q.alive !== false && inRect(q, p)); // villa: entrar/salir = movimiento limitado (terrenos p.11)
  const centerHill = (pre, p) => (pre.terrain || []).some(q => q.t === 'hill' && q.alive !== false && inRect(q, p));
  function checkMoveCost(seed, pre, post, logs) {
    for (const L of logs.filter(l => l.kind === 'move' && l.from && l.to && l.cost != null && (l.lab === 'avance' || l.lab === 'lateral'))) {
      const u = U(pre, L.u); if (!u || u.garr || u.climb || u.stack) continue; if (!(pre.terrain || []).length) continue; if (Math.abs(Math.atan2(Math.sin(L.to.a - L.from.a), Math.cos(L.to.a - L.from.a))) > 1e-2) continue;
      const mont = ab(u, 'montaraces'), anf = ab(u, 'anfibios'), mtn = ab(u, 'montañeses'); const vOcc = centerVilla(pre, L.from) || centerVilla(pre, L.to); const kinds = (vOcc ? ['abrojos'] : ['villa', 'abrojos']).concat(mont ? [] : ['forest'], anf ? [] : ['ford']);
      const d = Math.hypot(L.to.x - L.from.x, L.to.y - L.from.y); if (d < 0.05) continue; const n = Math.max(1, Math.ceil(d / 0.05)); let inside = 0;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (touchesO(pre, { x: L.from.x + (L.to.x - L.from.x) * t, y: L.from.y + (L.to.y - L.from.y) * t, a: L.from.a }, kinds)) inside += d / n; }
      let cost = d + inside; const lim = vOcc || !!touchesO(pre, L.from, ['barricada', 'zanja', 'bridge']) || !!touchesO(pre, L.to, ['barricada', 'zanja', 'bridge']) || (!mtn && centerHill(pre, L.to) && !centerHill(pre, L.from)) || !!(pre.fort || []).some(q => q.t === 'gate' && q.alive);
      if (lim && !(pre.fort || []).length) cost *= 2; else if (lim) continue; // con fortaleza hay reglas de puertas/estructuras: no se compara
      cov('MOV-COSTE-TERRENO', 'exacto'); if (Math.abs(cost - L.cost) > 0.06) viol('MOV-COSTE-TERRENO', seed, `${u.id} avanza ${d.toFixed(2)} UD (${inside.toFixed(2)} en terreno difícil${lim ? ', limitado' : ''}): coste oráculo ${cost.toFixed(2)}, motor ${L.cost}`);
      inc('movimientos con terreno: ' + (inside > 0.01 ? 'difícil' : lim ? 'limitado' : 'libre')); }
  }



  // ---- Abrojos (terrain p.21): 1 dado por sección que los cruza o contacta; cada 6 = 1 herida; la artillería no pasa; una vez por turno
  function checkAbrojos(seed, pre, post, logs) {
    for (const L of logs) { if (L.kind !== 'abrojos') continue; const u = U(pre, L.u); if (!u) continue; cov('TER-ABROJOS', 'exacto');
      const w = (L.rolls || []).filter(r => r === 6).length; if (w !== L.w) viol('TER-ABROJOS-HERIDAS', seed, `${L.u}: tiradas ${L.rolls} → ${w} heridas esperadas, motor ${L.w} (cada 6 = 1 herida)`);
      if ((L.rolls || []).length !== L.n) viol('TER-ABROJOS-DADOS', seed, `${L.u}: ${L.rolls?.length} dados para ${L.n} secciones`); if ((L.rolls || []).some(r => r < 1 || r > 6)) viol('TER-ABROJOS-DADO', seed, `dado fuera de 1-6`);
      if (card(u).art) viol('TER-ABROJOS-ARTILLERIA', seed, `${L.u}: la artillería no puede pasar por abrojos`);
      const ab = (pre.terrain || []).filter(q => q.t === 'abrojos' && q.alive !== false); if (!ab.length) { viol('TER-ABROJOS-SIN', seed, `${L.u} tira abrojos sin abrojos en el mapa`); continue; }
      const cnt = (m) => { const hit = new Set(); const ns = Math.max(2, Math.ceil(Math.hypot(L.to.x - L.from.x, L.to.y - L.from.y) / 0.05)); for (let i = 0; i <= ns; i++) { const t = i / ns, da = Math.atan2(Math.sin(L.to.a - L.from.a), Math.cos(L.to.a - L.from.a)); const pose = { x: L.from.x + (L.to.x - L.from.x) * t, y: L.from.y + (L.to.y - L.from.y) * t, a: L.from.a + da * t };
          const f = [Math.cos(pose.a), Math.sin(pose.a)], r = [-Math.sin(pose.a), Math.cos(pose.a)]; for (let k = 0; k < 4; k++) { const off = (k - 1.5) * UW / 4; const sp = rectPoly(pose.x + r[0] * off, pose.y + r[1] * off, pose.a, UW / 4, UDp);
            for (const q of ab) { const R = [{ x: q.x - m, y: q.y - m }, { x: q.x + q.w + m, y: q.y - m }, { x: q.x + q.w + m, y: q.y + q.h + m }, { x: q.x - m, y: q.y + q.h + m }]; if (polyPoly(sp, R) < 1e-9) hit.add(k); } } } return hit.size; };
      const lo = cnt(0), hi = cnt(0.12); if (L.n < lo || L.n > hi) viol('TER-ABROJOS-SECCIONES', seed, `${L.u}: ${L.n} secciones afectadas; el libro da entre ${lo} y ${hi} (secciones que cruzan o contactan)`);
      const prev = (pre.units.find(x => x.id === L.u) || {}).abrojosT; if (prev === L.turn) viol('TER-ABROJOS-REPITE', seed, `${L.u}: segunda tirada de abrojos en el mismo turno`);
      const wp = pre.units.find(x => x.id === L.u)?.wounds || 0; const uPost = U(post, L.u); if (uPost && uPost.st !== 'dead' && L.w > 0 && uPost.wounds < wp + L.w && !logs.some(x => x.kind === 'moral' && x.u === L.u)) cov('TER-ABROJOS-HERIDA-APLICADA', 'omitido');
    }
  }

  // ---- reglas opcionales (rules p.44-46): visibilidad limitada, niebla de guerra, flancos protegidos, dromedarios intimidantes
  const isCamelO = (u) => /camell|dromedari/i.test(card(u).name);
  const isHorseO = (u) => isMountedO(u) && !isCamelO(u) && !/elefant/i.test(card(u).name) && !isArt(u);   // p.46: «unidades de caballos enemigos (incluyendo carros)»
  const terrorO = (pre, x, y) => ab(x, 'terror') || (!!pre.cfg.opts?.dromedarios && isCamelO(x) && isHorseO(y));
  const fogN = (pre) => pre.cfg.opts?.fogDist || 6;
  const bodyDist = (a, b) => { const A = rectPoly(a.x, a.y, a.a, UW, UDp), B = rectPoly(b.x, b.y, b.a, UW, UDp); return polyPoly(A, B); };
  const sideOfO = (u, o) => { const dx = o.x - u.x, dy = o.y - u.y; const fw = dx * Math.cos(u.a) + dy * Math.sin(u.a), lat = -dx * Math.sin(u.a) + dy * Math.cos(u.a); if (Math.abs(lat) / (UW / 2) > Math.abs(fw) / (UDp / 2)) return lat > 0 ? 'right' : 'left'; return fw > 0 ? 'front' : 'back'; };
  const protFlanks = (pre, u) => { if (!pre.cfg.opts?.flancos) return 0; const ls = pre.links.filter(l => l.a === u.id || l.b === u.id); if (!ls.length) return 0;
    if (!ls.every(l => { const t = l.b === u.id ? l.tb : l.ta; return !((t.left || 0) || (t.right || 0) || (t.back || 0)); })) return 0; const sides = new Set();
    for (const o of pre.units) { if (o === u || o.st === 'dead' || !o.placed || teamOf(pre, o.owner) !== teamOf(pre, u.owner)) continue; if (bodyDist(u, o) < 0.4) { const sd = sideOfO(u, o); if (sd === 'left' || sd === 'right') sides.add(sd); } } return sides.size; };
  function checkFog(seed, pre, post) {
    if (!post.cfg.opts?.fog || ['deploy', 'setup', 'general'].includes(post.phase) || ['deploy', 'setup', 'general'].includes(pre.phase)) return; const N = fogN(post);
    for (const u of post.units) { if (u.st === 'dead' || !u.placed) continue; const p0 = U(pre, u.id);
      if (u.hidden && !u.fortHid) { const near = post.units.find(o => o.st !== 'dead' && o.placed && teamOf(post, o.owner) !== teamOf(post, u.owner) && bodyDist(u, o) < N - 0.06); cov('FOG-VISIBLE', 'exacto'); if (near) viol('FOG-VISIBLE', seed, `${u.id} sigue oculta con ${near.id} a ${bodyDist(u, near).toFixed(2)} < ${N} UD`); }   // p.45: se voltea inmediatamente
      if (p0 && p0.placed && p0.st !== 'dead' && !p0.hidden && u.hidden && !u.fortHid && !p0.fortHid) viol('FOG-REOCULTA', seed, `${u.id} vuelve a ocultarse`);   // p.45: no pueden ocultarse de nuevo
    }
  }

  function checkAction(seed, pre, act, post, logs) {
    const msgs = logs.map(l => l.msg || '');
    const rl = logs.find(l => l.kind === 'rand'); if (rl) randEv = rl.ev ?? null; for (const l of logs) if (l.kind === 'play') { handEv = true; handIds.push(l.ev); }
    const resolving = logs.some(l => l.kind === 'shoot' || (l.kind === 'melee' && l.ra));
    const evModeled = randEv == null || !!EVM[randEv]; const withEvent = handEv || !evModeled || logs.some(l => /sin sorpresas|Sin sorpresas/.test(l.msg || '')); // evento aleatorio no modelado o evento de mano
    // -- ORD: órdenes (p.12: «No pueden utilizarse 2 cartas de órdenes sobre la misma unidad»; activar = marcador) --
    if (act.t === 'order') checkOrder(seed, pre, act, post, logs);
    if (act.t === 'endTurn') checkEndTurn(seed, pre, act, post);
    if (logs.some(l => l.kind === 'shoot')) checkShoot(seed, pre, act, post, logs, withEvent);   // la tirada se resuelve en la acción 'fight'/'shoot' o en la respuesta al evento
    if (logs.some(l => l.kind === 'melee' && l.ra)) checkMelee(seed, pre, act, post, logs, withEvent);
    if (resolving) { randEv = null; handEv = false; handIds.length = 0; }
    if (logs.some(l => (l.kind === 'struct' || l.kind === 'fire' || l.kind === 'collat') )) checkStruct(seed, pre, act, post, logs, withEvent);
    checkFireTurn(seed, pre, act, post, logs); checkClimb(seed, pre, act, post, logs); checkStructTable(seed, post);
    checkMoves(seed, pre, act, post); checkMoveCost(seed, pre, post, logs); checkFog(seed, pre, post); checkAbrojos(seed, pre, post, logs);
    checkLife(seed, post);
    checkPhase(seed, pre, post);
    checkLead(seed, pre, post, logs);
    if (post.over) checkOver(seed, pre, post, logs);
  }

  // ---- ORD
  function checkOrder(seed, pre, act, post, logs) {
    const o = pre.active, pp = pre.players[o], pq = post.players[o];
    const played = logs.find(l => l.kind === 'order' && l.by === o); if (!played) return;
    if (pq.hand.length !== pp.hand.length - 1 + (/exploradores/.test(played.id) ? 1 : 0)) viol('ORD-MANO', seed, `${played.id}: mano ${pp.hand.length}→${pq.hand.length}`);
    if (pq.ordersPlayed !== pp.ordersPlayed + 1) viol('ORD-CONTADOR', seed, `${played.id}: ordersPlayed ${pp.ordersPlayed}→${pq.ordersPlayed}`);
    const newAct = post.units.filter(u => u.owner === o && u.act && !pre.units.find(x => x.id === u.id)?.act);
    const reAct = post.units.filter(u => u.owner === o && u.ordered && pre.units.find(x => x.id === u.id)?.ordered && u.act && !pre.units.find(x => x.id === u.id).act);
    if (reAct.length) viol('ORD-DOBLE', seed, `${played.id}: unidades activadas por 2ª orden: ${reAct.map(u => u.id)}`); // p.13
    const n = newAct.filter(u => u.stack !== 'aux').length; 
    const alive = live(pre, o).length; const gD = genDown(pre, o); // (complementarias apiladas, p.40, se activan como una)
    const gUnits = pre.units.filter(u => u.owner === o && u.gen && u.st !== 'dead'); const noGen = !gUnits.length || gUnits.every(u => u.st === 'flee'); // p.18 «Movilización»: sin General o en Huida → 3
    const ldBase = (genCard(pre, o).leadership || 0) + pp.leadBonus - (gD ? 1 : 0);
    const lim = { 'escaramuza': 1, 'tanteo': 2, 'movilizacion': noGen ? 3 : Math.max(1, ldBase), 'movilizacion-general': Math.floor(alive / 2), 'movilizacion-total': alive, 'retirada-organizada': Math.max(1, ldBase), 'movilizacion-especial': 2 }[played.id];
    if (lim != null) { cov('ORD-LIMITE', 'exacto'); if (n > lim) viol('ORD-LIMITE', seed, `${played.id} activó ${n} > ${lim}`); } else cov('ORD-LIMITE', 'omitido');
    if (played.id === 'cuestion-de-suerte') { const r = logs.find(l => /Cuestión de suerte/.test(l.msg || '')); const v = r ? +r.msg.split(':')[1] : null; if (v != null && (v < 1 || v > 6 || n > v)) viol('ORD-LIMITE', seed, `cuestión de suerte dado ${v} activó ${n}`); }
    if (played.id === 'por-todos-los-dioses' || played.id === 'movilizacion-total') { /* todas */ if (n !== live(pre, o).filter(u => !pre.units.find(x => x.id === u.id).act).length && played.id === 'movilizacion-total') inc('INFO movilización total no activó a todas'); }
    if (['escaramuza', 'tanteo', 'movilizacion', 'movilizacion-general', 'movilizacion-total'].includes(played.id)) for (const u of newAct) if (u.st === 'dead') viol('ORD-ACT', seed, 'activada unidad muerta');
  }

  // ---- fin de turno: robo y límite de mano (p.12 fase 7 y p.35)
  function checkEndTurn(seed, pre, act, post) {
    const o = pre.active; const pp = pre.players[o], pq = post.players[o];
    const cap = Math.max(1, (genCard(pre, o).leadership || 0) + pp.leadBonus - (genDown(pre, o) ? 1 : 0));
    let draw = pp.ordersPlayed > 0 ? 1 : (act.mode === 'discard' ? (act.discard || []).length + 1 : 3);
    const plain = !pp.coord && genCard(pre, o).fx !== 'extra_draw:1';
    const handPre = pp.ordersPlayed > 0 || act.mode !== 'discard' ? pp.hand.length : pp.hand.length - (act.discard || []).length;
    let exp = handPre + draw; const deckCards = pre.deckDraw.length + pre.deckDiscard.length + (act.mode === 'discard' ? (act.discard || []).length : 0);
    if (plain) { cov('FIN-ROBO', 'exacto'); const maxE = Math.min(exp, cap), minE = Math.min(handPre + Math.min(draw, deckCards), cap); if (pq.hand.length > maxE || pq.hand.length < minE) viol('FIN-ROBO', seed, `mano ${pp.hand.length} (órdenes ${pp.ordersPlayed}, ${act.mode || 'draw'}) → ${pq.hand.length}, esperado ${minE}..${maxE} (tope ${cap})`); }
    else cov('FIN-ROBO', 'omitido');
    // cartas realmente salidas del mazo = las que manda el libro (no depende del tope de mano)
    if (plain && post.flags?.reshuffled === pre.flags?.reshuffled) { const drawn = pre.deckDraw.length - post.deckDraw.length; cov('FIN-ROBO-MAZO', 'exacto'); if (drawn !== draw && pre.deckDraw.length >= draw) viol('FIN-ROBO-MAZO', seed, `salieron ${drawn} cartas del mazo, esperadas ${draw} (órdenes ${pp.ordersPlayed}, ${act.mode || 'draw'})`); } else cov('FIN-ROBO-MAZO', 'omitido');
    if (pq.hand.length > cap && !pp.coord) viol('FIN-TOPE', seed, `mano ${pq.hand.length} > liderazgo ${cap}`);
    inc('endTurn'); if (pp.ordersPlayed === 0) inc(act.mode === 'discard' ? 'endTurn sin orden: descarte' : 'endTurn sin orden: robar 3');
  }

  // ---- disparo (p.25-28)
  function checkShoot(seed, pre, act, post, logs, withEvent) {
    const L = logs.find(l => l.kind === 'shoot'); if (!L) return;
    if (logs.filter(l => l.kind === 'shoot' || l.kind === 'melee').length > 1) withEvent = true;
    const a = U(pre, L.atk), d = U(pre, L.def); if (!a || !d) return;
    DBGCTX = { a, d, logs: logs.map(l => l.msg), L: { dice: L.dice, hits: L.hits, wounds: L.wounds, rolls: L.rolls, wr: L.wr } };
    const stones = /lanza piedras/.test(L.msg || '');
    if (stones) { cov('DISP-PIEDRAS', 'exacto'); if (!a.garr) viol('DISP-PIEDRAS', seed, `${a.id} lanza piedras sin estar en una estructura`); if (!d.climb && !logs.some(l => /escalar/.test(l.msg || ''))) viol('DISP-PIEDRAS', seed, `${a.id} lanza piedras a ${d.id}, que no asciende`); return; } // terrain p.24: unidad sin proyectiles defendiendo una estructura, a los que ascienden, valor 1(0)
    // condiciones de legalidad (p.25)
    const supp = randEv === 'apoyo-proyectiles' || handIds.includes('apoyo-proyectiles') || logs.some(l => l.kind === 'melee' || /Combate/.test(l.msg || '')); // «Apoyo de proyectiles»: disparo fuera de fase (p. cartas de evento)
    if (!a.act && !supp) viol('DISP-ACTIVA', seed, `${a.id} dispara sin estar activada`);
    if (a.owner !== pre.active && !supp) viol('DISP-TURNO', seed, `${a.id} dispara fuera de su turno`);
    if (card(a).rng[0] <= 0) viol('DISP-ARMA', seed, `${a.id} sin ataque a distancia`);
    if (a.st === 'flee') viol('DISP-HUIDA', seed, `${a.id} en huida dispara`);          // p.33
    if (a.forced) viol('DISP-FORZADA', seed, `${a.id} en marcha forzada dispara`);       // p.15
    const dist = distFrontToUnit(a, d), range = card(a).rng[1];
    if (!d.hidden && dist > range + 0.05 && !/desv/.test(logs.map(l => l.msg).join())) viol('DISP-ALCANCE', seed, `${a.id}→${d.id} dist ${dist.toFixed(2)} > ${range}`); // p.26
    if (pre.cfg.opts?.vis && dist > 6 + 0.05) viol('DISP-VIS-ALCANCE', seed, `${a.id}→${d.id} dispara a ${dist.toFixed(2)} UD con visibilidad limitada (máx. 6, p.44)`);
    if (pre.cfg.opts?.fog && a.hidden && !a.fortHid && U(post, a.id)?.hidden) viol('FOG-DISPARA', seed, `${a.id} oculta dispara sin voltearse (p.45)`);
    const evmS = (!withEvent && randEv && EVM[randEv]) || null; const iconsS = (randEv && evIcons[randEv]) || [];
    const higher = lvl(pre, a) > lvl(pre, d); const near = dist <= range / 2 + (higher ? 1 : 0) + 1e-9; const expDice = (near ? 4 : 2) + (evmS?.shootDice || 0); // terrain p.5: +1 UD de alcance a corta distancia desde más altura
    const plainW = modWorld(pre) && !withEvent && modUnit(pre, a) && modUnit(pre, d) && !a.hero && !(logs.some(l => /desv/.test(l.msg || '')));
    if (L.dice !== expDice && !withEvent && !card(a).abilities.includes('jabalinas') && fxPlain(pre) && modWorld(pre) && modUnit(pre, a) && modUnit(pre, d)) viol('DISP-DADOS', seed, `${L.dice} dados, dist ${dist.toFixed(2)}/${range} esperado ${expDice}`);
    // heridas aplicadas
    const dPost = U(post, d.id); const wPre = d.wounds; const sideTag = L.side;
    if (plainW) {
      cov('DISP-TIRADA', 'exacto');
      const obst = /LdV obstruida/.test(L.msg || '');
      const pen = (obst ? 1 : 0) + (pre.cfg.opts?.vis && dist > 2 + 1e-9 ? 1 : 0) + (d.hidden && pre.cfg.opts?.fog && !d.fortHid ? 1 : 0); // p.44: más de 2 UD −1; p.45: contra unidad oculta −1/−1
      const A = Math.max(1, card(a).rng[0] + gBonus(pre, a).att - woundsPen(a) - (a.st !== 'ok' ? 1 : 0) - (a.noOff ? 1 : 0) - pen + (higher ? 1 : 0) + (evmS?.shootAtt || 0)); // «Altura con disparos» +1 B (terrain p.5); roto −1/−1 al ataque (p.42/p.52)
      const evD = evmS?.shootDef && iconsS.includes('def') ? evmS.shootDef : [0, 0];
      const sp = d.forced || d.st === 'flee' ? 2 : (d.form === 'cuadro' || TT(pre, d) === 'villa' ? 0 : SIDE_PEN(sideTag));
      const [Dd0, E0] = defMods(pre, d, a, true, sp, false); const Dd = Dd0 + evD[0], E = E0 + evD[1];
      const hits = (L.rolls || []).filter(r => dieOk(r, A, Dd)).length;
      if (hits !== L.hits) viol('DISP-IMPACTOS', seed, `rolls ${L.rolls} A=${A} vs Def=${Dd}: oráculo ${hits}, motor ${L.hits}`);
      let w = (L.wr || []).filter(r => dieOk(r, A, E)).length; if (card(a).abilities.includes('precision') && !a.moved && !a.mode) for (const r of L.wr || []) if (r === 6 && dieOk(r, A, E)) w++;
      if (w !== L.wounds && !card(a).abilities.includes('precision')) viol('DISP-HERIDAS', seed, `wr ${L.wr} A=${A} vs Arm=${E}: oráculo ${w}, motor ${L.wounds}`);
      if ((L.wr || []).length !== L.hits) viol('DISP-2ªTIRADA', seed, `dados para herir ${(L.wr || []).length} ≠ impactos ${L.hits}`); // p.27: solo los que impactaron
    } else cov('DISP-TIRADA', 'omitido');
    if (dPost && dPost.st !== 'dead') {
      if (dPost.wounds !== wPre + L.wounds && !withEvent && !logs.some(l => /Jerjes|desv|cura|Defensa/.test(l.msg || ''))) viol('DISP-APLICA', seed, `heridas ${wPre}→${dPost.wounds}, log ${L.wounds}`);
    }
    if (wPre + L.wounds >= lifeOf(d) && dPost && dPost.st !== 'dead' && !d.gen) viol('DISP-ELIM', seed, `${d.id} con ${wPre + L.wounds}/${lifeOf(d)} sigue viva`); // p.27
    // chequeo de moral: solo si recibió heridas y sigue viva y no huye (p.27)
    const mor = logs.filter(l => l.kind === 'moral' && l.u === d.id);
    const totW = logs.filter(l => l.kind === 'shoot' && l.def === d.id).reduce((n, l) => n + l.wounds, 0); // Jabalinas: dos disparos seguidos, un solo chequeo
    if (totW > 0 && dPost && dPost.st !== 'dead' && d.st !== 'flee' && !logs.some(l => /Defensa|Firmeza|Jerjes|Leónidas/.test(l.msg || ''))) { if (!mor.length && !withEvent) viol('MORAL-FALTA', seed, `${d.id} recibió ${totW} heridas y no chequea moral`); }
    if (totW === 0 && mor.length && !logs.some(l => l.kind === 'melee')) viol('MORAL-SOBRA', seed, `${d.id} chequea moral sin heridas`);
    for (const m of mor) checkMoralLog(seed, pre, post, m, { u: d, wAdd: L.wounds, side: sideTag, attacker: a, shooting: true, withEvent });
  }

  function checkMoralLog(seed, pre, post, m, c) {
    const u = c.u; if (m.pass !== (m.roll === 1 || m.roll <= m.m)) viol('MORAL-RESULTADO', seed, `tirada ${m.roll} vs moral ${m.m}: pasa=${m.pass}`); // p.27: 1 siempre éxito; supera la moral → falla
    if (m.roll < 1 || m.roll > 6) viol('MORAL-DADO', seed, `d6 = ${m.roll}`);
    const pl = pre.players[u.owner]; const simple = modWorld(pre) && modUnit(pre, u) && !u.hero && !c.withEvent && !hasMulti(pre, u.owner) && !(c.shooting && c.attacker && terrorO(pre, c.attacker, u));
    if (!simple) return cov('MORAL-VALOR', 'omitido');
    cov('MORAL-VALOR', 'exacto');
    let exp = card(u).moral + gBonus(pre, u).moral - (u.wounds + c.wAdd) - (u.st !== 'ok' ? 1 : 0) - (u.noOff ? 1 : 0) - (u.ext.l + u.ext.r) - (genDown(pre, u.owner) ? 1 : 0);
    if (!genDown(pre, u.owner) && inRadius(pre, u)) exp += 1;
    exp += c.evMoral || 0;
    if (pre.active === u.owner) exp += pl.buen * 2 + (pre.flags?.dioses === u.owner ? 1 : 0); // Buen Augurio +2, ¡Por todos los dioses! +1 durante su turno
    else if (teamOf(pre, pre.active) !== teamOf(pre, u.owner)) exp -= pre.players[pre.active].mal * 2; // Mal Augurio −2 al enemigo
    exp += protFlanks(pre, u); // p.45: +1 de moral por cada flanco protegido
    if (!c.shooting && c.attacker && terrorO(pre, c.attacker, u)) exp -= 1; // p.39 Terror: chequeo con −1
    if (c.shooting) exp -= (u.forced || u.st === 'flee') ? 2 : (u.form === 'cuadro' || TT(pre, u) === 'villa' ? 0 : SIDE_PEN(c.side));
    else if (c.sidePen != null) exp -= c.sidePen;
    if (exp !== m.m && process.env.ORCDBG === 'MV2') console.log('MV2', JSON.stringify(c.logs || null)); if (exp !== m.m) viol('MORAL-VALOR', seed, `${u.id}: moral esperada ${exp}, motor ${m.m} (heridas ${u.wounds}+${c.wAdd}, st ${u.st}, lado ${c.side ?? c.sidePen})`); if (process.env.ORCDBG === 'MORAL-VALOR') console.log(JSON.stringify({ u, card: card(u).moral, gen: genCard(pre, u.owner).id, genSt: pre.players[u.owner].genStatus, flancos: pre.cfg.opts, links: pre.links.filter(l => l.a === u.id || l.b === u.id), active: pre.active }));
  }

  // prioridad de combate (rules p.36-39, terrain p.5-9): 1 prioritario, 2 ataque único (Sarissas+Falange)
  function expPrio(pre, a, d, link) {
    const pr = (u, opp) => { let p = 0; const first = !(link.fought0 && link.fought0[u.id]); const charging = link.init === u.id && link.fresh;
      if (u.form === 'falange' && link.fresh && first) p = 1;
      if (ab(u, 'embestir') && charging && isInfO(opp)) p = 1;
      if (ab(u, 'sarissas') && u.form === 'falange' && first) p = 2;
      if (!p && TT(pre, u) === 'hill' && TT(pre, opp) !== 'hill') p = 1;
      if (!p && inFord(pre, opp) && !inFord(pre, u)) p = 1; // defiende la orilla: aplica el daño antes (terrain p.9)
      if (!p && opp.id === a.id && obstacle(pre, u, opp, link) === 'zanja') p = 1; // zanja: el defensor inflige el daño antes (terrain p.22)
      return p; };
    const pa = pr(a, d), pb = pr(d, a); let mode = 'sim', first = null;
    if (pa && pb) { if (pa === 2 && pb !== 2) { mode = 'prio'; first = 'A'; } else if (pb === 2 && pa !== 2) { mode = 'prio'; first = 'B'; } }
    else if (pa) { mode = pa === 2 ? 'unico' : 'prio'; first = 'A'; } else if (pb) { mode = pb === 2 ? 'unico' : 'prio'; first = 'B'; }
    return { pa, pb, mode, first };
  }
  function meleeRoll(rolls, A, Dd) { return rolls.filter(r => dieOk(r, A, Dd)).length; }
  function checkPrio(seed, pre, post, logs, withEvent, PL) {
    const a = U(pre, PL.atk), d = U(pre, PL.def); if (!a || !d) return;
    const link = pre.links.find(l => (l.a === a.id && l.b === d.id) || (l.a === d.id && l.b === a.id)); if (!link) return;
    if (!modWorld(pre) || !modUnit(pre, a) || !modUnit(pre, d) || withEvent || randEv || link.fort || logs.filter(l => l.kind === 'melee' && l.prio).length > 1) return cov('CC-PRIO', 'omitido');
    cov('CC-PRIO', 'exacto'); const e = expPrio(pre, a, d, link);
    if (e.mode !== PL.mode || e.first !== PL.who) viol('CC-PRIO', seed, `esperado ${e.mode}/${e.first}, motor ${PL.mode}/${PL.who} (${a.id} vs ${d.id}; formas ${a.form}/${d.form})`);
    const first = PL.who === 'A' ? a : d, second = first === a ? d : a; const R1 = PL.rd, R2 = (logs.find(l => l.kind === 'melee2') || {}).rd;
    if (!R1) return;
    const sec = (u) => { const t = link.b === u.id ? link.tb : link.ta; return t; };
    const sidePen = (u) => { const oth = pre.links.some(l => l !== link && (l.a === u.id || l.b === u.id) && teamOf(pre, (U(pre, l.a === u.id ? l.b : l.a) || {}).owner) !== teamOf(pre, u.owner)) ? 1 : 0; if (u.forced || u.st === 'flee') return 2 + oth; if (u.form === 'cuadro') return oth; const t = sec(u); return (t.left > 0 ? 1 : 0) + (t.right > 0 ? 1 : 0) + (t.back > 0 ? 2 : 0) + oth; };
    const one = (att, def, R, extraW, tag, brk) => { const [A0, H0] = meleeAtt(pre, att, def, link); const pen0 = woundsPen(att), pen1 = Math.floor((att.wounds + extraW) / 3) + (brk ? 1 : 0); const A = Math.max(1, A0 + pen0 - pen1), H = Math.max(1, H0 + pen0 - pen1); // si falló la moral antes de replicar queda rota −1/−1 (terrain p.8) const [Dd, E] = defMods(pre, def, att, false, sidePen(def), def === a, link);
      const h = meleeRoll(R.hitRolls, A, Dd); if (h !== R.hits) viol('CC-IMPACTOS', seed, `${tag} ${att.id} A=${A} vs Esq=${Dd} rolls ${R.hitRolls}: oráculo ${h}, motor ${R.hits}`);
      let w = 0; for (const r of R.woundRolls) if (dieOk(r, H, E)) { w += 1; if (r === 6 && ab(att, 'mortal')) w += 1; } if (w !== R.wounds) viol('CC-HERIDAS', seed, `${tag} ${att.id} H=${H} vs Arm=${E} rolls ${R.woundRolls}: oráculo ${w}, motor ${R.wounds}`); return w; };
    const w1 = one(first, second, R1, 0, 'prio-1º'); const iP = logs.indexOf(PL), iR = logs.findIndex(l => l.kind === 'melee2'); const brk = second.st === 'ok' && logs.slice(iP, iR < 0 ? undefined : iR).some(l => l.kind === 'moral' && l.u === second.id && !l.pass); if (R2) one(second, first, R2, w1, 'prio-réplica', brk);
    if (e.mode === 'unico' && R2) viol('CC-PRIO', seed, 'ataque único (Sarissas+Falange) pero el rival replicó');
  }

  // ---- cuerpo a cuerpo (p.29-32)
  function checkMelee(seed, pre, act, post, logs, withEvent) {
    const L = logs.find(l => l.kind === 'melee' && l.ra && l.rb); const PL = logs.find(l => l.kind === 'melee' && l.prio); if (!L && !PL) return;
    if (!L) return checkPrio(seed, pre, post, logs, withEvent, PL);
    if (modWorld(pre)) { const a0 = U(pre, L.atk), d0 = U(pre, L.def), k0 = a0 && d0 && pre.links.find(l => (l.a === a0.id && l.b === d0.id) || (l.a === d0.id && l.b === a0.id)); if (k0 && modUnit(pre, a0) && modUnit(pre, d0) && !withEvent) { const e = expPrio(pre, a0, d0, k0); if (e.mode !== 'sim') viol('CC-PRIO', seed, `esperado combate ${e.mode} (primero ${e.first}) y el motor resolvió simultáneo: ${a0.id} vs ${d0.id}`); } }
    if (logs.filter(l => l.kind === 'melee').length > 1 || logs.filter(l => l.kind === 'shoot').length) withEvent = true; // varias resoluciones en la misma acción: el estado intermedio no se conserva
    const a = U(pre, L.atk), d = U(pre, L.def); if (!a || !d) return;
    const link = pre.links.find(l => (l.a === a.id && l.b === d.id) || (l.a === d.id && l.b === a.id)); DBGCTX = { a, d, link, card_a: card(a), card_d: card(d), logs: logs.map(l => l.msg), links_a: pre.links.filter(l => l.a === a.id || l.b === a.id), links_d: pre.links.filter(l => l.a === d.id || l.b === d.id), gens: pre.players.map(p => [p.gen, p.genStatus]), active: pre.active, ra: L.ra, rb: L.rb, randEv }; if (!link) return viol('CC-ENLACE', seed, 'combate sin trabazón previa');
    // evento aleatorio modelado: quién se beneficia según los iconos de la carta (p.29)
    const evm = (!withEvent && randEv && EVM[randEv]) || null; const icons = (randEv && evIcons[randEv]) || [];
    const bens = { att: evm && icons.includes('att'), def: evm && icons.includes('def') };
    const bonusDice = { att: bens.att && evm.dice ? evm.dice : 0, def: bens.def && evm.dice ? evm.dice : 0 };
    const lenA = L.ra.hitRolls.length, lenB = L.rb.hitRolls.length;
    const secA = link.a === a.id ? link.na : link.nb;   // secciones frontales de la unidad que ataca ahora en contacto (p.30)
    const secI = link.init === link.a ? link.na : link.nb; // ... de quien inició la trabazón (la que cargó)
    const sMax = Math.max(link.na, link.nb);
    const noExtra = !withEvent && !logs.some(l => /jabalinas|Jabalinas|Emboscada/.test(l.msg || ''));
    if (noExtra) {
      cov('CC-DADOS', 'exacto');
      const cand = [['atacante-ahora', secA], ['quien-cargó', secI], ['máx', sMax]].find(([, c]) => lenA === c + bonusDice.att && lenB === c + bonusDice.def);
      if (!cand) viol('CC-DADOS', seed, `tiradas ${lenA}/${lenB} dados; secciones atacante ${secA}, cargó ${secI}, máx ${sMax}, evento ${randEv}`); // p.30: un dado por sección; los dos tiran lo mismo
      else if (cand[0] === 'máx' && secA !== secI) inc('INFO dados = máx = secciones del que cargó');
      else if (cand[0] === 'máx') inc('INFO dados = máx(secciones)');
      else if (cand[0] === 'atacante-ahora' && secA !== secI) inc('INFO dados = secciones de quien ataca ahora ≠ las del que cargó');
    } else cov('CC-DADOS', 'omitido');
    if (L.ra.woundRolls.length !== L.ra.hits && !withEvent) viol('CC-2ªTIRADA', seed, `dados herir ${L.ra.woundRolls.length} ≠ impactos ${L.ra.hits}`);
    if (L.rb.woundRolls.length !== L.rb.hits && !withEvent) viol('CC-2ªTIRADA', seed, `(def) dados herir ${L.rb.woundRolls.length} ≠ impactos ${L.rb.hits}`);
    // recálculo exacto en combates sin nada que el oráculo no conozca
    const prio = logs.some(l => l.kind === 'melee' && l.prio) || logs.some(l => /prioritario|replica/.test(l.msg || ''));
    const plain = modWorld(pre) && modUnit(pre, a) && modUnit(pre, d) && !withEvent && !prio && !link.fort && !logs.some(l => /embosc|Emboscada|jabalinas|Jabalinas|arrolla/i.test(l.msg || '')) && teamOf(pre, a.owner) === teamOf(pre, pre.active) && (!randEv || !!EVM[randEv]);
    const sidesOn = (u) => link.b === u.id ? link.tb : link.ta;
    const others = (u) => pre.links.filter(l => (l.a === u.id || l.b === u.id) && l !== link && teamOf(pre, (U(pre, l.a === u.id ? l.b : l.a) || {}).owner) !== teamOf(pre, u.owner)).length; // «otros enemigos atacando»
    if (pre.links.filter(l => l.a === d.id || l.b === d.id).length >= 3 || pre.links.filter(l => l.a === a.id || l.b === a.id).length >= 3) inc('INFO combates con ≥2 enemigos añadidos');
    const sp = (u) => { const oth = others(u) > 0 ? 1 : 0; if (u.forced || u.st === 'flee') return 2 + oth; /* p.15: como retaguardia, sin acumular flanco/retaguardia; «otros enemigos» aparte */ if (u.form === 'cuadro') return oth; /* p.37: sin penalización de flanco/retaguardia */ if (TT(pre, u) === 'villa') return oth; /* terrain p.12: las villas no tienen flancos ni retaguardia */ const t = sidesOn(u); return (t.left > 0 ? 1 : 0) + (t.right > 0 ? 1 : 0) + (t.back > 0 ? 2 : 0) + oth; };
    const evAtk = (side) => (bens[side] && evm.m?.att && !(randEv === 'arenga' && ((side === 'att' ? a : d).noOff)) ? evm.m.att : [0, 0]);
    const evDef = (side) => (bens[side] && evm.m?.def && !(randEv === 'arenga' && ((side === 'att' ? a : d).noOff)) ? evm.m.def : [0, 0]);
    if (plain) {
      cov('CC-TIRADA', 'exacto');
      const attP = (u, side) => { const [A0, H0] = meleeAtt(pre, u, u === a ? d : a, link); const e = evAtk(side); return [Math.max(1, A0 + e[0]), Math.max(1, H0 + e[1])]; };
      const defP = (u, side) => { const [Dd0, E0] = defMods(pre, u, u === a ? d : a, false, sp(u), u === a, link); const e = evDef(side); return [Dd0 + e[0], E0 + e[1]]; };
      for (const [name, att, def, R, sa, sd] of [['atacante', a, d, L.ra, 'att', 'def'], ['defensor', d, a, L.rb, 'def', 'att']]) {
        const [A, H] = attP(att, sa), [Dd, E] = defP(def, sd);
        const h = R.hitRolls.filter(r => dieOk(r, A, Dd)).length; if (h !== R.hits) viol('CC-IMPACTOS', seed, `${name} ${att.id} A=${A} vs Esq=${Dd} rolls ${R.hitRolls}: oráculo ${h}, motor ${R.hits} (evento ${randEv})`);
        const mortal = ab(att, 'mortal'); let w = 0; for (const r of R.woundRolls) if (dieOk(r, H, E)) { w += 1; if (r === 6 && mortal) w += 1; } // p.39 «mortales»: 2 heridas por cada 6
        if (w !== R.wounds) viol('CC-HERIDAS', seed, `${name} ${att.id} H=${H} vs Arm=${E} rolls ${R.woundRolls}: oráculo ${w}, motor ${R.wounds} (evento ${randEv})`);
      }
    } else { cov('CC-TIRADA', 'omitido'); inc('OMITE CC: ' + [!modWorld(pre) && 'mundo(' + modWorldWhy(pre) + ')', !modUnit(pre, a) && ('atacante ' + (a.gen ? 'general' : a.garr || a.climb ? 'fortaleza' : exotic(pre, a) ? 'terreno-exótico' : a.dism ? 'desmontada' : a.stack ? 'apilada' : 'otro')), !modUnit(pre, d) && ('defensor ' + (d.gen ? 'general' : d.garr || d.climb ? 'fortaleza' : exotic(pre, d) ? 'terreno-exótico' : d.dism ? 'desmontada' : d.stack ? 'apilada' : 'otro')), withEvent && 'evento-no-modelado/mano', prio && 'prioritario', link.fort && 'fort', teamOf(pre, a.owner) !== teamOf(pre, pre.active) && 'atacante-no-activo', logs.some(l => /embosc|Emboscada|jabalinas|Jabalinas|arrolla/i.test(l.msg || '')) && 'jabalinas/emboscada/arrolla', randEv && !EVM[randEv] && 'aleatorio:' + randEv].filter(Boolean).join(',')); }
    // daños simultáneos (p.30) y eliminación (p.31)
    const aP = U(post, a.id), dP = U(post, d.id); const wa = L.wa, wb = L.wb; // wa: heridas causadas por A (a D), wb: por B (a A)
    if (!withEvent && !prio && simpleWorld(pre)) {
      if (dP && dP.st !== 'dead' && dP.wounds !== d.wounds + wa && !logs.some(l => /cura|Jerjes|Emboscada|jabalinas/i.test(l.msg || ''))) viol('CC-APLICA', seed, `def ${d.id} heridas ${d.wounds}→${dP.wounds}, log ${wa}`);
      if (aP && aP.st !== 'dead' && aP.wounds !== a.wounds + wb && !logs.some(l => /cura|Jerjes|Emboscada|jabalinas/i.test(l.msg || ''))) viol('CC-APLICA', seed, `atk ${a.id} heridas ${a.wounds}→${aP.wounds}, log ${wb}`);
    }
    for (const [u, w] of [[a, wb], [d, wa]]) { const uP = U(post, u.id); if (u.wounds + w >= lifeOf(u) && uP && uP.st !== 'dead' && !u.gen && !withEvent) viol('CC-ELIM', seed, `${u.id} ${u.wounds + w}/${lifeOf(u)} sigue viva`); }
    // quién chequea moral: la que recibió más heridas en este combate; empate: ambas; sin heridas: nadie (p.31); contra Terror siempre (p.39)
    if (plain) {
      const aliveA = aP && aP.st !== 'dead', aliveD = dP && dP.st !== 'dead';
      if (aliveA && aliveD) {
        const expA = wb > wa || (wb === wa && wb > 0) || terrorO(pre, d, a), expD = wa > wb || (wa === wb && wa > 0) || terrorO(pre, a, d);
        const ma = logs.filter(l => l.kind === 'moral' && l.u === a.id), md = logs.filter(l => l.kind === 'moral' && l.u === d.id);
        cov('CC-MORAL-QUIEN', 'exacto');
        const exA = expA && a.st !== 'flee', exD = expD && d.st !== 'flee';
        if (!!ma.length !== exA || !!md.length !== exD) viol('CC-MORAL-QUIEN', seed, `heridas A→D ${wa}, D→A ${wb}; chequea atk=${!!ma.length} def=${!!md.length}, esperado atk=${exA} def=${exD}`);
        for (const m of ma) checkMoralLog(seed, pre, post, m, { logs: logs.map(l => l.msg), u: a, wAdd: wb, sidePen: sp(a), attacker: d, withEvent, evMoral: bens.att && evm.moral ? evm.moral : 0 });
        for (const m of md) checkMoralLog(seed, pre, post, m, { logs: logs.map(l => l.msg), u: d, wAdd: wa, sidePen: sp(d), attacker: a, withEvent, evMoral: bens.def && evm.moral ? evm.moral : 0 });
      }
    } else cov('CC-MORAL-QUIEN', 'omitido');
  }

  // ---- movimiento: solo se mueven unidades activas (p.12-13)
  function checkMoves(seed, pre, act, post) {
    if (pre.phase !== 'movement' && pre.phase !== 'skirmish') return;
    for (const u of post.units) { const p0 = pre.units.find(x => x.id === u.id); if (!p0 || !p0.placed || u.st === 'dead') continue;
      const d = Math.hypot(u.x - p0.x, u.y - p0.y); if (d < 1e-6 && Math.abs(u.a - p0.a) < 1e-6) continue;
      if (u.owner !== pre.active) { if (pre.pending) continue; if (pre.cfg.opts?.faseAliada && teamOf(pre, u.owner) === teamOf(pre, pre.active)) continue; /* fase aliada: mueven los compañeros de bando */ viol('MOV-AJENA', seed, `${u.id} se movió en turno ajeno (${pre.phase})`); continue; }
      if (!p0.act && p0.st !== 'flee' && act.t !== 'next') viol('MOV-NOACTIVA', seed, `${u.id} se movió sin estar activa (${act.t})`);
      if (p0.st === 'flee' && act.t === 'opt') viol('MOV-HUIDA', seed, `${u.id} en huida mueve en fase de movimiento`); // p.33
      // presupuesto: marcha forzada = 2x; +1 paso ligero; x2 especial; +1 por habilidades de general; tolerancia
      const mv = card(u).move; const cap = (2 * mv + 2) * (p0.special ? 2 : 1) + 1;
      if (d > cap + 1e-6 && act.t === 'opt') viol('MOV-DISTANCIA', seed, `${u.id} movió ${d.toFixed(2)} UD con movimiento ${mv} (tope ${cap})`);
      if (act.t === 'opt' && /forced|forzada/.test(String(act.id || act.mode || '')) && (u.mode === 'forced') && !u.forced) viol('MOV-MARCA', seed, `${u.id} marcha forzada sin marcador`);
    }
  }

  // ---- invariantes de vida/estado (p.7, 27, 31, 33)
  function checkLife(seed, post) {
    for (const u of post.units) {
      if (!card(u)) continue;
      if (u.st !== 'dead' && u.placed && u.wounds >= card(u).life + (u.reinf ? 2 : 0) && !u.gen) viol('VIDA', seed, `${u.id} ${u.wounds}/${card(u).life} viva`);
      if (u.st === 'dead' && post.links.some(l => l.a === u.id || l.b === u.id)) viol('TRABAZON-MUERTA', seed, `${u.id}`);
      if (u.st === 'flee' && u.form) viol('HUIDA-FORMACION', seed, `${u.id} huye con formación ${u.form}`);   // p.33
      if (u.st === 'flee' && (u.ext.l || u.ext.r)) viol('HUIDA-SECCIONES', seed, `${u.id} huye con secciones ampliadas`);
      if (u.st === 'flee' && u.act && post.phase !== 'activation' && post.phase !== 'movement') inc('INFO huida con activa fuera de activación');
    }
  }
  const ORDER = ['activation', 'movement', 'shooting', 'skirmish', 'combat', 'flight', 'end'];
  function checkPhase(seed, pre, post) {
    if (pre.turn === post.turn && pre.active === post.active && ORDER.includes(pre.phase) && ORDER.includes(post.phase)) { if (ORDER.indexOf(post.phase) < ORDER.indexOf(pre.phase)) viol('FASE-ORDEN', seed, `${pre.phase}→${post.phase} en el mismo turno`); } // p.12
  }
  // ---- chequeo de liderazgo por bajas (p.10, p.12)
  const costOf = (u) => card(u)?.cost || 0;
  function checkLead(seed, pre, post, logs) {
    const L = logs.find(l => l.kind === 'lead'); if (!L) return;
    if (L.r < 2 || L.r > 12) viol('LIDER-2D6', seed, `2d6=${L.r}`);
    const o = post.active; const ld = Math.max(1, (genCard(post, o).leadership || 0) + post.players[o].leadBonus - (genDown(post, o) ? 1 : 0));
    if (L.ld !== ld && simpleWorld(pre)) viol('LIDER-VALOR', seed, `liderazgo motor ${L.ld}, oráculo ${ld}`);
    const nTeams = new Set(post.team || post.players.map((_, i) => i)).size;
    if (L.r > L.ld && !post.over && nTeams <= 2) viol('LIDER-RETIRADA', seed, `2d6=${L.r} > ${L.ld} pero la partida no termina`);   // p.10
    if (logs.filter(l => l.kind === 'lead').every(l => l.r <= l.ld) && post.over && /retira/.test(post.over.why || '')) viol('LIDER-RETIRADA', seed, `2d6=${L.r} ≤ ${L.ld} pero el ejército se retira (logs lead: ${JSON.stringify(logs.filter(l => l.kind === 'lead').map(l => [l.r, l.ld]))})`);
    inc('chequeos de liderazgo');
  }
  // ---- razón de fin de partida
  function checkOver(seed, pre, post, logs) {
    const why = post.over.why || ''; const loser = [0, 1].find(t => t !== post.over.winner); inc('final: ' + why.replace(/\d+/g, 'N').slice(0, 50));
    if (/Muerte del General/.test(why)) { const gens0 = post.units.filter(u => u.gen); if (!post.units.some(u => u.gen && u.st === 'dead') && !gens0.some(g => g.gstat === 'dead')) viol('FIN-GENERAL', seed, 'muerte de general sin general muerto'); }
    if (/Bajas/.test(why)) { const o = post.active; const mates = post.players.map((_, i) => i).filter(i => teamOf(post, i) === teamOf(post, o)); let lost = 0, tot = 0; for (const m of mates) for (const u of post.units.filter(x => x.owner === m && !x.reinf0)) { if (!card(u)) continue; tot += costOf(u); if (u.st === 'dead' || u.st === 'flee') lost += costOf(u); }
      cov('FIN-BAJAS', 'exacto'); if (tot && lost / tot < 0.5 - 0.15 && !post.cfg.lead && !post.fort) viol('FIN-BAJAS', seed, `bajas oráculo ${(100 * lost / tot).toFixed(0)}% < 50%`); }
  }
  // ---- cierres de partida (llamar al final)
  function checkInitial(seed, s0) { // p.11: se reparten tantas cartas como Liderazgo
    for (const [o, p] of s0.players.entries()) { const ld = (gens[p.gen] || gens['sine-nomine']).leadership; if (p.hand.length !== ld && !p.gens2?.length) viol('INI-MANO', seed, `jugador ${o}: mano ${p.hand.length} ≠ liderazgo ${ld}`); }
  }
  // Reglas que el oráculo NO modela (declaradas aquí para que consten en cada informe, no solo en una nota)
  const FUERA = [
    ['FORT-ASALTO-MELE', 'melé entre una unidad escaladora/torre de asedio y el ocupante de muralla o torre (+2/+0 de la estructura, +1/+1 por altura, daño previo, pérdida del bono si el defensor es atacado por dentro): solo está verificado el disparo contra la muralla y el daño a estructuras'],
    ['FORT-MOV-TORRE', 'entrar y salir de torres/atalayas/torres de asedio (movimiento limitado interior/exterior), movimiento de la torre de asedio 2 UD y artillería fija en torres'],
    ['FORT-REPLIEGUE', 'huida y repliegue desde fortalezas, ataque lateral por la muralla, brecha parcial y ocupación al vencer al defensor'],
    ['PUENTE-MOV', 'movimiento y combate sobre puentes: lo verifica el oráculo 15 (coste, ancho, daño colateral, destrucción y vuelta a la orilla); aquí solo Dureza/Resistencia y tabla de daño'],
    ['OPT-LINEA', 'regla opcional «Avance en línea» (formación común de línea): no se comprueba'],
    ['EV-COMBINADOS', 'eventos de elección o combinados (Esperad, Testudo, Suerte, Repetir tirada, Ataque en profundidad, Apoyo proyectiles, Cambia el viento, Sin sorpresas): los verifica el oráculo 16; Ataque combinado y su elección, el oráculo 14'],
    ['ESC-SIN-LIBRO', 'cifras de las campañas distintas de II Púnica/Hispania y de Betis/Guadalquivir: el libro aportado no las trae (ver audit/oracle_scen.mjs, lista SIN_FUENTE)'],
  ];
  return { checkAction, checkInitial, V, COV, info, FUERA, geom: { distFrontToUnit, distUU }, model: { lvl, woundsPen, meleeAtt, defMods, expPrio, dieOk, isMountedO, TT, touchesO } };
}
