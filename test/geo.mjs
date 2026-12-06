import * as G from '../js/geom.js';
import * as M from '../js/moves.js';
const mk = (id, owner, x, y, a) => ({ id, owner, x, y, a, ext: { l: 0, r: 0 }, st: 'ok', placed: true, form: null });
const s = { W: 14, H: 18, units: [], links: [] };
const A = mk('a', 0, 7, 10, -Math.PI / 2), B = mk('b', 1, 7, 6, Math.PI / 2);
s.units.push(A, B);
const D = { units: { } };
for (const side of M.SIDE_NAMES) for (const off of [-1, 0, 2]) {
  const cp = M.contactPose(A, B, side, off);
  const t = { ...A, ...cp.pose };
  console.log(side, off, 'pose', cp.pose.x.toFixed(2), cp.pose.y.toFixed(2), (cp.pose.a * 180 / Math.PI).toFixed(0), 'contact', cp.contact, 'ls', cp.leftStart, 'le', cp.leftEnd, 'overlap', G.unitsOverlap(t, B, 0.04), 'dist', G.distUnitToUnit(t, B).toFixed(3));
}
// pivot test
const p = M.pivot({ x: 7, y: 10, a: -Math.PI / 2 }, 'R', Math.PI / 2);
console.log('pivot R 90 from facing up:', p.x.toFixed(2), p.y.toFixed(2), (p.a * 180 / Math.PI).toFixed(0));
const q = M.pivot({ x: 7, y: 10, a: -Math.PI / 2 }, 'L', Math.PI / 2);
console.log('pivot L 90:', q.x.toFixed(2), q.y.toFixed(2), (q.a * 180 / Math.PI).toFixed(0));
// wrap rects
console.log(M.wrapRects(B, 'front', 'start', 2).map(r => [r.x.toFixed(2), r.y.toFixed(2)]));
