import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp={rng:4}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1000,'sine-nomine'),name:'J'+i}));
let s=E.newGame(D,{points:1000,seed:4,players,opts:{linea:true}});
let g=0; while(s.phase!=='activation'&&g++<400){ const a=AIact(s); E.apply(D,s,a); }
function AIact(s){ return AI.aiAction(D,s,'medium',AI.DEFAULT_W); }
import * as AI from '../js/ai.js';
const o=s.active; const mine=s.units.filter(u=>u.owner===o&&u.placed&&u.st==='ok').sort((a,b)=>a.y-b.y);
let found=null; for(const a of mine) for(const b of mine) if(a!==b&&!T.lineCheck(D,s,o,[a.id,b.id])) found=[a,b];
console.log('hand',s.players[o].hand.length,'linea válida de 2:',found?found.map(u=>u.id):'ninguna');
if(found){ const h=s.players[o].hand.slice(0,2); E.apply(D,s,{t:'lineAdvance',cards:h,targets:found.map(u=>u.id)}); console.log(found.map(u=>u.ordered&&u.lineCap).join(' '), s.players[o].hand.length); }
const bad=T.lineCheck(D,s,o,[mine[0].id,mine[mine.length-1].id]); console.log('no línea:',bad);
if (found) {
  let gg = 0; while (s.phase === 'activation' && gg++ < 5) E.apply(D, s, { t: 'next' });
  const [a, b] = found; const o2 = s.active; const ua = a, ub = b;
  const optsA = T.unitOptions(D, s, ua.id).filter(x => x.kind === 'move' && x.pose); const far = optsA.filter(x => Math.hypot(x.pose.x - ua.x, x.pose.y - ua.y) > 1).sort((p, q) => Math.hypot(q.pose.x - ua.x, q.pose.y - ua.y) - Math.hypot(p.pose.x - ua.x, p.pose.y - ua.y))[0];
  const bBefore = T.unitOptions(D, s, ub.id).filter(x => x.kind === 'move').length;
  if (far) { E.apply(D, s, { t: 'opt', u: ua.id, id: far.id }); const dir = Math.atan2(far.pose.y - (far.pose.y - 0), 0);
    const optsB = T.unitOptions(D, s, ub.id).filter(x => x.kind === 'move' && x.pose); const dA = Math.atan2(ua.y - far.pose.y + (far.pose.y - ua.y), 1);
    const angs = optsB.filter(x => Math.hypot(x.pose.x - ub.x, x.pose.y - ub.y) > 0.3).map(x => Math.atan2(x.pose.y - ub.y, x.pose.x - ub.x));
    const g = s.lines[ub.lineId]; const maxdiff = Math.max(...angs.map(an => { let d = Math.abs(an - g.dir); if (d > Math.PI) d = 2 * Math.PI - d; return d; }));
    console.log('movimientos B antes', bBefore, 'después', optsB.length, 'desviación máx. (grados)', (maxdiff * 180 / Math.PI).toFixed(1)); }
}
