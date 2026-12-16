// Hoa văn chiếu cói và gạch bông, vẽ hoàn toàn bằng mã.
import { seeded } from '@shared/cards.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const TAU = Math.PI * 2;

// ───────── Chiếu ─────────
// Vẽ hoa văn đỏ trên nền trống theo đơn vị MW×MH, rồi dệt lại từng ô nên nét có bậc như chiếu thật.
const MW = 360, MH = 240;

const box = (g, x, y, w, h) => g.fillRect(x, y, w, h);
/** Khoét nét màu nền lên mảng đỏ. */
function cut(g, fn) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  fn();
  g.restore();
}
function lines(g, w, ...paths) {
  g.lineWidth = w;
  for (const p of paths) { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); }
}

/** Chữ song hỷ, tâm (x, y), khổ chuẩn 30×54. */
function songHy(g, x, y, sx = 1, sy = 1) {
  g.save();
  g.translate(x, y); g.scale(sx, sy);
  for (const d of [-8.5, 8.5]) {
    g.save();
    g.translate(d, -27);
    box(g, -7, 1.5, 14, 4); box(g, -2, 0, 4, 10.5); box(g, -6, 8.5, 12, 3.5);
    box(g, -7, 14, 14, 10);
    box(g, -5.5, 26, 3.5, 4); box(g, 2, 26, 3.5, 4); box(g, -8.6, 30, 17.2, 4);
    box(g, -2, 26, 4, 8);
    box(g, -7, 37, 14, 15);
    cut(g, () => { box(g, -3, 17.2, 6, 3.6); box(g, -3, 41, 6, 6.5); });
    g.restore();
  }
  g.restore();
}

/** Hồi văn góc: hai cánh giật bậc, khoét rãnh. Góc tại (0,0), mở về phía dương. */
function goc(g, k = 1) {
  g.save();
  g.scale(k, k);
  for (const flip of [0, 1]) {
    g.save();
    if (flip) g.transform(0, 1, 1, 0, 0, 0);
    box(g, 0, 0, 12, 12); box(g, 12, 0, 14, 8.5); box(g, 26, 0, 10, 5.5);
    box(g, 12, 8.5, 6, 5);
    cut(g, () => { box(g, 11, 0, 1.7, 8.5); box(g, 4, 4, 4.5, 4.5); box(g, 16.5, 3, 1.7, 6); box(g, 16.5, 3, 5.5, 1.7); box(g, 25, 3.5, 1.7, 5); box(g, 30, 0, 1.7, 3); });
    g.restore();
  }
  g.restore();
}

/** Chữ thọ tròn ôm song hỷ, bốn góc có hồi văn; nằm gọn trong hình vuông cạnh 2R. */
function thoTron(g, x, y, R) {
  g.save();
  g.translate(x, y); g.scale(R / 42, R / 42);
  g.beginPath(); g.arc(0, 0, 41.5, 0, TAU); g.fill();
  cut(g, () => {
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    for (const s of [1, -1]) {
      g.save();
      g.scale(1, s);
      lines(g, 2.4, [[-44, -14.5], [44, -14.5]], [[0, -44], [0, -21]], [[-30, -21], [30, -21]], [[-14, -21], [-14, -14.5]], [[14, -21], [14, -14.5]]);
      for (const t of [1, -1]) {
        g.save();
        g.scale(t, 1);
        lines(g, 2.4, [[6, -27], [19, -27]], [[6, -36], [6, -27]], [[24, -21], [37, -32]], [[27, -32], [11, -42]]);
        g.beginPath(); g.arc(24, -29.5, 5.6, 0, TAU); g.fill();
        g.restore();
      }
      g.restore();
    }
    box(g, -23, -13.5, 46, 27);
    lines(g, 2.4, [[-34, -14], [-34, 14]], [[34, -14], [34, 14]], [[-28, -14], [-28, 14]], [[28, -14], [28, 14]]);
  });
  for (const a of [1, -1]) for (const b of [1, -1]) {
    g.beginPath(); g.arc(a * 24, b * 29.5, 3.2, 0, TAU); g.fill();
    g.save();
    g.scale(a, b);
    g.translate(-42, -42);
    goc(g, 0.48);
    g.restore();
  }
  songHy(g, -10.5, 0, 0.62, 0.45);
  songHy(g, 10.5, 0, 0.62, 0.45);
  g.restore();
}

