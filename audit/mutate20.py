# Prueba de mutación del oráculo 18 (autoaprendizaje de la IA).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut20_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'
MUT = [
 ('huida: conserva la formacion', sub(K, "u.form = null; u.brav = false; u.ext = { l: 0, r: 0 }; u.act = false;", "u.brav = false; u.ext = { l: 0, r: 0 }; u.act = false;"), 'F1-INICIO'),
 ('huida: conserva las secciones', sub(K, "u.form = null; u.brav = false; u.ext = { l: 0, r: 0 }; u.act = false;", "u.form = null; u.brav = false; u.act = false;"), 'F1-INICIO'),
 ('huida: movimiento reducido a la mitad', sub(K, "const c = C(D, u); let dist = c.move;", "const c = C(D, u); let dist = c.move / 2;"), 'F1-INICIO'),
 ('huida: hacia el lado contrario', sub(K, "export function homeAngle(s, o) { return sideOf(s, o) === 0 ? Math.PI / 2 : -Math.PI / 2; }", "export function homeAngle(s, o) { return sideOf(s, o) === 0 ? -Math.PI / 2 : Math.PI / 2; }"), 'F1-INICIO'),
 ('huida: pierde las heridas', sub(K, "u.st = 'flee'; u.fledTurn = s.turn;", "u.wounds = 0; u.st = 'flee'; u.fledTurn = s.turn;"), 'F1-INICIO'),
 ('huida: sale del campo y sobrevive', sub(K, "kill(D, s, u, 'huye fuera del campo'); return; }\n}", "return; }\n}"), 'F2-BORDE'),
 ('artilleria: huye', sub(K, "if (C(D, u).art) { kill(D, s, u, 'máquina de asedio, no puede huir'); return; }", ""), 'F4-ARTILLERIA'),
 ('atravesar: no rompe a la amiga', sub(K, "for (const o of broken) { if (o.st === 'ok') { o.st = 'broken';", "for (const o of []) { if (o.st === 'ok') { o.st = 'broken';"), 'F3-ATRAVESAR'),
 ('atravesar: la amiga rota pasa a huir', sub(K, "for (const o of broken) { if (o.st === 'ok') { o.st = 'broken';", "for (const o of broken) { if (o.st === 'broken') o.st = 'flee'; if (o.st === 'ok') { o.st = 'broken';"), 'F3-ATRAVESAR'),
 ('atravesar: los rivales no estorban', sub(K, "if (isFoe(s, o.owner, u.owner) || (o.form && o.form !== 'bravura')", "if ((o.form && o.form !== 'bravura')"), 'F3-ATRAVESAR'),
 ('atravesar: la formacion especial se atraviesa', sub(K, "if (isFoe(s, o.owner, u.owner) || (o.form && o.form !== 'bravura')", "if (isFoe(s, o.owner, u.owner) || (false)"), 'F3-ATRAVESAR'),
 ('atravesar: se desvia de amigas sin obstaculo (version anterior)', sub(K, "if (sh === 0 && reach >= dist - 1e-9) break;", "if (sh === 0 && lastFree >= dist - 1e-9) break;"), 'F3-ATRAVESAR'),
 ('atravesar: trayectoria en diagonal (version anterior)', sub(K, "const segs = sh ? [[{ x: u.x, y: u.y }, lat0], [lat0, { x: best.p.x, y: best.p.y }]] : [[{ x: u.x, y: u.y }, { x: best.p.x, y: best.p.y }]];", "const segs = [[{ x: u.x, y: u.y }, { x: best.p.x, y: best.p.y }]];"), 'F3-ATRAVESAR'),
 ('recuperar: el 1 no es exito automatico', sub(CO, "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r <= m;"), 'F5-RECUPERA'),
 ('recuperar: supera con dado menor que la moral', sub(CO, "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r === 1 || r < m;"), 'F5-RECUPERA'),
 ('recuperar: quita las heridas', sub(K, "if (pass) { u.st = 'ok'; log(s, `${c.name} se reorganiza`", "if (pass) { u.st = 'ok'; u.wounds = 0; log(s, `${c.name} se reorganiza`"), 'F5-RECUPERA'),
 ('recuperar: sigue en huida al aprobar', sub(K, "if (pass) { u.st = 'ok'; log(s, `${c.name} se reorganiza`", "if (pass) { u.st = 'flee'; log(s, `${c.name} se reorganiza`"), 'F5-RECUPERA'),
 ('recuperar: la huida da -1 extra a la moral', sub(CO, "m -= u.wounds; if (u.st !== 'ok') m -= 1;", "m -= u.wounds; if (u.st !== 'ok') m -= 1; if (u.st === 'flee') m -= 1;"), 'F5-RECUPERA'),
 ('fase de huida: tambien las que huyeron este turno', sub(TU, "x.placed && x.fledTurn !== s.turn);", "x.placed);"), 'F6-FASE'),
 ('fase de huida: sin ventana de orden', sub(TU, "const an = K.ask(s, o, 'fleeOrder', { opts: fq.map(x => x.id) });", "const an = null;"), 'F6-FASE'),
 ('fase de huida: la IA siempre el primero', sub(TU, "u = fq[K.softIdx(s, fq.map(x => (C(D, x).cost / 100) * (Wf.fleeFirst || 1) - (K.homeAngle(s, o) > 0 ? s.H - x.y : x.y) * 0.1), 0.6)];", "u = fq[0];"), 'F6-FASE'),
 ('fase de huida: la bloqueada se mueve', sub(TU, "else { K.recoverFlee(D, s, u, { noFace: true }); continue; }", "else { if (!K.recoverFlee(D, s, u, { noFace: true })) K.fleeMove(D, s, u); continue; }"), 'F7-BLOQUEADA'),
 ('elefante: no rompe lo arrollado', sub(K, "if (o.st === 'ok') { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser arrollada`", "if (false) { o.st = 'broken'; log(s, `${C(D, o).name} queda rota al ser arrollada`"), 'F8-ELEFANTE'),
 ('elefante: no arrolla', sub(K, "if (C(D, u).ele && trample(D, s, u)) return;", ""), 'F8-ELEFANTE'),
 ('activar rota: sin movimiento reducido', sub(TU, "u.st = 'ok'; u.reduced = true; u.mode = 'reduced'; u.mvLeft = movePoints(D, s, u) / 2; u.noCharge = true;", "u.st = 'ok'; u.reduced = true; u.mode = 'reduced'; u.mvLeft = movePoints(D, s, u); u.noCharge = true;"), 'F9-ACTIVAR-ROTA'),
 ('activar rota: puede cargar', sub(TU, "u.mvLeft = movePoints(D, s, u) / 2; u.noCharge = true;", "u.mvLeft = movePoints(D, s, u) / 2; u.noCharge = false;"), 'F9-ACTIVAR-ROTA'),
 ('activar rota: trabada tambien chequea', sub(TU, "const tryRally = u.st === 'broken' && !M.inLink(s, u) && (", "const tryRally = u.st === 'broken' && ("), 'F9-ACTIVAR-ROTA'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle20.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
