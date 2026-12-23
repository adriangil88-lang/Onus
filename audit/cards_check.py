# Oráculo 8 (verificación visual de las cartas): se ejecuta con `python3 -I audit/cards_check.py [raíz]` y devuelve JSON.
# F1: nº de iconos de habilidad impresos en la carta (círculos de color) = nº de habilidades de los datos (automático, OpenCV).
# F2: la imagen de cada carta no ha cambiado desde que se verificaron sus cifras a ojo (SHA-1 en audit/cartas_verificadas.json).
# F4/F5: generales (cifras y texto/efecto) contra la carta impresa verificada.
# F3: los datos coinciden con la tabla verificada contra las cartas impresas (coste, ataque, alcance, defensa, moral, vidas, movimiento).
import sys, os, json, hashlib
import numpy as np, cv2
root = sys.argv[1] if len(sys.argv) > 1 else '.'
units = json.load(open(os.path.join(root, 'data/units.json')))
ver = json.load(open(os.path.join(root, 'audit/cartas_verificadas.json')))
out = {'F1': [], 'F2': [], 'F3': [], 'n': len(units)}
def count_icons(path):
    im = cv2.imread(path); H, W = im.shape[:2]
    roi = im[int(H * .74):int(H * .86), int(W * .58):int(W * .99)]
    g = cv2.medianBlur(cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY), 3)
    c = cv2.HoughCircles(g, cv2.HOUGH_GRADIENT, dp=1, minDist=18, param1=100, param2=18, minRadius=9, maxRadius=15)
    return 0 if c is None else len(c[0])
for u in units:
    p = os.path.join(root, 'img/u/%s-full.webp' % u['id'])
    if not os.path.exists(p): out['F2'].append('%s: falta la imagen' % u['id']); continue
    n = count_icons(p)
    if n != len(u['abilities']) and not (n == len(u['abilities']) + 1 and u['id'] in ver['arte_con_circulos']): out['F1'].append('%s: el detector ve %d iconos en la carta y los datos tienen %d habilidades (%s)' % (u['id'], n, len(u['abilities']), ','.join(u['abilities'])))
    v = ver['cards'].get(u['id'])
    if not v: out['F2'].append('%s: carta sin verificar' % u['id']); continue
    h = hashlib.sha1(open(p, 'rb').read()).hexdigest()
    if h != v['sha1']: out['F2'].append('%s: la imagen cambió desde la verificación' % u['id'])
    cur = {'cost': u['cost'], 'att': u['att'], 'rng': u['rng'], 'def': u['def'], 'moral': u['moral'], 'life': u['life'], 'move': u['move']}
    if cur != v['stats']: out['F3'].append('%s: datos %s ≠ carta impresa %s' % (u['id'], json.dumps(cur), json.dumps(v['stats'])))
out['F4'] = []; out['F5'] = []
gens = json.load(open(os.path.join(root, 'data/generals.json')))
for g in gens:
    if g['id'] == 'sine-nomine': continue
    v = ver['generales'].get(g['id']); p = os.path.join(root, 'img/g/%s-full.webp' % g['id'])
    if not v: out['F4'].append('%s: general sin verificar' % g['id']); continue
    if not os.path.exists(p): out['F4'].append('%s: falta la imagen' % g['id']); continue
    if hashlib.sha1(open(p, 'rb').read()).hexdigest() != v['sha1']: out['F4'].append('%s: la imagen cambió desde la verificación' % g['id'])
    cur = {k: g[k] for k in ('att', 'def', 'moral', 'radius', 'leadership', 'pct')}
    if cur != v['stats']: out['F4'].append('%s: datos %s ≠ carta impresa %s' % (g['id'], json.dumps(cur), json.dumps(v['stats'])))
    if g['text'] != v['text'] or g['fx'] != v['fx']: out['F5'].append('%s: texto/efecto cambiado respecto a la carta verificada (texto «%s», fx %s)' % (g['id'], g['text'], g['fx']))
print(json.dumps(out, ensure_ascii=False))
