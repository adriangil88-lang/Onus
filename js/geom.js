// Geometría 2D para ONUS!  Unidades en UD (1 UD = 5 cm). Ángulo a: dirección del frente (rad), y hacia abajo (coordenadas de pantalla).
export const UNIT_W = 2.0;           // frente: 4 secciones
export const UNIT_D = 1.27;          // fondo
export const SEC_W = UNIT_W / 4;     // ancho de sección frontal (0.5 UD)
export const SEC_S = UNIT_D / 2;     // ancho de sección lateral
export const EPS = 1e-6;

export const fwd = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const right = (a) => ({ x: -Math.sin(a), y: Math.cos(a) }); // a la derecha mirando al frente (con y hacia abajo)
export const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
export const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// Rectángulo orientado: {x,y,a,w,d}. Devuelve las 4 esquinas [FL, FR, BR, BL]
export function corners(r) {
  const f = fwd(r.a), s = right(r.a), hw = (r.w ?? UNIT_W) / 2, hd = (r.d ?? UNIT_D) / 2;
  const P = (sf, ss) => ({ x: r.x + f.x * hd * sf + s.x * hw * ss, y: r.y + f.y * hd * sf + s.y * hw * ss });
  return [P(1, -1), P(1, 1), P(-1, 1), P(-1, -1)];
}
// Rectángulo extendido con marcadores de sección (ext.l / ext.r = 0|1) para la huella completa en el frente
export function footprint(u) {
  const el = u.ext?.l || 0, er = u.ext?.r || 0;
  if (!el && !er) return [{ x: u.x, y: u.y, a: u.a, w: UNIT_W, d: UNIT_D }];
  const s = right(u.a), f = fwd(u.a);
  const res = [{ x: u.x, y: u.y, a: u.a, w: UNIT_W, d: UNIT_D }];
  // los marcadores de sección se colocan a izquierda/derecha de la línea frontal; fondo = 1 sección de frente (SEC_S)
  const md = SEC_S;
  const fy = UNIT_D / 2 - md / 2;
  if (el) res.push({ x: u.x - s.x * (UNIT_W / 2 + SEC_W / 2) + f.x * fy, y: u.y - s.y * (UNIT_W / 2 + SEC_W / 2) + f.y * fy, a: u.a, w: SEC_W, d: md });
  if (er) res.push({ x: u.x + s.x * (UNIT_W / 2 + SEC_W / 2) + f.x * fy, y: u.y + s.y * (UNIT_W / 2 + SEC_W / 2) + f.y * fy, a: u.a, w: SEC_W, d: md });
  return res;
}

