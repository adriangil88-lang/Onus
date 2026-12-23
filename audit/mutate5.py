# Prueba de mutación del oráculo 5 (contrato de plataforma): rompe el motor en una copia y exige que salte el ID esperado.
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut5_onus'
MUT = [
 ('estado global fuera del estado (dos navegadores divergen)', 'js/turn.js', "export function doOption(D, s, uid, optId, extra = {}) {\n  const u = U(s, uid);", "let __CNT = 0;\nexport function doOption(D, s, uid, optId, extra = {}) {\n  const u = U(s, uid); if (++__CNT % 7 === 0) u.moved = (u.moved || 0) + 0.01;", 'H1-DESINCRONIA'),
 ('valor no serializable en JSON (deshacer/guardar cambia el resultado)', 'js/turn.js', "export function doOption(D, s, uid, optId, extra = {}) {\n  const u = U(s, uid);", "export function doOption(D, s, uid, optId, extra = {}) {\n  const u = U(s, uid); if (u.zz === Infinity) u.moved = (u.moved || 0) + 0.001; if (u.zz === undefined) u.zz = Infinity;", 'H2-REPETIR'),
 ('el motor rechaza una acción legal de la IA', 'js/turn.js', "export function nextPhase(D, s) {", "export function nextPhase(D, s) {\n  if (s.phase === 'shooting' && s.turn === 2) throw new Error('mutante');", 'H3-W-ILEGAL'),
 ('la fase no avanza (atasco)', 'js/turn.js', "export function nextPhase(D, s) {", "export function nextPhase(D, s) {\n  if (s.phase === 'shooting' && s.turn === 2) return;", 'H4-ATASCO'),
 ('decisión con un ajuste previo del jugador', 'js/combat.js', "const an = ask(s, o.owner, 'ele-stand', { u: o.id, foe: u.id }); if (an !== undefined && an !== null) return !!an;", "const pref = s.players[o.owner].fightEle; if (pref === 'never') return false; if (pref === 'always') return true;", 'H5-AJUSTE-PREVIO'),
 ('acción fuera de la red de decisiones humanas', 'js/engine.js', "if (s.ask?.length && a.t !== 'noop') return run", "if (s.ask?.length && a.t !== 'noop' && a.t !== 'flee') return run", 'H5-ELEFANTE'),
 ('peso de la IA que nadie lee', 'js/ai.js', "rallyYes: 1.5, rallyNo: 1, eleYes: 1.5, eleNo: 1,", "rallyYes: 1.5, rallyNo: 1, eleYes: 1.5, eleNo: 1, pesoHuerfano: 1,", 'H3-PESO-MUERTO'),
 ('la IA no es determinista', 'js/ai.js', "export function aiAction(D, s, level = 'medium', W = DEFAULT_W) {", "export function aiAction(D, s, level = 'medium', W = DEFAULT_W) {\n  globalThis.__n = (globalThis.__n || 0) + 1; if (globalThis.__n % 11 === 0) s.rng = (s.rng + 1) >>> 0;", 'H3-DETERMINISTA'),
]
only = sys.argv[1] if len(sys.argv) > 1 else ''
res = []
for name, f, a, b, ids in MUT:
    if only and only not in name: continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    shutil.copytree(SRC, TMP, ignore=shutil.ignore_patterns('.git', 'node_modules'))
    p = os.path.join(TMP, f); t = open(p).read()
    if a not in t: print(name, '-> NO APLICA'); res.append((name, 'NO APLICA')); continue
    open(p, 'w').write(t.replace(a, b, 1))
    env = dict(os.environ, PLAIN='1', NOEV='1', TURNS='9', ASKN='60')
    out = subprocess.run(['node', 'audit/run_oracle5.mjs', '2', '100'], cwd=TMP, env=env, capture_output=True, text=True, timeout=1500).stdout
    sec = out[out.find('VIOLACIONES'):]
    ok = re.search(ids, sec) is not None
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
