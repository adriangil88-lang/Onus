import fs from 'fs';
import * as E from '../js/engine.js'; import * as AI from '../js/ai.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 5 }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, 'sine-nomine'), name: 'J' + i }));
const s = E.newGame(D, { points: 1000, seed: 5, players }); let g = 0;
while (!s.over && g++ < 400 && !(s.turn > 0 && s.phase === 'movement' && !s.pending)) E.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W));
const a = s.active; let bad = 0;
try { E.apply(D, s, { t: 'surrender', owner: 1 - a }); bad++; console.log('FALLO: se rindió el no activo'); } catch (e) { }
E.apply(D, s, { t: 'surrender', owner: a });
console.log(s.over && s.over.winner === 1 - a ? 'ok rendición' : 'FALLO rendición', JSON.stringify(s.over), 'bad', bad);
