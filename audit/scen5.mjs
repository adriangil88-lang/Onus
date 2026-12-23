// Escenario construido del oráculo 5 (H5-ELEFANTE): un elefante del jugador 0 huye en línea recta hacia su casa y atraviesa una unidad del jugador 1.
// Con humano (s.ask=[1]) el motor debe PREGUNTAR en el momento (decide 'ele-stand'); «sí» → se planta; «no» → lo arrolla; con IA decide sola con pesos.
import * as K from '../js/combat.js'; import * as G from '../js/geom.js';
export function escenarioElefante(D, E) {
  const fails = []; const chk = (c, m) => { if (!c) fails.push(m); };
  const eleId = Object.values(D.units).find(u => u.ele).id, fac = D.units[eleId].faction;
  function build(seed, human) {
    const tmp = { rng: seed }; const mk = (f, ele) => { const ids = E.autoArmy(D, tmp, f, 900, 'sine-nomine'); if (ele) ids[0] = eleId; return { faction: f, gen: 'sine-nomine', units: ids }; };
    const s = E.newGame(D, { points: 900, seed, players: [mk(fac, true), mk('Romanos')], opts: { noRandom: true } }); let g = 0; while (s.phase === 'deploy' && g++ < 20) E.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn });
    const ele = s.units.find(u => u.owner === 0 && u.card === eleId); const v = s.units.filter(u => u.owner === 1 && u.st === 'ok' && !D.units[u.card].shooter && !D.units[u.card].art)[0];
    s.units.forEach(u => { if (u !== ele && u !== v) { u.x = -50; u.y = -50; } });
    const home = K.homeAngle(s, 0), f = G.fwd(home); ele.x = 7; ele.y = 9; ele.a = home + Math.PI; v.x = ele.x + f.x * 1.4; v.y = ele.y + f.y * 1.4; v.a = home; ele.wounds = 1; v.st = 'ok';
    s.phase = 'movement'; s.active = 0; s.pending = null; s.ask = human ? [1] : []; return { s, ele, v };
  }
  for (const [ans, re, no] of [[true, /se planta/, /arrolla a/], [false, /arrolla a/, /se planta/]]) {
    const { s, ele, v } = build(5, true); const n0 = s.log.length; let err = null;
    try { E.apply(D, s, { t: 'flee', u: ele.id }); } catch (e) { err = e; }
    if (err) { chk(false, `huir con una decisión humana lanzó «${err.message}» en vez de preguntar`); continue; }
    chk(s.pending?.kind === 'decide' && s.pending.key === 'ele-stand', 'el humano arrollado no recibió la pregunta «ele-stand» (decide con ajustes previos)');
    if (s.pending?.key === 'ele-stand') { chk(s.pending.who === 1 && s.pending.info.u === v.id && s.pending.info.foe === ele.id, 'la pregunta no es para el dueño de la unidad arrollada'); E.apply(D, s, { t: 'decide', v: ans }); chk(!s.pending, 'queda una decisión pendiente tras responder'); chk(s.log.slice(n0).some(l => re.test(l.msg)), `respuesta ${ans}: no ocurrió ${re}`); chk(!s.log.slice(n0).some(l => no.test(l.msg)), `respuesta ${ans}: ocurrió lo contrario`); }
  }
  { const { s, ele } = build(5, false); let err = null; try { E.apply(D, s, { t: 'flee', u: ele.id }); } catch (e) { err = e; } chk(!err && !s.pending, 'la IA no debe preguntar ni fallar'); chk(s.log.some(l => /se planta|arrolla a/.test(l.msg)), 'la IA no resolvió el encuentro'); }
  return fails;
}
