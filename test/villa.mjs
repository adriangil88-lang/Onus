import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as F from '../js/fort.js'; import * as TR from '../js/terrain.js'; import * as K from '../js/combat.js'; import { C } from '../js/core.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 1, players: [mk('Romanos'), mk('Persas')] });
for (const x of s.units) { x.st = 'dead'; } const [a, d] = [s.units[0], s.units[1]]; a.st = d.st = 'ok'; a.placed = d.placed = true; s.phase = 'shooting'; s.active = a.owner;
s.markers = s.markers || { fights: [], structs: [] }; s.terrain = [{ t: 'villa', x: 8, y: 8, w: 3, h: 2.6 }]; TR.splitVillas(s);
console.log('mitades', s.terrain.filter(q => q.t === 'villa').map(q => [q.id, q.w, q.h, q.dur, q.res].join('/')).join(' '));
const art = Object.keys(D.units).find(k => D.units[k].art && D.units[k].rng[1] >= 8); a.card = art; a.x = 9.5; a.y = 14; a.a = -Math.PI / 2; a.shot = false; a.act = true;
d.owner = 1 - a.owner; d.x = 8.75; d.y = 8.65; d.a = Math.PI / 2; const v1 = s.terrain.find(q => q.t === 'villa');
console.log('ocupante', F.occupantOf(s, v1.id)?.id === d.id, 'inVilla', TR.inVilla(s, d));
const opts = T.structOptions(D, s, a.id); console.log('opciones', opts.map(o => o.piece + ':' + o.mode).join(','));
let n = 0; while (v1.alive && n++ < 40) { a.shot = false; const o = T.structOptions(D, s, a.id).find(x => x.piece === v1.id && x.mode === 'shoot'); if (!o) break; T.doStruct(D, s, a.id, v1.id, 'shoot'); }
console.log('tras', n, 'disparos: villa viva', v1.alive, 'dmg', v1.dmg, 'ocupante', d.st, d.wounds);
// LdV obstáculo villa
const st = { ...s }; const ok = v1.alive ? 'FALLO' : (d.st === 'dead' ? 'ok' : 'FALLO'); console.log(ok);
