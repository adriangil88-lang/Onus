// Fachada del motor: aplica acciones del jugador y expone consultas para UI e IA.
import * as Core from './core.js';
import * as T from './turn.js';
import * as F from './fort.js';
import * as K from './combat.js';
import * as M from './moves.js';
import * as G from './geom.js';
export { Core, T, K, M, G };
export const { makeData, createGame, autoArmy, armyValue, checkRules, allowUnit } = Core;

export const soloArmy = Core.soloArmy;
export function newGame(D, cfg) { const s = Core.createGame(D, cfg); if (cfg.fort) s.fort = F.genFort(s, cfg.seed ?? 1, cfg.fortCfg); else if (cfg.atalayas) s.fort = F.genAtalayas(s, cfg.seed ?? 1); T.startSetup(D, s); return s; }

// acción: { t, ... }
export function apply(D, s, a) {
  if (s.pending?.kind === 'decide') { if (a.t !== 'decide') throw new Error('debes decidir'); const p = s.pending; s.pending = p.prev || null; return run(D, s, p.action, [...p.answers, a.v]); }
  if (s.ask?.length && a.t !== 'noop') return run(D, s, a, []); // toda acción puede desembocar en una decisión del humano (p. ej. huir voluntariamente → elefante arrolla): ninguna queda fuera de run()
  return apply0(D, s, a);
}
function run(D, s, a, answers) { // reintento determinista: si falta una decisión humana se restaura el estado, se pregunta y se repite la acción con las respuestas
  const snap = JSON.stringify(s); s._dec = answers; s._di = 0;
  try { return apply0(D, s, a); }
  catch (e) { if (!(e instanceof K.NeedDecision)) throw e; const o = JSON.parse(snap); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, o); s.pending = { kind: 'decide', who: e.d.who, key: e.d.key, info: e.d.info, action: a, answers, prev: o.pending || null }; return s; }
  finally { delete s._dec; delete s._di; }
}
function apply0(D, s, a) {
  if (s.over && a.t !== 'noop') throw new Error('partida terminada');
  const pend = s.pending;
  if (pend && pend.kind === 'follow') { if (a.t !== 'follow') throw new Error('debes decidir si sigues el repliegue'); T.respondFollow(D, s, a.follow); return after(D, s); }
  if (pend && pend.kind === 'terr') { if (a.t === 'terrDone') T.terrDone(D, s); else if (a.t === 'terrPlace') T.terrPlace(D, s, a.kind, a.x, a.y, !!a.auto); else throw new Error('debes colocar el terreno'); return after(D, s); }
  if (pend && pend.kind === 'face') { if (a.t !== 'face') throw new Error('debes decidir la recuperación'); T.respondFace(D, s, a); return after(D, s); }
  if (pend && pend.kind === 'evann') { if (a.t !== 'evAck') throw new Error('debes aceptar el evento del escenario'); T.evAck(D, s); return after(D, s); }
  if (pend && pend.kind === 'evplace') { if (a.t !== 'evPlace') throw new Error('debes colocar la unidad del evento'); T.evPlaceUnit(D, s, a.u, a.x, a.y, a.a, !!a.auto); return after(D, s); }
  if (pend) { if (a.t !== 'event') throw new Error('debes responder al evento'); K.respondEvent(D, s, a.redraw ? 'redraw' : a.free ? 'free-' + a.free : a.elite ? 'elite-' + a.elite : a.pick ? 'pick' + a.pick : (a.card ?? null)); return after(D, s); }
  switch (a.t) {
    case 'struct': T.doStruct(D, s, a.u, a.piece, a.mode); break;
    case 'deploy': T.deployUnit(D, s, a.u, a.x, a.y, a.a, a.form, a.stack); break;
    case 'autoDeploy': T.autoDeploy(D, s, a.owner ?? s.deployTurn, a.plan); T.releaseLate(s); { // completar turno
      if (s.deployLeft.every(l => !l.length)) { s.phase = 'general'; s.genTurn = s.lastPlacer; s.genPlaced = s.players.map(() => false); s.units.forEach(x => x.hidden = !!s.cfg.opts?.fog); } else { s.deployTurn = T.deployOrder(s).find(o => s.deployLeft[o].length); } } break;
    case 'general': T.setGeneral(D, s, a.u); break;
    case 'order': T.playOrder(D, s, a.card, a); break;
    case 'gift': T.giftCard(D, s, a.from, a.card, a.to); break;
    case 'freeAct': T.freeAct(D, s, a.u); break;
    case 'gen': T.genAbility(D, s, a.which); break;
    case 'lineAdvance': T.lineAdvance(D, s, a.cards, a.targets); break;
    case 'opt': T.doOption(D, s, a.u, a.id, a); break;
    case 'shoot': T.doShoot(D, s, a.u, a.target); break;
    case 'fight': T.doFight(D, s, a.i); break;
    case 'pursue': T.pursue(D, s, a.u, a.id); break;
    case 'flee': { const u = Core.U(s, a.u); if (u.owner !== s.active || u.wounds < 1) throw new Error('no puede huir voluntariamente'); K.startFlee(D, s, u, { voluntary: true }); if (u.st === 'ok') { u.st = 'broken'; K.startFlee(D, s, u, { voluntary: true }); } break; }
    case 'next': T.nextPhase(D, s); break;
    case 'endTurn': T.endTurn(D, s, a); break;
    case 'surrender': { if (a.owner == null || a.owner !== s.active) throw new Error('solo puede rendirse el jugador activo'); Core.loseTeam(s, Core.teamOf(s, a.owner), `${s.players[a.owner].name} se rinde`); break; }
    case 'noop': break;
    default: throw new Error('acción desconocida ' + a.t);
  }
  return after(D, s);
}
// Niebla de guerra: las unidades enemigas a más de N UD permanecen ocultas; al verse (o disparar) se revelan para siempre
function fogUpdate(D, s) {
  const N = s.cfg.opts?.fogDist || 6; const L = s.units.filter(u => u.st !== 'dead' && u.placed);
  for (const u of L) { if (!u.hidden || u.fortHid) continue; if (L.some(o => Core.isFoe(s, o.owner, u.owner) && G.distUnitToUnit(u, o) <= N)) u.hidden = false; }
}
function after(D, s) {
  while (!s.over && !s.pending && s.faceQ && s.faceQ.length) { const it = s.faceQ.shift(); const u = Core.U(s, it.u); if (!u || u.st === 'dead') continue; s.pending = { kind: 'face', who: u.owner, u: it.u, ele: it.ele, face: it.face }; }
  if (s.fort) T.fortReveal(s);
  if (s.cfg.opts?.fog && s.phase !== 'deploy' && s.phase !== 'setup' && s.phase !== 'general') fogUpdate(D, s);
  // si la partida acabó por muerte de general
  if (s.over && s.phase !== 'over') { s.phase = 'over'; Core.log(s, `Fin de la partida: ${s.over.why}. Gana ${Core.teamOwners(s, s.over.winner).map(o => s.players[o].name).join(' y ')}`, { kind: 'over' }); }
  // si no quedan combates en fase de combate, avanzar automáticamente
  if (!s.over && s.phase === 'combat' && !s.pending && !T.fightList(D, s).some(f => f.link.done !== s.turn && !f.optional)) { /* el jugador/IA pulsa siguiente; evitamos auto-saltar si hay persecuciones */ }
  return s;
}
// quién debe actuar ahora
export function toAct(s) {
  if (s.over) return null; if (s.pending) return s.pending.who;
  if (s.phase === 'deploy') return s.deployTurn; if (s.phase === 'general') return s.genTurn; return s.active;
}
