# Prueba de mutación del oráculo 28 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut28_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('lago: solo 9 puntos (fallo original)', sub(TE, "    if (rectsOverlapExact(pose, q, f, r)) return true; }", "    }"), 'W1-'),
 ('lago: no bloquea montanas', sub(TE, "(type === 'lake' ? (q.t !== 'lake' && q.t !== 'mountain') : q.t !== type)", "q.t !== type"), 'W1-'),
 ('bosque: coste simple', sub(TE, "const n = Math.max(1, Math.ceil(L / 0.02)); let inside = 0;", "return 0; const n = 1; let inside = 0;"), 'W2-'),
 ('bosque: coste triple', sub(MV, "{ const fl = TR.moveFactor(s, start, pose, u.ign); if (fl > 1) cost = (cost - turns) * fl + turns; }", "cost += TR.difficultLen(s, start, pose, u.ign);"), 'W2-'),
 ('montaraces pagan bosque', sub(TE, "!(k === 'forest' && ign.forest)", "true"), 'W2-'),
 ('colina: subir sin limite', sub(TE, "if (!ign.hill && terrainAt(s, to) === 'hill' && terrainAt(s, from) !== 'hill') return 2;", ""), 'W3-'),
 ('colina: bajar cuesta doble', sub(TE, "terrainAt(s, to) === 'hill' && terrainAt(s, from) !== 'hill') return 2;", "(terrainAt(s, to) === 'hill' || terrainAt(s, from) === 'hill')) return 2;"), 'W3-'),
 ('cobertura bosque sin bonus', sub(CO, "if (inForest(s, u)) { Dd += 1; E += 1; }", ""), 'W4-'),
 ('cobertura bosque +2', sub(CO, "if (inForest(s, u)) { Dd += 1; E += 1; }", "if (inForest(s, u)) { Dd += 2; E += 2; }"), 'W4-'),
 ('cobertura: basta tocar', sub(TE, "export const inForest = (s, u) => terrainAt(s, u) === 'forest';", "export const inForest = (s, u) => touches(s, u, 'forest');"), 'W4-'),
 ('altura: sin bonus', sub(CO, "if (ctx.vs && onHill(s, u) && !onHill(s, ctx.vs) && !hasAb(D, s, ctx.vs, 'montaneses')) { A += 1; H += 1; }", ""), 'W5-'),
 ('altura: contra montañeses', sub(CO, "!onHill(s, ctx.vs) && !hasAb(D, s, ctx.vs, 'montaneses')) { A += 1; H += 1; }", "!onHill(s, ctx.vs)) { A += 1; H += 1; }"), 'W5-'),
 ('altura: tambien ambos arriba', sub(CO, "if (ctx.vs && onHill(s, u) && !onHill(s, ctx.vs) &&", "if (ctx.vs && onHill(s, u) &&"), 'W5-'),
 ('bosque ldv: profundidad 2', sub(K, "if (fdepth > 1.0 && parab && !TR.inForest(s, a)) obstructed = true;", "if (fdepth > 2.0 && parab && !TR.inForest(s, a)) obstructed = true;"), 'W6-'),
 ('bosque ldv: sin parabolico', sub(K, "if (g.fdepth > 1.0 && !g.parab) return false;", ""), 'W6-'),
 ('montana no bloquea', sub(K, "if (TR.mountainBlocks(s, from, q)) { obstructed = true; mount = true; }", ""), 'W6-'),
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
    out = subprocess.run(['node', 'audit/run_oracle28.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
