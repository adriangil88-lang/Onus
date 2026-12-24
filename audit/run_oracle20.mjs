// Oráculo 20 (huida, unidades rotas y recuperación). Uso: node audit/run_oracle20.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js');
const { runOracle20, FUERA20 } = await import(pathToFileURL(path.join(root, 'audit/oracle20.mjs')).href);
const { V, COV } = runOracle20(root, { makeData: E.makeData, engine: E, K, M, T, G });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 20, documentados dentro del oráculo):\n - ' + FUERA20.join('\n - '));
