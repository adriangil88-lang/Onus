// Oráculo 15 (ríos, vados y puentes). Uso: node audit/run_oracle15.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const F = await U('js/fort.js'); const K = await U('js/combat.js'); const G = await U('js/geom.js'); const T = await U('js/turn.js'); const M = await U('js/moves.js'); const TR = await U('js/terrain.js');
const { runOracle15, FUERA15 } = await import(pathToFileURL(path.join(root, 'audit/oracle15.mjs')).href);
const { V, COV } = runOracle15(root, { makeData: E.makeData, engine: E, F, K, T, G, M, TR });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 15, documentados dentro del oráculo):\n - ' + FUERA15.join('\n - '));
