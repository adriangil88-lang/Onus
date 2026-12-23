// Oráculo 13 (asalto y defensa de fortalezas). Uso: node audit/run_oracle13.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const F = await U('js/fort.js'); const K = await U('js/combat.js'); const G = await U('js/geom.js'); const T = await U('js/turn.js'); const AI = await U('js/ai.js');
const { runOracle13, FUERA13 } = await import(pathToFileURL(path.join(root, 'audit/oracle13.mjs')).href);
const { V, COV } = runOracle13(root, { makeData: E.makeData, engine: E, F, K, T, G, AI });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 13, documentados dentro del oráculo):\n - ' + FUERA13.join('\n - '));
