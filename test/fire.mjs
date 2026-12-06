import fs from 'fs';
import * as E from '../js/engine.js'; import * as F from '../js/fort.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const tmp = { rng: 1 }; const mk = (f) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 800, 'sine-nomine') });
const s = E.newGame(D, { points: 800, seed: 2, fort: true, players: [mk('Romanos'), mk('Dacios')] });
const q = s.fort.find(x => x.t === 'wall'); q.mat = 'madera'; q.dur = 3; q.res = 4; q.fireNew = 2;
F.applyFire(D, s, 0); console.log('tras turno atacante: fire', q.fire, 'dmg', q.dmg);
F.applyFire(D, s, 1); console.log('tras turno defensor: dmg', q.dmg, 'vivo', q.alive);
F.applyFire(D, s, 0); console.log('siguiente: dmg', q.dmg, 'vivo', q.alive);
{ const q2 = s.fort.find(x => x.t === 'tower' && x.alive); q2.fire = 1; const occ = s.units.find(u => u.owner === q2.owner && u.st === 'ok'); if (occ) { occ.garr = q2.id; occ.x = q2.x + q2.w / 2; occ.y = q2.y + q2.h / 2; occ.a = Math.PI / 2; } if (occ) { occ.act = true; console.log('apagar opciones', F.douseTargets(D, s, occ).length); F.douse(D, s, occ, q2.id); console.log('fuego tras apagar', q2.fire); } else console.log('sin ocupante'); }
{ const u = s.units.find(x => x.owner === 0 && x.st === 'ok'); u.ram = true; u.act = true; const o = F.ramOptions(D, s, u); console.log('opciones ariete', o.map(x => x.mode)); F.dropRam(D, s, u); console.log('sueltos', s.rams.length, 'ram', u.ram); const v = s.units.filter(x => x.owner === 0 && x.st === 'ok' && x !== u)[0]; const p = s.rams[0]; v.x = p.x; v.y = p.y + 0.9; v.a = -Math.PI / 2; console.log('recoger', F.ramOptions(D, s, v).map(x => x.mode)); }
{ const c0 = s.units.filter(x => x.owner === 0 && x.st === 'ok'); const p = s.rams[0]; for (const v of c0) { if (C0(v)) continue; } function C0() { return false; }
  for (const v of c0.slice(1)) { for (const a of [-Math.PI / 2, Math.PI / 2]) { v.x = p.x; v.y = p.y + 0.9; v.a = a; const r = F.ramOptions(D, s, v); if (r.length) { console.log('recoger OK', v.id, a, r[0].mode); process.exit(0); } } } console.log('recoger: ninguna unidad válida'); }
