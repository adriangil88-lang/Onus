import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as F from '../js/fort.js'; import * as AI from '../js/ai.js'; import { C } from '../js/core.js'; import * as G from '../js/geom.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let seed = 1, s;
for (; seed < 30; seed++) { const tmp={rng:seed}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1000,'sine-nomine'),name:'J'+i})); s=E.newGame(D,{points:1000,seed,players,terrain:true,atalayas:true}); if (s.fort?.length) break; }
console.log('semilla', seed, 'atalayas', s.fort.length);
let g=0; while(s.phase!=='movement'&&g++<600){ E.apply(D,s,AI.aiAction(D,s,'medium',AI.DEFAULT_W)); }
const o=s.active; const q=s.fort[0]; const u=s.units.find(x=>x.owner===o&&x.st==='ok'&&!C(D,x).mounted&&!C(D,x).art&&!C(D,x).ele&&!x.gen&&C(D,x).shooter)||s.units.find(x=>x.owner===o&&x.st==='ok'&&!C(D,x).mounted&&!C(D,x).art&&!x.gen);
s.terrain=[]; u.act=true; u.mode=null; u.moved=0; u.mvLeft=0;
// colocar frente a la atalaya: la unidad mira hacia ella
const c={x:q.x+q.w/2,y:q.y+q.h/2}; u.x=c.x; u.y=c.y+ (G.UNIT_D/2+0.65+0.2); u.a=0; for (const a of [0,Math.PI/2,Math.PI,-Math.PI/2]) { u.a=a; const f=G.fwd(a); if (f.y<-0.9) break; }
s.units.forEach(x=>{ if(x!==u&&Math.hypot(x.x-u.x,x.y-u.y)<4) { x.x=-50; x.y=-50; } });
const en=T.structOptions(D,s,u.id); console.log('opciones', JSON.stringify(en.map(x=>x.mode+':'+x.t)));
E.apply(D,s,{t:'struct',u:u.id,piece:q.id,mode:'enter'}); console.log('garr', u.garr===q.id, 'mode', u.mode, 'noCharge', u.noCharge, s.log.slice(-1)[0].msg);
// turno siguiente: salir
u.act=true; u.mode=null; q.boardTurn=-1; u.moved=0; const ex=T.structOptions(D,s,u.id); console.log('salida', JSON.stringify(ex.map(x=>x.mode)));
E.apply(D,s,{t:'struct',u:u.id,piece:q.id,mode:'exit'}); console.log('fuera', u.garr, Math.hypot(u.x-c.x,u.y-c.y).toFixed(2), s.log.slice(-1)[0].msg);
