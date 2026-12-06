import fs from 'fs';
import * as E from '../js/engine.js'; import * as K from '../js/combat.js'; import { C } from '../js/core.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 1, players: [mk('Romanos'), mk('Persas')] });
for (const u of s.units) { u.placed = true; u.x = 1; u.y = 1 + 0; }
const arch = Object.keys(D.units).find(k => /arquer/i.test(D.units[k].name) && D.units[k].rng[1] >= 8), jav = Object.keys(D.units).find(k => D.units[k].shooter && !D.units[k].art && !/arquer|honder/i.test(D.units[k].name) && D.units[k].rng[1] >= 4);
const [a, d, o] = [s.units[0], s.units[s.units.length - 1], s.units[1]]; for (const x of s.units) { x.x = 0.5; x.y = 0.5; x.st = 'dead'; } for (const x of [a, d, o]) x.st = 'ok';
const pl = (u, x, y, ang) => { u.x = x; u.y = y; u.a = ang; };
const up = -Math.PI / 2; s.terrain = [];
const run = (label, card, hill, oy) => { a.card = card; pl(a, 10, 14, up); pl(d, 10, 6, -up); pl(o, 10, oy, up); s.terrain = hill ? [{ t: 'hill', x: 7, y: 12, w: 6, h: 5, alive: true }] : []; const g = K.shootGeometry(D, s, a, d); console.log(label.padEnd(44), 'obstruida', g.obstructed, 'bloqueo', !!g.hard, 'canShoot', K.canShoot(D, s, a, d)); return g; };
run('llano, obstáculo en medio (arq)', arch, false, 10);
run('llano, obstáculo en medio (jabalina)', jav, false, 10);
const g1 = run('arq en colina, obstáculo cerca del atacante', arch, true, 12.2);
const g2 = run('arq en colina, obstáculo cerca del objetivo', arch, true, 7.8);
const g3 = run('jabalina en colina, obst. cerca atacante', jav, true, 12.2);
console.log(!g1.obstructed && g2.obstructed ? 'ok' : 'FALLO');
