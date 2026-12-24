// Oráculo 14 (decisiones en Impetuosas y Ataque Combinado). Uso: node audit/run_oracle14.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js'); const T = await U('js/turn.js');
const { runOracle14, FUERA14 } = await import(pathToFileURL(path.join(root, 'audit/oracle14.mjs')).href);
const { V, COV } = runOracle14(root, { makeData: E.makeData, engine: E, K, M, T });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 14, documentados dentro del oráculo):\n - ' + FUERA14.join('\n - '));
