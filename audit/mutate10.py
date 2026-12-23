# Prueba de mutación del oráculo 10 (reglas de campaña frente al libro): corrompe código/datos en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut10_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
def camp(fn):
    def g(root):
        p = os.path.join(root, 'data/campaigns.json'); d = json.load(open(p)); fn(d); json.dump(d, open(p, 'w'), ensure_ascii=False, indent=1)
    return g
def bat(cid, bid, fn): return camp(lambda d: fn(next(b for b in next(c for c in d if c['id'] == cid)['battles'] if b['id'] == bid)))
C = 'js/campaign.js'
MUT = [
 ('el ganador de la batalla no recibe 10 PV', sub(C, 'vp[winnerSide] = 10;', 'vp[winnerSide] = 9;'), 'J1-PV'),
 ('tabla de PV del perdedor alterada', sub(C, "d >= 6 ? 0 : d >= 4 ? 1 : d >= 2 ? 2 : d === 1 ? 4", "d >= 6 ? 0 : d >= 4 ? 1 : d >= 2 ? 3 : d === 1 ? 4"), 'J1-PV'),
 ('las unidades con 1-2 de vida no cuentan como pérdida', sub(C, 'if (left <= 2) P.low.push', 'if (left <= 1) P.low.push'), 'J2-BAJAS|J1-PV'),
 ('las huidas fuera del área cuentan como eliminadas', sub(C, "else if (u.st === 'dead' && u.fled || u.st === 'flee') P.fled.push(u.cuid);", "else if (u.st === 'dead' && u.fled) P.dead.push(u.cuid);"), 'J2-BAJAS|J3-REEMPLAZO'),
 ('recuperar una diezmada cuesta redondeando hacia abajo', sub(C, 'const R10 = (n) => Math.ceil(n / 10) * 10;', 'const R10 = (n) => Math.floor(n / 10) * 10;'), 'J3-REEMPLAZO'),
 ('recuperar una diezmada cuesta lo mismo que una eliminada', sub(C, 'export const hurtCost = (D, u) => R10(D.units[u.card].cost / 2);', 'export const hurtCost = (D, u) => D.units[u.card].cost;'), 'J3-REEMPLAZO'),
 ('los puntos sobrantes se acumulan', sub(C, '  st.pending = null;\n}', '}'), 'J3-REEMPLAZO'),
 ('ascienden 3 unidades', sub(C, 'if (promo.length >= 2) break; const cu = eligible.find', 'if (promo.length >= 3) break; const cu = eligible.find'), 'J4-ASCENSO'),
 ('se ignora la elección del jugador', sub(C, 'if (extra.promoPick) {', 'if (false) {'), 'J4-ASCENSO'),
 ('una élite puede seguir ascendiendo', sub(C, "if (cu && (cu.vet || 0) < 2 && !promo.includes(uid))", "if (cu && !promo.includes(uid))"), 'J4-ASCENSO'),
 ('el empate total vuelve a dar siempre el bando 0', sub(C, 'w = av[1] > av[0] ? 1 : 0;', 'w = 0;'), 'J5-FIN'),
 ('Victoria Táctica con 20 puntos de diferencia', sub(C, "Math.abs(d) > 20 ? 'tactical'", "Math.abs(d) >= 20 ? 'tactical'"), 'J5-FIN'),
 ('el desempate por batallas ganadas se ignora', sub(C, 'st.wins[0] > st.wins[1] ? 0 : st.wins[1] > st.wins[0] ? 1 : null', 'null'), 'J5-FIN'),
 ('no hay rendición', sub(C, "return finish(def, st, { kind: 'total', winner: 1 - side", "if (false) return finish(def, st, { kind: 'total', winner: 1 - side"), 'J5-FIN|J7-CAMINOS'),
 ('las batallas esenciales ya no dan victoria decisiva', sub(C, "if (def.essential && def.essential.every", "if (false && def.essential && def.essential.every"), 'J5-FIN'),
 ('el General muerto vuelve a estar disponible', sub(C, 'st.dead[g] = true;', ''), 'J8-EXPERIENCIA'),
 ('la experiencia ganada no se anota', sub(C, 'cu.vet = Math.max(cu.vet || 0, u.vet || 0); if (u.hero) cu.hero = true;', ''), 'J4-ASCENSO'),
 ('Púnica: puntos iniciales distintos', camp(lambda d: next(c for c in d if c['id'] == 'punica').__setitem__('start', [3000, 4000])), 'J6-LIBRO'),
 ('Púnica: se da reemplazo que el libro no da', bat('punica', 'cannas', lambda b: b.__setitem__('repl', [[100, 100], [100, 100]])), 'J6-LIBRO'),
 ('Hispania: reemplazo de Cartagena alterado', bat('hispania', 'cartagena', lambda b: b.__setitem__('repl', [[300, 500], [400, 500]])), 'J6-LIBRO'),
 ('Hispania: Betis sin la restricción de mercenarios (el fallo real)', bat('hispania', 'betis', lambda b: b['ra'].pop('mercOnly')), 'J6-LIBRO'),
 ('Hispania: límite de Dertosa distinto', bat('hispania', 'dertosa', lambda b: b.__setitem__('lims', [1200, 1000])), 'J6-LIBRO'),
 ('Hispania: ventaja de Cissa distinta', bat('hispania', 'cissa', lambda b: b['col']['R'].__setitem__('lim', [0, 300])), 'J6-LIBRO'),
 ('Hispania: orden de batallas alterado', camp(lambda d: next(c for c in d if c['id'] == 'hispania')['battles'].reverse()), 'J6-LIBRO|J7-CAMINOS'),
 ('Púnica: Trasimeno deja elefantes', bat('punica', 'trasimeno', lambda b: b['ra'].pop('noEle')), 'J6-LIBRO'),
 ('Eretria: el tipo de unidad vuelve a estar mal escrito (el fallo real)', camp(lambda d: next(b for b in next(c for c in d if c['id'] == 'medicas')['battles'] if b['id'] == 'eretria')['ra'].__setitem__('onlyKinds', ['inf', 'shoot', 'mount'])), 'J6-LIBRO|J7-CAMINOS|J0-TIPOS'),
 ('arqueros a caballo vuelven a contar como «a pie» (el fallo real)', sub('js/core.js', "return d.mounted || d.ele ? 'mont' : d.shooter ? 'shoot' : 'inf'; };", "return d.shooter ? 'shoot' : d.mounted || d.ele ? 'mont' : 'inf'; };"), 'J6-LIBRO'),
 ('el ejército de IA no se rellena tras reparar reglas (el fallo real)', sub('js/core.js', 'if (rules && !checkRules(D, ids, rules).length) { let g4 = 0;', 'if (false) { let g4 = 0;'), 'J6-PRESUPUESTO'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle10.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=300)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
