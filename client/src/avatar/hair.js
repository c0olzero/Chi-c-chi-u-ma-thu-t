// Tóc kiểu đồ chơi nhựa: một lớp ôm đầu cộng các lọn dày, thuôn nhọn.
// Vị trí trên đầu tính bằng góc: f = vòng quanh (0 là trước mặt, + là bên phải màn hình), t = từ đỉnh đầu (0) xuống.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const R = 1.45;
/** Điểm trên đầu theo hướng (x, y, z) đơn vị, nhân bán kính k. Đầu hơi bầu hai bên, cằm thon. */
export function skull(x, y, z, k = 1) {
  const low = Math.max(0, -y), taper = 1 - 0.2 * low * low;
  return new THREE.Vector3(x * 1.06 * taper, y * (y < 0 ? 0.93 : 0.98), z * 0.97 * (1 - 0.08 * low)).multiplyScalar(R * k);
}
const dir = (f, t) => [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)];
const on = (f, t, k = 1) => skull(...dir(f, t), k);

function build(rows, cols, at) {
  const pos = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) { const p = at(i / rows, j / cols); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lớp ôm đầu; edge(f) là góc t của chân tóc. */
const cap = (edge, thick = 0.09) => build(18, 56, (u, v) => { const f = v * Math.PI * 2, t = Math.max(0.001, edge(f) * u); return on(f, t, 0.985 + thick * Math.sqrt(Math.max(0, 1 - u ** 7))); });

/** Lọn tóc theo đường cong qua các điểm; w: bề rộng, d: bề dày, dạng thuôn về ngọn. */
function strand(pts, normals, w, d, blunt = 0) {
  const path = new THREE.CatmullRomCurve3(pts), n = 14, M = 10;
  const nor = u => { const x = u * (normals.length - 1), i = Math.min(normals.length - 2, Math.floor(x)); return normals[i].clone().lerp(normals[i + 1], x - i).normalize(); };
  const frames = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, T = path.getTangentAt(Math.min(1, u)), N = nor(u);
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    N.crossVectors(B, T).normalize();
    const taper = blunt ? Math.sqrt(Math.max(0, 1 - u ** 8)) * (0.6 + 0.4 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2)) : (0.45 + 0.55 * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2)) * (1 - u ** 2.4) ** 0.75;
    return { p: path.getPointAt(u), N, B, k: taper };
  });
  return build(n, M, (u, v) => { const f = frames[Math.round(u * n)], a = v * Math.PI * 2; return f.p.clone().addScaledVector(f.B, Math.cos(a) * w * f.k).addScaledVector(f.N, Math.sin(a) * d * f.k); });
}
/** Lọn nằm trên da đầu, từ (f0,t0) tới (f1,t1); lift: phồng giữa, flip: ngọn hất ra. */
function lock(f0, t0, f1, t1, { w = 0.36, d = 0.15, base = 1.06, lift = 0.07, flip = 0.1, bend = 0, blunt = 0 } = {}) {
  const pts = [], nor = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5, f = f0 + (f1 - f0) * u + bend * Math.sin(u * Math.PI), t = t0 + (t1 - t0) * u;
    pts.push(on(f, t, base + lift * Math.sin(u * Math.PI) + flip * u ** 3));
    nor.push(new THREE.Vector3(...dir(f, t)));
  }
  return strand(pts, nor, w, d, blunt);
}
/** Lọn tự do trong không gian (đuôi ngựa, tóc dài). */
function tail(points, w, d, blunt) {
  const pts = points.map(p => new THREE.Vector3(...p));
  return strand(pts, pts.map(p => new THREE.Vector3(p.x * 0.4, 0.15, p.z).normalize()), w, d, blunt);
}
const ball = (x, y, z, r, sy = 1) => { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(1, sy, 1); g.translate(x, y, z); g.deleteAttribute('uv'); return g; };

const wrap = f => Math.atan2(Math.sin(f), Math.cos(f));
/** Chân tóc: trán cao, vòng trên tai, gáy thấp. */
const hairline = (front = 0.92, side = 1.5, back = 2.15) => f => {
  const a = Math.abs(wrap(f)) / Math.PI, s = x => x * x * (3 - 2 * x);
  return a < 0.42 ? front + (side - front) * s(Math.min(1, Math.max(0, (a - 0.16) / 0.2))) : side + (back - side) * s((a - 0.42) / 0.58);
};
const both = fn => [-1, 1].flatMap(fn);
const backs = (n, t1, o = {}) => Array.from({ length: n }, (_, i) => { const f = Math.PI * (0.52 + (0.96 * (i + 0.5)) / n); return lock(f, 0.7, f, t1 + (i % 2) * 0.1, { w: 2.9 / n + 0.1, d: 0.14, flip: 0.05, ...o }); });
const fringe = (n, t1, spread, o = {}) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n - 0.5) * 2; return lock(a * spread * 0.55, 0.22, a * spread, t1 + a * a * 0.12, { w: (spread * 1.25) / n + 0.07, d: 0.13, flip: 0.015, lift: 0.07, ...o }); });

