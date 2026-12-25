# Prueba de mutación del oráculo 35 (repeticiones y decisiones del humano).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut35_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
CB = 'js/combat.js'
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('Ganna: sin limite por turno', sub(CB, " && !usedGen(s, sd.who, k + s.turn);", ";"), 'RR-'),
 ('Ganna: no se marca gastada', sub(CB, "const gUse = (k) => useGen(s, sd.who, k + s.turn);", "const gUse = (k) => {};"), 'RR-'),
 ('repeticion completa: impactos sin recontar', sub(CB, "rolls = successRolls(s, n, 0, 0, prof); hits = rolls.filter(r => ok(r, A, Dd)).length; detail.hitRolls = rolls;", "rolls = successRolls(s, n, 0, 0, prof); detail.hitRolls = rolls;"), 'RR-'),
 ('Agesilao: repite el ultimo dado fallado', sub(CB, "const bad = rolls.findIndex(r => !ok(r, A, Dd)); if (bad >= 0) { const an = ask(s, sd.who, 'rr-die', { n, hits, rolls, A, D: Dd, die: bad, stage: 'hit' });", "const bad = rolls.map(r => !ok(r, A, Dd)).lastIndexOf(true); if (bad >= 0) { const an = ask(s, sd.who, 'rr-die', { n, hits, rolls, A, D: Dd, die: bad, stage: 'hit' });"), 'RR-'),
 ('aviso con defensa equivocada', sub(CB, "ask(s, sd.who, 'rr-hit', { n, hits, rolls, A, D: Dd })", "ask(s, sd.who, 'rr-hit', { n, hits, rolls, A, D: Dd + 1 })"), 'RR-INFO'),
 ('aviso con impactos equivocados', sub(CB, "ask(s, sd.who, 'rr-hit', { n, hits, rolls, A, D: Dd })", "ask(s, sd.who, 'rr-hit', { n, hits: hits + 1, rolls, A, D: Dd })"), 'RR-INFO'),
 # EQUIVALENTE (FUERA35): gFree ya exige que no se haya gastado\n ('Ganna repite heridas tras gastar', sub(CB, "const viaFullW = !sd.rrWound && rrUsed !== true && gFree", "const viaFullW = !sd.rrWound && gFree"), 'RR-'),
 ('Agesilao ofrece sin dados fallados', sub(CB, "const bad = rolls.findIndex(r => !ok(r, A, Dd)); if (bad >= 0) {", "const bad = Math.max(0, rolls.findIndex(r => !ok(r, A, Dd))); if (bad >= 0) {"), 'RR-'),
 ('repeticion de un dado cambia otro', sub(CB, "rolls = rolls.slice(); rolls[bad] = successRolls(s, 1, 0, 0, prof)[0];", "rolls = rolls.slice(); rolls[bad] = successRolls(s, 1, 0, 0, prof)[0]; rolls[(bad + 1) % rolls.length] = d6(s);"), 'RR-'),
 ('repeticion de un dado, ley sesgada (siempre 6)', sub(CB, "rolls[bad] = successRolls(s, 1, 0, 0, prof)[0];", "rolls[bad] = 6;"), 'RR-'),
 ('rechazar gasta la habilidad', sub(CB, "const re = an !== undefined ? !!an : pick(s, Wt.rrYes || 1, Wt.rrNo || 1, (n * rrThr(s) - hits) * 1.6); if (re) { rrUsed = true;", "const re = an !== undefined ? !!an : pick(s, Wt.rrYes || 1, Wt.rrNo || 1, (n * rrThr(s) - hits) * 1.6); if (viaFull) gUse('reroll_full_roll_per_turn'); if (re) { rrUsed = true;"), 'RR-'),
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
    out = subprocess.run(['node', 'audit/run_oracle35.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
