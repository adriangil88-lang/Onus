# Prueba de mutación del oráculo 16 (eventos de elección y combinados).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut16_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'
MUT = [
 ('esperad: no suma la herida', sub(K, "info.esperad.u.wounds += 1; if (info.esperad.u.wounds >= C(D, info.esperad.u).life)", "if (info.esperad.u.wounds >= C(D, info.esperad.u).life)"), 'V1-ESPERAD'),
 ('esperad: suma 2 heridas', sub(K, "info.esperad.u.wounds += 1; if (info.esperad.u.wounds", "info.esperad.u.wounds += 2; if (info.esperad.u.wounds"), 'V1-ESPERAD'),
 ('esperad: el combate sigue', sub(K, "log(s, 'Esperad: el defensor evita el combate sumando una herida', {}); l.fresh = false; return endFight(D, s, f, l); }", "log(s, 'Esperad', {}); }"), 'V1-ESPERAD'),
 ('esperad: sin ventana', sub(K, "an = ask(s, e.owner, 'esperad',", "an = undefined; void ('esperad',"), 'V1-ESPERAD'),
 ('testudo: no activa el muro', sub(K, "me.u.form = 'muro'; me.halve = true;", "me.halve = true;"), 'V2-TESTUDO'),
 ('testudo: no reduce el daño', sub(K, "me.u.form = 'muro'; me.halve = true;", "me.u.form = 'muro';"), 'V2-TESTUDO'),
 ('testudo: redondea hacia arriba', sub(K, "if (o.halve) w = Math.floor(w / 2);", "if (o.halve) w = Math.ceil(w / 2);"), 'V2-TESTUDO'),
 ('testudo: también el atacante', sub(K, "case 'testudo': if (me.role === 'def' && ", "case 'testudo': if ("), 'V2-TESTUDO'),
 ('suerte: dados normales', sub(K, "if (extra.suerte) {", "if (false) {"), 'V3-SUERTE'),
 ('suerte: se eligen los peores', sub(K, ".sort((a, b) => ((b === 6) - (a === 6)) || ((b > 1) - (a > 1)) || (b - a)).slice(0, n)", ".sort((a, b) => ((a === 6) - (b === 6)) || ((a > 1) - (b > 1)) || (a - b)).slice(0, n)"), 'V3-SUERTE'),
 ('suerte: no se descartan dados', sub(K, ".slice(0, n); }\n  if (prof)", "; }\n  if (prof)"), 'V3-SUERTE'),
 ('repetir: se usa la primera tirada', sub(K, "rolls = successRolls(s, n, 0, 0, prof); hits = rolls.filter(r => ok(r, A, Dd)).length; detail.hitRolls = rolls; detail.hits = hits; } }\n  if (!rrUsed && gFree", "} }\n  if (!rrUsed && gFree"), 'V4-REPETIR'),
 ('repetir: dos repeticiones', sub(K, "if ((sd.rrWound || viaFullW) && hits && rrUsed !== true)", "if ((sd.rrWound || viaFullW) && hits)"), 'V4-REPETIR'),
 ('profundidad: lo gana también el defensor', sub(K, "(f.evs || []).some(e => e.id === 'ataque-en-profundidad' && e.by === aU.owner) || f.rand === 'ataque-en-profundidad'))) { aU.pursuit", "true || f.rand === 'ataque-en-profundidad'))) { aU.pursuit"), 'V5-PROFUNDIDAD'),
 ('profundidad: no hay persecución', sub(K, "aU.pursuit = 0.5; aU.pursuitMove", "aU.pursuit = 0; aU.pursuitMove"), 'V5-PROFUNDIDAD'),
 ('apoyo: sin disparos de apoyo', sub(K, "case 'apoyo-proyectiles': if (type === 'melee') info.supp.push(me); break;", "case 'apoyo-proyectiles': break;"), 'V6-APOYO'),
 ('viento: sin desvío', sub(K, "case 'cambia-el-viento': if (type === 'shoot' && e.side === 'def') info.divert = true; break;", "case 'cambia-el-viento': break;"), 'V7-VIENTO'),
 ('viento: candidatos a 3 UD', sub(K, "G.distUnitToUnit(o, d) <= 1.0 + 1e-9", "G.distUnitToUnit(o, d) <= 9.0"), 'V7-VIENTO'),
 ('viento: el objetivo original también recibe', sub(K, "target = (an != null && U(s, an)) || cands[softIdx(s, wsc, 0.6)]; tgeo = shootGeometry(D, s, a, target);", "target = d; tgeo = geo;"), 'V7-VIENTO'),
 ('sin sorpresas: no anula', sub(K, "if (list.some(e => e.id === 'sin-sorpresas')) return [];", ""), 'V8-SINSORPRESAS'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle16.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