const STYLES = {
  roi: () => [cap(hairline(0.8, 1.45, 2.1), 0.12),
    ...both(s => [
      lock(s * 0.1, 0.3, s * 0.42, 1.12, { w: 0.34, bend: s * 0.16, flip: 0.05 }), lock(s * 0.16, 0.26, s * 0.78, 1.24, { w: 0.38, bend: s * 0.14, flip: 0.1 }),
      lock(s * 0.4, 0.28, s * 1.16, 1.38, { w: 0.4, flip: 0.17 }), lock(s * 0.8, 0.3, s * 1.5, 1.6, { w: 0.4, flip: 0.15 }), lock(s * 1.3, 0.35, s * 1.8, 1.8, { w: 0.42, flip: 0.16 }),
      lock(s * 0.9, 0.12, s * 1.35, 1.02, { w: 0.36, base: 1.1, flip: 0.24 }), lock(s * 1.42, 1.1, s * 1.36, 1.86, { w: 0.15, d: 0.09, flip: 0.02 }),
    ]), ...backs(6, 2.0, { flip: 0.12 }),
    tail([[0.05, 1.45, 0.05], [0, 1.75, 0.12], [-0.28, 1.95, 0.2]], 0.1, 0.06), tail([[0.05, 1.45, 0], [0.2, 1.7, 0.1], [0.5, 1.72, 0.2]], 0.1, 0.06)],
  ngan: () => [cap(hairline(0.78, 1.4, 1.95), 0.1), ...Array.from({ length: 7 }, (_, i) => { const a = (i - 3) / 3; return lock(a * 0.5, 0.35, a * 0.82, 0.92, { w: 0.2, d: 0.12, flip: 0.13, lift: 0.05 }); })],
  vuot: () => [cap(hairline(0.74, 1.4, 2.05), 0.1), ...Array.from({ length: 5 }, (_, i) => { const a = (i - 2) / 2; return lock(a * 0.72, 0.86, a * 1.5 + (a ? 0 : 0), 0.06, { w: 0.34, d: 0.2, base: 1.08, lift: 0.28, flip: 0 }); }), ...both(s => [lock(s * 0.95, 0.95, s * 2.0, 1.2, { w: 0.3, lift: 0.08, flip: 0.06 }), lock(s * 1.3, 1.2, s * 2.3, 1.6, { w: 0.3, flip: 0.05 })]), ...backs(5, 1.9)],
  mai: () => [cap(hairline(0.95, 1.6, 2.15), 0.12), ...fringe(7, 1.24, 1.0), ...both(s => [lock(s * 0.95, 0.4, s * 1.22, 1.5, { w: 0.36 }), lock(s * 1.35, 0.4, s * 1.62, 1.75, { w: 0.4 })]), ...backs(6, 2.05)],
  xoan: () => { const out = [cap(hairline(0.82, 1.5, 2.1), 0.1)]; for (let i = 0; i < 120; i++) { const y = 1 - (i / 119) * 1.4, f = i * 2.39996, t = Math.acos(Math.max(-1, y)), a = Math.abs(wrap(f)); if (t > hairline(0.98, 1.6, 2.1)(f)) continue; const p = on(f, t, 1.1); out.push(ball(p.x, p.y, p.z, 0.27 + (i % 3) * 0.035 - (a < 1 && t > 0.8 ? 0.05 : 0))); } return out; },
  bob: () => [cap(hairline(0.9, 1.75, 2.2), 0.12), ...fringe(6, 1.16, 0.95), ...both(s => [lock(s * 0.9, 0.3, s * 1.2, 2.0, { w: 0.4, d: 0.17, flip: 0.02, blunt: 1 }), lock(s * 1.3, 0.3, s * 1.62, 2.2, { w: 0.46, d: 0.2, flip: 0.08, blunt: 1 })]), ...backs(6, 2.25, { w: 0.6, d: 0.2, flip: 0.12, blunt: 1 })],
  dai: () => [cap(hairline(0.84, 1.75, 2.2), 0.12),
    ...both(s => [lock(s * 0.06, 0.28, s * 0.95, 1.32, { w: 0.42, bend: s * 0.14, flip: 0.04 }), lock(s * 0.5, 0.25, s * 1.35, 1.75, { w: 0.42, flip: 0.03 }),
      tail([[s * 1.2, 0.95, -0.15], [s * 1.64, 0, -0.1], [s * 1.5, -1.0, -0.05], [s * 1.22, -1.95, 0.25]], 0.36, 0.2), tail([[s * 0.95, 1.0, -0.75], [s * 1.32, 0, -0.85], [s * 1.15, -1.1, -0.75], [s * 0.95, -2.2, -0.6]], 0.5, 0.24, 1)]),
    tail([[0, 1.2, -0.9], [0, 0, -1.6], [0, -1.2, -1.3], [0, -2.35, -1.05]], 0.8, 0.28, 1)],
  bui: () => [cap(hairline(0.8, 1.5, 2.1), 0.1), ball(0, 1.82, -0.25, 0.58, 0.86), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return tail([[Math.cos(a) * 0.5, 1.5, -0.25 + Math.sin(a) * 0.5], [Math.cos(a + 0.7) * 0.6, 1.85, -0.25 + Math.sin(a + 0.7) * 0.6], [Math.cos(a + 1.4) * 0.15, 2.3, -0.25 + Math.sin(a + 1.4) * 0.15]], 0.2, 0.12); }), ...both(s => [lock(s * 0.35, 0.86, s * 0.9, 0.2, { w: 0.36, lift: 0.05, flip: 0 }), lock(s * 1.0, 0.95, s * 1.25, 1.78, { w: 0.13, d: 0.08, flip: 0.03 })])],
  duoi: () => [cap(hairline(0.8, 1.5, 2.1), 0.11), ...both(s => [lock(s * 0.12, 0.3, s * 0.86, 1.2, { w: 0.36, bend: s * 0.12, flip: 0.05 }), lock(s * 0.9, 1.0, s * 1.2, 1.85, { w: 0.15, d: 0.09 })]), tail([[0, 1.0, -1.25], [0.15, 1.45, -2.0], [0.5, 0.3, -2.45], [0.85, -1.1, -2.05]], 0.48, 0.34), ball(0, 1.02, -1.42, 0.3)],
  haiben: () => [cap(hairline(0.86, 1.55, 2.1), 0.11), ...fringe(5, 1.14, 0.8), ...both(s => [ball(s * 1.52, 0.5, -0.25, 0.26), tail([[s * 1.5, 0.55, -0.25], [s * 2.25, 0.6, -0.2], [s * 2.35, -0.4, -0.05], [s * 1.95, -1.3, 0.1]], 0.4, 0.34)])],
  hoi: () => [...both(s => [lock(s * 1.2, 1.2, s * 1.62, 1.62, { w: 0.3, d: 0.16, flip: 0.12 }), lock(s * 1.5, 1.05, s * 2.1, 1.65, { w: 0.4, d: 0.2, flip: 0.12 }), lock(s * 1.9, 1.15, s * 2.6, 1.8, { w: 0.4, d: 0.18, flip: 0.08 })]), lock(Math.PI - 0.4, 1.2, Math.PI, 1.95, { w: 0.6, d: 0.16 }), lock(Math.PI + 0.4, 1.2, Math.PI, 1.95, { w: 0.6, d: 0.16 })],
  troc: () => [],
};

