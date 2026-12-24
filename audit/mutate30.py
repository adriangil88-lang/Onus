# Prueba de mutación del oráculo 30 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut30_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('villa: sin movimiento limitado', sub(TE, "if (villaCenter(s, from) || villaCenter(s, to)) return 2;", ""), 'V1-'),
 ('villa: limitado y dificil a la vez', sub(TE, "const ign = (villaCenter(s, a) || villaCenter(s, b)) ? { ...(ign0 || {}), noVilla: true } : ign0;", "const ign = ign0;"), 'V1-'),
 ('villa: atravesar sin coste dificil', sub(TE, "export const DIFFICULT = ['forest', 'ford', 'villa', 'abrojos'];", "export const DIFFICULT = ['forest', 'ford', 'abrojos'];"), 'V1-'),
 ('villa: solo entrar limitado', sub(TE, "if (villaCenter(s, from) || villaCenter(s, to)) return 2;", "if (villaCenter(s, to)) return 2;"), 'V1-'),
 ('villa: sin bonus melee', sub(CO, "const b = ctx.shooting ? 2 : 1;", "const b = ctx.shooting ? 2 : 0;"), 'V2-'),
 ('villa: proyectiles +1', sub(CO, "const b = ctx.shooting ? 2 : 1;", "const b = 1;"), 'V2-'),
 ('villa: atacante conserva bonus', sub(CO, "if (inVilla(s, u) && !(ctx.atk && ctx.vs && inVilla(s, ctx.vs)))", "if (inVilla(s, u))"), 'V2-'),
 ('villa: dos unidades en la mitad', sub(MV, "if (hv) for (const o of others(s, u))", "if (false) for (const o of others(s, u))"), 'V3-'),
 ('villa: terminar solapada', sub(MV, "if (G.unitsOverlap(t, o, 0.04)) { if (overlapOK(s, u, o, t)) continue; return false; }", "if (false) {}"), 'V4-'),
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
    out = subprocess.run(['node', 'audit/run_oracle30.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
