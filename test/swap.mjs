import fs from 'fs';
import * as E from '../js/engine.js'; import * as CP from '../js/campaign.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
let found = 0, bad = 0;
for (const def of r('campaigns').filter(c => c.official)) for (const side of [0, 1]) {
  const st = CP.newCampaign(def, 0, [[], []]); const ids = E.autoArmy(D, { rng: 3 }, def.sides[side].faction, 1500, 'sine-nomine'); ids.forEach(c => st.army[side].push({ uid: st.uid++, card: c, vet: 0, hero: false }));
  const u = CP.unusable(D, def, st, side); if (!u.length) continue; found += u.length;
  const before = st.army[side].reduce((a, x) => a + D.units[x.card].cost, 0); CP.aiSwap(D, def, st, side, () => 0); const after = st.army[side].reduce((a, x) => a + D.units[x.card].cost, 0);
  const left = CP.unusable(D, def, st, side).length; if (after > before) bad++; console.log(def.id, side, 'no usables', u.length, 'restan', left, 'coste', before, '→', after);
}
console.log(bad ? 'FALLO' : 'ok', 'encontradas', found);
