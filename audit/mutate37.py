# Prueba de mutación del oráculo 37 (arranque y flujo de cartas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut37_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('mano inicial = Liderazgo - 1', sub(TU, "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus);", "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus - 1);"), 'SE-MANO'),
 ('inicial: gana el menor', sub(TU, "const mx = Math.max(...rs); const ws = rs.map((r, i) => i).filter(i => rs[i] === mx);", "const mx = Math.min(...rs); const ws = rs.map((r, i) => i).filter(i => rs[i] === mx);"), 'SE-INICIAL'),
 ('inicial: sin Liderazgo', sub(TU, "const rs = s.players.map((_, o) => d6(s) + leadership(D, s, o));", "const rs = s.players.map((_, o) => d6(s));"), 'SE-INICIAL'),
 ('inicial: empate no repite (gana el 0)', sub(TU, "w = ws.length === 1 ? ws[0] : -1;", "w = ws[0];"), 'SE-INICIAL'),
 ('despliega primero el que tiene menos unidades', sub(TU, "const mx = Math.max(...s.deployLeft.map(l => l.length)); const cand = s.deployLeft.map((l, i) => i).filter(i => s.deployLeft[i].length === mx);", "const mx = Math.min(...s.deployLeft.map(l => l.length)); const cand = s.deployLeft.map((l, i) => i).filter(i => s.deployLeft[i].length === mx);"), 'SE-DESPLIEGUE'),
 ('empate de despliegue: siempre el primero', sub(TU, "cand[Math.floor(rnd(s) * cand.length)];", "cand[0];"), 'SE-DESPLIEGUE'),
 ('con orden: roba 2', sub(TU, "if (p.ordersPlayed > 0) draw(1);", "if (p.ordersPlayed > 0) draw(2);"), 'SE-FIN'),
 ('sin orden: robar 2', sub(TU, "  else draw(3);", "  else draw(2);"), 'SE-FIN'),
 ('descarte: roba el mismo numero (sin +1)', sub(TU, "draw(idx.length + 1); }", "draw(idx.length); }"), 'SE-FIN'),
 ('limite de mano: sin descartar exceso', sub(TU, "const need = p.hand.length - ld;", "const need = 0;"), 'SE-FIN|SE-EXCESO'),
 ('limite de mano: Liderazgo + 1', sub(TU, "const need = p.hand.length - ld;", "const need = p.hand.length - ld - 1;"), 'SE-FIN|SE-EXCESO'),
 ('exceso: ignora la eleccion', sub(TU, "const idx = (choice.extraDiscard || []).slice(0, need);", "const idx = [];"), 'SE-EXCESO'),
 ('coordinar: no completa', sub(TU, "if (p.coord) { while (p.hand.length < ld)", "if (false) { while (p.hand.length < ld)"), 'SE-COORD'),
 ('descarte duplicado aceptado', sub(TU, "if (p.ordersPlayed === 0 && choice.mode === 'discard' && !okIdx(choice.discard || [], p.hand.length)) throw", "if (false) throw"), 'SE-ILEGAL'),
 ('exceso invalido aceptado', sub(TU, "if (need > 0 && !okIdx((choice.extraDiscard || []).slice(0, need), p.hand.length)) {", "if (false) {"), 'SE-ILEGAL'),
 ('modo inventado aceptado', sub(TU, "if (choice.mode != null && choice.mode !== 'draw' && choice.mode !== 'discard') throw", "if (false) throw"), 'SE-ILEGAL'),
 ('rechazo no restaura el estado', sub(TU, "p.hand = snap.hand; s.deckDraw = snap.dd; s.deckDiscard = snap.dc; s.flags.reshuffled = snap.re; s.rng = snap.rng; throw", "throw"), 'SE-ILEGAL-ATOMICA'),
 ('fin de mazo: no baraja el descarte', sub(K, "s.deckDraw = shuffle(s, s.deckDiscard); s.deckDiscard = [];", "s.deckDraw = s.deckDiscard.slice(); s.deckDiscard = [];"), 'SE-MAZO-BARAJA'),
 ('fin de mazo: no cuenta el barajado', sub(K, "s.flags.reshuffled = (s.flags.reshuffled || 0) + 1;", ""), 'SE-MAZO-FIN'),
 ('IA: umbral fijo de descarte', sub('js/ai.js', "x.v < W.discThr", "x.v < 1.4"), 'SE-IA'),
 ('IA: exceso siempre las peores', sub('js/ai.js', "const k = softIdx(s, rem.map(x => -x.v * W.discSharp), 0.6);", "const k = 0;"), 'SE-IA'),
 ('General muerto: sin -1 de Liderazgo', sub(CO, "if (genDown(s, o)) l -= 1;", ""), 'SE-LIDERAZGO'),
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
    out = subprocess.run(['node', 'audit/run_oracle37.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
