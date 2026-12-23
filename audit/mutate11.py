# Prueba de mutación del oráculo 11 (Modo Solitario y condiciones de victoria).
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut11_onus'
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
C = 'js/core.js'
MUT = [
 ('B≥A por primer valor en vez de por suma', sub(C, 'sum(c.rng) >= sum(c.att)', 'c.rng[0] >= c.att[0]'), 'P1-CLASE'),
 ('las unidades con jabalinas cuentan como a distancia (el fallo real)', sub(C, "!c.abil.has('jabalinas') && ", ''), 'P1-CLASE'),
 ('ligera con menos de 120 puntos', sub(C, 'c.cost < 100 && sum(c.att) < 7', 'c.cost < 120 && sum(c.att) < 7'), 'P1-CLASE'),
 ('el resultado A del dado no resta una carta', sub(C, '(r === 1 ? -1 : r === 6 ? 1 : 0)', '(r === 6 ? 1 : 0)'), 'P3-DADO|P2-CONTEO'),
 ('el resultado F suma 2 cartas', sub(C, 'r === 6 ? 1 : 0)); for', 'r === 6 ? 2 : 0)); for'), 'P2-CONTEO'),
 ('se recorta el ejército IA al 115 % (el fallo real)', sub(C, '  return out;\n}\n\n// ---------- Estado', '  while (total > points * 1.15 && out.length > 3) { const id = out.pop(); total -= D.units[id].cost; }\n  return out;\n}\n\n// ---------- Estado'), 'P4-RELLENO'),
 ('el relleno no se detiene al igualar', sub(C, 'while (total < points && rest.length && guard++ < 500)', 'while (guard++ < 500 && rest.length && total < points + 400)'), 'P4-RELLENO'),
 ('las balistas entran en los mazos', sub(C, 'if (SOLO_ASEDIO.test(u.name)) continue; ', ''), 'P5-ASEDIO'),
 ('el IA toma unidades de otra facción', sub(C, 'u.faction === faction || (u.faction === \'Mercenarios\' && rnd(s) < 0.5))) { if (SOLO', 'true || (u.faction === \'Mercenarios\' && rnd(s) < 0.5))) { if (SOLO'), 'P6-FACCION'),
 ('la interfaz pasa los puntos nominales (el fallo real)', sub('js/ui.js', 'setupValue(S.players[0]).val)', 'S.points)'), 'P7-OBJETIVO'),
 ('la muerte del General siempre termina la partida (el fallo real)', sub(C, "if (s.cfg.victory === 'gen') return true; if (g === true) return true; if (Array.isArray(g)) return !!g[owner]; return false;", 'return true;'), 'V1-MUERTE-GENERAL'),
 ('la opción «Muerte del General» no termina la partida', sub(C, "if (s.cfg.victory === 'gen') return true;", ''), 'V1-MUERTE-GENERAL'),
 ('la ficha de un bando termina por el otro', sub(C, 'if (Array.isArray(g)) return !!g[owner];', 'if (Array.isArray(g)) return !!g[1 - owner];'), 'V1-MUERTE-GENERAL'),
 ('la opción «Muerte del General» sigue haciendo chequeo por bajas', sub('js/turn.js', " && s.cfg.victory !== 'gen' && (lcfg", ' && (lcfg'), 'V2-BAJAS-GEN'),
 ('1d6 al azar mal repartido', sub(C, "r <= 2 ? 'bajas' : r <= 4 ? 'aniq' : 'gen'", "r <= 3 ? 'bajas' : r <= 4 ? 'aniq' : 'gen'"), 'V3-AZAR'),
 ('la interfaz no ofrece «Muerte del General»', sub('js/ui.js', '<button data-v="gen"', '<button data-v="gx"'), 'V3-AZAR'),
 ('ficha de Hispania sin genDeath', camp(lambda d: next(b for b in next(c for c in d if c['id'] == 'hispania')['battles'] if b['id'] == 'cissa').pop('genDeath')), 'V4-FICHAS'),
 ('ficha de Macedonia con el bando equivocado', camp(lambda d: next(b for b in next(c for c in d if c['id'] == 'macedonia')['battles'] if b['id'] == 'granico').__setitem__('genDeath', [False, True])), 'V4-FICHAS'),
 ('genDeath sin respaldo en el libro', camp(lambda d: next(b for b in next(c for c in d if c['id'] == 'punica')['battles'] if b['id'] == 'cannas').__setitem__('genDeath', [True, True])), 'V4-FICHAS'),
 ('combate: la muerte del General no consulta la regla', sub('js/combat.js', "&& genDeathEnds(s, u.owner)) loseTeam(", ") loseTeam("), 'V1-MUERTE-GENERAL'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle11.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=300)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
