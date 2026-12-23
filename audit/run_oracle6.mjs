// Ejecuta el oráculo 6 (integridad de datos y activos). Uso: node audit/run_oracle6.mjs [raíz=.]
import * as E from '../js/engine.js'; import { auditData, FUERA6 } from './oracle6.mjs'; import { escenariosGenerales } from './scen6.mjs';
const root = process.argv[2] || '.'; const { V, COV } = auditData(root, { checkRules: E.checkRules, autoArmy: E.autoArmy, makeData: E.makeData, scen: escenariosGenerales, engine: E });
console.log('COBERTURA:', JSON.stringify(COV)); console.log('VIOLACIONES:', Object.keys(V).length ? JSON.stringify(V, null, 1) : 'ninguna');
console.log('FUERA (límites del oráculo 6, documentados dentro del oráculo):\n - ' + FUERA6.join('\n - '));
