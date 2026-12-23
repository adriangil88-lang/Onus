// Oráculo 8 (cartas impresas). Uso: node audit/run_oracle8.mjs [raíz=.]
import path from 'path'; import * as E from '../js/engine.js'; import { runOracle8, FUERA8 } from './oracle8.mjs';
const root = path.resolve(process.argv[2] || '.'); process.chdir(root); const { V, COV } = runOracle8(root, { makeData: E.makeData, engine: E });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 8, documentados dentro del oráculo):\n - ' + FUERA8.join('\n - '));
