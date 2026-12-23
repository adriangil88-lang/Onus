// Oráculo 12 (avance en línea, partidas de 3-6 jugadores, fortalezas). Uso: node audit/run_oracle12.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const F = await U('js/fort.js'); const G = await U('js/geom.js'); const T = await U('js/turn.js'); const AI = await U('js/ai.js');
const { runOracle12, FUERA12 } = await import(pathToFileURL(path.join(root, 'audit/oracle12.mjs')).href);
const { V, COV } = runOracle12(root, { makeData: E.makeData, engine: E, F, G, T, AI });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 12, documentados dentro del oráculo):\n - ' + FUERA12.join('\n - '));
