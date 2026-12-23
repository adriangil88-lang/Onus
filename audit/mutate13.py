# Prueba de mutación del oráculo 13 (asalto y defensa de fortalezas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut13_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
F = 'js/fort.js'; K = 'js/combat.js'
MUT = [
 ('derrumbe: el muro no daña al defensor', sub(F, "K.wound(D, s, occ, n, 'muro derrumbado');", ''), 'F1-COLAPSO'),
 ('derrumbe: solo 1 daño en vez de uno por sección', sub(F, "K.wound(D, s, occ, n, 'muro derrumbado');", "K.wound(D, s, occ, 1, 'muro derrumbado');"), 'F1-COLAPSO'),
 ('derrumbe: sin chequeo de moral', sub(F, "if (occ.st !== 'dead') K.applyMoral(D, s, occ, {});", ''), 'F1-COLAPSO'),
 ('derrumbe: la torre no mata al ocupante', sub(F, "if (q.t === 'tower' || q.t === 'villa') { K.kill(D, s, occ, why); return; }", "if (q.t === 'villa') { K.kill(D, s, occ, why); return; }"), 'F1-COLAPSO'),
 ('huida: la unidad sigue en la muralla', sub(K, "if (u.garr) { u.garr = null;", "if (false) { u.garr = null;"), 'F4-HUIDA|F7'),
 ('huida: la artillería no se destruye', sub(K, "if (C(D, u).art) { kill(D, s, u, 'máquina de asedio, no puede huir'); return; }", ''), 'F4-HUIDA'),
 ('torres: no se puede entrar en las propias', sub(F, "(q.t === 'siege' || q.t === 'tower') && q.owner === teamOf(s, u.owner)", "q.t === 'siege' && q.owner === teamOf(s, u.owner)"), 'F2-ENTRAR'),
 ('torres: el enemigo puede entrar en las ajenas', sub(F, "(q.t === 'siege' || q.t === 'tower') && q.owner === teamOf(s, u.owner)", "(q.t === 'siege' || q.t === 'tower')"), 'F2-ENTRAR'),
 ('torres: se puede entrar en una ocupada', sub(F, "|| occupantOf(s, q.id)) continue; if (!(q.atal", ") continue; if (!(q.atal"), 'F2-ENTRAR'),
 ('torres: no se puede salir de las propias', sub(F, "|| (q.t === 'tower' && q.owner === teamOf(s, u.owner))) || !q.alive", ") || !q.alive"), 'F3-SALIR'),
 ('torres: se sale por el exterior', sub(F, "if (q.t === 'tower' && !q.atal && !insideFort(s, pose)) continue;", ''), 'F3-SALIR'),
 ('escalada: la torre tiene 1 altura', sub(F, "(q.t === 'tower' || q.t === 'siege' ? 2 : 1)", "(q.t === 'siege' ? 2 : 1)"), 'F6-ESCALADA'),
 ('escalada: la muralla tiene 2 alturas', sub(F, "(q.t === 'tower' || q.t === 'siege' ? 2 : 1)", "(q.t === 'tower' || q.t === 'siege' || q.t === 'wall' ? 2 : 1)"), 'F6-ESCALADA'),
 ('vencer: el escalador no ocupa el sitio', sub(F, "if (!occ || occ.st === 'flee') { if (occ) occ.garr = null; breakLinks(s, u); putOn(D, s, u, q);", "if (false) { if (occ) occ.garr = null; breakLinks(s, u); putOn(D, s, u, q);"), 'F5-VENCER'),
 ('piedras: no se lanzan', sub(F, "stones(D, s, u, q); if (u.st === 'dead') return;\n  log(s, `${C(D, u).name} comienza a escalar", "log(s, `${C(D, u).name} comienza a escalar"), 'F8-PIEDRAS'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle13.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
