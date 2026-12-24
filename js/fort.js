// Fortaleza (línea amurallada del defensor): muros, puerta y torres con Dureza/Resistencia (terrain.txt, caps. IV-V).
// Versión jugable: estructuras bloqueantes que se dañan con disparos y ataques cuerpo a cuerpo; sin escalada ni ocupación de muros.
import * as G from './geom.js';
import { C, U, d6, log, attackStats, defStats, hasAb, teamOf } from './core.js';
import * as K from './combat.js';

const MAT = { madera: { wall: [6, 7], tower: [7, 8], gate: [5, 5] }, piedra: { wall: [7, 8], tower: [8, 9], gate: [6, 6] } };
export const MATW = MAT;
// Coste en puntos (resumen de costes): muro 40, puerta 30, torre 80; piedra el doble. Atacante: torre de asedio 100, ariete 40 (máx. 5)
export const FORT_DEFAULT = { mat: 'madera', segs: 7, towers: 2, siege: true, rams: 2 };
export function fortCost(cfg0, W = 14) {
  const cfg = { ...FORT_DEFAULT, ...cfg0 }; const segs = Math.max(3, Math.min(Math.floor(W / 2), cfg.segs)); const towers = Math.max(0, Math.min(segs - 2, cfg.towers)); const walls = segs - 1 - towers;
  return { def: (walls * 40 + 30 + towers * 80) * (cfg.mat === 'piedra' ? 2 : 1), atk: (cfg.siege ? 100 : 0) + Math.min(5, cfg.rams) * 40 };
}
// Ciudad amurallada rectangular (libro de campañas): b = { cols, rows, y (borde superior), cx, left:[...], right:[...], gate:'front'|null, atkAround }
function genBox(s, cfg, mat, m) {
  const b = cfg.box, seg = 2, th = 0.4, out = []; let id = 0; const cols = b.cols, rows = b.rows, W = s.W, cx = b.cx ?? W / 2, x0 = cx - cols * seg / 2, yT = b.y, yB = yT + rows * seg;
  const mk = (t, x, y, w, h, face) => { const dm = m[t]; out.push({ id: ++id, t, x, y, w, h, dur: dm[0], res: dm[1], dmg: 0, alive: true, owner: 1, mat, face }); };
  const row = (yy, face, front) => { for (let i = 0; i < cols; i++) { const x = x0 + i * seg; const corner = i === 0 || i === cols - 1;
    if (corner) mk('tower', x, front ? yy - 0.9 : yy - 0.45, seg, 1.3, face); else if (front && b.gate !== null && i === Math.floor(cols / 2)) mk('gate', x, yy, seg, th, face); else mk('wall', x, yy, seg, th, face); } };
  row(yT + 0.0, -Math.PI / 2, false); row(yB - th, Math.PI / 2, true);
  const side = (arr, x, face) => { const n = rows - 2; for (let k = 0; k < n; k++) { const t = (arr && arr[k]) || 'wall'; const dm = t === 'gate' ? 'gate' : 'wall'; mk(dm, x, yT + seg * (k + 1) - 0.0 + 0.0, th, seg, face); } };
  side(b.left, x0 - th / 2 + 0.2, Math.PI); side(b.right, x0 + cols * seg - th / 2 - 0.2, 0);
  const zones = { def: { y0: yT + 0.4, y1: yB - th, x0: x0 + 0.4, x1: x0 + cols * seg - 0.4 } };
  if (b.atkAround) zones.atk = { y0: yT - 0.5, y1: yB + 0.5, x0: 0, x1: W };
  if (cfg.siege) out.push({ id: ++id, t: 'siege', x: (W - seg) / 2 + 3, y: Math.max(12.0, yB + 4), w: seg, h: 1.3, dur: 6, res: 7, dmg: 0, alive: true, owner: 0, mat: 'madera', mobile: true });
  s.fortCfg = { ...cfg, rams: Math.min(5, cfg.rams), zones };
  return out;
}
export function genFort(s, seed, cfg0) {
  const cfg = { ...FORT_DEFAULT, ...(cfg0 || {}) }; if (!cfg0) cfg.mat = (seed & 1) ? 'piedra' : 'madera';
  const mat = cfg.mat; const m = MAT[mat]; if (cfg.box) return genBox(s, cfg, mat, m); const W = s.W, y = 5.15, th = 0.4; const out = []; let id = 0;
  const seg = 2; const n = Math.max(3, Math.min(Math.floor(W / seg), cfg.segs)); const gx = Math.floor(n / 2);
  const towers = new Set(); const nt = Math.max(0, Math.min(n - 2, cfg.towers));
  for (let k = 0; k < nt; k++) { let i = Math.round((k + 0.5) * n / nt - 0.5); if (!cfg0 && nt === 2) i = k ? n - 1 - Math.floor(n / 4) : Math.floor(n / 4); if (i === gx) i = Math.min(n - 1, i + 1); while (towers.has(i) || i === gx) i = (i + 1) % n; towers.add(i); }
  for (let i = 0; i < n; i++) {
    const x = (W - n * seg) / 2 + i * seg;
    if (i === gx) out.push({ id: ++id, t: 'gate', x, y, w: seg, h: th, dur: m.gate[0], res: m.gate[1], dmg: 0, alive: true, owner: 1, mat });
    else if (towers.has(i)) out.push({ id: ++id, t: 'tower', x, y: y - 0.45, w: seg, h: 1.3, dur: m.tower[0], res: m.tower[1], dmg: 0, alive: true, owner: 1, mat });
    else out.push({ id: ++id, t: 'wall', x, y, w: seg, h: th, dur: m.wall[0], res: m.wall[1], dmg: 0, alive: true, owner: 1, mat });
  }
  if (cfg.siege) out.push({ id: ++id, t: 'siege', x: (W - seg) / 2 + 3, y: 12.0, w: seg, h: 1.3, dur: 6, res: 7, dmg: 0, alive: true, owner: 0, mat: 'madera', mobile: true });
  s.fortCfg = { ...cfg, rams: Math.min(5, cfg.rams) };
  return out;
}
// Dueño efectivo de una pieza: las atalayas son neutrales y pertenecen al bando de su ocupante
const qown = (s, q) => { if (!q.neutral) return q.owner; const o = s.units.find(u => u.garr === q.id && u.st !== 'dead'); return o ? teamOf(s, o.owner) : -1; };
const near = (p, q) => ({ x: Math.max(q.x, Math.min(q.x + q.w, p.x)), y: Math.max(q.y, Math.min(q.y + q.h, p.y)) });
// ¿la huella de la unidad toca una pieza viva? (muestreo 5x5)
// puerta abrible: los defensores la atraviesan (movimiento limitado) mientras ningún enemigo la bloquee en contacto; se cierra tras cruzarla
export function gateOpenFor(s, q, u) {
  if (!u || q.t !== 'gate' || teamOf(s, u.owner) !== q.owner) return false;
  const e = { x: q.x - 0.45, y: q.y - 0.45, w: q.w + 0.9, h: q.h + 0.9 };
  return !s.units.some(o => o.placed && o.st !== 'dead' && o !== u && teamOf(s, o.owner) !== q.owner && !o.garr && o.x >= e.x - 0.6 && o.x <= e.x + e.w + 0.6 && o.y >= e.y - 0.6 && o.y <= e.y + e.h + 0.6 && Math.hypot(near(G.frontCenter(o), q).x - G.frontCenter(o).x, near(G.frontCenter(o), q).y - G.frontCenter(o).y) < 0.45);
}
export function gateTouch(s, pose, u) { // ¿la pose toca una puerta viva?
  if (!s.fort) return false; const f = G.fwd(pose.a), r = G.right(pose.a);
  for (const q of s.fort) { if (!q.alive || q.t !== 'gate') continue; const e = { x: q.x - 0.02, y: q.y - 0.02, w: q.w + 0.04, h: q.h + 0.04 };
    for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) { const p = { x: pose.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: pose.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 }; if (p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h) return true; } }
  return false;
}
export function blocksPose(s, pose, margin = 0.02, u = null, strict = false) {
  if (!s.fort) return false; const f = G.fwd(pose.a), r = G.right(pose.a);
  for (const q of s.fort) { if (!q.alive || (u && u.garr === q.id)) continue; if (!strict && gateOpenFor(s, q, u)) continue; const e = { x: q.x - margin, y: q.y - margin, w: q.w + 2 * margin, h: q.h + 2 * margin };
    for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) { const p = { x: pose.x + r.x * i * G.UNIT_W / 2 + f.x * j * G.UNIT_D / 2, y: pose.y + r.y * i * G.UNIT_W / 2 + f.y * j * G.UNIT_D / 2 }; if (p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h) return true; } }
  return false;
}
// objetivos estructurales: mode 'melee' (frente a <=0.35 UD) o 'shoot' (alcance; no a la puerta)
// distancia mínima del frente de una unidad (en una pose) a una estructura viva enemiga (para la IA)
export function structDist(s, u, pose) {
  if (!s.fort) return 1e9; const t = { ...u, ...pose }; const from = G.frontCenter(t); let best = 1e9;
  for (const q of s.fort) { if (!q.alive || qown(s, q) === teamOf(s, u.owner)) continue; const p = near(from, q); const d = Math.hypot(p.x - from.x, p.y - from.y); if (d < best) best = d; }
  return best;
}
export function structTargets(D, s, u, mode) {
  const out = []; if (u.st === 'dead') return out; const c = C(D, u); const from = G.frontCenter(u);
  for (const q of allPieces(s)) {
    if (!q.alive || qown(s, q) === teamOf(s, u.owner)) continue; if (q.t === 'bridge' && mode !== 'shoot') continue; const p = near(from, q); const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (!G.inFrontHalf(u, p)) continue;
    // Solo pueden dañar estructuras: artillería de asedio (disparo) y elefantes (cuerpo a cuerpo, solo madera o puerta)
    if (mode === 'shoot' && !c.art) continue; if (mode === 'melee' && !(u.ram || (c.ele && (q.mat === 'madera' || q.t === 'gate')))) continue;
    if (mode === 'fire' && (u.ram || c.ele || c.art)) continue; // prender fuego: cualquier unidad cuerpo a cuerpo con antorchas (terrain p.27), no arietes ni elefantes ni artillería
    if (mode === 'melee' || mode === 'fire') { if (d > 0.52) continue; const secs = u.ram ? 4 : Math.max(1, Math.min(4 + (u.ext?.l || 0) + (u.ext?.r || 0), Math.ceil(Math.min(G.UNIT_W, q.w + 0.4) / 0.5 - 1e-9))); out.push({ piece: q.id, t: q.t, dist: +d.toFixed(2), dice: secs }); }
    else { if (q.t === 'gate') continue; if (d > c.rng[1] + 1e-9) continue; out.push({ piece: q.id, t: q.t, dist: +d.toFixed(2), dice: d <= c.rng[1] / 2 ? 4 : 2 }); }
  }
  return out;
}
// Tirada contra estructura: impactar superando Dureza, repetir tirada superando Dureza -> 1 daño. Dos 1 seguidos: pifia (no modelada).
// Derrumbe (libro de terrenos, págs. 17 y 28): en una torre o estructura cerrada (villa) la unidad que hay dentro es destruida; en un tramo de muralla el defensor recibe
// automáticamente 1 de daño por cada sección de su unidad en contacto y hace el chequeo de moral (después de los daños colaterales de cada impacto, pág. 25)
function collapseOccupant(D, s, q, occ, why) {
  if (!occ) return;
  if (q.t === 'tower' || q.t === 'villa') { K.kill(D, s, occ, why); return; }
  const n = Math.max(1, Math.min(4, Math.ceil(Math.min(G.UNIT_W, q.w) / 0.5 - 1e-9))); occ.garr = null; breakLinks(s, occ);
  log(s, `${C(D, occ).name} cae de la estructura derrumbada: ${n} heridas (1 por sección en contacto)`, { kind: 'collapse', u: occ.id, n });
  K.wound(D, s, occ, n, 'muro derrumbado'); if (occ.st !== 'dead') K.applyMoral(D, s, occ, {});
}
export function attackStruct(D, s, u, pieceId, mode) {
  const q = pieceById(s, pieceId); if (!q || !q.alive) throw new Error('estructura inexistente');
  const tg = structTargets(D, s, u, mode).find(x => x.piece === pieceId); if (!tg) throw new Error('estructura fuera de alcance');
  let [A, H] = attackStats(D, s, u, mode === 'shoot' ? { shooting: true } : { contact: true }); if (u.ram) { A = Math.min(5, A + 1); H = Math.min(5, H + 1); } const prof = hasAb(D, s, u, 'profesionales');
  let fumbles = 0;
  const roll = () => { let r = d6(s); if ((prof || mode === 'shoot') && r === 1) { r = d6(s); if (r === 1 && mode === 'shoot') fumbles++; } return r; }; // artillería: repite el 1; segundo 1 = gran error de disparo
  const ok = (r, b) => r === 6 || (r !== 1 && r + b > q.dur);
  let hits = 0, dmg = 0; const hr = [], wr = []; for (let i = 0; i < tg.dice; i++) { const r = roll(); hr.push(r); if (ok(r, Math.max(1, A))) hits += r === 6 ? 2 : 1; } // crítico: 6 = doble impacto
  for (let i = 0; i < hits; i++) { const r = roll(); wr.push(r); if (ok(r, Math.max(1, H))) dmg += r === 6 ? 2 : 1; } // crítico: 6 = 2 de daño
  for (let i = 0; i < fumbles; i++) { // gran error: tirada para herir contra una unidad amiga a menos de 2 UD (elige el contrario: la más cara)
    const fr = s.units.filter(x => x !== u && x.st !== 'dead' && x.placed && teamOf(s, x.owner) === teamOf(s, u.owner) && Math.hypot(x.x - u.x, x.y - u.y) < 2 + 0.5 && !x.gen);
    if (!fr.length) { log(s, `${C(D, u).name}: disparo fallido (gran error sin amigos cerca)`, {}); continue; }
    fr.sort((a, b) => (C(D, b).cost || 0) - (C(D, a).cost || 0)); const v = fr[0]; const H1 = Math.max(1, H); const def2 = D && C(D, v).def ? C(D, v).def[1] + (v.hero ? 1 : 0) : 4; const r = d6(s);
    const w = (r === 6 || (r !== 1 && r + H1 > def2)) ? 1 : 0; log(s, `¡Gran error de disparo! ${C(D, u).name} hiere a su propia ${C(D, v).name}: ${w ? '1 herida' : 'sin efecto'}`, {}); if (w) K.wound(D, s, v, 1, 'fuego amigo');
  }
  q.dmg += dmg; if (mode === 'shoot') u.shot = true; else u.fought = true;
  const nm = { wall: 'muralla', gate: 'puerta', tower: 'torre', bridge: 'puente', villa: 'villa' }[q.t];
  log(s, `${C(D, u).name} ${mode === 'shoot' ? 'dispara a' : 'ataca'} ${q.t === 'bridge' ? 'el' : 'la'} ${nm} (${tg.dice} dados): ${hits} impactos, ${dmg} daños (${q.dmg}/${q.res})`, { kind: 'struct', atk: u.id, piece: q.id, mode, dice: tg.dice, hr, wr, hits, dmg, dmgTot: q.dmg });
  (s.markers.structs = s.markers.structs || []).push({ atk: u.id, piece: q.id });
  if (q.t === 'bridge') { bridgeHit(D, s, q, dmg); return dmg; }
  if (dmg) collateral(D, s, q, dmg, (x, w) => K.kill(D, s, x, w), (x, w) => K.wound(D, s, x, w, 'daño colateral'));
  if (q.dmg >= q.res) { q.alive = false; log(s, `¡La ${nm} se derrumba!`, { kind: 'struct-down', piece: q.id });
    spreadFire(D, s, q);
    collapseOccupant(D, s, q, occupantOf(s, q.id), q.t === 'villa' ? 'villa derrumbada' : 'torre derrumbada');
    for (const c of s.units.filter(x => x.climb && x.climb.piece === q.id)) c.climb = null;
  }
  return dmg;
}

