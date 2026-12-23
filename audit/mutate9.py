# Prueba de mutación del oráculo 9 (escenarios y campañas): corrompe datos/código en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut9_onus'
def jedit(f, fn):
    def g(root):
        p = os.path.join(root, f); d = json.load(open(p)); fn(d); json.dump(d, open(p, 'w'), ensure_ascii=False)
    return g
def sc(i, fn): return jedit('data/scenarios.json', lambda d: fn(next(x for x in d if x['id'] == i)))
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
def hist(fn): return jedit('data/hist.json', lambda d: fn(d))
def camp(fn): return jedit('data/campaigns.json', lambda d: fn(d))
MUT = [
 ('Cannas: los romanos pueden llevar mercenarios', sc('cannas', lambda x: x['rb'].pop('noMerc')), 'G1-NOTA-DATOS', ''),
 ('Trebia: empieza el otro bando', sc('trebia', lambda x: x.__setitem__('first', 0)), 'G1-NOTA-DATOS', ''),
 ('Cannas: sin +20 % de puntos para Roma', sc('cannas', lambda x: x.__setitem__('mul', [1, 1])), 'G1-NOTA-DATOS', ''),
 ('Zama: se quita el elefante mínimo', sc('zama', lambda x: x['rb'].pop('minEle')), 'G1-NOTA-DATOS|G3-SENSIBILIDAD|G2-ARMADA', ''),
 ('Bagradas: caballería cartaginesa 1/2 en vez de 1/3', sc('bagradas', lambda x: x['ra'].__setitem__('cav', 0.5)), 'G1-NOTA-DATOS|G2-ARMADA', ''),
 ('Dertosa: se quita el filtro de mercenarios', sc('dertosa', lambda x: x['ra'].pop('mercOnly')), 'G1-NOTA-DATOS|G2-ARMADA', ''),
 ('Tesino: puntos distintos', sc('tesino', lambda x: x.__setitem__('points', 1500)), 'G1-NOTA-DATOS', ''),
 ('checkRules deja pasar un elefante de más', sub('js/core.js', 'if (r.maxEle != null && ele > r.maxEle)', 'if (r.maxEle != null && ele > r.maxEle + 1)'), 'G3-SENSIBILIDAD', ''),
 ('allowUnit ignora noMerc', sub('js/core.js', "(r.noMerc || (r.mercOnly", "(false || (r.mercOnly"), 'G3-SENSIBILIDAD|G2-ARMADA', ''),
 ('allowUnit ignora noEle', sub('js/core.js', "if (r.noEle && d.ele) return false;", ""), 'G3-SENSIBILIDAD|G2-ARMADA', ''),
 ('despliegue histórico con carta inexistente', hist(lambda d: d['issos']['sides'][0].append(['carta-que-no-existe', 1, 'f'])), 'G5-HIST', ''),
 ('despliegue histórico con ala inválida', hist(lambda d: d['gaugamela']['sides'][1].append(['persas-arqueros-con-escudos', 1, 'b', 'X'])), 'G5-HIST', ''),
 ('despliegue histórico desproporcionado', hist(lambda d: d['erigon']['sides'][0].__setitem__(0, ['macedonios-hetairoi', 40, 'f'])), 'G5-HIST', ''),
 ('escenario con General inexistente', sc('zama', lambda x: x['a'].__setitem__(1, 'general-fantasma')), 'G6-REFS', ''),
 ('filtro de escenario que no coincide con ninguna carta', sc('dertosa', lambda x: x['ra']['only'].append('xyz-inexistente')), 'G6-REFS|G1-NOTA-DATOS', ''),
 ('campaña con batalla inexistente', camp(lambda d: d[0]['battles'].__setitem__(0, 'batalla-fantasma')), 'G6-REFS', ''),
 ('campaña heroica con facción sin cartas', camp(lambda d: d[0].__setitem__('hero', ['Lemurianos'])), 'G6-REFS', ''),
 ('la IA vuelve a jugar Retirada Organizada sin objetivos (el fallo real)', sub('js/ai.js', "u8 = targets.length ? 2 : 0; } break; }", "u8 = 2; } break; }"), 'G7-JUEGO', 'hist_gaugamela,hist_queronea_esparta'),
 ('escenario sin primer jugador válido que rompe el arranque', sc('cannas', lambda x: x.__setitem__('a', ['Faccion-Fantasma', 'anibal'])), 'G7-JUEGO|G6-REFS|G1-NOTA-DATOS', 'cannas'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids, juego in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    env = dict(os.environ, O9_JUEGO=juego or 'libre')
    out = subprocess.run(['node', 'audit/run_oracle9.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=900, env=env)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
