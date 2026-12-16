// Vẽ mặt nhân vật lên canvas rồi dán vào phía trước đầu. Tọa độ theo đầu: x sang phải màn hình, y lên trên, đơn vị = bán kính đầu.
import { EYES, HAIRS } from '@shared/avatar.js';

export const SPAN = 0.7; // nửa cạnh vùng mặt
export const EYE_X = 0.33, EYE_Y = -0.02;
const N = 512, INK = '#2a1a17';

export function faceCanvas() { const c = document.createElement('canvas'); c.width = c.height = N; return c; }

const ellipse = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); };
const stroke = (g, pts, w, color = INK) => {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(...pts[0]);
  if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else pts.slice(1).forEach(p => g.lineTo(...p));
  g.stroke();
};

/**
 * Mỗi mắt: open (độ mở 0–1), big, iris (cỡ tròng), lx/ly (hướng nhìn), lid (nghiêng mí: + là cau có), shut: 'cuoi' ∩ | 'nhay' > | 'ngu'
 * Lông mày: y, tilt (+ là chụm xuống giữa). s = -1 mắt bên trái màn hình, +1 bên phải.
 */
const LOOKS = {
  neutral: () => ({ eye: { open: 0.92 }, brow: { y: 0.31, tilt: -0.025 }, mouth: 'cuoi-nhe' }),
  laugh: () => ({ eye: { shut: 'cuoi' }, brow: { y: 0.36, tilt: -0.05 }, mouth: 'ha-ha', blush: 1.5, tears: true }),
  smirk: s => ({ eye: { open: 0.56, lx: 0.07, lid: s < 0 ? 0.03 : 0 }, brow: s < 0 ? { y: 0.21, tilt: 0.07 } : { y: 0.37, tilt: -0.03, arch: 0.05 }, mouth: 'khay' }),
  mock: s => ({ eye: s < 0 ? { shut: 'nhay' } : { open: 0.85, big: 1.08, ly: -0.02 }, brow: s < 0 ? { y: 0.22, tilt: 0.06 } : { y: 0.4, tilt: -0.04, arch: 0.04 }, mouth: 'le-luoi', blush: 1.3 }),
  surprise: () => ({ eye: { open: 1, big: 1.14, iris: 0.86 }, brow: { y: 0.42, tilt: -0.03, arch: 0.05 }, mouth: 'o' }),
  shock: () => ({ eye: { open: 1, big: 1.3, iris: 0.3 }, brow: { y: 0.43, tilt: -0.12, arch: 0.02 }, mouth: 'ha-hoc', pale: true, blush: 0 }),
  angry: () => ({ eye: { open: 0.74, lid: 0.12, iris: 0.8 }, brow: { y: 0.2, tilt: 0.15, thick: 1.35 }, mouth: 'nghien', red: true }),
};

export function paintFace(canvas, av, emo = 'neutral', blink = false) {
  const g = canvas.getContext('2d'), k = N / 2 / SPAN, X = x => N / 2 + x * k, Y = y => N / 2 - (y + 0.04) * k;
  g.clearRect(0, 0, N, N);
  const L = LOOKS[emo] || LOOKS.neutral, all = L(1);
  if (all.red || all.pale) {
    const grad = g.createRadialGradient(X(0), Y(all.red ? 0 : 0.6), 10, X(0), Y(all.red ? 0 : 0.6), k * 0.66), c = all.red ? '226,52,36' : '92,122,190';
    grad.addColorStop(0, `rgba(${c},${all.red ? 0.42 : 0.5})`); grad.addColorStop(0.7, `rgba(${c},.2)`); grad.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, N, N);
  }
  if (all.pale) for (let i = -3; i <= 3; i++) stroke(g, [[X(i * 0.12), Y(0.62)], [X(i * 0.12), Y(0.5 - (i & 1 ? 0.04 : 0))]], 5, 'rgba(60,80,150,.55)');
  for (const s of [-1, 1]) {
    const b = g.createRadialGradient(X(s * 0.5), Y(-0.27), 0, X(s * 0.5), Y(-0.27), k * 0.17), a = 0.32 * (all.blush ?? 1);
    b.addColorStop(0, `rgba(240,96,80,${a})`); b.addColorStop(1, 'rgba(240,96,80,0)');
    g.fillStyle = b; g.fillRect(0, 0, N, N);
  }
  for (const s of [-1, 1]) { const l = L(s); eye(g, X, Y, k, s, l.eye, av, blink); brow(g, X, Y, k, s, l.brow, av); }
  MOUTHS[all.mouth](g, X, Y, k);
  if (all.tears) for (const s of [-1, 1]) { g.fillStyle = '#8fd3f4'; g.beginPath(); g.moveTo(X(s * 0.56), Y(0.06)); g.quadraticCurveTo(X(s * 0.68), Y(-0.08), X(s * 0.58), Y(-0.1)); g.quadraticCurveTo(X(s * 0.49), Y(-0.08), X(s * 0.56), Y(0.06)); g.fill(); }
}

