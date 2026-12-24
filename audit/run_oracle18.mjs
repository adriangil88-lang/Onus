// Oráculo 18 (autoaprendizaje de la IA). Uso: node audit/run_oracle18.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const AI = await U('js/ai.js'); const C0 = await U('js/core.js'); const K = await U('js/combat.js'); const M = await U('js/moves.js');
const { runOracle18, FUERA18 } = await import(pathToFileURL(path.join(root, 'audit/oracle18.mjs')).href);
const { V, COV } = runOracle18(root, { makeData: E.makeData, engine: E, AI, C0, K, M });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 18, documentados dentro del oráculo):\n - ' + FUERA18.join('\n - '));
