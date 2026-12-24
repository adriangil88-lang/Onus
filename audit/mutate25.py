# Prueba de mutación del oráculo 25 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut25_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('ampliada: clave left/right (fallo original)', sub(TU, "t.ext[o.side === 'left' ? 'l' : 'r'] > 0", "t.ext[o.side] > 0"), 'C7-'),
 ('ampliada: sin herida', sub(TU, "K.wound(D, s, t, n, 'carga sobre sección');", ""), 'C7-'),
 ('ampliada: eliminar por el frente', sub(TU, "if ((o.side === 'left' || o.side === 'right') && t.ext && t.ext[o.side === 'left' ? 'l' : 'r'] > 0)", "if (t.ext && t.ext[o.side === 'right' ? 'r' : 'l'] > 0)"), 'C7-'),
 ('coste: giros gratis', sub(MV, "let cost = turns + G.dist(start, pose)", "let cost = G.dist(start, pose)"), 'C2-'),
 ('coste: presupuesto de mas', sub(MV, "if (cost > budget + 1e-9) continue;", "if (cost > budget + 1.5) continue;"), 'C2-'),
 ('solape: sin comprobar poseFree', sub(MV, "if (!poseFree(s, u, pose, [e.id])) continue;", ""), 'C3-'),
 ('contacto: separacion', sub(MV, "n.y * (G.UNIT_D / 2 + 0.005) + t.y * lat", "n.y * (G.UNIT_D / 2 + 0.2) + t.y * lat"), 'C4-'),
 ('contacto: sin alinear al lado', sub(MV, "const a = Math.atan2(-n.y, -n.x);\n  const latLine", "const a = Math.atan2(-n.y, -n.x) + 0.2;\n  const latLine"), 'C4-'),
 ('dados: no cuenta marcadores', sub(MV, "const dice = cp.contact + (v.wrap ? v.ws + v.we : 0);", "const dice = cp.contact;"), 'C5-'),
 ('dados: uno de mas', sub(MV, "const dice = cp.contact + (v.wrap ? v.ws + v.we : 0);", "const dice = cp.contact + (v.wrap ? v.ws + v.we : 0) + 1;"), 'C5-'),
 ('ejecucion: sin marca de carga', sub(TU, "u.mvLeft = 0; u.charged = true; u.noShoot = true;", "u.mvLeft = 0; u.noShoot = true;"), 'C6-'),
 ('ejecucion: el defensor inicia', sub(TU, "l.fresh = true; l.init = u.id;", "l.fresh = true; l.init = t.id;"), 'C6-'),
 ('prohibida: rota reducida carga', sub(TU, " && !(u.st === 'broken' && u.mode === 'reduced')) {\n    let left; let modeC;", ") {\n    let left; let modeC;"), 'C1-'),
 ('prohibida: disparo no impide', sub(TU, "if (!u.noCharge && !u.shot && u.mode !== 'forced'", "if (!u.noCharge && u.mode !== 'forced'"), 'C1-'),
 ('prohibida: marcha forzada carga', sub(TU, "if (!u.noCharge && !u.shot && u.mode !== 'forced'", "if (!u.noCharge && !u.shot"), 'C1-'),
 ('falange: no carga reducida', sub(TU, "const bigForm = u.form === 'muro' || u.form === 'falange';", "const bigForm = false;"), 'C1-|C8-|C2-'),
 ('alcance: movimiento corto', sub(TU, "left = bigForm ? mvx / 2 : mvx;", "left = bigForm ? mvx / 2 : mvx * 0.5;"), 'C8-'),
]
def both(*fs):
    def g(root):
        for f in fs: f(root)
    return g
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle25.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
