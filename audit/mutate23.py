# Prueba de mutación del oráculo 23 (unidades trabadas).
import subprocess, shutil, os, sys, re
SRC = '/home/claude/onus'; TMP = '/tmp/mut23_onus'
def sub(f, a, b):
    def g(root):
        p = os.path.join(root, f); t = open(p).read()
        if a not in t: raise Exception('NO APLICA')
        open(p, 'w').write(t.replace(a, b, 1))
    return g
K = 'js/combat.js'; TU = 'js/turn.js'; CO = 'js/core.js'; MV = 'js/moves.js'
MUT = [
 ('retirada: un dado fijo', sub(TU, "for (let i = 0; i < n; i++) { const r = d6(s); rolls.push(r); if (hit(r, att[0], defv[0])) h++; } for (let i = 0; i < h; i++) { const r = d6(s); wr.push(r); if (hit(r, att[1], defv[1])) w++; }\n      log(s, `Ataque de oportunidad", "for (let i = 0; i < Math.min(n, 1); i++) { const r = d6(s); rolls.push(r); if (hit(r, att[0], defv[0])) h++; } for (let i = 0; i < h; i++) { const r = d6(s); wr.push(r); if (hit(r, att[1], defv[1])) w++; }\n      log(s, `Ataque de oportunidad"), 'R1-RETIRADA'),
 ('retirada: dado de mas', sub(TU, "const n = l.a === e.id ? l.na : l.nb; if (!n) continue; const att = coreRef.attackStats(D, s, e, { contact: true, vs: u });", "const n = (l.a === e.id ? l.na : l.nb) + 1; if (!n) continue; const att = coreRef.attackStats(D, s, e, { contact: true, vs: u });"), 'R1-RETIRADA'),
 ('retirada: sin chequeo de moral', sub(TU, "if (w) { const r = K.applyMoral(D, s, u, {}, {}); if (u.st === 'flee') { dead = true; break; } } }", "}"), 'R1-RETIRADA'),
 ('retirada: sigue trabada', sub(TU, "for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); u.act = true; u.noCharge = true; }", "u.act = true; u.noCharge = true; }"), 'R1-RETIRADA'),
 ('retirada: todo reducido (version anterior)', sub(TU, "u.act = true; u.noCharge = true; } // libro p.25", "u.act = true; if (!u.mode) { u.mode = 'reduced'; u.mvLeft = movePoints(D, s, u) / 2; } u.noCharge = true; } // libro p.25"), 'R1-RETIRADA'),
 ('retirada: puede cargar', sub(TU, "for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); u.act = true; u.noCharge = true; }", "for (const l of M.unitLinks(s, u.id)) M.dropLink(s, l); u.act = true; u.noCharge = false; }"), 'R1-RETIRADA'),
 ('retirada: el enemigo se hiere (replica)', sub(TU, "log(s, `Ataque de oportunidad de ${C(D, e).name}: ${w} heridas`, { kind: 'opp',", "e.wounds += 1; log(s, `Ataque de oportunidad de ${C(D, e).name}: ${w} heridas`, { kind: 'opp',"), 'R1-RETIRADA'),
 ('retirada: bloqueada si puede', sub(TU, "  if (blocked) return out;\n  // envolver", "  // envolver"), 'R1-RETIRADA'),
 ('repliegue: solo la mitad exacta', sub(TU, "for (let d = mvh; d >= 0.5 - 1e-9; d -= 0.5)", "for (let d = mvh; d >= mvh - 1e-9; d -= 0.5)"), 'R2-REPLIEGUE'),
 ('repliegue: mas de la mitad', sub(TU, "const mvh = movePoints(D, s, u) / 2; const fbk", "const mvh = movePoints(D, s, u) / 1.5; const fbk"), 'R2-REPLIEGUE'),
 ('repliegue: el perseguidor siempre llega', sub(TU, "const emv = movePoints(D, s, e); const k = Math.min(1, emv / d); const full = emv >= d - 1e-9;", "const emv = movePoints(D, s, e); const k = 1; const full = true;"), 'R2-REPLIEGUE'),
 ('repliegue: seguir pierde siempre el contacto', sub(TU, "if (full) log(s, `${C(D, e).name} sigue al repliegue`, {});", "if (false) log(s, `${C(D, e).name} sigue al repliegue`, {}); else if (full) M.dropLink(s, l);"), 'R2-REPLIEGUE'),
 ('repliegue: mantener la posicion conserva ampliadas', sub(TU, "l.fresh = false; u.ext = { l: 0, r: 0 }; e.ext = { l: 0, r: 0 }; log(s, `${C(D, e).name} mantiene", "l.fresh = false; log(s, `${C(D, e).name} mantiene"), 'R2-REPLIEGUE'),
 ('repliegue: atravesando unidades', sub(TU, "if (M.inBoard(s, u, fnp) && M.poseFree(s, u, fnp, fbIgn)) out.push", "if (M.inBoard(s, u, fnp)) out.push"), 'R2-REPLIEGUE'),
 ('repliegue: ataque de oportunidad', sub(TU, "const links = M.unitLinks(s, u.id).slice(); const d = o.cost; const bk = G.fwd(u.a);", "const links = M.unitLinks(s, u.id).slice(); const d = o.cost; const bk = G.fwd(u.a); for (const l of links) freeAttack(D, s, U(s, M.other(l, u.id)), u, 1, 'repliegue');"), 'R2-REPLIEGUE'),
 ('acortar: sin ataque gratuito', sub(TU, "if (k) freeAttack(D, s, U(s, M.other(l, u.id)), u, k, 'acortar');", ""), 'R3-ACORTAR'),
 ('acortar: dos dados por marcador', sub(TU, "if (k) freeAttack(D, s, U(s, M.other(l, u.id)), u, k, 'acortar');", "if (k) freeAttack(D, s, U(s, M.other(l, u.id)), u, 2 * k, 'acortar');"), 'R3-ACORTAR'),
 ('recolocar: 180 cambia de sitio', sub(TU, "const prev = G.poseOf(u); u.a = best.cp.pose.a; M.dropLink(s, l);", "const prev = G.poseOf(u); u.x += 1.5; u.a = best.cp.pose.a; M.dropLink(s, l);"), 'R4-RECOLOCAR'),
 ('recolocar: solo si no esta bloqueada', sub(TU, "  if (links.length === 1) { const e1 = U(s, M.other(links[0], u.id)); for (const k of ['L90', 'R90', '180']) if (relocBest(s, u, e1, k)) out.push({ id: 'reloc:' + k, kind: 'reloc', turn: k }); }", "  if (!blocked && links.length === 1) { const e1 = U(s, M.other(links[0], u.id)); for (const k of ['L90', 'R90', '180']) if (relocBest(s, u, e1, k)) out.push({ id: 'reloc:' + k, kind: 'reloc', turn: k }); }"), 'R4-RECOLOCAR'),
 ('recolocar: el enemigo se mueve', sub(TU, "const nl = M.addLink(s, u.id, e.id, tb1, ta1, { init: l.init, fresh: false });", "e.x += 0.5; const nl = M.addLink(s, u.id, e.id, tb1, ta1, { init: l.init, fresh: false });"), 'R4-RECOLOCAR'),
 ('trabada: puede avanzar', sub(TU, "if (M.inLink(s, u)) return engagedOptions(D, s, u);", "if (false) return engagedOptions(D, s, u);"), 'R6-PROHIBIDO'),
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
    out = subprocess.run(['node', 'audit/run_oracle23.mjs', '.'], cwd=TMP, capture_output=True, text=True, timeout=600)
    sec = out.stdout + out.stderr; sec = sec[sec.find('VIOLACIONES'):] if 'VIOLACIONES' in sec else sec
    ok = re.search(ids, sec) is not None or ('Error' in out.stderr)
    res.append((name, 'DETECTADO' if ok else 'NO DETECTADO')); print(name, '->', res[-1][1], flush=True)
print('MUTANTES:', sum(1 for r in res if r[1] == 'DETECTADO'), '/', len(res))
