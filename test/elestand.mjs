// «Plantar cara» a un elefante en huida: decisión del humano → popup en el momento (decide 'ele-stand'), no un ajuste previo.
import fs from 'fs';
import * as E from '../js/engine.js'; import { escenarioElefante } from '../audit/scen5.mjs';
const D = E.makeData({ units: JSON.parse(fs.readFileSync('data/units.json')), generals: JSON.parse(fs.readFileSync('data/generals.json')), actions: JSON.parse(fs.readFileSync('data/actions.json')) });
const f = escenarioElefante(D, E); f.forEach(m => console.log('✗', m)); console.log(f.length ? 'FALLOS ' + f.length : 'OK'); if (f.length) process.exit(1);
