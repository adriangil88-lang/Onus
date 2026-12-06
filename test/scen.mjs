import fs from 'fs';
import * as E from '../js/engine.js'; import * as M from '../js/moves.js'; import * as FT from '../js/fort.js'; import { C } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
import * as CP from '../js/campaign.js'; import * as AI from '../js/ai.js';
const SC = JSON.parse(fs.readFileSync('data/scenarios.json'));
for (const id of ['trebia', 'trasimeno']) {
  const sc = SC.find(x => x.id === id); const ec = CP.engineCfg({ ...sc.eng });
  const tmp = { rng: 3 }; const mk = (f, g, p) => ({ faction: f, gen: g, units: E.autoArmy(D, tmp, f, p, g) });
  const s = E.newGame(D, { points: sc.points, seed: 3, terrain: true, river: !!sc.river, first: sc.first, events: ec.events, march: ec.march, deploySeq: ec.deploySeq, players: [mk(sc.a[0], sc.a[1], sc.points), mk(sc.b[0], sc.b[1], sc.points)] });
  let n = 0, evs = 0; while (!s.over && n++ < 6000) { try { E.apply(D, s, AI.aiAction(D, s, 'hard', AI.DEFAULT_W)); } catch (e) { console.log(id, 'ERR', e.message); break; } if (s.pending?.kind === 'evann') evs++; }
  console.log(id, 'fin', s.over, s.turn, 'march', ec.march, 'events', (ec.events || []).length, 'hidden', s.units.filter(u => u.hidden).length);
}
