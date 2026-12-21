# Prueba de mutación del oráculo: rompe una regla a propósito en una copia del motor y comprueba que el oráculo salta.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut_onus'
MUT = [  # (nombre, fichero, buscar, reemplazar, ID esperado)
 ('moral: igual no pasa', 'js/core.js', "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r === 1 || r < m;", 'MORAL-RESULTADO|MORAL-VALOR'),
 ('moral: 1 no es éxito automático', 'js/core.js', "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r <= m;", 'MORAL-RESULTADO'),
 ('crítico: el 6 no impacta siempre', 'js/combat.js', "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => (r !== 1 && r + bonus > target);", 'DISP-IMPACTOS|DISP-HERIDAS|CC-IMPACTOS|CC-HERIDAS'),
 ('pifia: el 1 puede impactar', 'js/combat.js', "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => r === 6 || (r + bonus > target);", 'DISP-IMPACTOS|DISP-HERIDAS|CC-IMPACTOS|CC-HERIDAS'),
 ('heridas: -1 cada 2 en vez de 3', 'js/core.js', "const pen = Math.floor(u.wounds / 3) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);", "const pen = Math.floor(u.wounds / 2) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);", 'CC-IMPACTOS|CC-HERIDAS|DISP-IMPACTOS|DISP-HERIDAS'),
 ('corto alcance: umbral de 1/3', 'js/combat.js', "const dice = (shortR ? 4 : 2) + A.extraDice;", "const dice = (shortR ? 3 : 2) + A.extraDice;", 'DISP-DADOS'),
 ('robo: 2 cartas con orden jugada', 'js/turn.js', "if (p.ordersPlayed > 0) draw(1);", "if (p.ordersPlayed > 0) draw(2);", 'FIN-ROBO|FIN-ROBO-MAZO|FIN-TOPE'),
 ('robo sin orden: 2 en vez de 3', 'js/turn.js', "  else draw(3);", "  else draw(2);", 'FIN-ROBO|FIN-ROBO-MAZO'),
 ('Tanteo activa 3', 'js/turn.js', "case 'tanteo': return 2;", "case 'tanteo': return 3;", 'ORD-LIMITE'),
 ('flanco sin penalización', 'js/core.js', "if (t.left > 0) p += 1; if (t.right > 0) p += 1; if (t.back > 0) p += 2; return p;", "if (t.back > 0) p += 2; return p;", 'CC-IMPACTOS|CC-HERIDAS|MORAL-VALOR'),
 ('Movilización con General herido = 3 (fallo real corregido)', 'js/turn.js', "case 'movilizacion': { const gu = genUnit(s, o, D); return !gu || gu.st === 'flee' ? 3 : ld; }", "case 'movilizacion': return genDown(s, o) ? 3 : ld;", 'SONDA'),
 ('otros enemigos: uno por atacante (fallo real corregido)', 'js/combat.js', "const alliesOnB = Math.min(1,", "const alliesOnB = Math.min(9,", 'CC-IMPACTOS|CC-HERIDAS|MORAL-VALOR'),
 ('mano inicial -1 (fallo real corregido)', 'js/turn.js', "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus);", "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus - 1);", 'INI-MANO'),
 ('muerte sin heridas suficientes', 'js/combat.js', "if (u.wounds >= C(D, u).life", "if (u.wounds >= C(D, u).life + 1", 'VIDA|CC-ELIM|DISP-ELIM'),
]
only = sys.argv[1:] 
res = []
for name, f, a, b, ids in MUT:
    if only and not any(o in name for o in only): continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    os.makedirs(TMP)
    for d in ('js', 'data', 'audit'): shutil.copytree(f'{SRC}/{d}', f'{TMP}/{d}', ignore=shutil.ignore_patterns('*.csv'))
    src = open(f'{TMP}/{f}').read()
    if a not in src: res.append((name, 'NO SE PUDO APLICAR (texto no encontrado)')); continue
    open(f'{TMP}/{f}', 'w').write(src.replace(a, b, 1))
    out = subprocess.run(['node', 'audit/run_oracle.mjs', os.environ.get('MUTN', '10'), os.environ.get('MUTS', '5000')], cwd=TMP, env={**os.environ, 'PLAIN': '1', 'NOEV': '1', 'SKIPORD': '35'}, capture_output=True, text=True, timeout=280).stdout
    m = re.search(r'VIOLACIONES: (.*)', out, re.S); v = m.group(1) if m else ''
    hit = [i for i in ids.split('|') if f'"{i}"' in v]
    pr = subprocess.run(['node', 'audit/oracle_probe.mjs'], cwd=TMP, capture_output=True, text=True, timeout=120)
    if pr.returncode != 0: hit.append('SONDA')
    res.append((name, 'DETECTADO ' + ','.join(hit) if hit else 'NO DETECTADO — el oráculo no cubre esta regla'))
    print(res[-1], flush=True)
