// Oráculo 32 (despliegue y ejércitos). Uso: node audit/run_oracle32.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js'); const Core = await U('js/core.js');
const { runOracle32, FUERA32 } = await import(pathToFileURL(path.join(root, 'audit/oracle32.mjs')).href);
const { V, COV } = runOracle32(root, { makeData: E.makeData, engine: E, K, M, T, G, Core });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 32, documentados dentro del oráculo):\n - ' + FUERA32.join('\n - '));