// ---------- Guarnición, escalada y combate en estructuras ----------
export const heightOf = (q) => (q.t === 'tower' || q.t === 'siege' ? 2 : 1);
// ¿está el punto dentro del recinto de la fortaleza (lado defensor)?
export function insideFort(s, p) {
  if (!s.fort || !s.fort.length) return false; const z = s.fortCfg?.zones?.def; if (s.fortCfg?.box && z) return p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1;
  const w = s.fort.find(q => q.t === 'wall' || q.t === 'gate'); if (!w) return false; return s.fort[0].owner ? p.y < w.y : p.y > w.y + w.h;
}
export const allPieces = (s) => [...(s.fort || []), ...(s.terrain || []).filter(q => (q.t === 'bridge' || q.t === 'villa') && q.alive !== false)];
export const pieceById = (s, id) => allPieces(s).find(q => q.id === id);
export const occupantOf = (s, id) => { const v = (s.terrain || []).find(q => q.id === id && q.t === 'villa'); if (v) return s.units.find(u => u.st !== 'dead' && u.placed && u.x >= v.x && u.x <= v.x + v.w && u.y >= v.y && u.y <= v.y + v.h); return s.units.find(u => u.garr === id && u.st !== 'dead'); };
export function garrisonPose(q, owner) {
  const o = q.face != null ? q.face : owner ? Math.PI / 2 : -Math.PI / 2; const cx = q.x + q.w / 2;
  if (q.face != null && q.t !== 'tower' && q.t !== 'siege' && q.h > q.w) return { x: q.x + q.w / 2, y: q.y + q.h / 2, a: o };
  if (q.t === 'tower' || q.t === 'siege') return { x: cx, y: q.y + q.h / 2, a: o };
  return { x: cx, y: owner ? q.y + q.h - G.UNIT_D / 2 + 0.05 : q.y + G.UNIT_D / 2 - 0.05, a: o };
}
function putOn(D, s, u, q) { if (C(D, u).mounted && s.cfg.dismWall) u.dism = true; const p = garrisonPose(q, teamOf(s, u.owner)); u.x = p.x; u.y = p.y; u.a = p.a; u.garr = q.id; u.climb = null; u.form = null; u.brav = false; u.ext = { l: 0, r: 0 }; }
// Despliegue de la fortaleza: tiradores y tropas ligeras en torres, infantería en muros (una unidad por sección)
export function autoGarrison(D, s) {
  if (!s.fort || !s.fortCfg) return; const own = s.fort[0]?.owner; const mine = s.units.filter(u => teamOf(s, u.owner) === own && u.placed && u.st !== 'dead' && !(C(D, u).mounted && !wallCav(D, s, u)) && !C(D, u).ele && !C(D, u).art);
  const towers = s.fort.filter(q => q.t === 'tower' && !q.atal), walls = s.fort.filter(q => q.t === 'wall');
  const order = mine.slice().sort((a, b) => (C(D, b).shooter ? 1 : 0) - (C(D, a).shooter ? 1 : 0));
  const taken = new Set(); const take = (q) => { const u = order.find(x => !taken.has(x.id)); if (!u) return false; taken.add(u.id); putOn(D, s, u, q); return true; };
  for (const q of towers) take(q);
  for (const q of walls.slice().sort((a, b) => Math.abs(a.x - s.W / 2) - Math.abs(b.x - s.W / 2))) { if (taken.size >= Math.max(2, Math.floor(mine.length * 0.6))) break; take(q); }
}
export function climbOptions(D, s, u) {
  if (!s.fort || u.st !== 'ok' || u.climb || u.garr || (C(D, u).mounted && !wallCav(D, s, u)) || C(D, u).art || C(D, u).ele) return [];
  const from = G.frontCenter(u); const out = [];
  for (const q of s.fort) { if (!q.alive || q.fire || q.fireNew || (q.t === 'siege' ? q.owner !== teamOf(s, u.owner) : qown(s, q) === teamOf(s, u.owner))) continue; if (q.atal && !occupantOf(s, q.id)) continue; const p = near(from, q); const d = Math.hypot(p.x - from.x, p.y - from.y); if (d <= 0.52 && G.inFrontHalf(u, p)) out.push({ piece: q.id, t: q.t, mode: 'climb', dist: +d.toFixed(2), dice: 0 }); }
  return out;
}
export function startClimb(D, s, u, pieceId) {
  const q = pieceById(s, pieceId); if (!q || !q.alive) throw new Error('estructura inexistente');
  if (!climbOptions(D, s, u).some(o => o.piece === pieceId)) throw new Error('no puedes escalar ahí');
  u.climb = { piece: pieceId, lvl: 0 }; u.form = null; u.brav = false; u.ext = { l: 0, r: 0 }; u.act = true;
  stones(D, s, u, q); if (u.st === 'dead') return;
  log(s, `${C(D, u).name} comienza a escalar ${{ wall: 'la muralla', gate: 'la puerta', tower: 'la torre' }[q.t]}`, { kind: 'climb', u: u.id });
}
export function breakLinks(s, u) { for (const l of s.links.filter(l => l.fort && (l.a === u.id || l.b === u.id))) s.links.splice(s.links.indexOf(l), 1); }
// Al inicio del turno de su dueño: los escaladores suben un nivel sin necesidad de activarse; al llegar arriba ocupan o combaten
// Piedras: la unidad defensora sin proyectiles que esté sobre la pieza ataca a quien asciende justo debajo con valor de disparo 1(0) (1 dado); +1/+1 por altura
export function stones(D, s, climber, q) {
  const occ = occupantOf(s, q.id); if (!occ || occ.st === 'dead' || climber.st === 'dead' || C(D, occ).shooter || C(D, occ).art) return;
  const att = attackStats(D, s, occ, { shooting: true }); const hi = 1; const A = [Math.max(1, att[0] + hi), Math.max(1, att[1] + hi)];
  const dv = defStats(D, s, climber, { shooting: true, vs: occ, sidePen: 0 });
  const det = K.attackRoll(D, s, { att: A, prof: false, precision: false }, { def: dv }, 1, 'shoot');
  log(s, `${C(D, occ).name} lanza piedras sobre ${C(D, climber).name}: ${det.hits} impactos, ${det.wounds} heridas`, { kind: 'shoot', atk: occ.id, def: climber.id, wounds: det.wounds });
  if (det.wounds) K.wound(D, s, climber, det.wounds, 'piedras');
}
export function advanceClimbs(D, s, owner) {
  for (const u of s.units.filter(x => x.owner === owner && x.climb && x.st !== 'dead')) {
    const q = pieceById(s, u.climb.piece); if (!q || !q.alive) { u.climb = null; continue; }
    if (u.st !== 'ok') { u.climb = null; continue; }
    if (u.climb.lvl >= heightOf(q)) continue; // ya está arriba (combatiendo): no sigue subiendo
    u.climb.lvl++; log(s, `${C(D, u).name} sube a nivel ${u.climb.lvl}/${heightOf(q)}`, { kind: 'climb', u: u.id }); if (u.climb.lvl < heightOf(q)) { stones(D, s, u, q); if (u.st === 'dead') continue; }
    if (u.climb.lvl >= heightOf(q)) {
      const occ = occupantOf(s, q.id);
      if (!occ) { putOn(D, s, u, q); q.boardTurn = s.turn; log(s, `${C(D, u).name} ocupa la estructura`, { kind: 'climb', u: u.id }); }
      else if (teamOf(s, u.owner) === teamOf(s, occ.owner)) { u.climb = null; log(s, `${C(D, u).name} no puede ocupar la estructura: ya la ocupa una unidad aliada`, { kind: 'climb', u: u.id }); }
      else { const n = Math.max(1, Math.min(4, Math.ceil(Math.min(G.UNIT_W, q.w) / 0.5 - 1e-9)));
        s.links.push({ a: u.id, b: occ.id, tb: { front: n, back: 0, left: 0, right: 0 }, ta: { front: n, back: 0, left: 0, right: 0 }, na: n, nb: n, init: u.id, fresh: true, fort: true, piece: q.id }); }
    }
  }
}
// Fin de un combate en estructura: si el ocupante muere o huye, el escalador ocupa la posición
export function afterFortFight(D, s) {
  for (const u of s.units.filter(x => x.climb && x.st !== 'dead')) {
    const q = pieceById(s, u.climb.piece); if (!q) continue; if (u.climb.lvl < heightOf(q)) continue;
    const occ = occupantOf(s, q.id); if (!occ || occ.st === 'flee') { if (occ) occ.garr = null; breakLinks(s, u); putOn(D, s, u, q); log(s, `${C(D, u).name} ocupa la estructura`, { kind: 'climb', u: u.id }); }
  }
}
// Destrucción de estructura: el ocupante de una torre muere; en muros/puertas sufre daño colateral (1 dado por daño contra su 2º valor de defensa)
export function collateral(D, s, q, dmg, killFn, woundFn) {
  const occ = occupantOf(s, q.id); if (!occ) return;
  if (!q.alive && (q.t === 'tower' || q.t === 'villa')) { killFn(occ, 'estructura destruida'); return; }
  const E = C(D, occ).def[1] + (occ.hero ? 1 : 0) + 3; let w = 0; const rolls = []; for (let i = 0; i < dmg; i++) { const r = d6(s); rolls.push(r); if (r === 6 || (r !== 1 && r + 3 > E)) w++; }
  log(s, `Daño colateral a ${C(D, occ).name}: ${w} heridas`, { kind: 'collat', piece: q.id, occ: occ.id, dmg, rolls, w, a2: E - 3 });
  if (w) woundFn(occ, w);
  if (!q.alive) { occ.garr = null; breakLinks(s, occ); }
}

