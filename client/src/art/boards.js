// Các mẫu bàn cá ngựa. Mỗi mẫu có cách xếp ô (place), bảng màu và hàm vẽ riêng; luật chơi không đổi.
// Tọa độ tính theo ô, tâm bàn là 0,0, z dương về phía cạnh 0. Cạnh 1 ở bên phải, đi ngược chiều kim đồng hồ.
import { GATE, SIDE } from '@shared/games/cangua.js';

const turn = ([x, z], q) => { for (let i = 0; i < q % 4; i++) [x, z] = [z, -x]; return [x, z]; };

/** Ghép vị trí từ một phần tư bàn: yard tâm chuồng, gap khoảng cách các chỗ đậu, exit ô xuất quân, quarter(0..13) đường đua, step(1..6) bậc. */
function layout({ yard, gap, exit, quarter, step }) {
  const spots = [[-gap, -gap], [gap, gap], [gap, -gap], [-gap, gap]];
  return (arm, p, i = 0) => {
    if (p < 0) return turn([yard[0] + spots[i][0], yard[1] + spots[i][1]], arm);
    if (p === 0) return turn(exit, arm);
    if (p > GATE) return turn([0, step(p - GATE)], arm);
    return turn(quarter((p - 1) % SIDE), arm + Math.floor((p - 1) / SIDE));
  };
}

const S = 128; // điểm ảnh mỗi ô
function pen() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 15 * S;
  const at = ([x, z]) => [(x + 7.5) * S, (z + 7.5) * S];
  const ink = (fill, stroke, w) => { if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
  return {
    c, g,
    disc(p, r, fill, stroke, w = 7) { g.beginPath(); g.arc(...at(p), r * S, 0, 7); ink(fill, stroke, w); },
    box(p, w, r, fill, stroke, lw = 7) { const [x, y] = at(p), k = w * S; g.beginPath(); g.roundRect(x - k / 2, y - k / 2, k, k, r * S); ink(fill, stroke, lw); },
    /** Vẽ quanh điểm p với đơn vị là một ô, xoay theo cạnh bàn để chủ nhìn xuôi chiều. */
    local(p, arm, draw, more = 0) { g.save(); g.translate(...at(p)); g.rotate((-arm * Math.PI) / 2 + more); g.scale(S, S); draw(g); g.restore(); },
  };
}
const arrow = (g, color, k = 1) => { g.fillStyle = color; g.beginPath(); for (const [x, y] of [[0, -0.27], [0.22, 0.02], [0.08, 0.02], [0.08, 0.25], [-0.08, 0.25], [-0.08, 0.02], [-0.22, 0.02]]) g.lineTo(x * k, y * k); g.fill(); };
const digit = (g, n, color, size) => { g.fillStyle = color; g.font = `800 ${size}px "Be Vietnam Pro"`; g.textAlign = 'center'; g.fillText(n, 0, size * 0.36); };

// ───────── Cổ điển ─────────
const CO_DIEN = {
  id: 'codien', name: 'Cổ điển', colors: ['#c4261d', '#1d62ad', '#e7a613', '#24834a'], frame: '#6d3216', cup: ['#7c1712', '#e3b04b'], size: 1.12,
  yard: [4.5, 4.5], dice: [4.5, 4.5],
  place: layout({ yard: [4.5, 4.5], gap: 1.5, exit: [2.27, 6.73], quarter: i => (i < 7 ? [1, 7 - i] : i < 13 ? [i - 5, 1] : [7, 0]), step: k => 7 - k }),
  paint() {
    const { c, g, disc, box, local } = pen(), { place, colors } = this;
    g.fillStyle = '#f0dcae'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#7a3a1c'; g.lineWidth = 10; g.strokeRect(18, 18, c.width - 36, c.height - 36);
    g.strokeStyle = '#b98a4e'; g.lineWidth = 0.2 * S; g.lineJoin = 'round';
    g.beginPath();
    for (let p = 1; p <= GATE; p++) { const [x, z] = place(0, p); g.lineTo((x + 7.5) * S, (z + 7.5) * S); }
    g.closePath(); g.stroke();
    colors.forEach((col, arm) => {
      const yard = turn(this.yard, arm);
      box(yard, 5.5, 0.5, col);
      box(yard, 5.1, 0.36, null, 'rgb(255 246 230 / .55)', 6);
      disc(yard, 2.35, '#f8ecd0');
      disc(yard, 1.02, null, col, 8);
      for (let i = 0; i < 4; i++) disc(place(arm, -1, i), 0.56, '#fffaf0', col, 12);
      for (let p = 1; p < SIDE; p++) disc(place(arm, p), 0.41, '#fffaf0', '#8d5a2c');
      disc(place(arm, GATE), 0.41, '#fffaf0', col, 17);
      disc(place(arm, 0), 0.43, '#fffaf0', col, 8);
      local(place(arm, 0), arm, () => arrow(g, col, 1.15), -Math.PI / 2); // rẽ ra đường đua
      for (let k = 1; k <= 6; k++) {
        box(place(arm, GATE + k), 0.86, 0.16, col, '#fffaf0', 6);
        local(place(arm, GATE + k), arm, () => digit(g, k, '#fffaf0', 0.58));
      }
    });
    disc([0, 0], 0.44, '#7a3a1c', '#e3b04b', 12);
    return c;
  },
};

