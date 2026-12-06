// Despliegues históricos del libro: todas las unidades colocadas, en orden de izquierda a derecha, y partida completa IA vs IA
import fs from 'fs';
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const r = n => JSON.parse(fs.readFileSync('data/' + n + '.json'));
const D = E.makeData({ units: r('units'), generals: r('generals'), actions: r('actions') });
const H = r('hist'); const pts = { erigon: 1500, queronea: 2200, queronea_esparta: 2200, granico: 1500, issos: 1500, gaugamela: 1500 };
const river = { granico: true, issos: true }; let fails = 0;
for (const k in H) {
  const sides = H[k].sides;
  const players = [0, 1].map(o => { const cards = sides[o].flatMap(e => Array(e[1]).fill(e[0])); return { faction: D.units[cards[0]].faction, gen: 'sine-nomine', name: 'P' + o, units: cards, exp: cards.map(() => ({ vet: 0, hero: false })), ai: 'medium' }; });
  const cfg = { points: pts[k], seed: 7, players, hist: [0, 1].map(o => sides[o].map(e => ({ card: e[0], n: e[1], row: e[2], al: e[3] }))), terrain: !!river[k], river: !!river[k] };
  const s = E.newGame(D, cfg);
  const unplaced = s.units.filter(u => !u.placed).length; const left = s.units.filter(u => u.placed).length;
  const ord = [0, 1].map(o => { const fr = s.units.filter(u => u.owner === o && u.placed); const ys = fr.map(u => u.y); const fy = (o === 0 ? Math.min : Math.max)(...ys.map(y => y)); return fr.filter(u => Math.abs(u.y - fy) < 0.1).sort((a, b) => (Math.cos(a.a) > 0 ? 1 : -1) * 0 + (o === 0 ? a.x - b.x : b.x - a.x)).map(u => u.card.split('-').slice(1).join('-')).join(' | '); });
  console.log(k, 'sin colocar', unplaced, 'colocadas', left, 'fase', s.phase); console.log('  J0 frente:', ord[0]); console.log('  J1 frente:', ord[1]);
  if (unplaced) fails++;
  try { const g = AI.playGame(D, cfg, ['medium', 'medium'], [AI.DEFAULT_W, AI.DEFAULT_W], 40, () => { }); console.log('  partida OK turno', g.turn, g.over ? g.over.why : 'sin final'); } catch (e) { console.log('  ERROR', e.message); fails++; }
}
console.log('fallos', fails);
