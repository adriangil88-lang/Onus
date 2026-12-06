import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as F from '../js/fort.js'; import * as TR from '../js/terrain.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp={rng:4}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1500,'sine-nomine'),name:'J'+i}));
players[0].units.push('mercenarios-onagro'); const s=E.newGame(D,{points:1500,seed:4,players,terrain:true,river:true});
const br=s.terrain.find(q=>q.t==='bridge'); console.log('puente',br.mat,br.dur,br.res);
import { C } from '../js/core.js'; import * as G from '../js/geom.js';
const a = s.units.find(u => C(D, u).art) || (()=>{throw new Error('sin artillería')})();
const foe = s.units.find(u => u.owner !== a.owner && !C(D,u).art);
for (const u of s.units) { u.placed = true; }
s.markers = s.markers || {}; s.phase = 'shooting'; s.active = a.owner;
a.x = br.x + 1.2; a.y = br.y + br.h + 4; a.a = -Math.PI / 2; // mira hacia el río (y decrece)
foe.x = br.x + 1.2; foe.y = br.y + 0.6; foe.a = Math.PI / 2; foe.moveFrom = { x: br.x + 1.2, y: br.y - 1.5, a: foe.a };
console.log('foe toca puente', TR.touches(s, foe, 'bridge'), TR.touches(s, foe, 'river'));
const rng = C(D, a).rng; console.log('alcance', rng);
a.shot = false; const t0 = F.structTargets(D, s, a, 'shoot').filter(x => x.piece === 'bridge'); console.log('objetivos puente', JSON.stringify(t0));
let n = 0; while (br.alive && n++ < 40) { a.shot = false; a.noShoot = false; F.attackStruct(D, s, a, 'bridge', 'shoot'); }
console.log('destruido tras', n, 'disparos; alive', br.alive, 'foe y', foe.y.toFixed(2), 'st', foe.st, 'heridas', foe.wounds);
console.log('río bloquea ahora el cruce:', TR.riverBlocked(s, { x: br.x + 1.2, y: br.y + 0.6, a: Math.PI / 2 }));
