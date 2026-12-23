// Oráculo 8: verificación contra las CARTAS IMPRESAS (las imágenes del juego), una fuente independiente de los datos JSON.
// IDs: F1-ICONOS (nº de iconos de habilidad de la carta = nº de habilidades de los datos, detector de círculos de OpenCV), F2-IMAGEN (la imagen de la carta no cambió desde que se
// leyó a ojo), F3-CARTA (coste, ataque, alcance, defensa, moral, vidas y movimiento de las 132 unidades = la barra impresa), F4-GENERAL (ataque, defensa, moral, radio, liderazgo y % de
// los 45 Generales = su carta), F5-TEXTO-GENERAL (texto y efecto), F6-EFECTO (los Generales corregidos por este oráculo hacen lo que dice su carta).
import fsm from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import * as G from '../js/geom.js'; import * as Core from '../js/core.js';
export const FUERA8 = [
  'Las cifras de las 132 unidades y de los 45 Generales se leyeron a ojo de las imágenes el 2026-12-23 y se guardan en audit/cartas_verificadas.json con el SHA-1 de cada imagen: si una imagen cambia, F2/F4 exigen volver a verificarla; no hay OCR automático fiable de las cifras (probado con Tesseract: no lee los números junto a los iconos)',
  'F1 cuenta iconos de habilidad (3 cartas dan +1 por el dibujo de fondo y están listadas a mano en arte_con_circulos); NO verifica qué habilidad es cada icono (clasificador por plantillas: ~90 % de acierto, insuficiente para exigirlo). La identidad se comprobó a ojo solo en parte',
  'El texto de las cartas de General se compara con los datos por sentido (a ojo), no literalmente; F5 detecta cambios posteriores en texto/efecto',
  'No hay imagen de «Sine Nomine» (general sin habilidad): sus cifras no se verifican contra una carta',
  'Cartas de orden/evento: no tienen imagen en el repositorio; su texto se verifica contra la transcripción del libro de cartas (oráculo 7)',
];
export function runOracle8(root, { makeData, engine }) {
  const V = {}; const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const out = JSON.parse(execFileSync('python3', ['-I', path.join(root, 'audit/cards_check.py'), root], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  for (const [k, id] of [['F1', 'F1-ICONOS'], ['F2', 'F2-IMAGEN'], ['F3', 'F3-CARTA'], ['F4', 'F4-GENERAL'], ['F5', 'F5-TEXTO-GENERAL']]) for (const m of out[k]) viol(id, m);
  // F6: efectos de los Generales que la carta impresa describe y que estaban mal en los datos
  try {
    const fs = fsm; const D = makeData({ units: JSON.parse(fs.readFileSync(path.join(root, 'data/units.json'))), generals: JSON.parse(fs.readFileSync(path.join(root, 'data/generals.json'))), actions: JSON.parse(fs.readFileSync(path.join(root, 'data/actions.json'))) });
    for (const [gid, kind] of [['rasparaganus', 'mov'], ['mebarsapes', 'def']]) {
      const fac = D.gens[gid].faction; const tmp = { rng: 9 }; const pl = [{ faction: fac, gen: gid, units: engine.autoArmy(D, tmp, fac, 1000, gid) }, { faction: fac === 'Romanos' ? 'Partos' : 'Romanos', gen: 'sine-nomine', units: engine.autoArmy(D, tmp, fac === 'Romanos' ? 'Partos' : 'Romanos', 1000, 'sine-nomine') }];
      const s = engine.newGame(D, { points: 1000, seed: 9, players: pl, teams: [0, 1], opts: { noRandom: true } }); let g = 0; while (s.phase === 'deploy' && g++ < 40) engine.apply(D, s, { t: 'autoDeploy', owner: s.deployTurn }); g = 0; while (s.phase === 'general' && g++ < 10) { const o = s.genTurn; const u = s.units.filter(x => x.owner === o && x.placed && !x.gen)[0]; engine.apply(D, s, { t: 'general', u: u.id }); }
      const gu = s.units.find(u => u.owner === 0 && u.gen), a = s.units.find(u => u.owner === 0 && !u.gen), b = s.units.find(u => u.owner === 0 && !u.gen && u !== a); const rad = D.gens[gid].radius; let k = 0; for (const u of s.units) { u.x = -60 - 3 * k++; u.y = -60; }
      gu.x = 8; gu.y = 8; gu.a = 0; a.x = 8; a.y = 8 + G.UNIT_D + 0.2; a.a = 0; b.x = 8; b.y = 8 + G.UNIT_D + rad + 4; b.a = 0; const base = D.units[a.card];
      if (kind === 'mov') { viol_if(Core.movePoints(D, s, a) !== base.move + 1, 'F6-EFECTO', `Rasparaganus: la carta da +1 UD de movimiento a las unidades de su radio (mov ${Core.movePoints(D, s, a)}, base ${base.move})`); viol_if(Core.movePoints(D, s, b) !== D.units[b.card].move, 'F6-EFECTO', 'Rasparaganus: fuera del radio no hay bono de movimiento'); const dd = Core.defStats(D, s, a, {}); viol_if(dd[0] !== base.def[0] || dd[1] !== base.def[1], 'F6-EFECTO', `Rasparaganus: no da defensa (${dd} vs ${base.def})`); }
      else { const dd = Core.defStats(D, s, a, {}), d0 = Core.defStats(D, s, b, {}); viol_if(dd[0] !== d0[0] + (base.def[0] - D.units[b.card].def[0]) + 1 || dd[1] !== d0[1] + (base.def[1] - D.units[b.card].def[1]), 'F6-EFECTO', `Mebarsapes: la carta da +1/+0 de defensa a las unidades de su radio (dentro ${dd}, fuera ${d0})`); const at = Core.attackStats(D, s, a, { contact: true }), at0 = Core.attackStats(D, s, b, { contact: true }); viol_if(at[0] - base.att[0] !== at0[0] - D.units[b.card].att[0], 'F6-EFECTO', 'Mebarsapes: no da ataque'); }
    }
  } catch (e) { viol('F6-EFECTO', 'escenarios fallan: ' + e.message); }
  function viol_if(c, id, m) { if (c) viol(id, m); }
  return { V, COV: { unidades: out.n, generales: Object.keys(JSON.parse(fsm.readFileSync(path.join(root, 'audit/cartas_verificadas.json'), 'utf8')).generales).length } };
}