function project(poly, ax) { let mn = Infinity, mx = -Infinity; for (const p of poly) { const v = p.x * ax.x + p.y * ax.y; if (v < mn) mn = v; if (v > mx) mx = v; } return [mn, mx]; }
function axes(poly) { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; const ex = q.x - p.x, ey = q.y - p.y; const l = Math.hypot(ex, ey) || 1; out.push({ x: -ey / l, y: ex / l }); } return out; }
// penetración mínima (>0 si se solapan); tol permite contacto por el borde
export function overlapDepth(pa, pb) {
  let min = Infinity;
  for (const ax of [...axes(pa).slice(0, 2), ...axes(pb).slice(0, 2)]) {
    const [a0, a1] = project(pa, ax), [b0, b1] = project(pb, ax);
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return 0;
    if (o < min) min = o;
  }
  return min;
}
export function rectsOverlap(ra, rb, tol = 0.02) { return overlapDepth(corners(ra), corners(rb)) > tol + 1e-6; } // +1e-6: un solape exactamente igual a la tolerancia no debe depender del ruido de coma flotante
export function unitsOverlap(ua, ub, tol = 0.02) {
  for (const a of footprint(ua)) for (const b of footprint(ub)) if (rectsOverlap(a, b, tol)) return true;
  return false;
}
export function pointInRect(p, r, margin = 0) {
  const f = fwd(r.a), s = right(r.a); const dx = p.x - r.x, dy = p.y - r.y;
  const lf = dx * f.x + dy * f.y, ls = dx * s.x + dy * s.y;
  return Math.abs(lf) <= (r.d ?? UNIT_D) / 2 + margin && Math.abs(ls) <= (r.w ?? UNIT_W) / 2 + margin;
}
// Punto más cercano de un rectángulo orientado a un punto
export function nearestPointOnRect(p, r) {
  const f = fwd(r.a), s = right(r.a); const dx = p.x - r.x, dy = p.y - r.y;
  let lf = dx * f.x + dy * f.y, ls = dx * s.x + dy * s.y;
  const hd = (r.d ?? UNIT_D) / 2, hw = (r.w ?? UNIT_W) / 2;
  lf = Math.max(-hd, Math.min(hd, lf)); ls = Math.max(-hw, Math.min(hw, ls));
  return { x: r.x + f.x * lf + s.x * ls, y: r.y + f.y * lf + s.y * ls, lf, ls };
}
export function distPointToUnit(p, u) {
  let best = Infinity, bp = null;
  for (const r of footprint(u)) { const q = nearestPointOnRect(p, r); const d = dist(p, q); if (d < best) { best = d; bp = q; } }
  return { d: best, p: bp };
}
export function frontCenter(u) { const f = fwd(u.a); return { x: u.x + f.x * UNIT_D / 2, y: u.y + f.y * UNIT_D / 2 }; }
export function distUnitToUnit(ua, ub) {
  // distancia mínima entre huellas (aprox. por muestreo de esquinas/lados)
  let best = Infinity;
  for (const ra of footprint(ua)) for (const rb of footprint(ub)) {
    const ca = corners(ra), cb = corners(rb);
    for (const p of ca) { const q = nearestPointOnRect(p, rb); best = Math.min(best, dist(p, q)); }
    for (const p of cb) { const q = nearestPointOnRect(p, ra); best = Math.min(best, dist(p, q)); }
  }
  if (unitsOverlap(ua, ub, 0)) return 0;
  return best;
}
// ¿a qué lado de la unidad 'u' cae el punto p? 'front'|'back'|'left'|'right' (por el más cercano / ángulo)
export function sideOf(u, p) {
  const f = fwd(u.a), s = right(u.a); const dx = p.x - u.x, dy = p.y - u.y;
  const lf = dx * f.x + dy * f.y, ls = dx * s.x + dy * s.y;
  // normalizamos por semiejes para decidir el lado del rectángulo
  const nf = lf / (UNIT_D / 2), ns = ls / (UNIT_W / 2);
  if (Math.abs(nf) >= Math.abs(ns)) return nf >= 0 ? 'front' : 'back';
  return ns >= 0 ? 'right' : 'left';
}
export const inFrontHalf = (u, p) => { const f = fwd(u.a); return (p.x - u.x) * f.x + (p.y - u.y) * f.y >= -1e-9; };
// Segmento p→q cruza la huella de la unidad
export function segIntersectsRect(p, q, r) {
  // recortamos en el sistema local del rectángulo (Liang-Barsky)
  const f = fwd(r.a), s = right(r.a);
  const loc = (v) => ({ x: (v.x - r.x) * s.x + (v.y - r.y) * s.y, y: (v.x - r.x) * f.x + (v.y - r.y) * f.y });
  const a = loc(p), b = loc(q); const hw = (r.w ?? UNIT_W) / 2, hd = (r.d ?? UNIT_D) / 2;
  let t0 = 0, t1 = 1; const dx = b.x - a.x, dy = b.y - a.y;
  const clip = (pn, qn) => { if (Math.abs(pn) < 1e-12) return qn >= 0; const t = qn / pn; if (pn < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; };
  return clip(-dx, a.x + hw) && clip(dx, hw - a.x) && clip(-dy, a.y + hd) && clip(dy, hd - a.y) && t1 > t0 + 1e-9;
}
// Poses
export const poseOf = (u) => ({ x: u.x, y: u.y, a: u.a });
// Giro (pivote) de un ángulo 'ang' (+ = a la derecha) alrededor de la esquina frontal del lado indicado
export function pivotFront(p, side /* 'L'|'R' */, ang) {
  const rs = side === 'R' ? 1 : -1; // esquina a la derecha / izquierda del frente
  const f = fwd(p.a), s = right(p.a);
  const cx = p.x + f.x * UNIT_D / 2 + s.x * rs * UNIT_W / 2, cy = p.y + f.y * UNIT_D / 2 + s.y * rs * UNIT_W / 2;
  // girar hacia el lado contrario a la esquina pivote: para pivotar sobre esquina derecha el frente se mueve a la izquierda? Un giro "hacia adelante" gira el frente hacia el lado del pivote opuesto.
  // Convención: side 'R' = el frente gira a la derecha (pivota sobre la esquina frontal izquierda); 'L' = gira a la izquierda (pivota sobre la esquina frontal derecha).
  const pc = side === 'R' ? { x: p.x + f.x * UNIT_D / 2 - s.x * UNIT_W / 2, y: p.y + f.y * UNIT_D / 2 - s.y * UNIT_W / 2 } : { x: cx, y: cy };
  const th = side === 'R' ? ang : -ang;
  const c = Math.cos(th), sn = Math.sin(th);
  const dx = p.x - pc.x, dy = p.y - pc.y;
  return { x: pc.x + dx * c - dy * sn, y: pc.y + dx * sn + dy * c, a: norm(p.a + th) };
}
export function advance(p, d) { const f = fwd(p.a); return { x: p.x + f.x * d, y: p.y + f.y * d, a: p.a }; }
export function rotateCenter(p, ang) { return { x: p.x, y: p.y, a: norm(p.a + ang) }; }
export function angleDiff(a, b) { return Math.abs(norm(a - b)); }
