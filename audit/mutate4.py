# Prueba de mutación del oráculo 4 (robustez): rompe el motor en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut4_onus'
MUT = [
 ('error que deja el estado a medias', 'js/turn.js', "if (!o) throw new Error('opción no disponible ' + optId);", "if (!o) { if (u) u.mvLeft = (u.mvLeft || 0) + 0.5; throw new Error('opción no disponible ' + optId); }", 'G1-NO-ATOMICA'),
 ('acepta una opción inexistente en silencio', 'js/turn.js', "if (!o) throw new Error('opción no disponible ' + optId);", "if (!o) return s;", 'G1-ILEGAL-ACEPTADA'),
 ('resultado depende del orden del array de unidades', 'js/turn.js', "  const mv = movePoints(D, s, u);\n  const from = G.poseOf(u);\n  const markMove", "  const mv = movePoints(D, s, u); s.units[0].lastActed = s.turn;\n  const from = G.poseOf(u);\n  const markMove", 'G3-ORDEN'),
 ('la unidad no queda en la pose ofrecida', 'js/turn.js', "    u.x = o.pose.x; u.y = o.pose.y; u.a = o.pose.a; u.mvLeft = Math.max(0,", "    u.x = o.pose.x + 0.05; u.y = o.pose.y; u.a = o.pose.a; u.mvLeft = Math.max(0,", 'G2-POSE'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, f, a, b, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    p = os.path.join(TMP, f); t = open(p).read()
    if a not in t: print(name, '-> NO APLICA'); res.append((name, 'NO APLICA')); continue
    open(p, 'w').write(t.replace(a, b, 1))
    env = dict(os.environ, WORLD='1', PLAIN='1', NOEV='1', TURNS='12')
    out = subprocess.run(['node', 'audit/run_oracle4.mjs', '1', '100'], cwd=TMP, env=env, capture_output=True, text=True, timeout=1500).stdout
    sec = out[out.find('VIOLACIONES'):]
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
