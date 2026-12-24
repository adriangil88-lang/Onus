# Prueba de mutación del oráculo 21 (movimiento y maniobras).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut21_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('normal: un UD de mas', sub(TU, "addMoves('normal', left); else if (left > 0 && u.form)", "addMoves('normal', left + 1); else if (left > 0 && u.form)"), 'M1-PRESUPUESTO|M2-GIRO'),
 ('reducido: todo el factor', sub(TU, "if (canReduced && !modeNow) { addMoves('reduced', hasAb(D, s, u, 'hostigadores') ? mv : mv / 2); }", "if (canReduced && !modeNow) { addMoves('reduced', mv); }"), 'M1-PRESUPUESTO'),
 ('forzada: triple', sub(TU, "const f = mv * 2; for (const o of M.moveOptions(D, s, u, f))", "const f = mv * 3; for (const o of M.moveOptions(D, s, u, f))"), 'M1-PRESUPUESTO'),
 ('forzada: con formacion especial', sub(TU, "(!u.mode || u.mode === 'forced') && !u.form && u.moved === 0", "(!u.mode || u.mode === 'forced') && u.moved === 0"), 'M4-FORZADA'),
 ('forzada: tras haber movido', sub(TU, "(!u.mode || u.mode === 'forced') && !u.form && u.moved === 0", "(!u.mode || u.mode === 'forced') && !u.form"), 'M4-FORZADA'),
 ('forzada: puede disparar', sub(TU, "if (u.mode === 'forced') u.noShoot = true;", ""), 'M4-FORZADA'),
 ('forzada: puede cargar', sub(TU, "!u.noCharge && !u.shot && u.mode !== 'forced' &&", "!u.noCharge && !u.shot &&"), 'M4-FORZADA'),
 ('zigzag permitido', sub(TU, "const out = u && u.turnSign ? out0.filter(", "const out = u && u.turnSign && false ? out0.filter("), 'M3-ZIGZAG'),
 ('zigzag: no se anota el sentido', sub(TU, "if (ts) u.turnSign = ts;", ""), 'M3-ZIGZAG'),
 ('zigzag: sentido de 180 invertido', sub(TU, "return Math.abs(lat) > 0.05 ? (lat > 0 ? 1 : -1) : 0;", "return Math.abs(lat) > 0.05 ? (lat > 0 ? -1 : 1) : 0;"), 'M3-ZIGZAG'),
 ('zigzag: marca de giro no se borra', sub(TU, "u.moved = 0; u.turnSign = 0;", "u.moved = 0;"), 'M3-ZIGZAG|M1-PRESUPUESTO'),
 ('reducido: carga sin excepcion', sub(TU, "const reducedOK = modeNow === 'reduced' ? (bigForm || u.paso || u.freeTurn || u.formChanged || host) : true;", "const reducedOK = true;"), 'M5-REDUCIDO'),
 ('reducido: Muro no puede cargar', sub(TU, "const reducedOK = modeNow === 'reduced' ? (bigForm || u.paso || u.freeTurn || u.formChanged || host) : true;", "const reducedOK = modeNow === 'reduced' ? false : true;"), 'M5-REDUCIDO'),
 ('cuadro: puede moverse tras formar', sub(TU, "if (cuadro) { out.push({ id: 'form:none', kind: 'form', form: null, cost: 0, label: 'Deshacer cuadro' }); return out; }", ""), 'M8-CUADRO'),
 ('hostigadores: giro libre gratis', sub(TU, "{ rotCost: hostF ? 1 : 0 })) { if (o.label === 'lateral'", "{ rotCost: 0 })) { if (o.label === 'lateral'"), 'M7-GIRO-LIBRE|M6-TODAS'),
 ('todas direcciones: puede cargar', sub(TU, "kind: 'free', mode: hostF ? 'normal' : 'reduced', ...o, noCharge: true }", "kind: 'free', mode: hostF ? 'normal' : 'reduced', ...o, noCharge: false }"), 'M6-TODAS-DIRECCIONES'),
 ('romboidales: giro libre cuesta', sub(TU, "M.freeOptions(D, s, u, mv, { rotCost: 0 })) if (o.label.startsWith('giro libre'))", "M.freeOptions(D, s, u, mv, { rotCost: 1 })) if (o.label.startsWith('giro libre'))"), 'M7-GIRO-LIBRE'),
 ('romboidales: giro libre repetible', sub(TU, "if (u.form === 'romb' && !u.freeTurn) for", "if (u.form === 'romb') for"), 'M7-GIRO-LIBRE'),
 ('atravesar: se cruza a los rivales', sub(MV, "export function isBlocked", "export function isBlocked0"), 'M9|M11|Error'),
 ('fase: la unidad no activada mueve', sub(TU, "function unitOptions0(D, s, uid) {", "function unitOptions0(D, s, uid) { if (U(s, uid) && !U(s, uid).act) U(s, uid).act = true;"), 'M12-FASES'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle21.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
