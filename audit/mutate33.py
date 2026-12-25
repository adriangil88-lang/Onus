# Prueba de mutación del oráculo 33 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut33_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
CB = 'js/combat.js'
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('dromedarios: sin check obligatorio', sub(CB, "if (terrorOf(D, s, aU, dU) && !chk.includes(dU)) chk.push(dU); if (terrorOf(D, s, dU, aU) && !chk.includes(aU)) chk.push(aU);", ""), 'OP-DROMEDARIOS'),
 ('dromedarios: sin -1 moral', sub(CB, "if (terrorOf(D, s, u === aU ? dU : aU, u)) mod -= 1;", ""), 'OP-DROMEDARIOS'),
 ('dromedarios: afecta a elefantes', sub(CB, "isMounted(D, y) && !C(D, y).ele && !isCamel(D, y)", "(isMounted(D, y) || C(D, y).ele) && !isCamel(D, y)"), 'OP-DROMEDARIOS'),
 ('dromedarios: afecta a camellos', sub(CB, "isMounted(D, y) && !C(D, y).ele && !isCamel(D, y)", "isMounted(D, y) && !C(D, y).ele"), 'OP-DROMEDARIOS'),
 ('dromedarios: infanteria', sub(CB, "isCamel(D, x) && isMounted(D, y) && !C(D, y).ele", "isCamel(D, x) && !C(D, y).ele"), 'OP-DROMEDARIOS'),
 ('reforzadas: sin vidas', sub(CO, "if (cfg.opts?.reforzadas) s.units.forEach(u => { u.reinf = true; });", ""), 'OP-REFORZ'),
 ('vis: sin limite 6', sub(CB, "if (s.cfg.opts?.vis && g.dist > 6) return false;", ""), 'OP-VIS'),
 ('vis: limite 4', sub(CB, "s.cfg.opts?.vis && g.dist > 6", "s.cfg.opts?.vis && g.dist > 4"), 'OP-VIS'),
 ('vis: sin penalizacion', sub(CB, "(s.cfg.opts?.vis && tgeo.dist > 2 ? 1 : 0)", "0"), 'OP-VIS'),
 ('vis: penalizacion desde 4', sub(CB, "s.cfg.opts?.vis && tgeo.dist > 2 ? 1 : 0", "s.cfg.opts?.vis && tgeo.dist > 4 ? 1 : 0"), 'OP-VIS'),
 ('eventos: se roba igualmente', sub(CB, "const noRand = !!s.cfg.opts?.noRandom;", "const noRand = false;"), 'OP-SINEVENTOS'),
 ('siempre activo: no activa', sub(TU, "if (s.cfg.opts?.alwaysActive) for (const gx of s.units.filter(x => x.owner === o && x.gen && x.st !== 'dead')) activateUnit(D, s, gx, true);", ""), 'OP-SIEMPRE'),
 ('siempre activo: sin extra', sub(TU, "p.freeExtra = (p.freeExtra || 0) + 1;", "p.freeExtra = (p.freeExtra || 0);"), 'OP-SIEMPRE'),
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
    out = subprocess.run(['node', 'audit/run_oracle33.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