// Arietes: el atacante equipa hasta 2 unidades de infantería (-1 F, no disparan, 4 dados contra estructuras, +1/+1 máx. 5)
export function assignRams(D, s) {
  if (!s.fort || !s.fortCfg) return; const att = 1 - s.fort[0].owner;
  const c = s.units.filter(u => teamOf(s, u.owner) === att && u.placed && !C(D, u).mounted && !C(D, u).art && !C(D, u).ele && !C(D, u).shooter && !u.gen).sort((a, b) => C(D, b).att[0] - C(D, a).att[0]).slice(0, s.fortCfg?.rams ?? 2);
  for (const u of c) { u.ram = true; u.form = null; log(s, `${C(D, u).name} lleva un ariete`, {}); }
  // una unidad de infantería no tiradora empieza dentro de la torre de asedio
  const sg = s.fort.find(q => q.t === 'siege' && q.owner === att && q.alive);
  const rider = sg && s.units.find(u => teamOf(s, u.owner) === att && u.placed && !u.ram && !u.gen && !C(D, u).mounted && !C(D, u).art && !C(D, u).ele && !C(D, u).shooter);
  if (rider) { putOn(D, s, rider, sg); sg.boardTurn = 0; log(s, `${C(D, rider).name} sube a la torre de asedio`, {}); }
}

