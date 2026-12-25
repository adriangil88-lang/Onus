// Oráculo 37 (arranque y flujo de cartas). Uso: node audit/run_oracle37.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const K = await U('js/combat.js'); const T = await U('js/turn.js'); const G = await U('js/geom.js'); const C = await U('js/core.js'); const AI = await U('js/ai.js');
const { runOracle37, FUERA37 } = await import(pathToFileURL(path.join(root, 'audit/oracle37.mjs')).href);
const { V, COV } = runOracle37(root, { makeData: E.makeData, engine: E, T, K, G, core: { ...C, AI } });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 37, documentados dentro del oráculo):\n - ' + FUERA37.join('\n - '));
