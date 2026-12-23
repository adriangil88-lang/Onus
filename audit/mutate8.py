# Prueba de mutación del oráculo 8 (cartas impresas): corrompe datos/imágenes/efectos en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut8_onus'
def jedit(f, fn):
    def g(root):
        p = os.path.join(root, f); d = json.load(open(p)); fn(d); json.dump(d, open(p, 'w'), ensure_ascii=False)
    return g
def unit(fn): return jedit('data/units.json', lambda d: fn(d[7]))
def gen(gid, fn): return jedit('data/generals.json', lambda d: fn(next(x for x in d if x['id'] == gid)))
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
def blank(root):  # tapa los iconos de una carta con un parche liso
    from PIL import Image
    p = os.path.join(root, 'img/u/romanos-evocati-full.webp'); im = Image.open(p).convert('RGB'); W, H = im.size
    im.paste((200, 180, 140), (int(W * .58), int(H * .72), W, int(H * .88))); im.save(p, 'WEBP')
MUT = [
 ('coste de una unidad', unit(lambda u: u.__setitem__('cost', u['cost'] + 5)), 'F3-CARTA'),
 ('ataque de una unidad', unit(lambda u: u.__setitem__('att', [u['att'][0] + 1, u['att'][1]])), 'F3-CARTA'),
 ('defensa de una unidad', unit(lambda u: u.__setitem__('def', [u['def'][0], u['def'][1] - 1])), 'F3-CARTA'),
 ('moral de una unidad', unit(lambda u: u.__setitem__('moral', u['moral'] + 1)), 'F3-CARTA'),
 ('habilidad añadida que la carta no muestra', unit(lambda u: u['abilities'].append('terror')), 'F1-ICONOS'),
 ('habilidad quitada que la carta sí muestra', unit(lambda u: u['abilities'].pop()), 'F1-ICONOS'),
 ('imagen sustituida', blank, 'F2-IMAGEN|F1-ICONOS'),
 ('radio de un General', gen('adelmar', lambda g: g.__setitem__('radius', g['radius'] + 1)), 'F4-GENERAL'),
 ('liderazgo de un General', gen('scipion' if False else 'escipion', lambda g: g.__setitem__('leadership', g['leadership'] - 1)), 'F4-GENERAL'),
 ('% de un General', gen('anibal', lambda g: g.__setitem__('pct', 99)), 'F4-GENERAL'),
 ('texto de un General', gen('mebarsapes', lambda g: g.__setitem__('text', 'Aumenta en +1/+0 el ataque de las unidades dentro de su radio de influencia.')), 'F5-TEXTO-GENERAL'),
 ('Rasparaganus vuelve a dar defensa (el fallo real)', sub('js/core.js', "if (inRadius(D, s, u, 'move_plus1_radius')) m += 1;", "if (false) m += 1;"), 'F6-EFECTO'),
 ('Mebarsapes vuelve a dar ataque', sub('js/core.js', "if (inRadius(D, s, u, 'def_plus1_0_radius')) { Dd += 1; }", "if (inRadius(D, s, u, 'def_plus1_0_radius')) { Dd += 1; E += 1; }"), 'F6-EFECTO'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle8.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
