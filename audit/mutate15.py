# Prueba de mutación del oráculo 15 (ríos, vados y puentes).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut15_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
F = 'js/fort.js'; TR = 'js/terrain.js'; MV = 'js/moves.js'; CO = 'js/core.js'
MUT = [
 ('puente dañado: sin chequeo de moral', sub(F, "if (x.st !== 'dead' && x.st !== 'flee') K.applyMoral(D, s, x, {}, {}); } }", "} }"), 'R6-PUENTE-DAÑO'),
 ('puente dañado: un solo dado', sub(F, "for (let i = 0; i < dmg; i++) { const r = d6(s); rolls.push(r); if (r === 6 || (r !== 1 && r + 3 > E)) w++; }\n    log(s, `Daño colateral a ${C(D, x).name}: ${w} heridas (puente", "for (let i = 0; i < 1; i++) { const r = d6(s); rolls.push(r); if (r === 6 || (r !== 1 && r + 3 > E)) w++; }\n    log(s, `Daño colateral a ${C(D, x).name}: ${w} heridas (puente"), 'R6-PUENTE-DAÑO'),
 ('puente dañado: no hiere', sub(F, "if (w) { K.wound(D, s, x, w, 'daño colateral');", "if (w) { "), 'R6-PUENTE-DAÑO'),
 ('puente dañado: defensa equivocada', sub(F, "const E = C(D, x).def[1] + (x.hero ? 1 : 0) + 3; let w = 0; const rolls = [];", "const E = C(D, x).def[0] + (x.hero ? 1 : 0) + 3; let w = 0; const rolls = [];"), 'R6-PUENTE-DAÑO'),
 ('puente destruido: la unidad no vuelve', sub(F, "x.x = back.x; x.y = back.y; x.a = back.a ?? x.a;", ""), 'R7-PUENTE-CAE'),
 ('puente destruido: conserva enlaces', sub(F, "s.links = s.links.filter(l => l.a !== x.id && l.b !== x.id); const back", "const back"), 'R7-PUENTE-CAE'),
 ('puente destruido: sigue en pie', sub(F, "q.alive = false; log(s, `¡El puente", "log(s, `¡El puente"), 'R7-PUENTE-CAE'),
 ('río: se cruza por cualquier sitio', sub(TR, "export function riverBlocked(s, pose, ign) {", "export function riverBlocked(s, pose, ign) { return false;"), 'R1-INFRANQUEABLE'),
 ('río: Anfibios no cruzan', sub(TR, "if (ign?.ford) return false; // Anfibios", "// Anfibios"), 'R1-INFRANQUEABLE'),
 ('puente: movimiento normal', sub(TR, "if (touches(s, from, 'bridge') || touches(s, to, 'bridge')) return 2;", ""), 'R2-PUENTE-COSTE'),
 ('vado: se puede girar', sub(MV, "if (da > 1e-3 && !u.ign?.ford && (TR.touches(s, here, 'ford') || TR.touches(s, pose, 'ford'))) return;", ""), 'R3-VADO'),
 ('vado: no es terreno difícil', sub(TR, "export const DIFFICULT = ['forest', 'ford', 'villa', 'abrojos'];", "export const DIFFICULT = ['forest', 'villa', 'abrojos'];"), 'R3-VADO'),
 ('vado: formaciones permitidas', sub(CO, "if (s.terrain?.length && tTouches(s, u, 'ford') && f !== 'bravura') return false;", ""), 'R3-VADO'),
 ('puente: sin límite de ancho', sub(MV, "cap(l.tb); cap(l.ta);", ""), 'R4-PUENTE-ANCHO'),
 ('puente de piedra con Dureza 7', sub(TR, "dur: st2 ? 8 : 7, res: st2 ? 8 : 7, dmg: 0, alive: true }; }; const b", "dur: 7, res: st2 ? 8 : 7, dmg: 0, alive: true }; }; const b"), 'R5-PUENTE-DATOS'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle15.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
