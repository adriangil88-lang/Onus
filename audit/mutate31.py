# Prueba de mutación del oráculo 31 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut31_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; CB = 'js/combat.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('liderazgo: sin -1 sin general', sub(CO, "if (genDown(s, o)) l -= 1;", ""), 'GN-LIDERAZGO'),
 ('liderazgo: sin minimo 1', sub(CO, "return Math.max(1, l); }\nexport function log", "return l; }\nexport function log"), 'GN-LIDERAZGO'),  # EQUIVALENTE (FUERA31)
 ('moral: sin -1 sin general', sub(CO, "  if (genDown(s, u.owner)) m -= 1;\n", ""), 'GN-MORAL'),
 ('moral: radio acumulable', sub(CO, "if (g === u || G.distUnitToUnit(g, u) <= card.radius) return true; }\n  return false;", "if (g === u || G.distUnitToUnit(g, u) <= card.radius) cnt++; }\n  return cnt > 0;"), 'GN-MORAL'),
 ('radio: +0.5', sub(CO, "G.distUnitToUnit(g, u) <= card.radius) return true;", "G.distUnitToUnit(g, u) <= card.radius + 0.5) return true;"), 'GN-RADIO'),
 ('radio: -0.5', sub(CO, "G.distUnitToUnit(g, u) <= card.radius) return true;", "G.distUnitToUnit(g, u) <= card.radius - 0.5) return true;"), 'GN-RADIO'),
 ('general en huida opera', sub(CO, "u.st !== 'dead' && u.st !== 'flee' && (u.gstat", "u.st !== 'dead' && (u.gstat"), 'GN-'),
 ('general herido opera', sub(CO, " && (u.gstat || 'ok') === 'ok';\n", ";\n"), 'GN-'),
 ('jefe: el de menor liderazgo', sub(CO, "const top = L.slice().sort((a, b) => key(b) - key(a));", "const top = L.slice().sort((a, b) => key(a) - key(b));"), 'GN-CHIEF'),
 ('puntos: solo primer general', sub(CO, "[g, ...g2].reduce((a, x) => a + x.pct, 0)", "g.pct"), 'GN-PUNTOS'),
 ('fin: huida no cuenta', sub(CB, "(L.length > 1 && x.st === 'flee')", "false"), 'GN-FIN'),
 ('fin: un solo general en huida termina', sub(CB, "(L.length > 1 && x.st === 'flee')", "x.st === 'flee'"), 'GN-FIN'),
 ('fin: con un general muerto termina', sub(CB, "L.every(x => x.st === 'dead' ||", "L.some(x => x.st === 'dead' ||"), 'GN-FIN'),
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
    out = subprocess.run(['node', 'audit/run_oracle31.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
