// Oráculo 7 (comportamiento carta por carta). Uso: node audit/run_oracle7.mjs [raíz=.]
import path from 'path'; import * as E from '../js/engine.js'; import { runOracle7, FUERA7 } from './oracle7.mjs';
const root = path.resolve(process.argv[2] || '.'); const { V, COV } = runOracle7(root, { makeData: E.makeData, engine: E });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 7, documentados dentro del oráculo):\n - ' + FUERA7.join('\n - '));