// ───────── Phố xá: ô gạch bo tròn, quảng trường ở giữa, mỗi chuồng là một toà nhà ─────────
const G = 6.75, L = 2.25, R = 1.2, O = 0.9;
/** Một phần tư đường đua, từ cửa chuồng này (0) tới cửa chuồng kế (14); hàm trả về điểm ở quãng s tính bằng ô. */
const road = (() => {
  const pts = [], arc = (x, z, r, a, b) => { for (let i = 0; i <= 60; i++) { const t = a + ((b - a) * i) / 60; pts.push([x + r * Math.cos(t), z + r * Math.sin(t)]); } };
  pts.push([0, G]);
  arc(L - O, G - O, O, Math.PI / 2, 0);
  arc(L + R, L + R, R, Math.PI, Math.PI * 1.5);
  arc(G - O, L - O, O, Math.PI / 2, 0);
  pts.push([G, 0]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return k => {
    const s = (at.at(-1) * k) / SIDE, i = Math.max(1, at.findIndex(x => x >= s - 1e-9)), f = (s - at[i - 1]) / (at[i] - at[i - 1]), [a, b] = [pts[i - 1], pts[i]];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
})();

const rect = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const dot = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); for (const p of pts) g.lineTo(...p); g.fill(); };
const star = (g, x, y, r, fill) => poly(g, Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }), fill);
const plus = (g, x, y, r, fill) => { rect(g, x - r, y - r * 0.36, r * 2, r * 0.72, 0.03, fill); rect(g, x - r * 0.36, y - r, r * 0.72, r * 2, 0.03, fill); };