// Fuego: unidades cuerpo a cuerpo en contacto con madera (n-1 dados, necesita >=2 secciones); el daño se aplica al final de cada turno
export function fireTargets(D, s, u) {
  return structTargets(D, s, u, 'fire').filter(x => { const q = pieceById(s, x.piece); return q && (q.mat === 'madera' || q.t === 'gate') && !u.ram && !C(D, u).ele && x.dice - 1 >= 1; }).map(x => ({ ...x, dice: x.dice - 1, mode: 'fire' }));
}
// Disparo incendiario: tiradores (no honderos ni artillería) contra madera, 1 dado menos; el impacto+daño pone marcadores de fuego (no de daño)
export function fireShootTargets(D, s, u) {
  const c = C(D, u); if (!c.shooter || c.art || /hondero/i.test(c.name || '')) return [];
  return structTargets(D, s, { ...u, art: false }, 'shoot').length ? [] : (() => { const out = []; const from = G.frontCenter(u);
    for (const q of allPieces(s)) { if (!q.alive || qown(s, q) === teamOf(s, u.owner) || q.mat !== 'madera' || q.t === 'gate') continue; const p = near(from, q); const d = Math.hypot(p.x - from.x, p.y - from.y); if (!G.inFrontHalf(u, p) || d > c.rng[1] + 1e-9) continue; const dice = (d <= c.rng[1] / 2 ? 4 : 2) - 1; if (dice >= 1) out.push({ piece: q.id, t: q.t, dist: +d.toFixed(2), dice, mode: 'fshoot' }); } return out; })();
}
export function attackFireShoot(D, s, u, pieceId) {
  const q = pieceById(s, pieceId); const tg = fireShootTargets(D, s, u).find(x => x.piece === pieceId); if (!tg) throw new Error('no se puede incendiar a distancia');
  const [A, H] = attackStats(D, s, u, { shooting: true }); const ok = (r, b) => r === 6 || (r !== 1 && r + b > q.dur);
  let hits = 0, f = 0; const hr = [], wr = []; for (let i = 0; i < tg.dice; i++) { const r = d6(s); hr.push(r); if (ok(r, Math.max(1, A))) hits++; }
  for (let i = 0; i < hits; i++) { const r = d6(s); wr.push(r); if (ok(r, Math.max(1, H))) f++; }
  q.fireNew = (q.fireNew || 0) + f; u.shot = true;
  for (const c of s.units.filter(x => x.climb && x.climb.piece === q.id)) c.climb = null;
  log(s, `${C(D, u).name} dispara proyectiles incendiarios (${tg.dice} dados): ${hits} impactos, ${f} focos`, { kind: 'fire', piece: q.id, atk: u.id, mode: 'shoot', dice: tg.dice, hr, wr, f }); return f;
}
export function attackFire(D, s, u, pieceId) {
  const q = pieceById(s, pieceId); const tg = fireTargets(D, s, u).find(x => x.piece === pieceId); if (!tg) throw new Error('no se puede incendiar');
  const [A, H] = attackStats(D, s, u, { contact: true }); const ok = (r, b) => r === 6 || (r !== 1 && r + b > q.dur);
  let hits = 0, f = 0; const hr = [], wr = []; for (let i = 0; i < tg.dice; i++) { const r = d6(s); hr.push(r); if (ok(r, Math.max(1, A))) hits++; }
  for (let i = 0; i < hits; i++) { const r = d6(s); wr.push(r); if (ok(r, Math.max(1, H))) f++; }
  q.fireNew = (q.fireNew || 0) + f; u.fought = true;
  for (const c of s.units.filter(x => x.climb && x.climb.piece === q.id)) c.climb = null;
  log(s, `${C(D, u).name} intenta incendiar (${tg.dice} dados): ${hits} impactos, ${f} focos`, { kind: 'fire', piece: q.id, atk: u.id, mode: 'melee', dice: tg.dice, hr, wr, f }); return f;
}
// Al derrumbarse una estructura incendiada, sus focos pasan a partes iguales a las estructuras de madera en contacto a ambos lados; el sobrante lo coloca el defensor
export function spreadFire(D, s, q) {
  const n = (q.fire || 0) + (q.fireNew || 0); if (!n) return; const near2 = allPieces(s).filter(p => p !== q && p.alive && p.t !== 'bridge' && p.mat === 'madera' && p.x < q.x + q.w + 0.3 && q.x < p.x + p.w + 0.3 && p.y < q.y + q.h + 0.3 && q.y < p.y + p.h + 0.3);
  if (!near2.length) return; const each = Math.floor(n / near2.length); let rest = n - each * near2.length;
  for (const p of near2) p.fire = (p.fire || 0) + each;
  const own = qown(s, q); const who = own >= 0 ? s.players.findIndex((_, i) => teamOf(s, i) === own) : (s.active === 0 ? 1 : 0);
  while (rest > 0) { const an = K.ask(s, who, 'fire-extra', { pieces: near2.map(p => p.id), left: rest }); let t = an != null && near2.find(p => String(p.id) === String(an)); if (!t) { const Wf = s._W || {}; t = near2[K.softIdx(s, near2.map(x => (x.res - x.dmg) * (Wf.fireFocus || 1)), 0.8)]; } t.fire = (t.fire || 0) + 1; rest--; }
  log(s, `El fuego se propaga a ${near2.length} estructura(s) contigua(s)`, { kind: 'fire' });
}
// Al final del turno de 'owner': aplica el fuego activo; si terminó el turno del atacante, los focos nuevos pasan a activos
export function applyFire(D, s, owner) {
  for (const q of allPieces(s)) {
    if (!q.alive || q.t === 'bridge') continue;
    if (q.fire) { q.dmg += q.fire; log(s, `El fuego daña ${q.t === 'tower' ? 'la torre' : q.t === 'gate' ? 'la puerta' : q.t === 'villa' ? 'la villa' : 'la muralla'}: ${q.dmg}/${q.res}`, { kind: 'struct', piece: q.id });
      collateral(D, s, q, q.fire, (x, w) => K.kill(D, s, x, w), (x, w) => K.wound(D, s, x, w, 'daño colateral'));
      if (q.dmg >= q.res) { q.alive = false; const fl = q.fire; q.fire = 0; q.fireNew = 0; log(s, '¡Se derrumba por el fuego!', { kind: 'struct-down', piece: q.id }); q.fire = fl; spreadFire(D, s, q); q.fire = 0;
        collapseOccupant(D, s, q, occupantOf(s, q.id), 'estructura incendiada'); } }
    if (q.alive && teamOf(s, owner) !== qown(s, q) && q.fireNew) { q.fire = (q.fire || 0) + q.fireNew; q.fireNew = 0; }
  }
}

