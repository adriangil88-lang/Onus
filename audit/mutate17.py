# Prueba de mutación del oráculo 17 (integridad del motor). Usa el modo rápido del oráculo (O17_QUICK).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut17_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; CO = 'js/core.js'; EN = 'js/engine.js'; MV = 'js/moves.js'; UI = 'js/ui.js'
MUT = [
 ('mazo: el evento aleatorio no se descarta', sub(K, "if (card != null) s.deckDiscard.push(card);", ""), 'N2-MAZO'),
 ('azar: d6 sesgado hacia el 6', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => Math.min(6, 1 + Math.floor(rnd(s) * 6.8));"), 'N5-AZAR'),
 ('azar: el d6 no es reproducible', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => { rnd(s); return 1 + Math.floor(Math.random() * 6); };"), 'N4-DESHACER'),
 ('decisiones: el motor no restaura el estado', sub(EN, "for (const k of Object.keys(s)) delete s[k]; Object.assign(s, o);", ""), 'N3-DECISIONES'),
 ('decisiones: «combo» sin ventana en la interfaz', sub(UI, "if (p.key === 'combo')", "if (p.key === 'combo-x')"), 'N3-DECISIONES'),
 ('heridas: se muere con una herida de más', sub(K, "u.wounds += n;\n  if (u.wounds >= C(D, u).life) kill(D, s, u, 'heridas');", "u.wounds += n;\n  if (u.wounds > C(D, u).life) kill(D, s, u, 'heridas');"), 'N1-INVARIANTES'),
 ('enlaces: se duplican', sub(MV, "let l = s.links.find(l => (l.a === aId && l.b === bId) || (l.a === bId && l.b === aId));", "let l = null;"), 'N1-INVARIANTES'),
 ('enlaces: secciones mal sumadas', sub(MV, "l.na = Object.values(l.tb).reduce((a, b) => a + b, 0); // secciones de a en contacto", "l.na = 1 + Object.values(l.tb).reduce((a, b) => a + b, 0);"), 'N1-INVARIANTES'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle17.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=900, env={**os.environ, 'O17_QUICK': '1'})
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
