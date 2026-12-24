// Oráculo 16 (eventos de elección y combinados). Uso: node audit/run_oracle16.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const C0 = await U('js/core.js');
const { runOracle16, FUERA16 } = await import(pathToFileURL(path.join(root, 'audit/oracle16.mjs')).href);
const { V, COV } = runOracle16(root, { makeData: E.makeData, engine: E, K, M, C0 });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 16, documentados dentro del oráculo):\n - ' + FUERA16.join('\n - '));
