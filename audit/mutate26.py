# Prueba de mutación del oráculo 26 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut26_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('robar: 2 con orden', sub(TU, "if (p.ordersPlayed > 0) draw(1);", "if (p.ordersPlayed > 0) draw(2);"), 'E1-|E3-|E4-'),
 ('robar: nada con orden', sub(TU, "if (p.ordersPlayed > 0) draw(1);", "if (p.ordersPlayed > 0) draw(0);"), 'E1-|E3-|E4-'),
 ('sin orden: robar 2', sub(TU, "  else draw(3);", "  else draw(2);"), 'E2-'),
 ('descarte: robar k', sub(TU, "draw(idx.length + 1);", "draw(idx.length);"), 'E2-'),
 ('descarte: sin descartar', sub(TU, "const [c] = p.hand.splice(i, 1); s.deckDiscard.push(c); } draw(idx.length + 1);", "} draw(idx.length + 1);"), 'E2-|E4-'),
 ('Traianus sin carta extra', sub(TU, "g.fx === 'extra_draw:1') draw(1);", "g.fx === 'extra_draw:1') draw(0);"), 'E1-|E2-|E3-'),
 ('limite: liderazgo+1', sub(TU, "const need = p.hand.length - ld;", "const need = p.hand.length - ld - 1;"), 'E3-|E1-|E2-'),
 ('limite: sin descarte', sub(TU, "const need = p.hand.length - ld;", "const need = 0;"), 'E3-|E1-|E2-'),
 ('mazo: no baraja el descarte', sub(K, "if (!s.deckDraw.length) { s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = [];", "if (false) { s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = [];"), 'E4-|E1-|E2-'),
 ('mazo: pierde el descarte', sub(K, "s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = [];", "s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = s.deckDiscard;"), 'E4-'),
 ('turno: unidades siguen activas', sub(TU, "for (const u of s.units) if (u.owner === o) { u.act = false; }", ""), 'E6-'),
 ('regalo: a enemigos', sub(TU, "|| teamOf(s, to) !== teamOf(s, from)) throw", "|| false) throw"), 'E5-'),
 ('regalo: fuera de fase', sub(TU, "if (s.phase !== 'end' || from !== s.active) throw", "if (from !== s.active) throw"), 'E5-'),
 ('niebla: distancia corta', sub(EN, "const N = s.cfg.opts?.fogDist || 6;", "const N = (s.cfg.opts?.fogDist || 6) - 1;"), 'F1-'),
 ('niebla: distancia larga', sub(EN, "const N = s.cfg.opts?.fogDist || 6;", "const N = (s.cfg.opts?.fogDist || 6) + 1;"), 'F1-'),
 ('niebla: se vuelve a ocultar', sub(EN, "if (!u.hidden || u.fortHid) continue; if (L.some(", "if (u.fortHid) continue; u.hidden = !L.some("), 'F1-|Error'),
 ('flancos: +2 por flanco', sub(CO, "m += sides.size; }", "m += 2 * sides.size; }"), 'P1-'),
 ('flancos: ignora el ataque al flanco', sub(CO, "return !(tt.left || tt.right || tt.back); })", "return true; })"), 'P1-'),
]
def both(*fs):
    def g(root):
        for f in fs: f(root)
    return g
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle26.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
