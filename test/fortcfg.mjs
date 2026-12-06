import fs from 'fs';
import * as E from '../js/engine.js'; import * as F from '../js/fort.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
for (const cfg of [{}, {mat:'piedra',segs:5,towers:1,siege:false,rams:0},{segs:7,towers:4,rams:5}]) {
  const tmp={rng:4}; const players=['Romanos','Dacios'].map((f,i)=>({faction:f,gen:'sine-nomine',units:E.autoArmy(D,tmp,f,1000,'sine-nomine'),name:'J'+i}));
  const s=E.newGame(D,{points:1000,seed:4,players,terrain:true,fort:true,fortCfg:cfg});
  const cnt={}; s.fort.forEach(q=>cnt[q.t]=(cnt[q.t]||0)+1);
  console.log(JSON.stringify(cfg),JSON.stringify(cnt),JSON.stringify(F.fortCost(cfg)),'mat',s.fort[0].mat?.wall? 'x':s.fort[0].mat);
}
