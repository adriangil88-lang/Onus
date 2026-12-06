import fs from 'fs';
import * as E from '../js/engine.js';
const r=n=>JSON.parse(fs.readFileSync('data/'+n+'.json'));
const D=E.makeData({units:r('units'),generals:r('generals'),actions:r('actions')});
const sc=r('scenarios');
let bad=0;
for(const x of sc.filter(x=>x.oficial)) for(const [i,rk] of [[0,'ra'],[1,'rb']]){
  const f=x[i?'b':'a'][0], g=x[i?'b':'a'][1], rules=x[rk]?{...x[rk]}:undefined;
  const mul=(x.mul||[1,1])[i]; const pts=(x.lims?x.lims[i]:x.points/2*mul*1);
  for(let k=0;k<30;k++){const ids=E.autoArmy(D,{rng:k*7919+3},f,x.points*mul/1*0.5+500,g,rules);const v=E.checkRules(D,ids,rules);
   if(v.length||!ids.length){bad++;console.log(x.id,f,ids.length,v);break;}}
}
console.log('bad',bad);
