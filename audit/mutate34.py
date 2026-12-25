# Prueba de mutación del oráculo 34 (estadístico).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut34_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
CB = 'js/combat.js'
EN = 'js/engine.js'; K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'; TE = 'js/terrain.js'
MUT = [
 ('d6: 6 menos probable', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => 1 + Math.floor(rnd(s) * 5.4);"), 'ST-D6'),
 ('d6: 6 más probable', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => Math.min(6, 1 + Math.floor(rnd(s) * 6.35));"), 'ST-D6'),
 ('d6: repite el dado anterior a menudo', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => { if (s._l && rnd(s) < 0.2) return s._l; return (s._l = 1 + Math.floor(rnd(s) * 6)); };"), 'ST-D6'),
 ('rnd: sin mezcla final (correlacion entre semillas)', sub(CO, "return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }", "return ((t >>> 0) % 4096) / 4096 * 0.5 + 0.5 * ((t >>> 14) & 1023) / 1024; }"), 'ST-'),
 ('hit: el 6 no siempre impacta', sub(CB, "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => (r !== 1 && r + bonus > target);"), 'ST-'),
 ('hit: el 1 a veces impacta', sub(CB, "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => r === 6 || (r + bonus > target + (r === 1 ? 0 : 0) && (r !== 1 || bonus > 2));"), 'ST-'),
 ('hit: umbral >= en vez de >', sub(CB, "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus >= target);"), 'ST-'),
 ('moral: r < m', sub(CO, "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r === 1 || r < m;"), 'ST-MORAL'),
 ('moral: el 1 no siempre pasa', sub(CO, "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r <= m;"), 'ST-MORAL'),
 ('shuffle ingenuo (sesgado)', sub(CO, "const j = Math.floor(rnd(s) * (i + 1));", "const j = Math.floor(rnd(s) * arr.length);"), 'ST-MAZO'),
 ('shuffle: no mueve la primera posicion', sub(CO, "for (let i = arr.length - 1; i > 0; i--) { const j", "for (let i = arr.length - 1; i > 1; i--) { const j"), 'ST-MAZO'),
 ('mazo: no se baraja el descarte', sub(CB, "s.deckDraw = shuffle(s, s.deckDiscard);", "s.deckDraw = s.deckDiscard.slice();"), 'ST-MAZO'),
 ('mazo: pierde una carta al reciclar', sub(CB, "s.deckDraw = shuffle(s, s.deckDiscard);", "s.deckDraw = shuffle(s, s.deckDiscard.slice(1));"), 'ST-MAZO'),
 ('semilla: se ignoran los bits bajos', sub(CO, "rng: (cfg.seed ?? Date.now()) >>> 0,", "rng: ((cfg.seed ?? Date.now()) >>> 3) >>> 0,"), 'ST-SEMILLA'),
 ('no determinista: mezcla Math.random', sub(CO, "export function rnd(s) { s.rng = (s.rng + 0x6D2B79F5) >>> 0;", "export function rnd(s) { s.rng = (s.rng + 0x6D2B79F5 + (Math.random() < 0.0005 ? 1 : 0)) >>> 0;"), 'ST-SEMILLA'),
 ('Profesionales no repite los 1', sub(CB, "if (prof) rolls = rolls.map(r => r === 1 ? d6(s) : r);", ""), 'ST-MELEE|ST-HABILIDAD'),
 ('Mortal no duplica la herida', sub(CB, "(kind === 'melee' ? sd.mortal : sd.precision)", "false"), 'ST-MELEE|ST-HABILIDAD'),
 # EQUIVALENTE (documentado en FUERA34): sideBuild ya anula la precision en melee
 ('Precision duplica tambien en melee', sub(CB, "(kind === 'melee' ? sd.mortal : sd.precision)", "(sd.mortal || sd.precision)"), 'ST-MELEE|ST-HABILIDAD'),
 ('recoverFlee: supera con un 2', sub(CB, "const r = moralCheck(D, s, u, {}); let pass = r.pass;", "const r = moralCheck(D, s, u, {}); let pass = r.pass || r.r === 2;"), 'ST-RECUPERA'),
 ('general repite moral sin limite', sub(CO, " && !p.usedOnce['rm' + s.turn]) { p.usedOnce['rm' + s.turn] = 1;", ") { p.usedOnce['rm' + s.turn] = 1;"), 'ST-GENERAL'),
 ('general ignora todos los fallos', sub(CO, "&& !p.usedOnce.ifm) { p.usedOnce.ifm = 1;", ") { p.usedOnce.ifm = 1;"), 'ST-GENERAL'),
 ('huida: sin -2 en defensa', sub(CO, "if (u.forced || u.st === 'flee') pen = 2 + (ctx.others ? 1 : 0);", "if (u.forced) pen = 2 + (ctx.others ? 1 : 0);"), 'ST-MELEE|ST-'),
 ('rnd: bits 16-19 a cero', sub(CO, "return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }", "return ((((t ^ (t >>> 14)) >>> 0) & 0xFFF0FFFF) >>> 0) / 4294967296; }"), 'ST-SESGO'),
 ('rnd: incremento par (periodo corto)', sub(CO, "0x6D2B79F5", "0x6D2B79F4"), 'ST-SESGO'),
 ('rnd: Math.random en el motor', sub(CO, "export const d6 = (s) => 1 + Math.floor(rnd(s) * 6);", "export const d6 = (s) => 1 + Math.floor((Math.random() < 0.0001 ? Math.random() : rnd(s)) * 6);"), 'ST-'),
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
    out = subprocess.run(['node', 'audit/run_oracle34.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