// Apagar fuegos: unidad propia activada, sobre o en contacto con la estructura; 1 foco por turno; no puede hacer otra cosa
export function douseTargets(D, s, u) {
  if (u.st !== 'ok' || C(D, u).art) return []; const from = G.frontCenter(u); const out = [];
  for (const q of allPieces(s)) { if (!q.alive || q.t === 'bridge' || (q.t !== 'villa' && qown(s, q) !== teamOf(s, u.owner)) || !(q.fire || q.fireNew)) continue; const p = near(from, q); if (u.garr === q.id || Math.hypot(p.x - from.x, p.y - from.y) <= 0.52) out.push({ piece: q.id, t: q.t, mode: 'douse', dice: 0 }); }
  return out;
}
export function douse(D, s, u, pieceId) {
  const q = pieceById(s, pieceId); if (!douseTargets(D, s, u).some(x => x.piece === pieceId)) throw new Error('no puede apagar');
  if (q.fireNew) q.fireNew--; else q.fire--; u.fought = true; log(s, `${C(D, u).name} apaga un foco de fuego`, { kind: 'fire', piece: q.id });
}

// Soltar / recoger el ariete: la unidad activada lo deja en el terreno; otra unidad de infantería lo recoge si está en contacto
export function ramOptions(D, s, u) {
  if (u.st !== 'ok' || C(D, u).mounted || C(D, u).art || C(D, u).ele) return [];
  if (u.ram) return [{ mode: 'dropram', piece: 0, t: 'ram', dice: 0 }];
  const from = G.frontCenter(u); const i = (s.rams || []).findIndex(r => Math.hypot(r.x - from.x, r.y - from.y) <= 0.8);
  return i >= 0 && !C(D, u).shooter ? [{ mode: 'pickram', piece: i + 1, t: 'ram', dice: 0 }] : [];
}
export function dropRam(D, s, u) { const p = G.frontCenter(u); (s.rams = s.rams || []).push({ x: p.x, y: p.y }); u.ram = false; u.fought = true; log(s, `${C(D, u).name} suelta el ariete`, {}); }
export function pickRam(D, s, u, idx) { const r = (s.rams || [])[idx - 1]; if (!r) throw new Error('sin ariete'); s.rams.splice(idx - 1, 1); u.ram = true; u.form = null; u.fought = true; log(s, `${C(D, u).name} recoge un ariete`, {}); }

