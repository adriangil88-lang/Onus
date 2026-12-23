// Oráculo 11 (Modo Solitario y condiciones de victoria). Uso: node audit/run_oracle11.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const AI = await U('js/ai.js'); const T = await U('js/turn.js');
const { runOracle11, FUERA11 } = await import(pathToFileURL(path.join(root, 'audit/oracle11.mjs')).href);
const { V, COV } = runOracle11(root, { makeData: E.makeData, engine: E, K, AI, T });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 11, documentados dentro del oráculo):\n - ' + FUERA11.join('\n - '));
