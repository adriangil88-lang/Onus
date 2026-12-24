// Oráculo 19 (varios jugadores: zonas, orden de despliegue y turnos, regalo de cartas, eliminación). Uso: node audit/run_oracle19.mjs [raíz=.]
import path from 'path'; import fs from 'fs'; import { pathToFileURL } from 'url';
globalThis.__fs = fs;
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const T = await U('js/turn.js'); const AI = await U('js/ai.js');
const { runOracle19, FUERA19 } = await import(pathToFileURL(path.join(root, 'audit/oracle19.mjs')).href);
const { V, COV } = runOracle19(root, { makeData: E.makeData, engine: E, T, AI });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 19, documentados dentro del oráculo):\n - ' + FUERA19.join('\n - '));
