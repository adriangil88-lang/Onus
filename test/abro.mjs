import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as TR from '../js/terrain.js'; import * as AI from '../js/ai.js'; import * as K from '../js/combat.js'; import { C } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp={rng:4}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1000,'sine-nomine'),name:'J'+i}));
const s=E.newGame(D,{points:1000,seed:4,players,terrain:true,defenses:true});
console.log('tipos', [...new Set(s.terrain.map(q=>q.t))].join(','));
let g=0; while(s.phase!=='movement'&&g++<600){ E.apply(D,s,AI.aiAction(D,s,'medium',AI.DEFAULT_W)); }
const o=s.active; const u=s.units.find(x=>x.owner===o&&x.placed&&x.st==='ok'&&!C(D,x).art&&!x.gen); u.act=true; u.mode=null; u.mvLeft=0; u.moved=0;
s.terrain.length=0; const dir=Math.sin(u.a)>0?1:-1;
s.terrain.push({t:'abrojos',x:u.x-1,y:u.y+dir*(1.6),w:2.4,h:0.9});
const opts=T.unitOptions(D,s,u.id).filter(x=>x.kind==='move'); let hit=null; for(const op of opts){ if(TR.abrojosSections(s,{x:u.x,y:u.y,a:u.a},op.pose,u)>0){hit=op;break;} }
console.log('opciones',opts.length,'cruza abrojos',!!hit, hit&&TR.abrojosSections(s,{x:u.x,y:u.y,a:u.a},hit.pose,u));
if(hit){ const w0=u.wounds; for(let i=0;i<1;i++) E.apply(D,s,{t:'opt',u:u.id,id:hit.id}); console.log(s.log.slice(-2).map(l=>l.msg), 'heridas',u.wounds-w0); }
// retirar abrojos
const u2=s.units.find(x=>x.owner===o&&x!==u&&x.placed&&x.st==='ok'&&!C(D,x).art); s.terrain.push({t:'abrojos',x:u2.x-1,y:u2.y+dir*1.0,w:2.4,h:0.9}); u2.act=true; u2.mode=null; u2.moved=0;
console.log('retirar disponible', T.unitOptions(D,s,u2.id).some(x=>x.kind==='clearab'));
// montaña LdV
s.terrain.length=0; s.terrain.push({t:'mountain',x:0,y:8,w:20,h:2}); console.log('LdV bloqueada', TR.mountainBlocks(s,{x:5,y:5},{x:5,y:12}), 'libre', TR.mountainBlocks(s,{x:5,y:5},{x:5,y:7}), 'toca montaña como lago', TR.touches(s,{x:5,y:9,a:0},'lake'));
