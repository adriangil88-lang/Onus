import fs from 'fs';
import * as E from '../js/engine.js'; import * as M from '../js/moves.js'; import * as FT from '../js/fort.js'; import { C } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 1, fort: true, players: [mk('Romanos'), mk('Dacios')] });
import * as AI from '../js/ai.js'; let n = 0; while (!s.over && n++ < 3000 && s.turn < 2) E.apply(D, s, AI.aiAction(D, s, 'hard', AI.DEFAULT_W));
console.log(s.phase, s.turn, s.units.filter(x=>x.placed).length, s.units.filter(x => x.owner === 1 && !x.garr).length);
import * as G from '../js/geom.js'; import * as T from '../js/turn.js';
const own = s.fort[0].owner;
const ins = s.units.filter(x => x.owner === own && !x.garr && x.placed && x.st === 'ok' && !C(D, x).art);
const [a, b] = ins; let found = 0;
// busca un punto interior
for (let x = 2; x < s.W - 2 && !found; x += 0.5) for (let y = 2; y < s.H - 2 && !found; y += 0.5) {
  a.x = x; a.y = y; a.a = own ? Math.PI / 2 : -Math.PI / 2; if (!FT.insideFort(s, a)) continue;
  b.x = x + 0.9; b.y = y; b.a = a.a; if (!FT.insideFort(s, b)) continue;
  for (const o of s.units) if (o !== a && o !== b && Math.hypot(o.x - x, o.y - y) < 5) { o.x = 1; o.y = 1 + (o.id % 5); }
  b.act = true; b.mvLeft = 6; const opts = M.moveOptions(D, s, b, 6);
  const ov = opts.find(o => G.unitsOverlap({ ...b, ...o.pose }, a, 0.04)); if (ov) found = ov;
}
console.log(found ? 'opción de solape dentro de fortaleza: ok' : 'FALLO sin opción de solape');
if (found) { s.phase = 'movement'; s.active = own; s.players[own].ai = true; b.act = true; b.moved = 0; b.mvLeft = 6;
  const uo = T.unitOptions(D, s, b.id).filter(o => o.pose && G.unitsOverlap({ ...b, ...o.pose }, a, 0.04)); console.log('opciones solape unitOptions', uo.length);
  if (uo.length) { try { T.doOption(D, s, b.id, uo[0].id, uo[0]); } catch (e) { console.log('doOption', e.message); } console.log('covers', a.covers, a.coveredBy, b.covers, b.coveredBy, s.log.slice(-1)[0]?.msg || s.log.slice(-1)[0]); } }
