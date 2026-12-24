// Oráculo 17 (integridad del motor). Uso: node audit/run_oracle17.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const AI = await U('js/ai.js'); const C0 = await U('js/core.js'); const T = await U('js/turn.js'); const M = await U('js/moves.js');
const { runOracle17, FUERA17 } = await import(pathToFileURL(path.join(root, 'audit/oracle17.mjs')).href);
const { V, COV } = runOracle17(root, { makeData: E.makeData, engine: E, AI, C0, T, M });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 17, documentados dentro del oráculo):\n - ' + FUERA17.join('\n - '));