// ---------- Torre de asedio (móvil, 2 alturas): solo se mueve si la ocupa una unidad activada que no la acaba de ocupar ----------
const rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function siegeMoveOptions(D, s, u) {
  const q = u.garr && pieceById(s, u.garr); if (!q || q.t !== 'siege' || !q.alive || q.owner !== teamOf(s, u.owner) || !u.act || u.st !== 'ok') return [];
  if (q.moveTurn === s.turn || q.boardTurn === s.turn || q.fire || q.fireNew) return [];
  if (s.links.some(l => l.a === u.id || l.b === u.id)) return [];
  const dir = q.owner ? 1 : -1; const out = [];
  for (const sign of [1, -1]) for (let d = 2.0; d >= 0.25; d -= 0.25) {
    const r = { x: q.x, y: q.y + dir * sign * d, w: q.w, h: q.h }; if (r.y < 0.2 || r.y + r.h > s.H - 0.2) continue;
    if ((s.fort || []).some(p => p !== q && p.alive && rectHit(r, { x: p.x - 0.05, y: p.y - 0.05, w: p.w + 0.1, h: p.h + 0.1 }))) continue;
    if (s.units.some(x => x !== u && x.st !== 'dead' && x.placed && Math.hypot(x.x - (r.x + r.w / 2), x.y - (r.y + r.h / 2)) < 1.1)) continue;
    if ((s.terrain || []).some(t => (t.t === 'lake' || t.t === 'river') && rectHit(r, t))) continue;
    out.push({ piece: q.id, t: 'siege', mode: 'siegemove', dist: +(sign * d).toFixed(2), dice: 0 }); break;
  }
  return out;
}
export function doSiegeMove(D, s, u, pieceId, dist) {
  const o = siegeMoveOptions(D, s, u).find(x => x.piece === pieceId && (dist === undefined || x.dist === dist)); if (!o) throw new Error('la torre no puede moverse');
  const q = pieceById(s, pieceId); q.y += (q.owner ? 1 : -1) * o.dist; q.moveTurn = s.turn; u.moved = (u.moved || 0) + Math.abs(o.dist); const p = garrisonPose(q, q.owner); u.x = p.x; u.y = p.y;
  log(s, `${C(D, u).name} mueve la torre de asedio ${Math.abs(o.dist).toFixed(2)} UD`, { kind: 'move', u: u.id }); }
