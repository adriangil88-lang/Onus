# Prueba de mutación del oráculo 7 (comportamiento carta por carta): rompe una carta en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut7_onus'
MUT = [
 ('Avance Caballería activa también a pie', 'js/turn.js', "case 'avance-caballeria': return mine.filter(u => isMounted(D, u) && u.st !== 'flee' || (isMounted(D, u) && u.st === 'flee'));", "case 'avance-caballeria': return mine;", 'E1-ORDEN'),
 ('Tanteo activa 3', 'js/turn.js', "case 'tanteo': return 2;", "case 'tanteo': return 3;", 'E1-ORDEN'),
 ('Movilización General redondea hacia arriba', 'js/turn.js', "Math.floor(n / 2)", "Math.ceil(n / 2)", 'E1-ORDEN'),
 ('Buen Augurio da +1 en vez de +2', 'js/core.js', "m += p.buen * 2", "m += p.buen * 1", 'E1-ORDEN'),
 ('Mal Augurio solo -1', 'js/core.js', "m -= op.mal * 2", "m -= op.mal * 1", 'E1-ORDEN'),
 ('Reforzar Unidad en combate cura 2', 'js/turn.js', "M.inLink(s, t) ? 1 : 2", "M.inLink(s, t) ? 2 : 2", 'E1-ORDEN'),
 ('Juntar Unidades elimina a la más cara', 'js/turn.js', "C(D, a).cost <= C(D, b).cost ? a : b", "C(D, a).cost >= C(D, b).cost ? a : b", 'E1-ORDEN'),
 ('Estampida alcanza 6 UD', 'js/turn.js', "<= 4 + 1e-9", "<= 6 + 1e-9", 'E1-ORDEN'),
 ('General Veterano acumulable', 'js/turn.js', "p.leadBonus = Math.max(p.leadBonus, 1)", "p.leadBonus = p.leadBonus + 1", 'E1-ORDEN'),
 ('Coordinar Oficiales no roba', 'js/turn.js', "if (p.coord) {", "if (false && p.coord) {", 'E1-ORDEN'),
 ('Médicos de Campaña cura 2', 'js/turn.js', "t.wounds -= 1; used(t);", "t.wounds -= 2; used(t);", 'E1-ORDEN'),
 ('Trampas da +1 de defensa', 'js/combat.js', "me.def[0] += 2; me.def[1] += 2; } break;\n      case 'general-herido'", "me.def[0] += 1; me.def[1] += 1; } break;\n      case 'general-herido'", 'E2-EVENTO'),
 ('Testudo no reduce el daño', 'js/combat.js', "me.u.form = 'muro'; me.halve = true;", "me.u.form = 'muro';", 'E2-EVENTO'),
 ('Sin Sorpresas no anula', 'js/combat.js', "if (list.some(e => e.id === 'sin-sorpresas')) return [];", "", 'E2-EVENTO'),
 ('Picas no hacen las bajas simultáneas', 'js/combat.js', "me.def[1] += 1; info.noPriority = true;", "me.def[1] += 1;", 'E2-EVENTO'),
 ('Bien Coordinados sin efecto', 'js/combat.js', "case 'bien-coordinados': me.prof = true; break;", "case 'bien-coordinados': break;", 'E2-EVENTO'),
 ('Repetir Tirada solo Impactar', 'js/combat.js', "me.rrHit = true; me.rrWound = true;", "me.rrHit = true;", 'E2-EVENTO'),
 ('Ataque Combinado suma doble', 'js/combat.js', "me.att[0] += a1; me.att[1] += h1;", "me.att[0] += 2 * a1; me.att[1] += 2 * h1;", 'E2-EVENTO'),
 ('Lanzad Jabalinas vale sin carga', 'js/combat.js', "if (type === 'melee' && f.link?.fresh) info.jav.push(me);", "if (type === 'melee') info.jav.push(me);", 'E2-EVENTO'),
 ('Montañeses con la ñ (el fallo real hallado)', 'js/moves.js', "hasAb(D, s, u, 'montaneses')", "hasAb(D, s, u, 'montañeses')", 'E4-HABILIDAD|E5-HABILIDAD'),
 ('Montañeses sufren la altura del rival', 'js/core.js', " && !hasAb(D, s, ctx.vs, 'montaneses')) { A += 1; H += 1; }", ") { A += 1; H += 1; }", 'E4-HABILIDAD'),
 ('Firmeza huye', 'js/combat.js', "if (hasAb(D, s, u, 'firmeza') && !opts.voluntary)", "if (false)", 'E4-HABILIDAD'),
 ('Atletas sin bono', 'js/moves.js', "if (hasAb(D, s, u, 'atletas')) budget += 1;", "", 'E4-HABILIDAD'),
 ('habilidad inexistente en el motor', 'js/combat.js', "hasAb(D, s, u, 'firmeza')", "hasAb(D, s, u, 'firmesa')", 'E5-HABILIDAD'),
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
    out = subprocess.run(['node', 'audit/run_oracle7.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