/** Hai hoa văn nhỏ trên dải viền, dài theo trục x: nút thắt và chữ thọ dài. */
function nutThat(g) {
  lines(g, 1.4, [[-5, -4], [5, -4], [5, 4], [-5, 4], [-5, -4]], [[-9, 0], [9, 0]], [[0, -4], [0, 4]],
    [[-5, -2.4], [-12, -4], [-14, -1.4], [-9, 0], [-14, 1.4], [-12, 4], [-5, 2.4]], [[5, -2.4], [12, -4], [14, -1.4], [9, 0], [14, 1.4], [12, 4], [5, 2.4]]);
}
function thoDai(g) {
  lines(g, 1.4, [[-13, 0], [13, 0]], [[0, -3.6], [4, 0], [0, 3.6], [-4, 0], [0, -3.6]]);
  for (const s of [1, -1]) lines(g, 1.4, [[s * 7, -4.4], [s * 7, 4.4]], [[s * 15, -5], [s * 11.5, -2.6], [s * 11.5, 2.6], [s * 15, 5]]);
}

export function chieu() {
  const SX = 1, SY = 2, nx = MW * SX, ny = MH * SY;
  const [m, g] = canvas(nx, ny);
  g.scale(SX, SY);
  g.fillStyle = g.strokeStyle = '#000';
  g.fillRect(0, 0, MW, MH);
  cut(g, () => {
    g.lineWidth = 4.5;
    g.strokeRect(17, 17, MW - 34, MH - 34); // chỉ nền giữa hai dải đỏ
    g.fillRect(33, 33, MW - 66, MH - 66);
    const put = (x, y, rot, fn) => { g.save(); g.translate(x, y); g.rotate(rot); fn(g); g.restore(); };
    for (const y of [26, MH - 26]) [0.2, 0.35, 0.5, 0.65, 0.8].forEach((t, i) => put(MW * t, y, 0, i % 2 ? thoDai : nutThat));
    for (const x of [26, MW - 26]) [0.28, 0.5, 0.72].forEach((t, i) => put(x, MH * t, Math.PI / 2, i % 2 ? nutThat : thoDai));
  });
  for (const a of [0, 1]) for (const b of [0, 1]) {
    g.save();
    g.translate(a ? MW - 41 : 41, b ? MH - 41 : 41);
    g.scale(a ? -1 : 1, b ? -1 : 1);
    goc(g, 1);
    g.restore();
  }
  songHy(g, 88, MH / 2, 1.15, 1.05);
  songHy(g, MW - 88, MH / 2, 1.15, 1.05);
  thoTron(g, MW / 2, MH / 2, 43);

  const mask = g.getImageData(0, 0, nx, ny).data;
  const cw = 6, ch = 3, [c, o] = canvas(nx * cw, ny * ch), r = seeded(4);
  const COI = [226, 202, 144], DO = [172, 42, 36];
  for (let j = 0; j < ny; j++) {
    const line = 0.95 + r() * 0.09;
    for (let i = 0; i < nx; i++) {
      const base = mask[(j * nx + i) * 4 + 3] > 127 ? DO : COI;
      const k = line * ((i + j) % 2 ? 1.03 : 0.92) * (0.97 + r() * 0.06);
      o.fillStyle = `rgb(${base.map(v => Math.min(255, Math.round(v * k))).join()})`;
      o.fillRect(i * cw, j * ch, cw, ch);
    }
  }
  o.fillStyle = 'rgba(70,30,10,.16)';
  for (let j = 0; j < ny; j++) o.fillRect(0, j * ch + ch - 1, c.width, 1);
  return c;
}

// ───────── Gạch bông ─────────
const CAT = '#d8b688', NAU = '#c68a4c', DO_SAM = '#7d3023', TRANG = '#eef0ec';

