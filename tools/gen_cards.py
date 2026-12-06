"""Genera las cartas de Batallón Sagrado de Tebas y Toracitas (no están en el mod de Steam).
Arte base: cartas del propio mod; barra inferior redibujada con los datos de ONUS Commander."""
import pickle, numpy as np, cv2, json
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
proto = pickle.load(open('/tmp/proto.pkl', 'rb'))  # parches de iconos (27x27) extraídos de las cartas del mod
CARDS = [
  dict(id='griegos-batallon-sagrado-de-tebas', base='griegos-hoplitas-beocios', name='BATALLÓN SAGRADO DE TEBAS', cost=240, att='5/5', rng='0 (0)', de='7/7', mor=9, life=8, mov=2, ab=['falange','bravura','profesionales','impetuosas','sarissas']),
  dict(id='griegos-toracitas', base='atenienses-hoplitas', name='TORACITAS', cost=160, att='5/4', rng='0 (0)', de='6/8', mor=8, life=8, mov=2, ab=['lanceros']),
]
def render(c, full=True):
    im = cv2.cvtColor(cv2.imread(f'img/u/{c["base"]}-full.webp'), cv2.COLOR_BGR2RGB)
    gray = cv2.cvtColor(im, cv2.COLOR_RGB2GRAY)
    mask = np.zeros(gray.shape, np.uint8)
    for x0, x1 in [(96, 292), (130, 172), (212, 258), (292, 338), (374, 392), (430, 452), (490, 512)]:
        y0, y1 = (268, 292) if x0 == 96 else (301, 326)
        mask[y0:y1, x0:x1] = (gray[y0:y1, x0:x1] < 120)
    mask[262:294, 372:522] = 255          # círculos de habilidades
    mask[303:324, 44:86] = (gray[303:324, 44:86] > 190)
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
    im = cv2.inpaint(im, mask, 4, cv2.INPAINT_TELEA)
    # coste: rellena la caja con el rojo/color de borde y reescribe
    box = im[303:324, 44:86].copy()
    pil = Image.fromarray(im); d = ImageDraw.Draw(pil)
    ink = (20, 14, 10)
    fn = ImageFont.truetype(F, 21)
    nm = c['name']; sz = 19
    while ImageFont.truetype(F, sz).getlength(nm) > 262 and sz > 11: sz -= 1
    d.text((99, 270), nm, font=ImageFont.truetype(F, sz), fill=ink)
    for x, t in [(133, c['att']), (215, c['rng']), (296, c['de']), (379, str(c['mor'])), (432, str(c['life'])), (492, str(c['mov']))]:
        d.text((x, 301), t, font=fn, fill=ink)
    d.text((64, 302), str(c['cost']), font=ImageFont.truetype(F, 21), fill=(255, 255, 255), anchor='ma')
    im = np.array(pil)
    for i, a in enumerate(reversed(c['ab'])):
        p = cv2.resize(proto[a], (25, 25), interpolation=cv2.INTER_CUBIC)
        cx = 498 - i * 26; cy = 277
        m = np.zeros((25, 25), np.uint8); cv2.circle(m, (12, 12), 11, 255, -1)
        roi = im[cy - 12:cy + 13, cx - 12:cx + 13]; roi[m > 0] = p[m > 0]
    return im
for c in CARDS:
    im = render(c)
    Image.fromarray(im).save(f'img/u/{c["id"]}-full.webp', quality=90)
    th = Image.fromarray(im).crop((0, 0, 560, 264)).resize((420, 198), Image.LANCZOS)
    th.save(f'img/u/{c["id"]}.webp', quality=88)
    print('ok', c['id'])
