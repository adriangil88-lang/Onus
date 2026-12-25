# Prueba de mutación del oráculo 32 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut32_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('zona: margen 0.4 antiguo', sub(TU, "y - ay < z.y0 - (sd === 0 ? ex : 0) - 1e-6", "y < z.y0 - (sd === 0 ? ex : 0) + 0.4"), 'DP-ZONA'),
 ('zona: borde inferior sin comprobar', sub(TU, "|| y + ay > z.y1 + (sd === 1 ? ex : 0) + 1e-6", ""), 'DP-ZONA'),
 ('zona: x sin comprobar', sub(TU, "|| x - ax < z.x0 - 1e-6 || x + ax > z.x1 + 1e-6", ""), 'DP-ZONA'),
 ('zona: solape permitido', sub(TU, "if (o === u || !o.placed || o.st === 'dead') continue; if (G.unitsOverlap(t, o, 0.04)) return false; }\n  return true;\n}\nfunction deployValid2", "if (o === u || !o.placed || o.st === 'dead') continue; }\n  return true;\n}\nfunction deployValid2"), 'DP-ZONA'),
 ('orden: no alterna', sub(TU, "const ord = deployOrder(s); const i = ord.indexOf(from); for (let k = 1; k <= ord.length; k++)", "const ord = deployOrder(s); const i = ord.indexOf(from); for (let k = 0; k <= ord.length; k++)"), 'DP-ORDEN'),
 ('orden: empieza el que menos tiene', sub(TU, "const mx = Math.max(...s.deployLeft.map(l => l.length)); const cand", "const mx = Math.min(...s.deployLeft.map(l => l.length)); const cand"), 'DP-ORDEN'),
 ('general: primero el otro', sub(TU, "s.genTurn = s.lastPlacer;", "s.genTurn = 1 - s.lastPlacer;"), 'DP-GENERAL'),
 ('ejercito: copias sin limite', sub(CO, "Math.min(u.copies, Math.max(2, Math.ceil(u.copies / 2)))", "Math.max(2, Math.ceil(u.copies / 2))"), 'DP-EJERCITO'),
 ('mano: sin liderazgo', sub(TU, "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus); s.players[o].hand = [];", "const n = 4; s.players[o].hand = [];"), 'DP-MANO'),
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
    out = subprocess.run(['node', 'audit/run_oracle32.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
