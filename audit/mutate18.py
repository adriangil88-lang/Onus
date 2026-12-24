# Prueba de mutación del oráculo 18 (autoaprendizaje de la IA).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut18_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; CO = 'js/core.js'; TU = 'js/turn.js'; FO = 'js/fort.js'; UI = 'js/ui.js'; AIJ = 'js/ai.js'
MUT = [
 ('imp: la IA elige siempre el primero', sub(TU, "let pick = ch[K.softIdx(s, ch.map(x => (C(D, U(s, x.target)).cost / 100) * (Wi.impCost || 1) + x.dice * 0.25), 0.6)];", "let pick = ch[0];"), 'L1-ASK-IA'),
 ('fire-extra: orden fijo', sub(FO, "t = near2[K.softIdx(s, near2.map(x => (x.res - x.dmg) * (Wf.fireFocus || 1)), 0.8)];", "t = near2.slice().sort((x, y) => (y.res - y.dmg) - (x.res - x.dmg))[0];"), 'L1-ASK-IA'),
 ('chief: orden fijo', sub(CO, "pick = t[softIdx(s, t.map(sc), 1.5)]; }", "pick = t.slice().sort((a, b) => sc(b) - sc(a))[0]; }"), 'L1-ASK-IA'),
 ('repetir: pesos constantes', sub(K, "pick(s, Wt.rrYes || 1, Wt.rrNo || 1, (n * rrThr(s) - hits) * 1.6)", "pick(s, 1, 1, (n * rrThr(s) - hits) * 1.6)"), 'L5-CABLEADO'),
 ('esperad: pesos constantes', sub(K, "pick(s, Wt.espYes || 1.5, Wt.espNo || 1, (C(D, e).life - e.wounds - 2) * 0.4)", "pick(s, 1.5, 1, (C(D, e).life - e.wounds - 2) * 0.4)"), 'L5-CABLEADO'),
 ('combo: pesos constantes', sub(K, "pick(s, Wt.comboAlly || 1, Wt.comboMain || 1, 0)", "pick(s, 1, 1, 0)"), 'L5-CABLEADO'),
 ('peso comboAlly fuera de DEFAULT_W', sub(AIJ, "comboAlly: 1, ", ""), 'L2-PESOS'),
 ('peso aggr = 0', sub(AIJ, "aggr: 0.5, order", "aggr: 0, order"), 'L2-PESOS'),
 ('aprender: sin cotas', sub(UI, "nw[k] = Math.min(D0 * 3, Math.max(D0 / 3, v, 0.05));", "nw[k] = v;"), 'L3-APRENDIZAJE'),
 ('aprender: dirección invertida', sub(UI, "d * (better ? 0.5 : -0.2)", "d * (better ? -0.2 : 0.5)"), 'L3-APRENDIZAJE'),
 ('aprender: línea base mal', sub(UI, "h.base = 0.85 * h.base + 0.15 * r;", "h.base = 0.9 * h.base + 0.1 * r;"), 'L3-APRENDIZAJE'),
 ('aprender: el nivel fácil aprende', sub(UI, "LS.set('onus_learn', l); if (lv === 'easy') return;", "LS.set('onus_learn', l);"), 'L3-APRENDIZAJE'),
 ('aprender: margen con signo contrario', sub(UI, "=== 0 ? -sc : sc;", "=== 0 ? sc : -sc;"), 'L3-APRENDIZAJE'),
 ('adaptar: rival pasivo, la IA se encoge', sub(UI, "m('adv', 1.3); m('charge', 1.3); m('aggr', 1.3); m('safety', 0.8);", "m('adv', 1.3); m('charge', 0.7); m('aggr', 1.3); m('safety', 1.3);"), 'L4-ADAPTA'),
 ('adaptar: el nivel fácil se adapta', sub(UI, "if (level === 'easy') return W; const st", "const st"), 'L4-ADAPTA'),
 ('pick: contexto con signo contrario', sub(CO, "Math.log(Math.max(1e-6, yes || 1) / Math.max(1e-6, no || 1)) + ctx", "Math.log(Math.max(1e-6, yes || 1) / Math.max(1e-6, no || 1)) - ctx"), 'L6-SELECCION'),
 ('softIdx: ignora la temperatura', sub(CO, "Math.exp((v - m) / temp)", "Math.exp(v - m)"), 'L6-SELECCION'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle18.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