function eye(g, X, Y, k, s, e, av, blink) {
  const cx = X(s * EYE_X), cy = Y(EYE_Y), w = 0.172 * k * (e.big || 1), h = 0.186 * k * (e.big || 1), style = av.eyes;
  const slim = style === 'hip' ? 0.66 : 1;
  if (e.shut === 'cuoi') return stroke(g, [[cx - w, cy + h * 0.45], [cx, cy - h * 1.05], [cx + w, cy + h * 0.45]], 15);
  if (e.shut === 'nhay') return stroke(g, [[cx + s * w, cy - h * 0.62], [cx - s * w * 0.75, cy], [cx + s * w, cy + h * 0.55]], 14);
  if (blink) return stroke(g, [[cx - w, cy], [cx, cy + h * 0.42], [cx + w, cy]], 13);
  const open = (e.open ?? 1) * slim, shock = (e.iris ?? 1) < 0.5, lx = (e.lx || 0) * k, ly = (e.ly || 0) * -k;
  g.save();
  // Mí mắt là một nửa mặt phẳng cắt ngang mắt, nghiêng theo lid
  const top = cy + h - 2 * h * open, slope = -(e.lid || 0) * s * 2.6; // cau có: mí thấp ở phía mũi
  const lidA = [cx - w * 2, top - slope * w * 2], lidB = [cx + w * 2, top + slope * w * 2];
  g.beginPath(); g.moveTo(...lidA); g.lineTo(...lidB); g.lineTo(cx + w * 2, cy + h * 3); g.lineTo(cx - w * 2, cy + h * 3); g.closePath();
  g.clip();
  if (style === 'hat' && !shock) {
    g.fillStyle = INK; ellipse(g, cx + lx, cy + ly, w * 0.62, h * 0.86); g.fill();
    g.fillStyle = '#fff'; ellipse(g, cx + lx - w * 0.2, cy + ly - h * 0.34, w * 0.19, h * 0.2); g.fill();
  } else {
    g.fillStyle = '#fff'; ellipse(g, cx, cy, w, h); g.fill();
    g.save(); ellipse(g, cx, cy, w, h); g.clip();
    const i = w * 0.7 * (e.iris ?? 1), ix = cx + lx - s * w * 0.1, iy = cy + ly + (shock ? 0 : h * 0.06);
    g.fillStyle = EYES[av.eyeColor]; ellipse(g, ix, iy, i, i * 1.1); g.fill();
    g.fillStyle = '#17100f'; ellipse(g, ix, iy, i * 0.6, i * 0.68); g.fill();
    if (!shock) { g.fillStyle = '#fff'; ellipse(g, ix - i * 0.36, iy - i * 0.42, i * 0.26, i * 0.28); g.fill(); ellipse(g, ix + i * 0.34, iy + i * 0.4, i * 0.12, i * 0.13); g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1; }
    g.restore();
    if (shock) { g.strokeStyle = INK; g.lineWidth = 8; ellipse(g, cx, cy, w, h); g.stroke(); }
  }
  g.restore();
  // Viền mí trên
  if (!shock && style !== 'hat') {
    g.save();
    g.beginPath(); g.moveTo(lidA[0], lidA[1] - 9); g.lineTo(lidB[0], lidB[1] - 9); g.lineTo(cx + w * 2, cy + h * 0.12); g.lineTo(cx - w * 2, cy + h * 0.12); g.closePath(); g.clip();
    g.strokeStyle = INK; g.lineWidth = 11; ellipse(g, cx, cy, w + 2, h + 2); g.stroke();
    g.restore();
  }
  if (open < 0.9 && !shock) {
    // Đoạn mí nằm ngang khi mắt khép bớt
    const m = (cy - top) / h, half = w * Math.sqrt(Math.max(0, 1 - m * m)) + 3, t = (lidB[1] - lidA[1]) / (4 * w);
    stroke(g, [[cx - half, top - half * t], [cx + half, top + half * t]], 12);
  }
  if (style === 'mi' && !shock) for (const [a, l] of [[0.62, 0.36], [0.3, 0.42]]) { const x0 = cx + s * w * Math.cos(a), y0 = Math.max(top, cy - h * Math.sin(a)); stroke(g, [[x0, y0], [x0 + s * w * l, y0 - h * l * 0.75]], 9); }
}

