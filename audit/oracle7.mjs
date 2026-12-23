// Oráculo 7: comportamiento carta por carta. Cada orden y cada evento se juega en un escenario construido y su efecto se compara con el TEXTO de la carta.
// IDs: E1-ORDEN (la orden hace lo que dice), E2-EVENTO (modificadores del evento), E3-COBERTURA (toda carta del mazo debe ejercitarse por algún oráculo dinámico).
import fs from 'fs'; import path from 'path';
import { escenariosOrdenes, escenariosEventos, escenariosHabilidades } from './scen7.mjs';
// Límites reconocidos DENTRO del oráculo (norma del usuario): lo que no se verifica carta a carta.
export const FUERA7 = [
  'E2 lee los modificadores que el motor calcula (inspectEffects) y los compara con el texto; no recomputa la resolución completa del combate (eso lo hacen los oráculos 1-3)',
  'E1 Exploradores/Cuestión de Suerte dependen del azar: solo se comprueba el número de unidades/cartas, no cuál sale',
  'E1 Organizar Unidades: la tirada de moral se comprueba por oráculo 1 (moral); aquí solo quién se activa y que el estado final sea válido',
  'Ataque Combinado: el texto dice «el defensor decide a quién ataca»; el motor aplica el golpe del defensor siempre al atacante principal (la unidad aliada solo aporta su valor de ataque). Reglamento sin aclaración: queda como ambigüedad abierta',
];
export function runOracle7(root, { makeData, engine }) {
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); process.chdir(root);
  const D = makeData({ units: rd('data/units.json'), generals: rd('data/generals.json'), actions: rd('data/actions.json') }); const V = {}; const viol = (id, m) => { const e = V[id] || (V[id] = { n: 0, ex: [] }); e.n++; if (e.ex.length < 6) e.ex.push(m); };
  const O = escenariosOrdenes(D, engine), Ev = escenariosEventos(D, engine), Ab = escenariosHabilidades(D, engine);
  for (const m of Ab.fails) viol('E4-HABILIDAD', m);
  // E5: toda cadena que el motor pasa a hasAb()/abil.has() debe ser una habilidad real (un error tipográfico, p. ej. «montañeses», deja la habilidad sin efecto)
  { const core = fs.readFileSync(path.join(root, 'js/core.js'), 'utf8'); const known = new Set([...(/export const ABIL = \[([^\]]*)\]/.exec(core)?.[1] || '').matchAll(/'([^']+)'/g)].map(m => m[1])); const dir = path.join(root, 'js'); for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) { const tx = fs.readFileSync(path.join(dir, f), 'utf8'); for (const m of tx.matchAll(/hasAb\(\s*[^,()]+,\s*[^,()]+,\s*[^,()]+,\s*'([^']+)'/g)) if (!known.has(m[1])) viol('E5-HABILIDAD-INEXISTENTE', `${f}: hasAb(...,'${m[1]}') no es una habilidad conocida`); for (const m of tx.matchAll(/abil\.has\('([^']+)'\)|abilities\.includes\('([^']+)'\)/g)) { const k = m[1] || m[2]; if (!known.has(k)) viol('E5-HABILIDAD-INEXISTENTE', `${f}: «${k}» no es una habilidad conocida`); } } }
  for (const m of O.fails) viol('E1-ORDEN', m); for (const m of Ev.fails) viol('E2-EVENTO', m);
  // E3: cada orden/evento del mazo debe aparecer en este oráculo o en los demás dinámicos
  const others = ['oracle.mjs', 'oracle_probe.mjs', 'oracle3.mjs', 'oracle4.mjs', 'oracle5.mjs', 'scen5.mjs', 'scen6.mjs'].map(f => fs.existsSync(path.join(root, 'audit', f)) ? fs.readFileSync(path.join(root, 'audit', f), 'utf8') : '').join('\n');
  const cov = { ...O.COV, ...Ev.COV }; const act = D.raw?.actions || rd('data/actions.json'); const miss = { orders: [], events: [] };
  for (const o of act.orders) if (!cov[o.id] && !others.includes(o.id)) miss.orders.push(o.id); for (const e of act.events) if (!cov[e.id] && !others.includes(e.id)) miss.events.push(e.id);
  for (const id of [...miss.orders, ...miss.events]) viol('E3-COBERTURA', `«${id}» no se ejercita en ningún oráculo dinámico`);
  return { V, COV: { habilidades: Object.keys(Ab.COV).length, ordenes: Object.keys(O.COV).length, eventos: Object.keys(Ev.COV).length, 'sin-cubrir': miss.orders.length + miss.events.length } };
}
