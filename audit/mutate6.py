# Prueba de mutación del oráculo 6 (integridad de datos/activos + habilidades de General): corrompe una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut6_onus'
def jedit(f, fn):
    def g(root):
        p = os.path.join(root, f); d = json.load(open(p)); fn(d); json.dump(d, open(p, 'w'), ensure_ascii=False)
    return g
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
def rm(f):
    return lambda root: os.remove(os.path.join(root, f))
def firstimg(root):
    for n in sorted(os.listdir(os.path.join(root, 'img/u'))):
        if n.endswith('.webp') and not n.endswith('-full.webp'): return os.path.join('img/u', n)
def delimg(root): os.remove(os.path.join(root, firstimg(root)))
def unit_ab(d): d[0]['abilities'].append('habilidad-fantasma')
def unit_dup(d): d[1]['id'] = d[0]['id']
def gen_fx(d): d[-1]['fx'] = 'efecto_fantasma'
def hist_ref(d):
    k = d if isinstance(d, list) else None
    s = json.dumps(d); d2 = json.loads(s.replace('"a1"', '"zz9"', 1)) if '"a1"' in s else d
    if isinstance(d, dict): d.clear(); d.update(d2)
def camp_ref(d):
    c = d if isinstance(d, list) else d.get('campaigns', d)
    for x in (c if isinstance(c, list) else c.values()):
        b = x.get('battles') or x.get('batallas')
        if b and isinstance(b[0], str): b[0] = 'escenario-inexistente'; return
    raise Exception('NO APLICA')
def pre(d):
    f = d['files'] if isinstance(d, dict) and 'files' in d else d
    if isinstance(f, list): f.append('img/no-existe.webp')
    else: f['img/no-existe.webp'] = 1
def txt(d):
    d[0]['name'] = '�'+d[0]['name']
MUT = [
 ('unidad con habilidad no implementada', jedit('data/units.json', unit_ab), 'D2-CARTA'),
 ('id de unidad duplicado', jedit('data/units.json', unit_dup), 'D1-ID-UNICO'),
 ('efecto de General no implementado', jedit('data/generals.json', gen_fx), 'D3-NO-IMPLEMENTADO'),
 ('imagen de unidad borrada', delimg, 'D4-IMAGEN'),
 ('campaña con escenario inexistente', jedit('data/campaigns.json', camp_ref), 'D1-CAMPA'),
 ('entrada de precaché que no existe', jedit('precache.json', pre), 'D4-PRECACHE'),
 ('nombre corrupto', jedit('data/units.json', txt), 'D2-CARTA'),
 ('habilidad de Scathach rota (héroes)', sub('js/turn.js', 'assignHeroes500(D, s);', ''), 'D7-GENERALES'),
 ('habilidad de ejército Parto sin efecto: Osroes I no activa', sub('js/turn.js', "'activate-all'", "'activate-allx'"), 'D7-GENERALES'),
 ('habilidad de Calgacos rota', sub('js/core.js', "p.autoMoral === s.turn + ':' + s.active", 'false'), 'D7-GENERALES'),
 ('Number() sobre id de unidad', sub('js/ui.js', "act({ t: 'freeAct', u: b.dataset.fa })", "act({ t: 'freeAct', u: Number(b.dataset.fa) })"), 'D7-ID-NUMERICO'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle6.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=900)
    sec = (out.stdout + out.stderr); sec = sec[sec.find('VIOLACIONES'):]
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
