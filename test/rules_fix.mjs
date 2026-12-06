import fs from 'fs';
import * as E from '../js/engine.js'; import * as T from '../js/turn.js'; import * as AI from '../js/ai.js'; import * as M from '../js/moves.js'; import { C } from '../js/core.js';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
let ok = 0, bad = 0; const chk = (c, m) => { c ? ok++ : (bad++, console.log('FALLO', m)); };
for (let seed = 1; seed <= 12 && ok < 3; seed++) {
  const tmp = { rng: seed }; const players = ['Romanos', 'Dacios'].map((f, i) => ({ faction: f, gen: 'sine-nomine', units: E.autoArmy(D, tmp, f, 1000, 'sine-nomine'), name: 'J' + i }));
  const s = E.newGame(D, { points: 1000, seed, players }); let g = 0, found = null;
  while (!s.over && g++ < 3000 && !found) {
    if (s.phase === 'movement' && !s.pending) { for (const u of s.units) if (u.owner === s.active && u.act && u.st === 'ok' && M.inLink(s, u) && !M.isBlocked(s, u)) { found = u; break; } if (found) break; }
    E.apply(D, s, AI.aiAction(D, s, 'medium', AI.DEFAULT_W));
  }
  if (!found) continue; const u = found;
  const opts = T.unitOptions(D, s, u.id);
  const fb = opts.find(o => o.kind === 'fallback');
  if (fb) { const sn = JSON.stringify(s); const s2 = JSON.parse(sn); E.apply(D, s2, { t: 'opt', u: u.id, id: 'fallback' });
    chk(s2.pending ? s2.pending.kind === 'follow' : true, 'pending follow'); if (s2.pending) { const w = s2.pending.who; chk(E.toAct(s2) === w, 'toAct'); E.apply(D, s2, { t: 'follow', follow: false }); chk(!s2.pending, 'resuelto'); chk(!M.inLink(s2, u), 'mantener posición rompe contacto'); }
    const s3 = JSON.parse(sn); E.apply(D, s3, { t: 'opt', u: u.id, id: 'fallback' }); if (s3.pending) { E.apply(D, s3, { t: 'follow', follow: true }); chk(!s3.pending, 'seguir resuelto'); } ok++; }
  // acortar trabada
  const s4 = JSON.parse(JSON.stringify(s)); const u4 = s4.units.find(x => x.id === u.id); if (!u4.form) { u4.ext = { l: 1, r: 0 }; const o4 = T.unitOptions(D, s4, u4.id); chk(o4.some(o => o.id === 'ext-l'), 'ext- trabada ofrecida'); try { E.apply(D, s4, { t: 'opt', u: u4.id, id: 'ext-l' }); chk(u4.ext.l === 0, 'ext- aplicado'); } catch (e) { chk(false, 'ext- ' + e.message); } }
}
console.log('ok', ok, 'bad', bad); process.exit(bad ? 1 : 0);
