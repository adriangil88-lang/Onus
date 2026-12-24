# Prueba de mutación del oráculo 24 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut24_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('dados: siempre 1', sub(K, "const n = Math.max(l.na, l.nb, 1);", "const n = 1;"), 'K1-DADOS'),
 ('dados: solo las del atacante', sub(K, "const n = Math.max(l.na, l.nb, 1);", "const n = Math.max(l.na, 1);"), 'K1-DADOS'),
 ('dados: una de mas', sub(K, "const n = Math.max(l.na, l.nb, 1);", "const n = Math.max(l.na, l.nb, 1) + 1;"), 'K1-DADOS'),
 ('flanco: sin penalizacion', sub(K, "const penB = sidePenOf(D, s, dU, M.touchedOn(l, dU.id)) + alliesOnB;", "const penB = alliesOnB;"), 'K3-|K5-'),
 ('otros enemigos: se pierde', sub(K, "const penB = sidePenOf(D, s, dU, M.touchedOn(l, dU.id)) + alliesOnB;", "const penB = sidePenOf(D, s, dU, M.touchedOn(l, dU.id));"), 'K3-|K5-'),
 ('otros enemigos: cuenta doble', sub(K, "const alliesOnB = Math.min(1,", "const alliesOnB = 2 * Math.min(1,"), 'K3-|K5-'),
 ('retaguardia: solo -1', sub(CO, "if (t.back > 0) p += 2;", "if (t.back > 0) p += 1;"), 'K3-|K5-'),
 ('flanco izquierdo ignorado', sub(CO, "if (t.left > 0) p += 1;", ""), 'K3-|K5-'),
 ('prioridad: falange sin carga', sub(K, "u.form === 'falange' && fresh &&", "u.form === 'falange' &&"), 'K6-'),
 ('prioridad: falange nunca', sub(K, "u.form === 'falange' && fresh &&", "false && u.form === 'falange' && fresh &&"), 'K6-'),
 ('prioridad: embestir sin cargar', sub(K, "hasAb(D, s, u, 'embestir') && !u.crossed && charging(u)", "hasAb(D, s, u, 'embestir') && !u.crossed"), 'K6-'),
 ('el que carga no es quien inicia', sub(K, "const charging = (u) => fresh && l.init === u.id;", "const charging = (u) => fresh && l.init !== u.id;"), 'K6-|K3-'),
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
    out = subprocess.run(['node', 'audit/run_oracle24.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