function brow(g, X, Y, k, s, b, av) {
  const color = av.hair === 'troc' && av.hairColor > 6 ? '#8a6a55' : av.hairColor >= 6 && av.hairColor <= 7 ? '#a5a5a8' : HAIRS[av.hairColor];
  const x = s * (EYE_X + 0.015), half = 0.15, t = b.tilt;
  g.save(); g.filter = 'brightness(.78)';
  stroke(g, [[X(x - half), Y(b.y + (s < 0 ? t : -t))], [X(x), Y(b.y + 0.05 + (b.arch || 0))], [X(x + half), Y(b.y + (s < 0 ? -t : t))]], 21 * (b.thick || 1), color);
  g.restore();
}

const MOUTHS = {
  'cuoi-nhe': (g, X, Y) => stroke(g, [[X(-0.15), Y(-0.42)], [X(0.02), Y(-0.53)], [X(0.18), Y(-0.39)]], 12),
  khay: (g, X, Y) => { stroke(g, [[X(-0.14), Y(-0.46)], [X(0.12), Y(-0.5)], [X(0.25), Y(-0.31)]], 13); stroke(g, [[X(0.22), Y(-0.27)], [X(0.28), Y(-0.31)], [X(0.29), Y(-0.36)]], 9); },
  'ha-ha'(g, X, Y, k) {
    const m = new Path2D();
    m.moveTo(X(-0.28), Y(-0.3)); m.quadraticCurveTo(X(0), Y(-0.35), X(0.28), Y(-0.3)); m.bezierCurveTo(X(0.26), Y(-0.76), X(-0.26), Y(-0.76), X(-0.28), Y(-0.3)); m.closePath();
    g.fillStyle = '#6d1420'; g.fill(m);
    g.save(); g.clip(m);
    g.fillStyle = '#f2727c'; ellipse(g, X(0), Y(-0.68), k * 0.18, k * 0.13); g.fill();
    g.fillStyle = '#fff'; g.fillRect(X(-0.3), Y(-0.28), k * 0.6, k * 0.105);
    g.restore(); g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(m);
  },
  'le-luoi'(g, X, Y, k) {
    g.beginPath(); g.moveTo(X(-0.2), Y(-0.36)); g.quadraticCurveTo(X(0.02), Y(-0.44), X(0.24), Y(-0.33)); g.bezierCurveTo(X(0.2), Y(-0.58), X(-0.14), Y(-0.6), X(-0.2), Y(-0.36)); g.closePath();
    g.fillStyle = '#6d1420'; g.fill(); g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.moveTo(X(-0.06), Y(-0.45)); g.lineTo(X(0.16), Y(-0.43)); g.bezierCurveTo(X(0.2), Y(-0.72), X(-0.06), Y(-0.74), X(-0.06), Y(-0.45)); g.closePath();
    g.fillStyle = '#f4747f'; g.fill(); g.lineWidth = 8; g.stroke(); stroke(g, [[X(0.05), Y(-0.48)], [X(0.06), Y(-0.58)]], 6, '#c94a58');
  },
  o: (g, X, Y, k) => { ellipse(g, X(0), Y(-0.47), k * 0.075, k * 0.095); g.fillStyle = '#6d1420'; g.fill(); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); },
  'ha-hoc'(g, X, Y, k) {
    ellipse(g, X(0), Y(-0.5), k * 0.15, k * 0.185); g.fillStyle = '#5a0f1a'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#e8626e'; ellipse(g, X(0), Y(-0.67), k * 0.12, k * 0.08); g.fill(); g.restore();
    ellipse(g, X(0), Y(-0.5), k * 0.15, k * 0.185); g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  },
  nghien(g, X, Y, k) {
    const x = X(-0.23), y = Y(-0.34), w = k * 0.46, h = k * 0.17, m = new Path2D();
    m.moveTo(x + 14, y + 6); m.quadraticCurveTo(x + w / 2, y - 14, x + w - 14, y + 6); m.quadraticCurveTo(x + w + 10, y + h / 2, x + w - 2, y + h); m.quadraticCurveTo(x + w / 2, y + h - 18, x + 2, y + h); m.quadraticCurveTo(x - 10, y + h / 2, x + 14, y + 6); m.closePath();
    g.fillStyle = '#fff'; g.fill(m);
    g.save(); g.clip(m); stroke(g, [[x - 5, y + h * 0.48], [x + w + 5, y + h * 0.48]], 6); for (let i = 1; i < 5; i++) stroke(g, [[x + (w * i) / 5, y - 10], [x + (w * i) / 5, y + h + 5]], 5); g.restore();
    g.strokeStyle = INK; g.lineWidth = 10; g.lineJoin = 'round'; g.stroke(m);
  },
};
