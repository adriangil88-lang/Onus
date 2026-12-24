# Prueba de mutación del oráculo 14 (Impetuosas y Ataque Combinado).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut14_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
TU = 'js/turn.js'; K = 'js/combat.js'
MUT = [
 ('combo: el defensor no elige (siempre la principal)', sub(K, "const toAlly = an != null ? an === cb.ally.id : pick(s, Wt.comboAlly || 1, Wt.comboMain || 1, 0);", "const toAlly = false;"), 'C1-COMBO'),
 ('combo: sin ventana para el humano', sub(K, "const an = ask(s, eu.owner, 'combo',", "const an = undefined; void ('combo',"), 'C1-COMBO'),
 ('combo: siempre ataca a la aliada', sub(K, "const toAlly = an != null ? an === cb.ally.id : pick(s, Wt.comboAlly || 1, Wt.comboMain || 1, 0);", "const toAlly = true;"), 'C1-COMBO'),
 ('combo: la ventana ofrece solo la principal', sub(K, "opts: [cb.me.u.id, cb.ally.id] }", "opts: [cb.me.u.id] }"), 'C1-COMBO'),
 ('combo: la aliada queda libre de combatir', sub(K, "o.fought = true; info.combo", "info.combo"), 'C1-COMBO'),
 ('combo: heridas siempre a la principal', sub(K, "const t = r && r.tgt ? r.tgt : who === 'A' ? dU : aU;", "const t = who === 'A' ? dU : aU;"), 'C1-COMBO'),
 ('combo: no se anuncia', sub(K, "log(s, `${C(D, eu).name} dirige su ataque contra ${C(D, comboT).name} (Ataque Combinado)`, {});", ""), 'C2-COMBO-IA'),
 ('impetuosas: sin ventana de orden', sub(TU, "if (cand.length > 1) { const an = K.ask(s, o, 'impOrder'", "if (false) { const an = K.ask(s, o, 'impOrder'"), 'I1-ORDEN'),
 ('impetuosas: ignora el orden elegido', sub(TU, "u = cand.find(x => x.id === an) || cand[0];", "u = impQ[0];"), 'I1-ORDEN'),
 ('impetuosas: solo cargan las activadas', sub(TU, "      if (!u.act) { u.act = true; }\n", "      if (!u.act) continue;\n"), 'I2-OBLIGA'),
 ('impetuosas: no máximo de secciones', sub(TU, "ch = ch.filter(x => x.dice === mx[x.target]);", ""), 'I3-MAXSEC'),
 ('impetuosas: cargan contra estructuras', sub(TU, ".filter(o => !U(s, o.target)?.garr); { const mx", "; { const mx"), 'I4-ESTRUCTURA'),
 ('impetuosas: no se elige objetivo', sub(TU, "if (tg.length > 1) { const an = K.ask(s, o, 'imp'", "if (false) { const an = K.ask(s, o, 'imp'"), 'I5-OBJETIVO'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, fn, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    try: fn(TMP)
    except Exception as e: print(name, '-> NO APLICA', e); res.append((name, 'NO APLICA')); continue
    out = subprocess.run(['node', 'audit/run_oracle14.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
