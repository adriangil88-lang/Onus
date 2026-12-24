// Oráculo 29 (defensas de campo). Uso: node audit/run_oracle29.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js'); const Core = await U('js/core.js');
const { runOracle29, FUERA29 } = await import(pathToFileURL(path.join(root, 'audit/oracle29.mjs')).href);
const { V, COV } = runOracle29(root, { makeData: E.makeData, engine: E, K, M, T, G, Core });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 29, documentados dentro del oráculo):\n - ' + FUERA29.join('\n - '));
