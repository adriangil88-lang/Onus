# Prueba de mutación del oráculo 12 (avance en línea, 3-6 jugadores, fortalezas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut12_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
T = 'js/turn.js'; F = 'js/fort.js'
MUT = [
 ('línea: hueco «≤ 1 UD» en vez de «< 1 UD»', sub(T, 'if (G.distUnitToUnit(a, b) >= 1) continue;', 'if (G.distUnitToUnit(a, b) > 1) continue;'), 'L1-DEFINICION'),
 ('línea: hueco de hasta 1,5 UD', sub(T, 'if (G.distUnitToUnit(a, b) >= 1) continue;', 'if (G.distUnitToUnit(a, b) >= 1.5) continue;'), 'L1-DEFINICION'),
 ('línea: sin límite de una conexión por flanco', sub(T, 'if (n.left.length > 1 || n.right.length > 1) return', 'if (false) return'), 'L1-DEFINICION'),
 ('línea: sin exigir continuidad', sub(T, 'if (seen.size !== L.length) return', 'if (false) return'), 'L1-DEFINICION'),
 ('línea: admite unidades trabadas', sub(T, '|| M.inLink(s, u) || u.gen && false) return', '|| u.gen && false) return'), 'L1-DEFINICION'),
 ('línea: admite unidades ya activadas', sub(T, 'u.placed || u.ordered || M.inLink', 'u.placed || M.inLink'), 'L1-DEFINICION'),
 ('línea: admite unidades de otro jugador', sub(T, 'if (u.owner !== o || u.st', 'if (u.st'), 'L1-DEFINICION'),
 ('línea: la conexión por detrás cuenta como flanco', sub(T, "if ((sa === 'left' || sa === 'right') && (sb === 'left' || sb === 'right'))", 'if (true)'), 'L1-DEFINICION'),
 ('orden: se descarta 1 carta', sub(T, 'new Set(cards).size !== 2', 'new Set(cards).size !== 1'), 'L2-COSTE'),
 ('orden: sin comprobar la regla opcional', sub(T, "if (!s.cfg.opts?.linea) throw new Error('Regla opcional no activa');", ''), 'L2-COSTE'),
 ('orden: no cuenta como orden jugada', sub(T, "p.ordersPlayed++; log(s, `${p.name} ordena Avance en línea", "log(s, `${p.name} ordena Avance en línea"), 'L2-COSTE'),
 ('orden: el tope es el de la más rápida', sub(T, 'const cap = Math.min(...L.map(u => movePoints(D, s, u)));', 'const cap = Math.max(...L.map(u => movePoints(D, s, u)));'), 'L4-MOVIMIENTO'),
 ('orden: se ofrecen opciones por encima del tope', sub(T, ".filter(o => !(o.kind === 'move' && u.lineCap != null && o.cost > u.lineCap * (o.mode === 'forced' ? 2 : 1) + 1e-6))", ''), 'L4-MOVIMIENTO'),
 ('orden: la línea no activa a todas', sub(T, 'for (const u of L) { u.ordered = true; activateUnit(D, s, u, false);', 'for (const u of L.slice(0, 1)) { u.ordered = true; activateUnit(D, s, u, false);'), 'L3-ACTIVACION|L4'),
 ('orden: no se puede cargar tras la línea', sub(T, "return out.filter(o => !((o.kind === 'move'", "return out.filter(o => o.kind !== 'charge').filter(o => !((o.kind === 'move'"), 'L5-ACCIONES'),
 ('turnos: los aliados no se agrupan', sub(T, 's.order = rot.flatMap(x => teamOwners(s, x));', 's.order = s.players.map((_, i) => i);'), 'M1-ORDEN'),
 ('turnos: alternos desactivados', sub(T, 'if (s.cfg.opts?.alternos) {', 'if (false) {'), 'M1-ORDEN'),
 ('turnos: por bando solo reúne a uno', sub(T, 'if (teamOf(s, m) !== teamOf(s, nx) || mates.includes(m)', 'if (true || mates.includes(m)'), 'M1-ORDEN'),
 ('fortaleza: muro de 50 puntos', sub(F, 'walls * 40 + 30', 'walls * 50 + 30'), 'T1-COSTES'),
 ('fortaleza: torre de 70 puntos', sub(F, 'towers * 80) *', 'towers * 70) *'), 'T1-COSTES'),
 ('fortaleza: piedra al +50 %', sub(F, "cfg.mat === 'piedra' ? 2 : 1", "cfg.mat === 'piedra' ? 1.5 : 1"), 'T1-COSTES'),
 ('fortaleza: torre de asedio de 90', sub(F, "(cfg.siege ? 100 : 0)", "(cfg.siege ? 90 : 0)"), 'T1-COSTES'),
 ('fortaleza: arietes sin tope de 5', sub(F, 'Math.min(5, cfg.rams) * 40', 'cfg.rams * 40'), 'T1-COSTES'),
 ('fortaleza: muro de madera 5/7', sub(F, 'wall: [6, 7]', 'wall: [5, 7]'), 'T2-ESTRUCTURAS'),
 ('fortaleza: puerta de piedra 5/5', sub(F, 'gate: [6, 6]', 'gate: [5, 5]'), 'T2-ESTRUCTURAS'),
 ('fortaleza: torre de piedra 8/8', sub(F, 'tower: [8, 9]', 'tower: [8, 8]'), 'T2-ESTRUCTURAS'),
 ('fortaleza: torre de asedio 6/6', sub(F, 'dur: 6, res: 7, dmg: 0, alive: true, owner: 0, mat: \'madera\', mobile: true });\n  s.fortCfg = { ...cfg, rams: Math.min(5, cfg.rams) };', 'dur: 6, res: 6, dmg: 0, alive: true, owner: 0, mat: \'madera\', mobile: true });\n  s.fortCfg = { ...cfg, rams: Math.min(5, cfg.rams) };'), 'T2-ESTRUCTURAS'),
 ('fortaleza: el defensor resiste con 1 mazo', sub(T, "(s.cfg.points || 1000) > 1500 ? 3 : 2;", "(s.cfg.points || 1000) > 1500 ? 3 : 1;"), 'T3-VICTORIA-FORT'),
 ('fortaleza: más de 1500 puntos igual que menos', sub(T, "(s.cfg.points || 1000) > 1500 ? 3 : 2", "2"), 'T3-VICTORIA-FORT'),
 ('fortaleza: umbral del defensor al 30 %', sub(T, "!s.fort.some(q => q.atal) ? 0.75 : 0.5", "!s.fort.some(q => q.atal) ? 0.3 : 0.5"), 'T3-VICTORIA-FORT'),
 ('fortaleza: empieza el defensor', sub(T, 'else if (s.fort && NP0(s) === 2) w = 0;', 'else if (s.fort && NP0(s) === 2) w = 1;'), 'T3-VICTORIA-FORT'),
 ('fortaleza: sin defensores no vence el atacante', sub(T, "return lose('Sin defensores en la fortaleza'", "return s; lose('Sin defensores en la fortaleza'"), 'T3-VICTORIA-FORT'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    env = dict(os.environ, O12_SOLO=ids[0])
    out = subprocess.run(['node', 'audit/run_oracle12.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600, env=env)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