// Asalto desde una torre de asedio (u.garr en una pieza de altura >= 1) a una posición enemiga cercana
export function assaultOptions(D, s, u) {
  const q = u.garr && pieceById(s, u.garr); if (!q || q.t !== 'siege' || u.st !== 'ok' || u.fought || s.links.some(l => l.a === u.id || l.b === u.id)) return [];
  const out = [];
  for (const p of s.fort) { if (!p.alive || qown(s, p) === teamOf(s, u.owner)) continue; const occ = occupantOf(s, p.id); if (!occ) continue;
    const dx = Math.max(p.x - (q.x + q.w), q.x - (p.x + p.w), 0), dy = Math.max(p.y - (q.y + q.h), q.y - (p.y + p.h), 0); if (Math.hypot(dx, dy) <= 0.6) out.push({ piece: p.id, t: p.t, mode: 'assault', dice: 0, occ: occ.id }); }
  return out;
}
export function doAssault(D, s, u, pieceId) {
  const o = assaultOptions(D, s, u).find(x => x.piece === pieceId); if (!o) throw new Error('asalto no válido'); const occ = U(s, o.occ);
  s.links.push({ a: u.id, b: occ.id, tb: { front: 2, back: 0, left: 0, right: 0 }, ta: { front: 2, back: 0, left: 0, right: 0 }, na: 2, nb: 2, init: u.id, fresh: true, fort: true, piece: pieceId });
  u.fought = true; log(s, `${C(D, u).name} asalta desde la torre de asedio`, { kind: 'climb', u: u.id });
}

// Daño a puentes: daño colateral sobre la unidad encima; si cae, la unidad vuelve a la orilla de la que partió
function bridgeHit(D, s, q, dmg) {
  const on = s.units.filter(x => x.st !== 'dead' && x.placed && TRref.touches(s, x, 'bridge') && TRref.touches(s, x, 'river'));
  if (dmg) for (const x of on) { // daño colateral (terrain p.24): 1 dado por daño contra el 2º valor de defensa; después, chequeo de moral
    const E = C(D, x).def[1] + (x.hero ? 1 : 0) + 3; let w = 0; const rolls = []; for (let i = 0; i < dmg; i++) { const r = d6(s); rolls.push(r); if (r === 6 || (r !== 1 && r + 3 > E)) w++; }
    log(s, `Daño colateral a ${C(D, x).name}: ${w} heridas (puente dañado)`, { kind: 'collat', piece: q.id, occ: x.id, dmg, rolls, w, a2: E - 3, bridge: true });
    if (w) { K.wound(D, s, x, w, 'daño colateral'); if (x.st !== 'dead' && x.st !== 'flee') K.applyMoral(D, s, x, {}, {}); } }
  if (q.dmg >= q.res) {
    q.alive = false; log(s, `¡El puente (${q.mat}) queda destruido!`, { kind: 'struct-down', piece: q.id });
    for (const x of on) { if (x.st === 'dead') continue; s.links = s.links.filter(l => l.a !== x.id && l.b !== x.id); const back = x.moveFrom || { x: x.x, y: x.y < s.H / 2 ? q.y - 1.2 : q.y + q.h + 1.2, a: x.a }; x.x = back.x; x.y = back.y; x.a = back.a ?? x.a; x.mvLeft = 0; log(s, `${C(D, x).name} vuelve a la orilla`, {}); }
  }
}
import * as TRref from './terrain.js';

