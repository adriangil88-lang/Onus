# Prueba de mutación del oráculo 3 (invariantes / monotonía / metamórficas): rompe el motor en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut3_onus'
MUT = [  # (nombre, fichero, buscar, reemplazar, ID esperado)
 ('carta duplicada al jugar una orden', 'js/turn.js', "s.deckDiscard.push(cardIdx); p.ordersPlayed++;", "s.deckDiscard.push(cardIdx); s.deckDiscard.push(cardIdx); p.ordersPlayed++;", 'A-CARTA'),
 ('heridas se reinician al recibir daño', 'js/combat.js', "  u.wounds += n;", "  u.wounds = n;", 'B-HERIDAS-BAJAN'),
 ('flanco derecho cuenta doble (asimetría izq/der)', 'js/core.js', "if (t.left > 0) p += 1; if (t.right > 0) p += 1;", "if (t.left > 0) p += 1; if (t.right > 0) p += 2;", 'D-ESPEJO|D-GIRO180'),
 ('opciones libres sin una dirección (asimetría izq/der)', 'js/moves.js', "for (let k = 0; k < 8; k++) { const th = k * 45 * DEG;", "for (let k = 0; k < 7; k++) { const th = k * 45 * DEG;", 'D-OPCION|D-ESPEJO|D-GIRO180'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, f, a, b, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    p = os.path.join(TMP, f); t = open(p).read()
    if a not in t: res.append((name, 'NO APLICA')); print(name, '-> NO APLICA'); continue
    open(p, 'w').write(t.replace(a, b, 1))
    env = dict(os.environ, WORLD='1', PLAIN='1', NOEV='1', TURNS='30')
    out = subprocess.run(['node', 'audit/run_oracle3.mjs', '1', '100'], cwd=TMP, env=env, capture_output=True, text=True, timeout=900).stdout
    sec = out[out.find('VIOLACIONES'):]
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
