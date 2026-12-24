// Oráculo 15: RÍOS, VADOS Y PUENTES (libro de terrenos, págs. 5, 8-10 y 24-25; tabla pág. 31) que el oráculo 1 declaraba sin verificar («PUENTE-MOV»).
// IDs: R1-INFRANQUEABLE (ninguna opción de movimiento solapa un río salvo por vado/puente vivo; Anfibios lo cruzan como vado), R2-PUENTE-COSTE (cruzar un puente = movimiento limitado: coste x2),
// R3-VADO (en el vado no se gira ni se adoptan formaciones; terreno difícil: coste x2 solo dentro), R4-PUENTE-ANCHO (como mucho 2 secciones en contacto sobre un puente), R5-PUENTE-DATOS (madera 7/7, piedra 8/8; la piedra no se incendia),
// R6-PUENTE-DAÑO (daño al puente con unidad encima: 1 dado por daño contra su 2ª defensa +3, heridas, chequeo de moral), R7-PUENTE-CAE (puente destruido: la unidad vuelve a la orilla, sin enlaces, y el río vuelve a ser infranqueable).
import fs from 'fs'; import path from 'path';
export const FUERA15 = [
  'Encararse a un río/vado/puente «sin coste de movimiento» y centrar la unidad sobre el vado: el motor ofrece las poses de contacto como opciones de movimiento normales; no se verifica que el coste de la maniobra sea 0 en todos los casos (sin verificar)',
  'Combate en el vado (defensor en la orilla: +1/+1A y daño antes) lo verifican el oráculo 1 y las sondas (vado: defensor en la orilla / ambos dentro); no se repite aquí',
  'Puentes de 1 sección de ancho: el libro menciona anchuras de 1 o 2 secciones, pero los escenarios del motor solo generan puentes de 2 secciones (2,4 UD); el límite de 2 se verifica, el de 1 no',
  'Los valores del puente en la tabla de la pág. 31 (6A|7B madera, 7A|8B piedra) contradicen el texto de la pág. 9 (7/7 y 8/8): el motor sigue el texto (ya anotado en FUERA12)',
  'Tolerancia de geometría: el motor muestrea la huella de la unidad en una rejilla de 5x5 puntos y puede dejar asomar una esquina (giro de 45º en el borde de un puente) hasta unos 0,04 UD sobre el río; el oráculo tolera 0,06 UD',
  'Una unidad que empieza el turno encima del puente y se mueve: su orilla de retorno es la de partida del movimiento (moveFrom); el libro dice «la orilla donde se encontraba»',
];
export function runOracle15(root, { makeData, engine, F, K, T, G, M, TR }) {
  const V = {}; const COV = { r1: 0, r2: 0, r3: 0, r4: 0, r6: 0, r7: 0 };
  const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f)));
  const raw = { units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }; const D = makeData(raw);
  const cart = Object.values(D.gens).find(x => x.faction === 'Cartagineses')?.id; const UW = 2.0, UD = 1.27;
  const mk = (seed, extra = []) => { const pts = 1000; const rom = engine.autoArmy(D, { rng: seed }, 'Romanos', pts, 'traianus').concat(extra); const s = engine.newGame(D, { points: pts, seed, players: [{ faction: 'Romanos', gen: 'traianus', units: rom }, { faction: 'Cartagineses', gen: cart, units: engine.autoArmy(D, { rng: seed + 1 }, 'Cartagineses', pts, cart) }], teams: [0, 1], terrain: true, river: 2, opts: { noRandom: true } }); let k = 0;
    while (s.phase === 'deploy' && k++ < 80) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); k = 0; while (s.phase === 'general' && k++ < 12) { const o = s.genTurn; const u = s.units.find(x => x.owner === o && x.placed && !x.gen); engine.apply(D, s, { t: 'general', u: u.id }); }
    s.terrain = s.terrain.filter(q => ['river', 'ford', 'bridge'].includes(q.t)); for (const u of s.units) if (u.placed) { u.x = 1 + (u.id.charCodeAt(1) % 3) * 0.2; u.y = 1; } return s; };
  const infOf = (s, o, pred = () => true) => s.units.find(u => u.owner === o && u.placed && !u.gen && !D.units[u.card].mounted && !D.units[u.card].art && !D.units[u.card].ele && pred(u));
  const copy = (s) => JSON.parse(JSON.stringify(s));
  const inR = (q, p) => p.x >= q.x - 1e-9 && p.x <= q.x + q.w + 1e-9 && p.y >= q.y - 1e-9 && p.y <= q.y + q.h + 1e-9;
  const pts = (p) => { const f = [Math.cos(p.a), Math.sin(p.a)], r = [-Math.sin(p.a), Math.cos(p.a)]; const out = []; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) out.push({ x: p.x + r[0] * i * UW / 6 + f[0] * j * UD / 6, y: p.y + r[1] * i * UW / 6 + f[1] * j * UD / 6 }); return out; };
  const crossings = (s) => s.terrain.filter(q => q.t === 'ford' || (q.t === 'bridge' && q.alive !== false));
  const grow = (q, e) => ({ x: q.x - e, y: q.y - e, w: q.w + 2 * e, h: q.h + 2 * e }); // tolerancia 0,06 UD (≈1 mm): el motor muestrea la huella cada 0,5 UD y puede pasar por alto una esquina girada 45º
  const bad = (s, p) => { const rv = s.terrain.filter(q => q.t === 'river'); const cr = crossings(s); return pts(p).some(x => rv.some(q => inR(q, x)) && !cr.some(q => inR(grow(q, 0.06), x))); };
  const touch = (s, p, t) => pts(p).some(x => s.terrain.some(q => q.t === t && q.alive !== false && inR(q, x)));
  const setUp = (s, u, x, y, a) => { u.x = x; u.y = y; u.a = a; u.st = 'ok'; u.wounds = 0; u.act = true; u.mode = null; u.moved = 0; u.mvLeft = undefined; u.forced = false; u.form = null; s.active = u.owner; s.phase = 'movement'; s.pending = null; };
  const formUnit = (s, z) => { const c = copy(s); const u = c.units.find(x => x.id === z.id); c.units.forEach(x => { if (x !== u && x.placed) { x.x = 1; x.y = 1; } }); u.x = 7; u.y = 14; u.a = -Math.PI / 2; u.act = true; u.mode = null; u.form = null; c.active = u.owner; c.phase = 'movement'; try { return T.unitOptions(D, c, u.id).some(o => o.kind === 'form' && o.form); } catch (e) { return false; } };
  // ---- R1/R2/R3: movimiento junto a ríos, vados y puentes ----
  for (let seed = 1; seed <= 6; seed++) {
    const s0 = mk(seed); const br = s0.terrain.filter(q => q.t === 'bridge'), fd = s0.terrain.find(q => q.t === 'ford'), rv = s0.terrain.find(q => q.t === 'river'); if (!br.length || !fd) continue;
    const starts = [['puente', br[0].x + br[0].w / 2, rv.y + rv.h + 0.35 + UD / 2], ['puente-sur', br[1 % br.length].x + br[1 % br.length].w / 2, rv.y - 0.35 - UD / 2], ['orilla', 0.6, rv.y + rv.h + 0.2 + UD / 2], ['vado', fd.x + fd.w / 2, rv.y + rv.h + 0.2 + UD / 2], ['vado-dentro', fd.x + fd.w / 2, rv.y + rv.h - 0.3], ['vado-dentro-sur', fd.x + fd.w / 2, rv.y + 0.3]];
    for (const [nm, x, y] of starts) for (const a of [-Math.PI / 2, Math.PI / 2]) {
      const s = copy(s0); const u = infOf(s, 0, (z) => !JSON.stringify(D.units[z.card]).includes('anfibios') ); u.card = 'romanos-legionarios'; setUp(s, u, x, y, nm === 'puente-sur' ? Math.PI / 2 : a); let ops; try { ops = T.unitOptions(D, s, u.id); } catch (e) { viol('R1-INFRANQUEABLE', e.message.slice(0, 60)); continue; }
      for (const o of ops.filter(z => z.kind === 'move' && z.pose)) { COV.r1++; if (bad(s, o.pose)) viol('R1-INFRANQUEABLE', `${nm}: una opción de movimiento (${o.label}) deja la unidad dentro del río fuera de vado/puente (${o.pose.x},${o.pose.y}, a=${o.pose.a.toFixed(2)}) desde (${u.x},${u.y},${u.a.toFixed(2)}) ${JSON.stringify(pts(o.pose).filter(x => s.terrain.some(q => q.t === 'river' && inR(q, x)) && !crossings(s).some(q => inR(q, x)))[0])}`);
        // R2: avance recto con puente de por medio: coste x2 (movimiento limitado); R3: vado: coste solo doble dentro
        const straight = Math.abs(((o.pose.a - u.a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) < 1e-2; if (!straight || !/avance/.test(o.label || '') || /giro/.test(o.label || '')) continue;
        const d = Math.hypot(o.pose.x - u.x, o.pose.y - u.y); if (d < 0.05) continue; const n = Math.max(1, Math.ceil(d / 0.025)); let inFord = 0, onBr = touch(s, u, 'bridge') || touch(s, o.pose, 'bridge');
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const p = { x: u.x + (o.pose.x - u.x) * t, y: u.y + (o.pose.y - u.y) * t, a: u.a }; if (touch(s, p, 'ford')) inFord += d / n; }
        let exp = d + inFord; if (onBr) exp = d * 2 + inFord; if (onBr || inFord) { COV[onBr ? 'r2' : 'r3']++; if (Math.abs(exp - o.cost) > 0.1) viol(onBr ? 'R2-PUENTE-COSTE' : 'R3-VADO', `${nm}: avance de ${d.toFixed(2)} UD (${inFord.toFixed(2)} en vado${onBr ? ', puente' : ''}): coste esperado ${exp.toFixed(2)}, motor ${o.cost}`); } }
      // R3: en el vado no se gira ni hay formaciones
      if (touch(s, u, 'ford')) { COV.r3++; for (const o of ops.filter(z => z.kind === 'move' && z.pose)) if (Math.abs(Math.atan2(Math.sin(o.pose.a - u.a), Math.cos(o.pose.a - u.a))) > 1e-2) viol('R3-VADO', `dentro del vado se ofrece un giro (${o.label})`); if (ops.some(z => z.kind === 'form' && z.form)) viol('R3-VADO', 'dentro del vado se ofrece adoptar una formación'); }
    }
    // Anfibios: cruzan el río como un vado
    const an = Object.keys(D.units).find(k => JSON.stringify(D.units[k]).includes('anfibios')); if (an) { const s = copy(s0); const u = infOf(s, 0); u.card = an; setUp(s, u, 0.6, rv.y + rv.h + 0.2 + UD / 2, -Math.PI / 2); const ops = T.unitOptions(D, s, u.id).filter(z => z.kind === 'move' && z.pose); if (!ops.some(o => bad(s, o.pose) || pts(o.pose).some(x => inR(rv, x)) && !crossings(s).some(q => pts(o.pose).some(x => inR(q, x))))) viol('R1-INFRANQUEABLE', 'una unidad con Anfibios no puede cruzar el río fuera de los vados (libro: «cruzan ríos como si fueran vados»)'); }
  }
  // ---- R4: ancho del puente ----
  for (let seed = 1; seed <= 6; seed++) { const s = mk(seed + 10); const q = s.terrain.find(z => z.t === 'bridge'); const a = infOf(s, 0), d = infOf(s, 1); const cx = q.x + q.w / 2; d.x = cx; d.y = q.y - 0.3 - 0.0; d.a = Math.PI / 2; a.x = cx; a.y = q.y + q.h + 0.3; a.a = -Math.PI / 2; COV.r4++;
    const l = M.addLink(s, a.id, d.id, { front: 4, back: 0, left: 0, right: 0 }, { front: 4, back: 0, left: 0, right: 0 }); const sec = (t) => Object.values(t).reduce((x, y) => x + y, 0);
    if (touch(s, a, 'bridge') || touch(s, d, 'bridge')) { if (sec(l.tb) > 2 || sec(l.ta) > 2 || l.na > 2 || l.nb > 2) viol('R4-PUENTE-ANCHO', `con un puente de por medio hay ${l.na}/${l.nb} secciones en contacto (máximo 2 por el ancho)`); } else COV.r4--; }
  // ---- R5: datos de los puentes ----
  for (let seed = 1; seed <= 20; seed++) { const s = mk(seed); for (const q of s.terrain.filter(z => z.t === 'bridge')) { const ex = q.mat === 'piedra' ? 8 : 7; if (q.dur !== ex || q.res !== ex) viol('R5-PUENTE-DATOS', `puente de ${q.mat}: Dureza ${q.dur} / Resistencia ${q.res}; libro: ${ex}/${ex}`); if (!['madera', 'piedra'].includes(q.mat)) viol('R5-PUENTE-DATOS', 'material ' + q.mat); } }
  // ---- R6/R7: daño al puente con una unidad encima ----
  const ons = Object.keys(D.units).find(k => D.units[k].art && /onagro/.test(k)) || 'mercenarios-onagro';
  for (let seed = 1; seed <= 30; seed++) {
    const s = mk(seed + 30, [ons]); const br = s.terrain.find(q => q.t === 'bridge'); const art = s.units.find(u => u.owner === 0 && u.placed && D.units[u.card].art); if (!art) continue; const foe = infOf(s, 1, (z) => D.units[z.card].def[0] !== D.units[z.card].def[1]) || infOf(s, 1); const mate = infOf(s, 0); const cx = br.x + br.w / 2;
    for (const u of s.units) if (u.placed) { u.x = 1; u.y = 1; } art.x = cx; art.y = br.y + br.h + 4; art.a = -Math.PI / 2; foe.x = cx; foe.y = br.y + 0.6; foe.a = Math.PI / 2; foe.st = 'ok'; foe.wounds = 0; foe.moveFrom = { x: cx, y: br.y - 1.5, a: foe.a }; mate.x = cx; mate.y = br.y - 0.6 - 0.0; mate.a = -Math.PI / 2; foe.y = br.y + br.h - 0.2; foe.a = Math.PI / 2; const lk = M.addLink(s, mate.id, foe.id, { front: 2, back: 0, left: 0, right: 0 }, { front: 2, back: 0, left: 0, right: 0 }); s.phase = 'shooting'; s.active = 0; s.pending = null; art.shot = false; art.noShoot = false;
    br.dmg = Math.max(0, br.res - 1 - (seed % 3)); const wantDown = br.res - br.dmg; const before = s.log.length; const w0 = foe.wounds;
    if (!(touch(s, foe, 'bridge') && touch(s, foe, 'river'))) { continue; } let n = 0; try { while (br.alive && n++ < (seed % 2 ? 1 : 6)) { art.shot = false; art.noShoot = false; F.attackStruct(D, s, art, br.id || 'bridge', 'shoot'); } } catch (e) { viol('R6-PUENTE-DAÑO', e.message.slice(0, 70)); continue; }
    const nuevos = s.log.slice(before); const col = nuevos.filter(l => l.kind === 'collat' && l.occ === foe.id); COV.r6 += col.length;
    const Ef = D.units[foe.card].def[1] + (foe.hero ? 1 : 0) + 3; let wTot = 0; for (const l of col) { const w = l.rolls.filter(r => r === 6 || (r !== 1 && r + 3 > Ef)).length; wTot += w; if (l.rolls.length !== l.dmg) viol('R6-PUENTE-DAÑO', `${l.dmg} daños al puente y ${l.rolls.length} dados (libro: un dado por daño)`); if (l.w !== w) viol('R6-PUENTE-DAÑO', `heridas registradas ${l.w}, por los dados ${w} (defensa 2 ${Ef - 3})`); }
    const dead = foe.st === 'dead'; if (!dead && foe.wounds - w0 < wTot - 0 && wTot) viol('R6-PUENTE-DAÑO', `la unidad recibe ${foe.wounds - w0} heridas y debía recibir ${wTot}`);
    if (!dead && wTot && !nuevos.some(l => l.kind === 'moral' && l.u === foe.id)) viol('R6-PUENTE-DAÑO', 'tras el daño colateral no hay chequeo de moral (libro: «Al terminar se realiza el correspondiente chequeo de moral»)');
    if (!br.alive) { COV.r7++; if (dead) continue; if (pts(foe).some(x => s.terrain.some(q => q.t === 'river' && inR(q, x)))) viol('R7-PUENTE-CAE', 'tras destruirse el puente la unidad sigue sobre el río (libro: vuelve a la orilla)'); if (s.links.some(l => l.a === foe.id || l.b === foe.id)) viol('R7-PUENTE-CAE', 'la unidad conserva enlaces de combate tras volver a la orilla'); if (!bad(s, { x: cx, y: br.y + 0.6, a: Math.PI / 2 })) viol('R7-PUENTE-CAE', 'el río no es infranqueable donde estaba el puente destruido'); if (br.dmg < br.res) viol('R7-PUENTE-CAE', 'puente destruido con daño inferior a su Resistencia'); }
    else if (br.dmg >= br.res) viol('R7-PUENTE-CAE', 'el puente con daño ≥ Resistencia sigue en pie'); }
  // piedra no se incendia
  { const s = mk(5); const br = s.terrain.find(q => q.t === 'bridge'); br.mat = 'piedra'; const u = infOf(s, 0); u.x = br.x + 1.2; u.y = br.y + br.h + 0.65; u.a = -Math.PI / 2; s.phase = 'combat'; s.active = 0; try { const t = F.structTargets(D, s, u, 'fire'); if (t.some(x => x.piece === (br.id || 'bridge'))) viol('R5-PUENTE-DATOS', 'se puede prender fuego a un puente de piedra'); } catch (e) { /* sin fuego disponible */ } }
  return { V, COV };
}
