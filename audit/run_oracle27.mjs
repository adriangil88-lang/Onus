// Oráculo 27 (formaciones especiales). Uso: node audit/run_oracle27.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js'); const Core = await U('js/core.js');
const { runOracle27, FUERA27 } = await import(pathToFileURL(path.join(root, 'audit/oracle27.mjs')).href);
const { V, COV } = runOracle27(root, { makeData: E.makeData, engine: E, K, M, T, G, Core });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 27, documentados dentro del oráculo):\n - ' + FUERA27.join('\n - '));
