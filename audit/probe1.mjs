import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as K from '../js/combat.js'; import * as M from '../js/moves.js'; import * as Co from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
function mk(seed=3){ const tmp={rng:seed}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1000,'sine-nomine'),name:'J'+i})); const s=E.newGame(D,{points:1000,seed,players});
 // despliegue auto y generales
 let g=0; while(s.phase==='deploy'&&g++<50) E.apply(D,s,{t:'autoDeploy'}); 
 g=0; while(s.phase==='general'&&g++<10){ const o=s.genTurn; const u=s.units.find(x=>x.owner===o&&x.placed); E.apply(D,s,{t:'general',u:u.id}); }
 return s; }
const s=mk(); console.log('phase',s.phase,'active',s.active);
const u=s.units.find(x=>x.owner===s.active&&x.placed&&!x.gen&&!D.units[x.card].mounted);
// 1) moral forzada
u.forced=false; const m0=Co.moralValue(D,s,u,{sidePen:0}); u.forced=true; const m1=Co.moralValue(D,s,u,{sidePen:0}); console.log('moral normal',m0,'forzada',m1,'-> BUG si iguales');
// 4) cuadro moral
u.forced=false; u.form='cuadro'; const mc0=Co.moralValue(D,s,u,{sidePen:0}), mc1=Co.moralValue(D,s,u,{sidePen:2}); console.log('cuadro moral sinPen',mc0,'con retaguardia',mc1,'(cuadro debería ignorar)'); u.form=null;
// 2) fledTurn: unidad del jugador activo pone en huida en su turno, en fase combate -> fase huida
s.phase='combat'; const v=s.units.find(x=>x.owner===s.active&&x.placed&&!x.gen&&x!==u); v.st='broken'; K.breakOrFlee(D,s,v); console.log('v.st tras breakOrFlee',v.st,'fledTurn',v.fledTurn, 'turn',s.turn);
const pos=[v.x,v.y]; s.phase='combat'; E.apply(D,s,{t:'next'}); console.log('phase tras next',s.phase,'pos antes',pos.map(x=>x.toFixed(2)),'despues',[v.x,v.y].map(x=>x.toFixed(2)),'st',v.st);
console.log(s.log.slice(-6).map(l=>l.msg));