export function hairGeometry(style, hat) {
  const parts = STYLES[style]().map(g => (g.index ? g.toNonIndexed() : g));
  if (!parts.length) return null;
  const g = mergeGeometries(parts);
  if (hat !== 'khong' && hat !== 'taimeo') {
    // Ép tóc nằm gọn dưới mũ
    const p = g.attributes.position, v = new THREE.Vector3(), from = 0.3 * R;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (v.y <= from || v.z < -1.75) continue;
      const u = v.clone().normalize(), max = skull(u.x, u.y, u.z, 1.07).length(), k = Math.min(1, (v.y - from) / (0.25 * R));
      if (v.length() > max) { v.setLength(v.length() + (max - v.length()) * k); p.setXYZ(i, v.x, v.y, v.z); }
    }
  }
  for (const x of parts) x.dispose();
  return g;
}

export function beardGeometry(style) {
  if (style === 'khong') return null;
  const at = (x, y, k = 1.02) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), p = skull(x, y, z, k); return [p.x, p.y, p.z]; };
  const out = [];
  if (style !== 'cam') out.push(...both(s => [tail([at(0, -0.28, 1.05), at(s * 0.15, -0.28, 1.07), at(s * 0.34, -0.4, 1.04)], 0.1, 0.07)]));
  if (style === 'cam') out.push(tail([at(0, -0.7, 1), at(0, -0.8, 1.06), at(0, -0.93, 1.14)], 0.24, 0.12));
  if (style === 'dai') out.push(...[-1, 0, 1].map(i => tail([at(i * 0.16, -0.72, 1), [i * 0.3, -1.45, 1.15], [i * 0.12, -2.15, 1.1]], 0.24, 0.14)));
  return mergeGeometries(out.map(g => g.toNonIndexed()));
}
