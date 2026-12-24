// Oráculo 25 (la carga). Uso: node audit/run_oracle25.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js');
const { runOracle25, FUERA25 } = await import(pathToFileURL(path.join(root, 'audit/oracle25.mjs')).href);
const { V, COV } = runOracle25(root, { makeData: E.makeData, engine: E, K, M, T, G });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 25, documentados dentro del oráculo):\n - ' + FUERA25.join('\n - '));
