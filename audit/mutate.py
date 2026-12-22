# Prueba de mutación del oráculo: rompe una regla a propósito en una copia del motor y comprueba que el oráculo salta.
import subprocess, shutil, os, sys, re, json
SRC = '/home/claude/onus'; TMP = '/tmp/mut_onus'
MUT = [  # (nombre, fichero, buscar, reemplazar, ID esperado)
 ('moral: igual no pasa', 'js/core.js', "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r === 1 || r < m;", 'MORAL-RESULTADO|MORAL-VALOR'),
 ('moral: 1 no es éxito automático', 'js/core.js', "const ok = (r) => r === 1 || r <= m;", "const ok = (r) => r <= m;", 'MORAL-RESULTADO'),
 ('crítico: el 6 no impacta siempre', 'js/combat.js', "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => (r !== 1 && r + bonus > target);", 'DISP-IMPACTOS|DISP-HERIDAS|CC-IMPACTOS|CC-HERIDAS'),
 ('pifia: el 1 puede impactar', 'js/combat.js', "const ok = (r, bonus, target) => r === 6 || (r !== 1 && r + bonus > target);", "const ok = (r, bonus, target) => r === 6 || (r + bonus > target);", 'DISP-IMPACTOS|DISP-HERIDAS|CC-IMPACTOS|CC-HERIDAS'),
 ('heridas: -1 cada 2 en vez de 3', 'js/core.js', "const pen = Math.floor(u.wounds / 3) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);", "const pen = Math.floor(u.wounds / 2) + (u.st !== 'ok' ? 1 : 0) + (u.noOff ? 1 : 0);", 'CC-IMPACTOS|CC-HERIDAS|DISP-IMPACTOS|DISP-HERIDAS'),
 ('corto alcance: umbral de 1/3', 'js/combat.js', "const dice = (shortR ? 4 : 2) + A.extraDice;", "const dice = (shortR ? 3 : 2) + A.extraDice;", 'DISP-DADOS'),
 ('robo: 2 cartas con orden jugada', 'js/turn.js', "if (p.ordersPlayed > 0) draw(1);", "if (p.ordersPlayed > 0) draw(2);", 'FIN-ROBO|FIN-ROBO-MAZO|FIN-TOPE'),
 ('robo sin orden: 2 en vez de 3', 'js/turn.js', "  else draw(3);", "  else draw(2);", 'FIN-ROBO|FIN-ROBO-MAZO'),
 ('Tanteo activa 3', 'js/turn.js', "case 'tanteo': return 2;", "case 'tanteo': return 3;", 'ORD-LIMITE'),
 ('flanco sin penalización', 'js/core.js', "if (t.left > 0) p += 1; if (t.right > 0) p += 1; if (t.back > 0) p += 2; return p;", "if (t.back > 0) p += 2; return p;", 'CC-IMPACTOS|CC-HERIDAS|MORAL-VALOR'),
 ('Movilización con General herido = 3 (fallo real corregido)', 'js/turn.js', "case 'movilizacion': { const gu = genUnit(s, o, D); return !gu || gu.st === 'flee' ? 3 : ld; }", "case 'movilizacion': return genDown(s, o) ? 3 : ld;", 'SONDA'),
 ('otros enemigos: uno por atacante (fallo real corregido)', 'js/combat.js', "const alliesOnB = Math.min(1,", "const alliesOnB = Math.min(9,", 'CC-IMPACTOS|CC-HERIDAS|MORAL-VALOR'),
 ('mano inicial -1 (fallo real corregido)', 'js/turn.js', "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus);", "const n = Math.max(1, genOf(D, s, o).leadership + s.players[o].leadBonus - 1);", 'INI-MANO'),
 ('muerte sin heridas suficientes', 'js/combat.js', "if (u.wounds >= C(D, u).life", "if (u.wounds >= C(D, u).life + 1", 'VIDA|CC-ELIM|DISP-ELIM'),
 ('falange sin +1/+1', 'js/core.js', "if (u.form === 'falange' && ctx.contact) { A += 1; H += 1; }", "", 'sonda'),
 ('muro +2', 'js/core.js', "if (u.form === 'muro') { Dd += 1; E += 1; }", "if (u.form === 'muro') { Dd += 2; E += 2; }", 'sonda'),
 ('cuadro vs montada +1', 'js/core.js', "Dd += 2; E += 2; } if (ctx.shooting)", "Dd += 1; E += 1; } if (ctx.shooting)", 'sonda'),
 ('cuadro sin -1 a proyectiles', 'js/core.js', "if (ctx.shooting) { Dd -= 1; E -= 1; } }", "}", 'sonda'),
 ('bravura sin -1 defensa', 'js/core.js', "if (u.brav) { Dd -= 1; E -= 1; }", "", 'sonda'),
 ('colina sin +1 ataque', 'js/core.js', "if (ctx.vs && onHill(s, u) && !onHill(s, ctx.vs)) { A += 1; H += 1; }", "", 'sonda'),
 ('bosque sin cobertura', 'js/core.js', "if (inForest(s, u)) { Dd += 1; E += 1; }", "", 'sonda'),
 ('villa vs proyectiles +1 (en vez de +2)', 'js/core.js', "const b = ctx.shooting ? 2 : 1;", "const b = 1;", 'sonda'),
 ('villa: el atacante conserva bono (fallo real corregido)', 'js/combat.js', "atk: who === 'B' });", "});", 'sonda'),
 ('lanceros sin bono vs montada', 'js/core.js', "const n = ((hasAb(D, s, u, 'lanceros') || hasAb(D, s, u, 'sarissas')) ? 1 : 0)", "const n = 0", 'sonda'),
 ('arqueros a caballo no son montados (fallo real corregido)', 'js/core.js', "|a caballo|comagenos/i;", "/i;", 'sonda'),
 ('altura: sin +1 al disparar desde arriba', 'js/combat.js', "- (shortR && shootHigher(s, a, target) ? 1 : 0)", "", 'sonda'),
 ('punta de flecha sin bono en carga', 'js/core.js', "if ((u.form === 'punta' || u.form === 'romb') && ctx.charging && ctx.firstFight) { A += 1; H += 1; }", "", 'sonda'),
 ('embestir sin bono', 'js/core.js', "if (hasAb(D, s, u, 'embestir') && !u.crossed && ctx.charging && ctx.firstFight && ctx.vs && isInf(D, ctx.vs)) { A += 1; H += 1; }", "", 'sonda'),
 ('carga terrible +1/+1', 'js/combat.js', "me.att[0] += 1; me.att[1] += 2; } break;", "me.att[0] += 1; me.att[1] += 1; } break;", 'sonda'),
 ('a cubierto +1/+1', 'js/combat.js', "me.def[0] += 2; me.def[1] += 2; } break;\n      case 'cambia", "me.def[0] += 1; me.def[1] += 1; } break;\n      case 'cambia", 'sonda'),
 ('disparos certeros mínimo 1', 'js/combat.js', "info.minWounds = Math.max(info.minWounds, 2);", "info.minWounds = Math.max(info.minWounds, 1);", 'sonda'),
 ('muchas bajas x3', 'js/combat.js', "me.dmgMul = 2;", "me.dmgMul = 3;", 'sonda'),
 ('grito de batalla sin chequeo', 'js/combat.js', "info.forceCheck.push({ sd: en, mod: -1 });", "", 'sonda'),
 ('zanja sin prioridad del defensor (fallo real corregido)', 'js/combat.js', "if (!p && u === dU && !direct(u) && TR.obstacleBetween(s, u, opp) === 'zanja') p = 1;", "", 'sonda'),
 ('vado +1 solo al impactar (fallo real corregido)', 'js/core.js', "{ A += 1; H += 1; } // defensor en la orilla", "{ A += 1; } // defensor en la orilla", 'sonda'),
 ('montaña no impide disparar (fallo real corregido)', 'js/combat.js', "if (g.mount) return false;", "", 'sonda'),
 ('muralla +1 en vez de +2', 'js/core.js', "const q = s.fort.find(p => p.id === u.garr); let b = 2;", "const q = s.fort.find(p => p.id === u.garr); let b = 1;", 'sonda'),
 ('zanja con ataque envolvente sigue valiendo (fallo real corregido)', 'js/core.js', "ctx.frontOnly !== false &&", "", 'sonda'),
 ('otros enemigos solo del bando del atacante (fallo real corregido)', 'js/combat.js', "return o && o !== aU && isFoe(s, o.owner, dU.owner); }).length); // p.52", "return o && o !== aU && sameTeam(s, o.owner, aU.owner); }).length); // p.52", 'sonda'),
 ('puente de piedra con valores de muralla (fallo real corregido)', 'js/terrain.js', "dur: stone ? 8 : 7, res: stone ? 8 : 7", "dur: stone ? 7 : 6, res: stone ? 8 : 7", 'sonda'),
 ('infantería no puede incendiar (fallo real corregido)', 'js/fort.js', "structTargets(D, s, u, 'fire').filter", "structTargets(D, s, u, 'melee').filter", 'sonda'),
 ('la puerta de piedra no se incendia (fallo real corregido)', 'js/fort.js', "return q && (q.mat === 'madera' || q.t === 'gate') && !u.ram", "return q && q.mat === 'madera' && !u.ram", 'sonda'),
 ('el escalador sigue subiendo arriba (fallo real corregido)', 'js/fort.js', "if (u.climb.lvl >= heightOf(q)) continue; // ya está arriba", "// ya está arriba", 'sonda'),
 ('ariete con 3 dados', 'js/fort.js', "const secs = u.ram ? 4 :", "const secs = u.ram ? 3 :", 'sonda'),
 ('ariete sin +1/+1', 'js/fort.js', "if (u.ram) { A = Math.min(5, A + 1); H = Math.min(5, H + 1); }", "", 'sonda'),
 ('artillería a corta distancia con 3 dados', 'js/fort.js', "dice: d <= c.rng[1] / 2 ? 4 : 2", "dice: d <= c.rng[1] / 2 ? 3 : 2", 'sonda'),
 ('crítico de daño a estructura no duplica', 'js/fort.js', "if (ok(r, Math.max(1, H))) dmg += r === 6 ? 2 : 1; }", "if (ok(r, Math.max(1, H))) dmg += 1; }", 'sonda'),
 ('la estructura se derrumba un punto antes', 'js/fort.js', "if (q.dmg >= q.res) { q.alive = false; log(s, `¡La ${nm} se derrumba!`", "if (q.dmg >= q.res - 1) { q.alive = false; log(s, `¡La ${nm} se derrumba!`", 'sonda'),
 ('fuego daña antes de tiempo', 'js/fort.js', "if (q.alive && teamOf(s, owner) !== qown(s, q) && q.fireNew) { q.fire = (q.fire || 0) + q.fireNew; q.fireNew = 0; }", "if (q.alive && q.fireNew) { q.fire = (q.fire || 0) + q.fireNew; q.fireNew = 0; }", 'sonda'),
 ('fuego melé con todas las secciones', 'js/fort.js', "dice: x.dice - 1, mode: 'fire'", "dice: x.dice, mode: 'fire'", 'sonda'),
 ('muralla de madera con Dureza 7', 'js/fort.js', "const MAT = { madera: { wall: [6, 7],", "const MAT = { madera: { wall: [7, 7],", 'sonda'),
 ('daño colateral contra Defensa 1', 'js/fort.js', "const E = C(D, occ).def[1] + (occ.hero ? 1 : 0) + 3;", "const E = C(D, occ).def[0] + (occ.hero ? 1 : 0) + 3;", 'sonda'),
 ('terreno difícil: se dobla todo el movimiento (fallo real corregido)', 'js/moves.js', "if (segs) for (const [a0, b0] of segs) cost += TR.difficultLen(s, a0, b0, u.ign);", "if (segs && dT) cost += cost;", 'sonda'),
 ('la carga no paga terreno difícil (fallo real corregido)', 'js/moves.js', "+ TR.difficultLen(s, start, pose, u.ign); // el terreno", "; // el terreno", 'sonda'),
 ('el vado no es terreno difícil', 'js/terrain.js', "export const DIFFICULT = ['forest', 'ford', 'villa', 'abrojos'];", "export const DIFFICULT = ['forest', 'villa', 'abrojos'];", 'sonda'),
 ('la zanja no es movimiento limitado', 'js/terrain.js', "touches(s, from, 'zanja') || touches(s, to, 'zanja')) return 2;", "false) return 2;", 'sonda'),
 ('visibilidad: sin -1 a más de 2 UD', 'js/combat.js', "(s.cfg.opts?.vis && tgeo.dist > 2 ? 1 : 0)", "0", 'DISP-TIRADA|DISP-DADOS|sonda'),
 ('visibilidad: se puede disparar a más de 6 UD', 'js/combat.js', "if (s.cfg.opts?.vis && g.dist > 6) return false;", "", 'DISP-VIS-ALCANCE|DISP-ALCANCE|sonda'),
 ('niebla: disparar a oculta sin -1/-1', 'js/combat.js', "+ (wasHid ? 1 : 0); // unidad", "; // unidad", 'sonda'),
 ('niebla: revela a la mitad de distancia', 'js/engine.js', "G.distUnitToUnit(u, o) <= N))", "G.distUnitToUnit(u, o) <= N / 2))", 'FOG-VISIBLE|sonda'),
 ('flancos protegidos sin bono', 'js/core.js', "      m += sides.size; }", "      m += 0; }", 'MORAL-VALOR|sonda'),
 ('flancos protegidos: amiga a 0,8 UD cuenta', 'js/core.js', "G.distUnitToUnit(u, o) < 0.4) { const sd", "G.distUnitToUnit(u, o) < 0.8) { const sd", 'MORAL-VALOR|sonda'),
 ('dromedarios: sin terror a los caballos', 'js/combat.js', "(!!s.cfg.opts?.dromedarios && isCamel(D, x)", "(false && isCamel(D, x)", 'MORAL-VALOR|sonda'),
 ('dromedarios: los elefantes también se asustan (fallo real corregido)', 'js/combat.js', "isMounted(D, y) && !C(D, y).ele && !isCamel(D, y)", "isMounted(D, y) && !isCamel(D, y)", 'sonda'),
 ('abrojos: 5 hiere (en vez de 6)', 'js/turn.js', "rolls.push(r); if (r === 6) w++;", "rolls.push(r); if (r >= 5) w++;", 'TER-ABROJOS-HERIDAS|sonda'),
 ('abrojos: un dado por unidad, no por sección', 'js/turn.js', "for (let i = 0; i < n; i++) { const r = d6(s); rolls.push(r);", "for (let i = 0; i < 1; i++) { const r = d6(s); rolls.push(r);", 'TER-ABROJOS-DADOS|sonda'),
 ('abrojos: solo la sección central (fallo real corregido)', 'js/terrain.js', "for (const e of [-0.5, 0, 0.5])", "for (const e of [0])", 'TER-ABROJOS-SECCIONES|sonda'),
 ('romper línea: -1 en vez de -2', 'js/combat.js', "((u === aU && gotA > gotB) || (u === dU && gotB > gotA))) mod -= 2;", "((u === aU && gotA > gotB) || (u === dU && gotB > gotA))) mod -= 1;", 'sonda'),
 ('romper línea: también en empate', 'js/combat.js', "const loser = gotA > gotB ? aU : gotB > gotA ? dU : null;", "const loser = gotA >= gotB ? aU : dU;", 'sonda'),
 ('quebrar moral sin efecto', 'js/combat.js', "if (tw > 0 && q.en.u.st === 'ok') q.en.u.st = 'broken'; }", "}", 'sonda'),
 ('terreno inestable sin efecto', 'js/combat.js', "if (info.unstable) for (const u of [aU, dU]) if (u.st === 'ok') { u.st = 'broken'; }", "", 'sonda'),
 ('héroes: también en empate', 'js/combat.js', "if (gotA < gotB) aU.hero = true; else if (gotB < gotA) dU.hero = true;", "if (gotA <= gotB) aU.hero = true; else dU.hero = true;", 'sonda'),
 ('veteranos: asciende el perdedor', 'js/combat.js', "const won = (p.u === aU && gotA < gotB) || (p.u === dU && gotB < gotA);", "const won = (p.u === aU && gotA > gotB) || (p.u === dU && gotB > gotA);", 'sonda'),
 ('sin cuartel: una sola ronda', 'js/combat.js', "const rounds = info.twoRounds ? 2 : 1;\n", "const rounds = 1;\n", 'sonda'),
 ('aguantad no pasa el chequeo', 'js/combat.js', "case 'aguantad': me.autoPass = true; break;", "case 'aguantad': break;", 'sonda'),
 ('bajas de oficiales sin marcador', 'js/combat.js', "if (caused) b.en.u.noOff = true; }", "}", 'sonda'),
 ('perros de guerra sin efecto', 'js/combat.js', "if (type === 'melee') info.preBreak.push(en); break;", "break;", 'sonda'),
 ('emboscada con una sola unidad', 'js/combat.js', "if (cnt >= 2) { wound(D, s, t.u, 1);", "if (cnt >= 1) { wound(D, s, t.u, 1);", 'sonda'),
]
only = sys.argv[1:] 
res = []
for name, f, a, b, ids in MUT:
    if only and not any(o in name for o in only): continue
    if os.path.exists(TMP): shutil.rmtree(TMP)
    os.makedirs(TMP)
    for d in ('js', 'data', 'audit'): shutil.copytree(f'{SRC}/{d}', f'{TMP}/{d}', ignore=shutil.ignore_patterns('*.csv'))
    src = open(f'{TMP}/{f}').read()
    if a not in src: res.append((name, 'NO SE PUDO APLICAR (texto no encontrado)')); continue
    open(f'{TMP}/{f}', 'w').write(src.replace(a, b, 1))
    out = subprocess.run(['node', 'audit/run_oracle.mjs', os.environ.get('MUTN', '10'), os.environ.get('MUTS', '5000')], cwd=TMP, env={**os.environ, 'PLAIN': '1', 'NOEV': '1', 'SKIPORD': '35'}, capture_output=True, text=True, timeout=280).stdout
    m = re.search(r'VIOLACIONES: (.*)', out, re.S); v = m.group(1) if m else ''
    hit = [i for i in ids.split('|') if f'"{i}"' in v]
    pr = subprocess.run(['node', 'audit/oracle_probe.mjs'], cwd=TMP, capture_output=True, text=True, timeout=420)
    if pr.returncode != 0: hit.append('SONDA')
    res.append((name, 'DETECTADO ' + ','.join(hit) if hit else 'NO DETECTADO — el oráculo no cubre esta regla'))
    print(res[-1], flush=True)