/** Bốn toà nhà, vẽ quanh tâm chuồng, cao rộng chừng 2,6 ô. */
const HOUSES = [
  g => { // trạm cứu hoả
    rect(g, -1.1, -0.35, 2.2, 1.2, 0.06, '#fff3e6'); poly(g, [[-1.25, -0.3], [-0.9, -0.85], [0.9, -0.85], [1.25, -0.3]], '#a3203a');
    for (const x of [-0.72, 0, 0.72]) { rect(g, x - 0.29, 0.05, 0.58, 0.8, 0.05, '#e8435c'); for (let i = 0; i < 3; i++) rect(g, x - 0.23, 0.13 + i * 0.2, 0.46, 0.09, 0.02, '#ffd9cf'); }
    rect(g, -0.25, -1.3, 0.5, 0.5, 0.05, '#fff3e6'); dot(g, 0, -1.05, 0.15, '#ffc53d');
  },
  g => { // đồn công an
    rect(g, -1.05, -0.6, 2.1, 1.45, 0.06, '#e9f5f7'); rect(g, -1.2, -0.75, 2.4, 0.22, 0.05, '#12455f');
    for (const x of [-0.75, 0.75]) for (const y of [-0.3, 0.2]) rect(g, x - 0.2, y, 0.4, 0.32, 0.04, '#6fc3d6');
    rect(g, -0.28, 0.2, 0.56, 0.65, 0.05, '#12455f'); star(g, 0, -0.2, 0.34, '#ffc53d'); rect(g, -0.04, -1.3, 0.08, 0.56, 0.02, '#12455f'); poly(g, [[0.04, -1.3], [0.5, -1.15], [0.04, -1]], '#e8435c');
  },
  g => { // trường học
    rect(g, -1.2, -0.2, 2.4, 1.05, 0.05, '#fff0d6'); poly(g, [[-1.35, -0.15], [-1.05, -0.5], [1.05, -0.5], [1.35, -0.15]], '#b8451d');
    rect(g, -0.45, -0.75, 0.9, 1.6, 0.04, '#ffe0ad'); poly(g, [[-0.6, -0.7], [0, -1.25], [0.6, -0.7]], '#b8451d'); dot(g, 0, -0.42, 0.22, '#fff'); dot(g, 0, -0.42, 0.04, '#333');
    rect(g, -0.015, -0.58, 0.03, 0.17, 0, '#333'); rect(g, 0, -0.435, 0.12, 0.03, 0, '#333'); rect(g, -0.22, 0.25, 0.44, 0.6, 0.2, '#8a3314');
    for (const x of [-0.85, 0.85]) rect(g, x - 0.2, 0.1, 0.4, 0.36, 0.04, '#3fbdb7');
  },
  g => { // bệnh viện
    rect(g, -0.6, -1.05, 1.2, 1.9, 0.06, '#f4fffd'); rect(g, -1.2, -0.35, 2.4, 1.2, 0.06, '#f4fffd'); rect(g, -0.6, -1.05, 1.2, 0.14, 0.03, '#12706d');
    plus(g, 0, -0.5, 0.3, '#e8435c'); for (const x of [-0.88, 0.88]) for (const y of [-0.18, 0.28]) rect(g, x - 0.17, y, 0.34, 0.3, 0.04, '#7ad3ce'); rect(g, -0.28, 0.25, 0.56, 0.6, 0.04, '#12706d');
  },
];
const tree = (g, x, y, k = 1) => { rect(g, x - 0.04 * k, y, 0.08 * k, 0.3 * k, 0.02, '#8a5a34'); for (const [dy, w] of [[-0.05, 0.26], [-0.27, 0.2], [-0.47, 0.14]]) poly(g, [[x - w * k, y + (dy + 0.18) * k], [x, y + (dy - 0.14) * k], [x + w * k, y + (dy + 0.18) * k]], '#4ba35f'); };
const car = (g, x, y, color) => { rect(g, x - 0.24, y - 0.4, 0.48, 0.8, 0.14, color); rect(g, x - 0.17, y - 0.24, 0.34, 0.17, 0.05, '#e9f7fb'); rect(g, x - 0.17, y + 0.14, 0.34, 0.12, 0.04, '#e9f7fb'); };
const zebra = (g, x, y) => { for (let i = 0; i < 4; i++) rect(g, x - 0.42, y - 0.34 + i * 0.2, 0.84, 0.1, 0.03, '#fffdf7'); };
const lane = (g, x, y, n) => { for (let i = 0; i < n; i++) rect(g, x - 0.03, y + i * 0.28, 0.06, 0.16, 0.02, '#d9a262'); };
const light = (g, x, y) => { rect(g, x - 0.11, y - 0.3, 0.22, 0.6, 0.08, '#22566e'); ['#e8435c', '#ffc53d', '#4ba35f'].forEach((c, i) => dot(g, x, y - 0.18 + i * 0.18, 0.065, c)); };
const sign = (g, x, y) => { dot(g, x, y, 0.27, '#e8435c'); dot(g, x, y, 0.2, '#fff'); g.save(); g.translate(x, y); digit(g, '30', '#333', 0.2); g.restore(); };
const warn = (g, x, y) => { poly(g, [[x, y - 0.3], [x + 0.32, y + 0.24], [x - 0.32, y + 0.24]], '#ffc53d'); rect(g, x - 0.03, y - 0.1, 0.06, 0.18, 0.02, '#333'); dot(g, x, y + 0.15, 0.035, '#333'); };
/** Đồ bày hai bên dãy bậc của từng cạnh. */
const STREET = [
  g => { zebra(g, -1.12, 5.3); tree(g, -1.12, 4.3); lane(g, -1.12, 3.1, 3); car(g, 1.12, 4.9, '#ffc53d'); lane(g, 1.12, 5.5, 2); sign(g, 1.12, 3.5); },
  g => { light(g, -1.12, 5.2); lane(g, -1.12, 3.2, 4); zebra(g, 1.12, 5.3); car(g, 1.12, 3.8, '#e8435c'); },
  g => { car(g, -1.12, 5, '#3fbdb7'); lane(g, -1.12, 3.3, 3); tree(g, 1.12, 5.4); zebra(g, 1.12, 4); },
  g => { tree(g, -1.12, 5.5, 1.1); tree(g, -1.3, 4.5, 0.8); lane(g, -1.12, 3.1, 2); warn(g, 1.12, 5.2); lane(g, 1.12, 3.2, 5); },
];
const PHO = {
  id: 'phoxa', name: 'Phố xá', colors: ['#e8435c', '#1f6c8f', '#f2873a', '#3fbdb7'], frame: '#9c948f', cup: ['#2aa39d', '#fff6e4'], size: 0.92,
  yard: [5, 5], dice: null, // đổ xúc xắc ở quảng trường giữa bàn
  place: layout({ yard: [5, 5], gap: 1.1, exit: [3.2, 6.62], quarter: i => road(i + 1), step: k => G - 0.82 * k }),
  paint() {
    const { c, g, disc, box, local } = pen(), { place, colors } = this;
    g.fillStyle = '#f4e2c3'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 46; i++) { // vân gỗ
      const y = ((i + 0.5) * c.height) / 46;
      g.strokeStyle = `rgb(190 140 80 / ${0.07 + 0.06 * Math.abs(Math.sin(i * 2.3))})`; g.lineWidth = 3 + 5 * Math.abs(Math.sin(i * 1.7));
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(c.width * 0.3, y + 18 * Math.sin(i), c.width * 0.7, y - 18 * Math.cos(i * 1.3), c.width, y); g.stroke();
    }
    const tones = [0, 2, 3, 2, 1, 1, 0, 3, 2, 0, 0, 3, 1]; // màu gạch dọc một phần tư đường
    colors.forEach((col, arm) => {
      local([0, 0], arm, () => { // gạch uốn theo đường
        for (let i = 1; i < SIDE; i++) for (const [half, w, color] of [[0.47, 0.88, '#fffaf0'], [0.43, 0.8, colors[(tones[i - 1] + arm) % 4]]]) {
          g.beginPath();
          for (let j = 0; j <= 12; j++) g.lineTo(...road(i - half + (half * j) / 6));
          g.strokeStyle = color; g.lineWidth = w; g.lineJoin = 'round'; g.stroke();
        }
      });
      local([0, 0], arm, () => STREET[arm](g));
      const yard = turn(this.yard, arm);
      disc(yard, 2.05, '#fffaf0');
      disc(yard, 1.95, col);
      local(yard, arm, () => {
        g.save(); g.beginPath(); g.arc(0, 0, 1.95, 0, 7); g.clip();
        for (let i = 0; i < 9; i++) rect(g, -2, -2 + i * 0.5, 4, 0.2, 0, 'rgb(255 255 255 / .13)');
        g.translate(0, 0.1); g.scale(1.12, 1.12); HOUSES[arm](g);
        g.restore();
      });
      for (let i = 0; i < 4; i++) disc(place(arm, -1, i), 0.42, 'rgb(255 252 244 / .9)', col, 8);
      box(place(arm, GATE), 0.86, 0.16, '#fffaf0', col, 14);
      local(place(arm, GATE), arm, () => arrow(g, col, 1.1));
      disc(place(arm, 0), 0.42, col, '#fffaf0', 8);
      local(place(arm, 0), arm, () => arrow(g, '#fffaf0', 1.1), -Math.PI / 2);
      for (let k = 1; k <= 6; k++) {
        box(place(arm, GATE + k), 0.76, 0.13, col, '#fffaf0', 7);
        local(place(arm, GATE + k), arm, () => digit(g, k, '#fffaf0', 0.52));
      }
    });
    disc([0, 0], 1.4, '#fffaf0');
    colors.forEach((col, arm) => local([0, 0], arm, () => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, 1.3, Math.PI / 4 + 0.03, (Math.PI * 3) / 4 - 0.03); g.arc(0, 0, 1.02, (Math.PI * 3) / 4 - 0.03, Math.PI / 4 + 0.03, true); g.fill(); }));
    disc([0, 0], 0.96, '#fbefcf', '#e2c48d', 5);
    return c;
  },
};

export const BOARDS = [CO_DIEN, PHO];
export const getBoard = id => BOARDS.find(b => b.id === id) || BOARDS[0];
export { turn };
