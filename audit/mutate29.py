# Prueba de mutación del oráculo 29 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut29_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('cruce: solo pose inicial/final', sub(TE, "  if (crossesDefense(s, from, to, ['barricada', 'zanja'])) return 2;", ""), 'D1-'),
 ('cruce: coste simple', sub(TE, "touches(s, from, 'zanja') || touches(s, to, 'zanja')) return 2;\n  if (crossesDefense(s, from, to, ['barricada', 'zanja'])) return 2;", "touches(s, from, 'zanja') || touches(s, to, 'zanja')) return 1;\n  if (crossesDefense(s, from, to, ['barricada', 'zanja'])) return 1;"), 'D1-'),
 ('cruce: no marca crossed', sub(TU, "u.crossed = true; }", "}"), 'D1-'),
 ('cruce: crossed sin barrido', sub(TU, " || TRm.crossesDefense(s, pa, o.pose, ['barricada', 'zanja', 'ford'])", ""), 'D1-'),
 ('defensa: sin bonus', sub(CO, "{ Dd += 1; E += 1; } // zanja/barricada", "{ } // zanja/barricada"), 'D2-'),
 ('defensa: siempre aunque ataque directo', sub(CO, "ctx.frontOnly !== false && obstacleBetween", "obstacleBetween"), 'D2-'),
 ('abrojos: sin coste doble', sub(TE, "export const DIFFICULT = ['forest', 'ford', 'villa', 'abrojos'];", "export const DIFFICULT = ['forest', 'ford', 'villa'];"), 'D3-'),
 ('abrojos: sin tirada', sub(TU, "if (n && !C(D, u).art && u.abrojosT !== s.turn)", "if (false)"), 'D4-'),
 ('abrojos: cada vez', sub(TU, " && u.abrojosT !== s.turn) { u.abrojosT = s.turn;", ") { u.abrojosT = s.turn;"), 'D4-'),  # EQUIVALENTE documentado en FUERA29 (un solo movimiento voluntario por turno)
 ('artilleria: solo pose final', sub(MV, "      if (u.isArt && s.terrain && (TR.touches(s, p, 'barricada') || TR.touches(s, p, 'zanja') || TR.touches(s, p, 'abrojos'))) return false;", ""), 'D5-'),
 ('artilleria: termina en abrojos', sub(MV, "|| TR.touches(s, pose, 'abrojos'))) return false;", "))) return false;"), 'D5-'),
 ('retirar abrojos: sin consumir turno', sub(TU, "u.mode = 'reduced'; u.mvLeft = 0; u.noMove = true;", "u.mode = 'reduced'; u.mvLeft = 0;"), 'D6-'),
 ('retirar abrojos: tras mover', sub(TU, "if (!u.mode && !u.moved && !u.noMove && TRmod.abrojosNear(s, u))", "if (!u.noMove && TRmod.abrojosNear(s, u))"), 'D6-'),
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
    out = subprocess.run(['node', 'audit/run_oracle29.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
