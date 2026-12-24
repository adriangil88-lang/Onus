# Prueba de mutación del oráculo 22 (ataque a distancia).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut22_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('pifia: el 1 puede impactar', sub(K, "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => r === 6 || (r + bonus > target);"), 'S6-DADOS|S7'),
 ('arco: solo el punto mas cercano (version anterior)', sub(K, "const inFront = G.inFrontHalf(a, q) || G.footprint(d).some(r => G.corners(r).some(c => G.inFrontHalf(a, c)));", "const inFront = G.inFrontHalf(a, q);"), 'S2-ALCANCE|S3-ARCO'),
 ('arco: sin comprobar', sub(K, "if (!g.inFront) return false;", ""), 'S3-ARCO'),
 ('alcance: uno de mas', sub(K, "if (g.dist > c.rng[1] + 1e-9) return false;", "if (g.dist > c.rng[1] + 1 + 1e-9) return false;"), 'S2-ALCANCE'),
 ('alcance: estricto', sub(K, "if (g.dist > c.rng[1] + 1e-9) return false;", "if (g.dist >= c.rng[1]) return false;"), 'S2-ALCANCE'),
 ('corta: cuarto del alcance', sub(K, "const shortR = geo.dist <= c.rng[1] / 2 + (hiGround ? 1 : 0) + 1e-9;", "const shortR = geo.dist <= c.rng[1] / 4 + (hiGround ? 1 : 0) + 1e-9;"), 'S6-DADOS|S2'),
 ('corta: 3 dados', sub(K, "const dice = (shortR ? 4 : 2) + A.extraDice", "const dice = (shortR ? 3 : 2) + A.extraDice"), 'S6-DADOS'),
 ('larga: 1 dado', sub(K, "const dice = (shortR ? 4 : 2) + A.extraDice", "const dice = (shortR ? 4 : 1) + A.extraDice"), 'S6-DADOS'),
 ('ldv: sin penalizacion', sub(K, "const pen = (tgeo.obstructed ? 1 : 0)", "const pen = (tgeo.obstructed ? 0 : 0)"), 'S4-LDV'),
 ('ldv: penalizacion doble', sub(K, "const pen = (tgeo.obstructed ? 1 : 0)", "const pen = (tgeo.obstructed ? 2 : 0)"), 'S4-LDV'),
 ('flanco: sin penalizacion', sub(K, "const sidePen = target.forced || target.st === 'flee' ? 2 : (tgeo.side === 'left' || tgeo.side === 'right' ? 1 : tgeo.side === 'back' ? 2 : 0);", "const sidePen = target.forced || target.st === 'flee' ? 2 : (tgeo.side === 'back' ? 2 : 0);"), 'S7-MODIFICADORES'),
 ('retaguardia: solo -1', sub(K, "const sidePen = target.forced || target.st === 'flee' ? 2 : (tgeo.side === 'left' || tgeo.side === 'right' ? 1 : tgeo.side === 'back' ? 2 : 0);", "const sidePen = target.forced || target.st === 'flee' ? 2 : (tgeo.side === 'left' || tgeo.side === 'right' ? 1 : tgeo.side === 'back' ? 1 : 0);"), 'S7-MODIFICADORES'),
 ('lado: esquina decide el atacante', sub(K, "if (Math.abs(pf - ps) < 0.05) { side = lf > 0 ? 'front' : 'back'; if (lf < 0) side = 'left'; } else side = pf > ps", "if (Math.abs(pf - ps) < 0.05) { side = lf > 0 ? 'back' : 'back'; } else side = pf > ps"), 'S5-LADO'),
 ('lado: esquina invertida', sub(K, "else side = pf > ps ? (lf > 0 ? 'front' : 'back') : (ls > 0 ? 'right' : 'left');", "else side = pf < ps ? (lf > 0 ? 'front' : 'back') : (ls > 0 ? 'right' : 'left');"), 'S5-LADO'),
 ('critico: el 6 no es automatico', sub(K, "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => (r !== 1 && r + bonus > target);"), 'S6-DADOS|S7'),
 ('una vez: sin marca', sub(K, "function finishShot(D, s, a, d, w, x) {\n  a.shot = true;", "function finishShot(D, s, a, d, w, x) {\n  a.shot = false;"), 'S9-UNA-VEZ'),
 ('moral: sin chequeo tras disparo', sub(K, "if (d.st !== 'flee') applyMoral(D, s, d, { sidePen: x?.tgeo", "if (false) applyMoral(D, s, d, { sidePen: x?.tgeo"), 'S8-CONSECUENCIAS'),
 ('moral: lado no cuenta', sub(K, "applyMoral(D, s, d, { sidePen: x?.tgeo ? (x.tgeo.side === 'left' || x.tgeo.side === 'right' ? 1 : x.tgeo.side === 'back' ? 2 : 0) : 0,", "applyMoral(D, s, d, { sidePen: 0,"), 'S8-CONSECUENCIAS'),
 ('disparo: tras marcha normal', sub(TU, "if (u.mode === 'normal' && !hasAb(D, s, u, 'hostigadores')) return false;", ""), 'S1-ELEGIBILIDAD'),
 ('disparo: tras marcha forzada', sub(TU, "if (u.noShoot) return false; if (u.mode === 'forced') return false;", "if (u.noShoot) return false;"), 'S1-ELEGIBILIDAD'),
 ('disparo: artilleria tras mover', sub(TU, "if (c.art && u.moved > 0) return false;", ""), 'S1-ELEGIBILIDAD'),
 ('disparo: tras cargar', sub(TU, "if (u.charged) return false; return true;", "return true;"), 'S1-ELEGIBILIDAD'),
 ('disparo: en huida', sub(TU, "|| u.st === 'flee' || u.shot || u.ram) return false;", "|| u.shot || u.ram) return false;"), 'S1-ELEGIBILIDAD'),
 ('disparo: dos veces', sub(TU, "|| u.shot || u.ram) return false;", "|| u.ram) return false;"), 'S1-ELEGIBILIDAD|S9-UNA-VEZ'),
]
def both(*fs):
    def g(root):
        for f in fs: f(root)
    return g
MUT += [
 ('forzada: sin penalizacion de defensa', both(sub(CO, "if (u.forced || u.st === 'flee') pen = 2 +", "if (u.st === 'flee') pen = 2 +"), sub(K, "const sidePen = target.forced || target.st === 'flee' ? 2 :", "const sidePen = target.st === 'flee' ? 2 :")), 'S7-MODIFICADORES'),
 ('huida: sin penalizacion de defensa', both(sub(CO, "if (u.forced || u.st === 'flee') pen = 2 +", "if (u.forced) pen = 2 +"), sub(K, "const sidePen = target.forced || target.st === 'flee' ? 2 :", "const sidePen = target.forced ? 2 :")), 'S7-MODIFICADORES'),
 ('disparo: trabada', both(sub(TU, "if (!c.shooter || M.inLink(s, u)) return false;", "if (!c.shooter) return false;"), sub(K, "if (!c.shooter) return false; if (M.inLink(s, a) || M.inLink(s, d)) return false;", "if (!c.shooter) return false; if (M.inLink(s, d)) return false;")), 'S1-ELEGIBILIDAD'),
 ('disparo: objetivo trabado', both(sub(TU, "|| M.inLink(s, e) || e.stack === 'aux'", "|| e.stack === 'aux'"), sub(K, "if (M.inLink(s, a) || M.inLink(s, d)) return false;", "if (M.inLink(s, a)) return false;")), 'S1-ELEGIBILIDAD'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle22.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
