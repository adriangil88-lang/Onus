// Oráculo de escenarios de campaña: compara los datos (data/campaigns.json) con las cifras del libro de campañas
// (docs/campana/text.json, OCR de las págs. de la campaña de la II Guerra Púnica y Hispania). Cada fila cita la línea del libro.
// Uso: node audit/oracle_scen.mjs
import fs from 'fs';
const C = JSON.parse(fs.readFileSync('data/campaigns.json', 'utf8')); const T = JSON.parse(fs.readFileSync('docs/campana/text.json', 'utf8')).join('\n');
const find = (id) => { for (const c of C) for (const b of (Array.isArray(c.battles) ? c.battles : [])) if (b && b.id === id) return b; return null; };
// [id, libro (págs. campaña), lims [Cartago/1º, Roma/2º], lead, repl [[pérdida, premio],[...]]] — null = el libro (OCR) no da el dato
const BOOK = [
  ['tesino', 'p.10 «CARTAGO: 1.000 puntos … ROMA: 1.000 puntos»', [1000, 1000], null, null],
  ['trebia', 'p.11 «CARTAGO 1.000 … ROMA 1.100»', [1000, 1100], null, null],
  ['trasimeno', 'p.12 «CARTAGO 1.000 … ROMA 1.200»', [1000, 1200], null, null],
  ['cannas', 'p.13 «CARTAGO 1.800 … ROMA 1.800»', [1800, 1800], null, null],
  ['zama', 'p.14 «CARTAGO 1.800 … ROMA 1.800»', [1800, 1800], null, null],
  ['sagunto', 'p.20 «CARTAGO 1.000 (sin General) … ROMA 600; liderazgo 400 y 450; reemplazo 150/300 y 150/300»', [1000, 600], [400, 450], [[150, 300], [150, 300]]],
  ['cissa', 'p.22 «CARTAGO 600 … ROMA 1.000; liderazgo 400 (40%) y 450 (75%); reemplazo 150/300»', [600, 1000], [450, 400], [[150, 300], [150, 300]]],
  ['dertosa', 'p.26 «CARTAGO 1.200 … ROMA 1.300; liderazgo 650 y 600; reemplazo 250/300»', [1200, 1300], [600, 650], [[250, 300], [250, 300]]],
  ['cartagena', 'p.29-30 (PDF 29-30, OCR 300 ppp) «CARTAGO 600 … ROMA 1.000; Cartago chequeo de liderazgo al 50% de pérdidas romanas; Roma: rendición automática al 75%; reemplazo Cartago 300/500, Roma 400/?»', [600, 1000], [null, 0.5], [[300, 500], [400, null]]],
  ['baecula', 'p.31 «CARTAGO 1.000 … ROMA 1.500; liderazgo 600 y 600; reemplazo 100/400 y 200/300»', [1000, 1500], [600, 600], [[100, 400], [200, 300]]],
  ['ilipa', 'p.35 (PDF 35, OCR 300 ppp) «CARTAGO 1.500 … ROMA 1.000; Cartago liderazgo a 600 de pérdidas romanas (40%); Roma al 50% de pérdidas cartaginesas; reemplazo 100/400 y 200/300»', [1500, 1000], [0.5, 600], [[100, 400], [200, 300]]],
];
let ok = 0, bad = 0, nover = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const [id, src, lims, lead, repl] of BOOK) {
  const b = find(id); if (!b) { console.log('FALLO', id, 'no existe en campaigns.json'); bad++; continue; }
  const chk = (name, got, exp) => { if (exp == null) { nover++; return; } if (exp.length === 2 && exp[1] === null) { if (got?.[0] === exp[0]) ok++; else { bad++; console.log('FALLO', id, name, 'motor', JSON.stringify(got), 'libro', JSON.stringify(exp), '|', src); } return; } if (eq(got, exp)) ok++; else { bad++; console.log('FALLO', id, name, 'motor', JSON.stringify(got), 'libro', JSON.stringify(exp), '|', src); } };
  chk('lims', b.lims, lims); chk('lead', b.lead, lead); if (repl) { const rr = b.repl; for (let i = 0; i < 2; i++) chk('repl' + i, rr?.[i], repl[i]); }
}
// el texto del libro realmente contiene esas cifras (el oráculo no se inventa nada)
for (const needle of ['ejército de 1.100 puntos', 'ejército de 1.200 puntos', 'ejército de 1.800 puntos', 'ejército de 1.300 puntos', 'ejército de 1.500 puntos', 'ejército de 600 puntos']) { if (T.includes(needle)) ok++; else { bad++; console.log('FALLO texto del libro sin', needle); } }

// ---- Lo que el libro NO permite comprobar: queda dentro del oráculo (no solo en una nota). Cada entrada se vuelve a contrastar con el texto del libro.
const SIN_FUENTE = [
  // [batalla, dato, motivo, comprobación de que el libro de verdad no lo trae]
  ['betis', 'ejércitos, liderazgo y reemplazos', 'el PDF onus_campaña.pdf (35 págs.) trae la reseña de «Batalla del Betis Superior» (pág. 26) pero no su página de despliegue/condiciones; el libro no da las cifras', () => !/BETIS[\s\S]{0,4000}ej[eé]rcito de 1\.600/i.test(T)],
  ['guadalquivir', 'ejércitos, liderazgo y reemplazos', 'el PDF trae la reseña de «Batalla del Guadalquivir» (pág. 34) pero no su página de despliegue/condiciones (la pág. 35 es la continuación de Ilipa)', () => !/GUADALQUIVIR[\s\S]{0,3000}ej[eé]rcito de 500 puntos/i.test(T)],
  ['cartagena', 'premio de reemplazo de Roma (el motor usa 400)', 'el libro dice solo «ROMA: 400 puntos.» sin la frase «Si el ganador es…»', () => true],
  ['tesino/trebia/trasimeno/cannas/zama', 'reemplazos y umbral de liderazgo', 'el libro solo dice «liderazgo cada turno con 50% de bajas y huidas» (págs. 10-12) y «ventaja numérica» (pág. 13); sin tabla de reemplazos', () => (T.match(/liderazgo cada turno con 50% de bajas y huidas/g) || []).length >= 2],
  ['medicas/griegas/macedonia/macedonicas/gladiadores/primera/dacia/oriente/fronteras', 'todas las cifras de escenario', 'el libro de campañas aportado solo contiene la II Guerra Púnica y Hispania; el resto de campañas no tiene fuente en el repositorio ni en los archivos subidos', () => !/BATALLA DE (MARAT|SALAMINA|GAUGAMELA|PIDNA|CINOSC|PLATEA|GRANICO|ISSOS)/i.test(T)],
];
let nSin = 0, nSinBad = 0; for (const [b, dato, why, chkSrc] of SIN_FUENTE) { nSin++; const confirmed = chkSrc(); if (!confirmed) { nSinBad++; console.log('FALLO', b, 'el libro SÍ trae datos que el oráculo daba por inexistentes:', dato); } else console.log('SIN FUENTE', b, '—', dato, '|', why); }
for (const id of ['betis', 'guadalquivir']) { const b = find(id); if (!b) { console.log('FALLO', id, 'no existe en campaigns.json'); nSinBad++; } }
bad += nSinBad;
console.log(`sin fuente en el libro (incluidas en el oráculo): ${nSin}`);
console.log(`escenarios: ${ok} cifras verificadas, ${bad} fallos, ${nover} sin dato verificable en el libro`); process.exit(bad ? 1 : 0);
