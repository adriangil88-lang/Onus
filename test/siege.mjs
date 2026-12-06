import fs from 'fs';
import * as E from '../js/engine.js'; import * as F from '../js/fort.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 2, fort: true, players: [mk('Romanos'), mk('Dacios')] });
{ const sg = s.fort.find(x => x.t === 'siege'); console.log('torre asedio', !!sg, sg && sg.owner); const u = s.units.find(x => x.owner === 0 && x.st === 'ok'); u.garr = sg.id; u.act = true; const p = F.garrisonPose(sg, 0); u.x = p.x; u.y = p.y; u.a = p.a; const o = F.siegeMoveOptions(D, s, u); console.log('mover torre', o.map(x => x.dist)); if (o.length) { F.doSiegeMove(D, s, u, sg.id, o[0].dist); console.log('y torre', sg.y.toFixed(2), 'unidad', u.y.toFixed(2)); } }