/** Một bông gạch lớn ghép từ bốn viên, khung 600×600. */
export function gachHoa(size = 1024) {
  const [c, g] = canvas(size, size), P = d => new Path2D(d);
  g.scale(size / 600, size / 600);
  g.fillStyle = CAT;
  g.fillRect(0, 0, 600, 600);
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

  // Bốn góc: dây leo nâu và hoa đỏ sẫm, đối xứng qua đường chéo
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate(300, 300); g.rotate((k * Math.PI) / 2); g.translate(-300, -300);
    for (const flip of [0, 1]) {
      g.save();
      if (flip) g.transform(0, 1, 1, 0, 0, 0);
      g.strokeStyle = NAU;
      g.lineCap = 'round';
      g.lineWidth = 9;
      g.stroke(P('M20 247 C52 240 60 214 47 186 C34 158 12 134 10 100 C8 64 30 34 62 20'));
      g.lineWidth = 7;
      g.stroke(P('M47 186 C30 176 14 160 22 146'));
      dot(20, 246, 10, NAU); dot(24, 145, 10, NAU);
      g.fillStyle = DO_SAM;
      g.fill(P('M4 86 C10 66 24 54 46 36 C38 24 30 18 32 6 C44 14 56 22 58 34 C42 52 22 62 4 86Z'));
      g.strokeStyle = DO_SAM;
      g.lineWidth = 10;
      g.stroke(P('M72 74 C98 84 112 72 138 84'));
      dot(136, 86, 9, DO_SAM); dot(56, 72, 12, DO_SAM); dot(94, 64, 10, DO_SAM);
      g.restore();
    }
    dot(74, 74, 15, DO_SAM);
    g.save();
    g.translate(104, 104); g.rotate(-Math.PI / 4); g.scale(1.15, 1.15);
    g.fillStyle = DO_SAM;
    g.fill(P('M0 13 C-6 5 -13 0 -13 -6 C-13 -14 -3 -14 0 -7 C3 -14 13 -14 13 -6 C13 0 6 5 0 13Z'));
    g.restore();
    g.restore();
  }

  dot(300, 300, 252, NAU);
  dot(300, 300, 234, TRANG);
  g.translate(300, 300);
  const each = (offset, fn) => { for (let i = 0; i < 8; i++) { g.save(); g.rotate(((i + offset) * Math.PI) / 4); fn(i); g.restore(); } };
  // Cuống và mũi sao
  each(0, () => {
    g.fillStyle = NAU;
    g.fill(P('M-17 -186 L17 -186 C6 -172 5 -156 9 -128 L-9 -128 C-5 -156 -6 -172 -17 -186Z'));
    g.fillStyle = DO_SAM;
    g.fill(P('M0 -234 C4 -209 10 -195 24 -186 C12 -186 5 -181 0 -172 C-5 -181 -12 -186 -24 -186 C-10 -195 -4 -209 0 -234Z'));
  });
  // Vành cánh cuộn
  dot(0, 0, 134, NAU);
  each(0.5, () => {
    dot(0, -130, 40, NAU);
    g.fillStyle = DO_SAM;
    g.fill(P('M-50 -126 C-54 -192 54 -192 50 -126 C48 -104 20 -104 20 -122 C20 -134 34 -136 35 -126 C42 -158 14 -158 0 -157 C-14 -158 -42 -158 -35 -126 C-34 -136 -20 -134 -20 -122 C-20 -104 -48 -104 -50 -126Z'));
  });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; dot(Math.cos(a) * 110, Math.sin(a) * 110, 10, DO_SAM); }
  // Tám cánh hoa giữa
  each(0.5, () => {
    g.fillStyle = CAT;
    g.fill(P('M0 -30 C10 -52 34 -74 33 -92 C20 -94 8 -102 0 -114 C-8 -102 -20 -94 -33 -92 C-34 -74 -10 -52 0 -30Z'));
  });
  dot(0, 0, 31, NAU); dot(0, 0, 23, CAT);
  g.setTransform(size / 600, 0, 0, size / 600, 0, 0);
  // Mạch giữa các viên
  g.fillStyle = 'rgba(70,40,20,.42)';
  for (const p of [0, 299, 598.5]) { g.fillRect(p, 0, 1.8, 600); g.fillRect(0, p, 600, 1.8); }
  return c;
}
