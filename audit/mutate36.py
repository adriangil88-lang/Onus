# Prueba de mutación del oráculo 36 (elefantes).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut36_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
CB = 'js/combat.js'
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('arrollo: secciones por anchura (no alineadas)', sub(CB, "const secs = Math.max(1, [0, 1, 2, 3].filter(k => Math.min(hi, -G.UNIT_W / 2 + 0.5 * (k + 1)) - Math.max(lo, -G.UNIT_W / 2 + 0.5 * k) > 1e-6).length); crossed.set", "const secs = Math.max(1, Math.min(4, Math.ceil((hi - lo) / 0.5 - 1e-9))); crossed.set"), 'EL-SECCIONES'),
 ('arrollo: un dado menos', sub(CB, "const secs = Math.max(1, [0, 1, 2, 3].filter(", "const secs = Math.max(1, -1 + [0, 1, 2, 3].filter("), 'EL-SECCIONES'),
 ('parada en rejilla de 0,25', sub(CB, "for (let d = maxD; d >= -1e-9; d -= 0.05)", "for (let d = maxD; d >= -1e-9; d -= 0.25)"), 'EL-PARADA'),
 ('sin afinar el punto previo al contacto', sub(CB, "if (bestD < maxD - 1e-9) { let lo = bestD,", "if (false) { let lo = bestD,"), 'EL-PARADA'),
 ('sin unidades atravesadas huye en generico', sub(CB, "  // (sin unidades atravesadas: el elefante avanza en línea recta hasta el punto previo al contacto, sin arrollar)", "  if (!crossed.size) return false;"), 'EL-'),
 ('no queda rota', sub(CB, "if (o.st === 'ok') { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser arrollada`", "if (false) { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser arrollada`"), 'EL-ROTA'),
 ('arrolla solo a enemigas', sub(CB, "const o = U(s, id); if (!o || o.st === 'dead' || u.st === 'dead') continue;", "const o = U(s, id); if (!o || o.st === 'dead' || u.st === 'dead' || o.owner === u.owner) continue;"), 'EL-ARROLLADAS'),
 ('arrolla sin tener en cuenta formacion: los cuadros se libran', sub(CB, "const o = U(s, id); if (!o || o.st === 'dead' || u.st === 'dead') continue;", "const o = U(s, id); if (!o || o.st === 'dead' || u.st === 'dead' || o.form === 'cuadro') continue;"), 'EL-'),
 ('stand: dados max(2)', sub(CB, "return Math.max(1, n); })();", "return Math.max(2, n); })();"), 'EL-STAND'),
 ('stand: se detiene en rejilla', sub(CB, "{ /* se detiene en el punto exacto previo al contacto (no en la rejilla) */ let lo = dStop,", "if (false) { let lo = dStop,"), 'EL-STAND'),
 ('stand: tambien tiradores', sub(CB, "if (o.st !== 'ok' || co.shooter || co.art || M.inLink(s, o)) return false;", "if (o.st !== 'ok' || co.art || M.inLink(s, o)) return false;"), 'EL-STAND'),
 ('matar con cualquier tirada', sub(CB, "const ele = !!(c.ele && r.r === r.m && r.r !== 1);", "const ele = !!(c.ele && r.r <= r.m);"), 'EL-MATAR'),
 ('matar: no con elefantes', sub(CB, "const ele = !!(c.ele && r.r === r.m && r.r !== 1);", "const ele = !!(r.r === r.m && r.r !== 1);"), 'EL-MATAR'),
 ('borde: el elefante no muere', sub(CB, "kill(D, s, u, 'huye fuera del campo'); break; }", "break; }"), 'EL-BORDE'),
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
    out = subprocess.run(['node', 'audit/run_oracle36.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
