import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js'; import * as K from '../js/combat.js'; import { C, U } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const PAIR = { Germanos: ['germanos-lanceros-germanos', 'germanos-hostigadores-con-framea'], Atenienses: ['atenienses-hoplitas', 'atenienses-auxiliares-de-hoplitas'] };
let ok = true, st = 0, seps = 0, sharedChecked = false;
for (const fac of ['Germanos', 'Atenienses']) for (const seed of [1, 2]) {
  const tmp = { rng: seed }; const players = [fac, 'Romanos'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: [...(PAIR[f] || []), ...E.autoArmy(D, tmp, f, 1200, 'sine-nomine')], name: 'J' + i }));
  let s; try { s = E.newGame(D, { points: 1500, seed, players }); } catch (e) { console.log('skip', fac, e.message); continue; }
  const comp = s.units.filter(u => C(D, u).abil.has('complementarias')); if (!comp.length) { console.log(fac, 'sin complementarias'); continue; }
  let g = 0, seen = false; while (!s.over && g++ < 5000) {
    const a = AI.aiAction(D, s, 'medium', AI.DEFAULT_W); E.apply(D, s, a);
    for (const u of comp) { if (u.stack === 'main') { const q = U(s, u.stackWith); seen = true; if (!q || q.stackWith !== u.id || q.stack !== 'aux') { ok = false; console.log('stack incoherente'); } else if (q.st !== 'dead' && u.st !== 'dead' && (Math.abs(q.x - u.x) > 1e-6 || Math.abs(q.y - u.y) > 1e-6)) { ok = false; console.log('apiladas separadas'); } } }
  }
  const was = comp.filter(u => u.stack).length; console.log(fac, seed, 'complementarias', comp.length, 'apiladas vistas', seen, 'fin', s.turn); if (seen) st++;
}
// daño compartido
{ const tmp = { rng: 5 }; const players = ['Germanos', 'Romanos'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: [...(PAIR[f] || []), ...E.autoArmy(D, tmp, f, 1200, 'sine-nomine')], name: 'J' + i })); const s = E.newGame(D, { points: 1500, seed: 5, players });
  const m = s.units.find(u => C(D, u).abil.has('complementarias') && !C(D, u).abil.has('hostigadores')); if (m) { const q = s.units.find(u => u.owner === m.owner && u.card.startsWith(m.card.split('-')[0] + '-') && C(D, u).abil.has('hostigadores')); if (q) { m.placed = q.placed = true; m.x = q.x = 5; m.y = q.y = 5; m.stack = 'main'; q.stack = 'aux'; m.stackWith = q.id; q.stackWith = m.id; K.wound(D, s, m, 1); console.log('heridas', m.wounds, q.wounds); if (m.wounds !== 1 || q.wounds !== 1) ok = false; K.startFlee(D, s, m); console.log('tras huida stack', m.stack, q.stack, q.stackWith); if (m.stack || q.stack) ok = false; } } }
console.log(st ? '' : 'NUNCA APILADAS', ok && st ? 'ok' : 'FALLO');
