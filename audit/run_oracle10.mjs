// Oráculo 10 (reglas de campaña frente al libro). Uso: node audit/run_oracle10.mjs [raíz=.]
import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root);
const U = (f) => import(pathToFileURL(path.join(root, f)).href);
const E = await U('js/engine.js'); const CP = await U('js/campaign.js');
const { runOracle10, FUERA10 } = await import(pathToFileURL(path.join(root, 'audit/oracle10.mjs')).href);
const { V, COV } = runOracle10(root, { makeData: E.makeData, engine: E, CP });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 10, documentados dentro del oráculo):\n - ' + FUERA10.join('\n - '));
