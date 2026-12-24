# Prueba de mutación del oráculo 27 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut27_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('muro sin habilidad', sub(CO, "if (f === 'muro') return ab('muro') ||", "if (f === 'muro') return true ||"), 'G1-'),
 ('falange sin habilidad', sub(CO, "if (f === 'falange') return ab('falange') ||", "if (f === 'falange') return true ||"), 'G1-'),
 ('romboidales: nunca', sub(CO, "if (f === 'romb') return ab('romboidales') ||", "if (f === 'romb') return false && ab('romboidales') ||"), 'G1-'),
 ('bravura sin habilidad', sub(CO, "if (f === 'bravura') return ab('bravura');", "if (f === 'bravura') return true;"), 'G1-'),
 ('tras mover normal cualquiera', sub(TU, "(!modeNow || modeNow === 'reduced' || exemptReduced(D, s, u) || f === 'punta' || f === 'romb') && u.st !== 'flee')", "true && u.st !== 'flee')"), 'G2-'),
 ('misma formacion otra vez', sub(TU, "canForm(D, s, u, f) && u.form !== f &&", "canForm(D, s, u, f) &&"), 'G2-'),
 ('trabada puede formar', sub(TU, "if (M.inLink(s, u)) return engagedOptions(D, s, u);", "if (M.inLink(s, u) && false) return engagedOptions(D, s, u);"), 'G2-|G3-|Error'),
 ('adoptar no reduce', sub(TU, "if (!exempt) setMode('reduced'); else if (!u.mode) setMode('normal');\n    u.form = o.form;", "if (!u.mode) setMode('normal');\n    u.form = o.form;"), 'G3-'),
 ('punta reduce el movimiento', sub(TU, "const exempt = exemptReduced(D, s, u) || o.form === 'punta' || o.form === 'romb' || !o.form;", "const exempt = exemptReduced(D, s, u) || !o.form;"), 'G3-'),
 ('adoptar permite disparar', sub(TU, "if (o.form && !exempt) u.noShoot = true; else if (o.form && !hasAb(D, s, u, 'maniobrables')", "if (false) u.noShoot = true; else if (false && !hasAb(D, s, u, 'maniobrables')"), 'G3-'),
 ('cuadro puede mover', sub(TU, "if (o.form === 'cuadro') { u.mvLeft = 0; u.noMove = true; }", ""), 'G3-'),
 ('ampliar en formacion', sub(TU, "if (!u.form && (!modeNow || modeNow === 'reduced' || exemptReduced(D, s, u))) {", "if ((!modeNow || modeNow === 'reduced' || exemptReduced(D, s, u))) {"), 'G4-'),
 ('ampliar sin reducir', sub(TU, "if (!exemptReduced(D, s, u)) setMode('reduced'); else if (!u.mode) setMode('normal');\n    if (!hasAb(D, s, u, 'maniobrables')) u.noCharge", "if (!u.mode) setMode('normal');\n    if (!hasAb(D, s, u, 'maniobrables')) u.noCharge"), 'G4-'),
 ('ampliar permite cargar', sub(TU, "if (!hasAb(D, s, u, 'maniobrables')) u.noCharge = true;", ""), 'G4-'),
 ('ampliada sin moral', sub(CO, "m -= u.ext.l + u.ext.r;", ""), 'G4-'),
 ('bravura +2', sub(CO, "if (u.brav && !ctx.shooting) { A += 1; H += 1; }", "if (u.brav && !ctx.shooting) { A += 2; H += 2; }"), 'G5-'),
 ('bravura consume movimiento', sub(TU, "if (o.kind === 'brav') { u.brav = o.on; return s; }", "if (o.kind === 'brav') { u.brav = o.on; if (!u.mode) u.mode = 'reduced'; return s; }"), 'G5-'),
 ('punta se conserva', sub(K, "if (u.st !== 'dead' && (u.form === 'punta' || u.form === 'romb')) { u.form = null; }", ""), 'G6-'),
 ('punta sin carga da bonus', sub(CO, "if ((u.form === 'punta' || u.form === 'romb') && ctx.charging && ctx.firstFight)", "if ((u.form === 'punta' || u.form === 'romb'))"), 'G6-'),
 ('muro sin bonus', sub(CO, "if (u.form === 'muro') { Dd += 1; E += 1; }", ""), 'G7-'),
 ('falange sin bonus', sub(CO, "if (u.form === 'falange' && ctx.contact) { A += 1; H += 1; }", ""), 'G7-'),
 ('cuadro: +1 contra montadas', sub(CO, "Dd += 2; E += 2; } if (ctx.shooting)", "Dd += 1; E += 1; } if (ctx.shooting)"), 'G7-'),
 ('cuadro: penaliza flancos', sub(CO, "else if (u.form === 'cuadro') sp = 0; m -= sp;", "m -= sp;"), 'G7-'),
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
    out = subprocess.run(['node', 'audit/run_oracle27.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