// Atalayas: torres de madera neutrales (2 alturas, una sola unidad) repartidas por el campo; simétricas
export function genAtalayas(s, seed) {
  const m = MAT.madera.tower; const out = []; let a = (seed ^ 0x51ed270b) >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clash = (p, wide) => (s.terrain || []).some(q => p.x < q.x + q.w + (wide ? 0.3 : 0.6) && q.x < p.x + p.w + (wide ? 0.3 : 0.6) && p.y < q.y + q.h + (wide ? 0.3 : 0.6) && q.y < p.y + p.h + (wide ? 0.3 : 0.6));
  for (let tries = 0, got = 0; got < 1 && tries < 1500; tries++) {
    const wide = tries > 400; // si el hueco central no existe, se busca en cualquier parte del campo (la regla lo permite)
    const w = 1.3; const p = { x: +(1 + r() * (s.W - 2 - w)).toFixed(1), y: +((wide ? 3.5 : 6.2) + r() * (s.H / 2 - (wide ? 3.5 : 6.2) - w - 0.4)).toFixed(1), w, h: w }; const mm = { x: +(s.W - p.x - w).toFixed(1), y: +(s.H - p.y - w).toFixed(1), w, h: w };
    if (clash(p, wide) || clash(mm, wide) || (Math.abs(p.x - mm.x) < w + 0.8 && Math.abs(p.y - mm.y) < w + 0.8)) continue;
    for (const q of [p, mm]) out.push({ id: 100 + out.length + 1, t: 'tower', atal: true, neutral: true, owner: -1, x: q.x, y: q.y, w, h: w, dur: m[0], res: m[1], dmg: 0, alive: true, mat: 'madera' }); got++;
  }
  return out;
}

import * as MV from './moves.js';
// Atalayas y torres de asedio: las unidades no montadas (ni artillería ni elefantes) entran y salen con movimiento limitado
// (pueden disparar ese mismo turno). Solo en atalayas libres o torres de asedio propias; en una atalaya ocupada por el enemigo se escala.
const wallCav = (D, s, u) => !!u.wallCav;
const canBoard = (D, u) => u.st === 'ok' && !u.climb && (!C(D, u).mounted || u.wallCav) && !C(D, u).art && !C(D, u).ele;
export function enterOptions(D, s, u) {
  if (!s.fort || !u.act || u.garr || u.mode || u.moved || u.noMove || !canBoard(D, u) || s.links.some(l => l.a === u.id || l.b === u.id)) return [];
  const from = G.frontCenter(u); const out = [];
  for (const q of s.fort) {
    if (!q.alive || q.fire || q.fireNew || occupantOf(s, q.id)) continue; if (!(q.atal || ((q.t === 'siege' || q.t === 'tower') && q.owner === teamOf(s, u.owner)))) continue; // atalayas, torres de asedio propias y torres de la propia fortaleza (pág. 17: «basta con entrar en contacto habiendo realizado movimiento limitado») if (q.t === 'siege' && (q.moveTurn === s.turn)) continue;
    const p = near(from, q); const d = Math.hypot(p.x - from.x, p.y - from.y); if (d <= 0.52 && G.inFrontHalf(u, p)) out.push({ piece: q.id, t: q.atal ? 'atalaya' : q.t, mode: 'enter', dice: 0 });
  }
  return out;
}
export function doEnter(D, s, u, pieceId) {
  if (!enterOptions(D, s, u).some(o => o.piece === pieceId)) throw new Error('no puedes entrar ahí'); const q = pieceById(s, pieceId);
  putOn(D, s, u, q); q.boardTurn = s.turn; u.mode = 'reduced'; u.mvLeft = 0; u.moved = Math.max(u.moved || 0, 0.5); u.noCharge = true; u.ordered = true;
  log(s, `${C(D, u).name} entra en ${q.atal ? 'la atalaya' : q.t === 'tower' ? 'la torre' : 'la torre de asedio'} (movimiento limitado)`, { kind: 'climb', u: u.id });
}
function exitPoses(D, s, u, q) {
  const c = { x: q.x + q.w / 2, y: q.y + q.h / 2 }; const out = [];
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const f = G.fwd(a); const dist = Math.max(q.w, q.h) / 2 + G.UNIT_D / 2 + 0.06; const pose = { x: c.x + f.x * dist, y: c.y + f.y * dist, a }; if (q.t === 'tower' && !q.atal && !insideFort(s, pose)) continue; /* la torre de la fortaleza se abandona por el interior del recinto */ if (MV.poseFree(s, { ...u, garr: null }, pose, [u.id])) out.push(pose); }
  return out;
}
export function exitOptions(D, s, u) {
  const q = u.garr && pieceById(s, u.garr); if (!q || !(q.atal || q.t === 'siege' || (q.t === 'tower' && q.owner === teamOf(s, u.owner))) || !q.alive || !u.act || u.st !== 'ok' || u.mode || q.boardTurn === s.turn || q.moveTurn === s.turn || s.links.some(l => l.a === u.id || l.b === u.id)) return [];
  if (!exitPoses(D, s, u, q).length) return [];
  return [{ piece: q.id, t: q.atal ? 'atalaya' : q.t, mode: 'exit', dice: 0 }];
}
export function doExit(D, s, u, pieceId) {
  const q = pieceById(s, pieceId); if (!exitOptions(D, s, u).some(o => o.piece === pieceId)) throw new Error('no puedes salir');
  const foes = s.units.filter(x => x.st !== 'dead' && x.placed && teamOf(s, x.owner) !== teamOf(s, u.owner)); const poses = exitPoses(D, s, u, q);
  const score = (p) => foes.length ? Math.min(...foes.map(x => Math.hypot(x.x - p.x, x.y - p.y))) : 0; poses.sort((a, b) => score(a) - score(b));
  const p = poses[0]; u.garr = null; u.x = p.x; u.y = p.y; u.a = p.a; u.mode = 'reduced'; u.mvLeft = 0; u.moved = Math.max(u.moved || 0, 0.5); u.noCharge = true; u.ordered = true;
  log(s, `${C(D, u).name} sale de ${q.atal ? 'la atalaya' : q.t === 'tower' ? 'la torre' : 'la torre de asedio'} (movimiento limitado)`, { kind: 'move', u: u.id });
}
