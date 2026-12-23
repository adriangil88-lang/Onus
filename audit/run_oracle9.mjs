// Oráculo 9 (escenarios y campañas). Uso: node audit/run_oracle9.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const Core = await U('js/core.js'); const AI = await U('js/ai.js'); const CP = await U('js/campaign.js'); globalThis.__CP = CP;
const { runOracle9, FUERA9 } = await import(pathToFileURL(path.join(root, 'audit/oracle9.mjs')).href);
const { V, COV } = runOracle9(root, { makeData: E.makeData, engine: E, Core, AI });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 9, documentados dentro del oráculo):\n - ' + FUERA9.join('\n - '));
