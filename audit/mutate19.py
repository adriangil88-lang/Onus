# Prueba de mutación del oráculo 18 (autoaprendizaje de la IA).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut19_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
CO = 'js/core.js'; TU = 'js/turn.js'
MUT = [
 ('zona: tramos desiguales', sub(TU, "const w = s.W / n;", "const w = s.W / (n + 1);"), 'Z1-ZONAS'),
 ('zona: fondo de 4 UD', sub(TU, "{ y0: s.H - 2 - 3, y1: s.H - 2 }", "{ y0: s.H - 2 - 4, y1: s.H - 2 }"), 'Z1-ZONAS'),
 ('zona: sin 2 UD libres detras', sub(TU, "{ y0: 2, y1: 5 }", "{ y0: 1, y1: 4 }"), 'Z1-ZONAS'),
 ('zona: los aliados comparten todo el frente', sub(TU, "x0: n > 1 ? +(k * w).toFixed(3) : 0", "x0: 0"), 'Z1-ZONAS'),
 ('despliegue: empieza el que menos unidades tiene', sub(TU, "const mx = Math.max(...s.deployLeft.map(l => l.length)); const cand = s.deployLeft.map((l, i) => i).filter(i => s.deployLeft[i].length === mx);", "const mx = Math.min(...s.deployLeft.map(l => l.length)); const cand = s.deployLeft.map((l, i) => i).filter(i => s.deployLeft[i].length === mx);"), 'Z2-ORDEN-DESPLIEGUE'),
 ('despliegue: orden sin alternar', sub(TU, "if (t0[i] !== undefined) out.push(t0[i]); if (t1[i] !== undefined) out.push(t1[i]);", "if (t1[i] !== undefined) out.push(t1[i]); if (t0[i] !== undefined) out.push(t0[i]);"), 'Z2-ORDEN-DESPLIEGUE'),
 ('General: empieza el primero del orden y no el ultimo en colocar', sub('js/engine.js', "s.genTurn = s.lastPlacer;", "s.genTurn = T.deployOrder(s)[0];"), 'Z2-ORDEN-DESPLIEGUE'),
 ('turnos: aliados alternados siempre', sub(TU, "if (s.cfg.opts?.alternos) {", "if (true) {"), 'T1-ORDEN-TURNOS'),
 ('turnos: el inicial no abre el orden', sub(TU, "s.order = [w, ...s.order.filter(o => o !== w)];", "s.order = s.order.slice();"), 'T1-ORDEN-TURNOS'),
 ('regalo: tambien a rivales', sub(TU, " || teamOf(s, to) !== teamOf(s, from)) throw new Error('solo a un aliado')", ") throw new Error('solo a un aliado')"), 'G1-REGALO'),
 ('regalo: en cualquier fase', sub(TU, "if (s.phase !== 'end' || from !== s.active) throw new Error('solo al final del turno');", "if (from !== s.active) throw new Error('solo al final del turno');"), 'G1-REGALO'),
 ('regalo: lo hace quien no tiene el turno', sub(TU, "if (s.phase !== 'end' || from !== s.active) throw new Error('solo al final del turno');", "if (s.phase !== 'end') throw new Error('solo al final del turno');"), 'G1-REGALO'),
 ('regalo: la carta no sale de la mano', sub(TU, "const [c] = p.hand.splice(hi, 1); q.hand.push(c);", "const c = p.hand[hi]; q.hand.push(c);"), 'G1-REGALO'),
 ('regalo: a si mismo', sub(TU, "if (to === from || teamOf(s, to) !== teamOf(s, from)) throw", "if (teamOf(s, to) !== teamOf(s, from)) throw"), 'G1-REGALO'),
 ('eliminacion: conserva las cartas', sub(CO, "s.players[o].hand = []; log(s, `${s.players[o].name} queda eliminado", "log(s, `${s.players[o].name} queda eliminado"), 'E1-ELIMINACION'),
 ('eliminacion: no mata las unidades', sub(CO, "for (const u of s.units) if (teamOf(s, u.owner) === team) u.st = 'dead';", ""), 'E1-ELIMINACION'),
 ('eliminacion: se puede eliminar dos veces', sub(CO, "if (s.out.includes(team)) return; s.out.push(team);", "s.out.push(team);"), 'E1-ELIMINACION'),
 ('eliminacion: el turno pasa por el eliminado', sub(TU, "if (!(s.out || []).includes(teamOf(s, nx))) break; }", "break; }"), 'E1-ELIMINACION'),
 ('eliminacion: gana el eliminado', sub(CO, "winner: live[0] ?? (1 - team)", "winner: team"), 'E1-ELIMINACION'),
 ('eliminacion: termina con dos bandos vivos', sub(CO, "if (live.length <= 1) {", "if (live.length <= 0) {"), 'E1-ELIMINACION'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle19.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
