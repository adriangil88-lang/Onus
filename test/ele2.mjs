import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js'; import * as K from '../js/combat.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const eleId = Object.values(D.units).find(u => u.ele && u.faction)?.id; const tmp = { rng: 3 };
const s = E.newGame(D, { points: 600, seed: 3, players: [{ faction: 'Cartagineses', gen: 'sine-nomine', units: [eleId] }, { faction: 'Romanos', gen: 'sine-nomine', units: E.autoArmy(D, tmp, 'Romanos', 300, 'sine-nomine').slice(0, 2) }] });
const el = s.units[0], en = s.units[1]; Object.assign(el, { x: 7, y: 12, a: -Math.PI / 2, placed: true, st: 'flee' }); s.units.slice(1).forEach((u, i) => Object.assign(u, { x: 7 + i * 0.5, y: 14.2 + i * 0.1, a: Math.PI / 2, placed: true }));
s.units[1].hero = true; s.active = 0; K.fleeMove(D, s, el); console.log(s.log.slice(-5).map(l => l.msg).join('\n'), '\nelefante en', el.x, el.y, el.st);
