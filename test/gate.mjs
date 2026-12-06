import fs from 'fs';
import * as E from '../js/engine.js'; import * as M from '../js/moves.js'; import * as FT from '../js/fort.js'; import { C } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 1, fort: true, players: [mk('Romanos'), mk('Dacios')] });
import * as AI from '../js/ai.js'; let n = 0; while (!s.over && n++ < 3000 && s.turn < 2) E.apply(D, s, AI.aiAction(D, s, 'hard', AI.DEFAULT_W));
console.log(s.phase, s.turn, s.units.filter(x=>x.placed).length, s.units.filter(x => x.owner === 1 && !x.garr).length);
const g = s.fort.find(q => q.t === 'gate'); const own = g.owner;
const u = s.units.find(x => x.owner === own && x.placed && !x.garr && !C(D, x).mounted && !C(D, x).art);
u.x = g.x + g.w / 2; u.y = own ? g.y - 1.2 : g.y + g.h + 1.2; u.a = own ? Math.PI / 2 : -Math.PI / 2;
for (const o of s.units) if (o !== u && Math.hypot(o.x - u.x, o.y - u.y) < 4) { o.x = 1; o.y = own ? 1 : s.H - 1; }
const crossed = (opts) => opts.filter(o => (own ? o.pose.y > g.y + g.h : o.pose.y < g.y)).length;
const o1 = M.moveOptions(D, s, u, 6); console.log('opciones que cruzan la puerta cerrada-para-nadie (defensor):', crossed(o1));
const foe = s.units.find(x => x.owner !== own && x.placed); foe.x = g.x + g.w / 2; foe.y = own ? g.y + g.h + 0.7 : g.y - 0.7; foe.a = own ? -Math.PI / 2 : Math.PI / 2;
const o2 = M.moveOptions(D, s, u, 6); console.log('con enemigo en contacto:', crossed(o2));
console.log(crossed(o1) > 0 && crossed(o2) === 0 ? 'ok' : 'FALLO');
