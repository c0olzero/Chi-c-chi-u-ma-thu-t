// Vẽ mặt bài và lưng bài bằng canvas.
// Thêm mẫu mới: chỉ cần thêm một mục vào FACES hoặc BACKS bên dưới.
//  - Mặt bài tự vẽ:   { id, name, draw(ctx, { rank, suit }) } trên khung W×H
//  - Mặt bài từ ảnh:  { id, name, image: ({ rank, suit }) => '/mat-bai/ten/7H.png' }
//  - Lưng bài cũng vậy: draw(ctx) hoặc image: () => '/lung-bai/ten.png'
import { suit as suitOf, rank as rankOf, rankChar } from '@shared/cards.js';

export const W = 512, H = 716, R = 30;
const INK = '#17161a', RED = '#cf1f26', PAPER = '#fffdf8';

const circle = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); };
const club = new Path2D();
circle(club, 50, 26, 22); circle(club, 25, 59, 22); circle(club, 75, 59, 22);
club.addPath(new Path2D('M40 36 H60 L58 60 Q58 86 68 97 H32 Q42 86 42 60Z'));
const SUIT_PATHS = [
  new Path2D('M50 2 C57 21 95 40 95 64 C95 78 85 86 73 86 C64 86 57 82 53 75 C54 86 59 93 67 98 L33 98 C41 93 46 86 47 75 C43 82 36 86 27 86 C15 86 5 78 5 64 C5 40 43 21 50 2Z'),
  club,
  new Path2D('M50 1 C59 20 73 37 89 50 C73 63 59 80 50 99 C41 80 27 63 11 50 C27 37 41 20 50 1Z'),
  new Path2D('M50 96 C20 68 4 50 4 30 C4 15 15 5 27 5 C38 5 46 12 50 23 C54 12 62 5 73 5 C85 5 96 15 96 30 C96 50 80 68 50 96Z'),
];
const RIM = '#6b6150'; // viền sáng để các lá nền đen không dính vào nhau khi xếp chồng
export const suitColor = s => (s >= 2 ? RED : INK);

export function drawSuit(g, s, cx, cy, size, flip = false, color = suitColor(s)) {
  g.save();
  g.translate(cx, cy);
  if (flip) g.rotate(Math.PI);
  g.scale(size / 100, size / 100);
  g.translate(-50, -50);
  g.fillStyle = color;
  g.fill(SUIT_PATHS[s]);
  g.restore();
}

export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

function paper(g) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
}
function edge(g, color = 'rgba(60,40,30,.42)') {
  g.strokeStyle = color;
  g.lineWidth = 5;
  roundRect(g, 2, 2, W - 4, H - 4, R);
  g.stroke();
}

function text(g, str, x, y, size, weight = 700, maxW = 999, color) {
  g.save();
  g.font = `${weight} ${size}px "Be Vietnam Pro"`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (color) g.fillStyle = color;
  const w = g.measureText(str).width;
  g.translate(x, y);
  if (w > maxW) g.scale(maxW / w, 1);
  g.fillText(str, 0, 0);
  g.restore();
}

/** Góc bài: số và chất, vẽ ở cả hai đầu. */
function corners(g, rank, s, size = 92) {
  for (const flip of [false, true]) {
    g.save();
    if (flip) { g.translate(W, H); g.rotate(Math.PI); }
    g.fillStyle = suitColor(s);
    text(g, rankChar(rank), 51, 22 + size * 0.75, size, 700, 74);
    drawSuit(g, s, 51, 22 + size * 0.75 + 46, 62);
    g.restore();
  }
}

const L = 0.3, C = 0.5, Rr = 0.7;
const PIPS = {
  1: [[C, 0.5]], 2: [[C, 0.17], [C, 0.83]], 3: [[C, 0.17], [C, 0.5], [C, 0.83]],
  4: [[L, 0.17], [Rr, 0.17], [L, 0.83], [Rr, 0.83]], 5: [[L, 0.17], [Rr, 0.17], [C, 0.5], [L, 0.83], [Rr, 0.83]],
  6: [[L, 0.17], [Rr, 0.17], [L, 0.5], [Rr, 0.5], [L, 0.83], [Rr, 0.83]],
  7: [[L, 0.17], [Rr, 0.17], [C, 0.335], [L, 0.5], [Rr, 0.5], [L, 0.83], [Rr, 0.83]],
  8: [[L, 0.17], [Rr, 0.17], [C, 0.335], [L, 0.5], [Rr, 0.5], [C, 0.665], [L, 0.83], [Rr, 0.83]],
  9: [[L, 0.17], [Rr, 0.17], [L, 0.39], [Rr, 0.39], [C, 0.5], [L, 0.61], [Rr, 0.61], [L, 0.83], [Rr, 0.83]],
  10: [[L, 0.17], [Rr, 0.17], [C, 0.28], [L, 0.39], [Rr, 0.39], [L, 0.61], [Rr, 0.61], [C, 0.72], [L, 0.83], [Rr, 0.83]],
};

const images = new Map();
function loadImage(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img.decode().then(() => img));
  }
  return images.get(src);
}
const court = (rank, s) => loadImage(`/courts/${rankChar(rank)}${'SCDH'[s]}.webp`);

// ───────── Mẫu "Nét phẳng": hai màu, khung mảnh, hình bồi đầm già đeo kính ─────────
const flatColor = s => (s >= 2 ? '#ee4a2f' : '#38383c');
const SLOPE = 0.42; // độ dốc của dải băng chéo
const COURT_NAMES = { 11: 'BỒI', 12: 'ĐẦM', 13: 'GIÀ' };

/** Nửa người phía trên, gốc toạ độ ở tâm lá bài. Mỗi chất có kiểu tóc, râu riêng. */
function flatBust(g, rank, s, ink) {
  const shape = (d, color = ink) => { const p = new Path2D(d); g.fillStyle = color; g.fill(p); return p; };
  const line = (d, w = 6, color = ink) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const dot = (x, y, r, color = ink) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.lineJoin = g.lineCap = 'round';

  // Tóc dài của Đầm nằm sau vai
  if (rank === 12) shape([
    'M-50 -150 C-62 -100 -58 -70 -66 -38 H66 C58 -70 62 -100 50 -150Z',
    'M-54 -150 C-66 -118 -62 -92 -46 -80 H46 C62 -92 66 -118 54 -150Z',
    'M-52 -150 C-74 -120 -48 -100 -66 -74 C-78 -54 -60 -40 -50 -34 H50 C60 -40 78 -54 66 -74 C48 -100 74 -120 52 -150Z',
    'M-52 -150 C-66 -110 -62 -86 -54 -66 L-36 -58 H36 L54 -66 C62 -86 66 -110 52 -150Z',
  ][s]);

  // Thân áo, cổ
  shape('M-100 70 V-14 C-100 -42 -72 -50 -24 -62 H24 C72 -50 100 -42 100 -14 V70Z');
  const neck = 'M-17 -92 V-60 L0 -42 L17 -60 V-92';
  shape(neck, PAPER);
  line(neck, 5);
  if (rank === 11) {
    const collar = 'M-19 -70 L0 -42 L-19 -20 L-40 -60Z M19 -70 L0 -42 L19 -20 L40 -60Z';
    shape(collar, PAPER);
    line(collar, 5);
    if (s % 2) shape('M0 -38 L-19 -49 V-25Z M0 -38 L19 -49 V-25Z');
    else shape('M-7 -40 H7 L4 -28 L10 10 H-10 L-4 -28Z', PAPER);
  } else if (rank === 12) {
    shape('M-30 -62 Q0 4 30 -62 L17 -66 H-17Z', PAPER);
    for (let i = -3; i <= 3; i++) dot(i * 7.2, -40 - i * i * 1.9, 4);
  } else {
    // Viền áo choàng lông trắng đốm
    line('M-40 -56 Q-34 -4 0 4 Q34 -4 40 -56', 21, PAPER);
    for (const [x, y] of [[-39, -46], [-32, -24], [-16, -6], [16, -6], [32, -24], [39, -46]]) dot(x, y, 4);
  }

  // Mặt
  const face = 'M-38 -150 V-118 C-38 -92 -18 -76 0 -76 C18 -76 38 -92 38 -118 V-150 C38 -176 -38 -176 -38 -150Z';
  shape(face, PAPER);
  line(face, 5);
  if (rank !== 12) for (const d of [-1, 1]) { dot(d * 41, -126, 8); dot(d * 41, -126, 3.5, PAPER); }

  if (rank === 11) {
    shape([
      'M-43 -136 C-50 -186 -16 -196 8 -190 C40 -192 48 -164 43 -136 L36 -150 C10 -148 -8 -156 -16 -166 C-18 -154 -30 -150 -36 -150Z', // rẽ ngôi
      'M-58 -152 C-66 -186 -20 -204 14 -196 C50 -192 62 -168 50 -152 C20 -162 -24 -162 -58 -152Z M-2 -196 L4 -210 L10 -196Z', // mũ nồi
      'M-43 -144 C-46 -206 46 -206 43 -144Z', // mũ len
      'M-43 -136 L-46 -192 C-20 -200 20 -200 46 -192 L43 -136 L35 -156 H-35Z', // tóc húi cua
    ][s]);
    if (s === 2) line('M-40 -156 H40', 5, PAPER);
  } else {
    if (rank === 12) shape([
      'M-42 -118 C-50 -190 50 -190 42 -118 C36 -140 18 -156 0 -162 C-18 -156 -36 -140 -42 -118Z',
      'M-42 -124 C-48 -186 48 -186 42 -124 L38 -144 H-38Z',
      'M-42 -116 C-50 -190 50 -190 42 -116 C38 -142 10 -150 -14 -164 C-20 -148 -36 -138 -42 -116Z',
      'M-42 -118 C-50 -190 50 -190 42 -118 C40 -136 30 -146 14 -164 C-4 -150 -36 -144 -42 -118Z',
    ][s]);
    else shape('M-42 -124 C-46 -180 46 -180 42 -124 L35 -152 H-35Z');
    // Vương miện
    const crown = rank === 12
      ? 'M-36 -166 L-44 -202 L-20 -184 L0 -212 L20 -184 L44 -202 L36 -166Z'
      : 'M-42 -164 L-46 -206 L-24 -190 L-13 -212 L0 -192 L13 -212 L24 -190 L46 -206 L42 -164Z';
    line(crown, 10, PAPER);
    shape(crown);
    line(rank === 12 ? 'M-32 -174 H32' : 'M-37 -173 H37', 4, PAPER);
    if (rank === 12) for (const [x, y] of [[-44, -204], [0, -214], [44, -204]]) dot(x, y, 5.5);
  }

  // Râu của Già
  if (rank === 13) {
    shape([
      'M-40 -124 C-40 -84 -20 -58 0 -50 C20 -58 40 -84 40 -124 C32 -106 18 -108 0 -108 C-18 -108 -32 -106 -40 -124Z',
      'M-40 -122 V-92 C-36 -66 36 -66 40 -92 V-122 C32 -106 18 -108 0 -108 C-18 -108 -32 -106 -40 -122Z',
      'M-24 -106 C-26 -78 -12 -62 0 -54 C12 -62 26 -78 24 -106 C12 -112 -12 -112 -24 -106Z',
      'M-40 -124 C-42 -84 -30 -66 -18 -56 L-9 -66 L0 -52 L9 -66 L18 -56 C30 -66 42 -84 40 -124 C32 -106 18 -108 0 -108 C-18 -108 -32 -106 -40 -124Z',
    ][s]);
    line('M-9 -96 H9', 5, PAPER);
  } else if (rank === 12) shape('M-11 -95 Q-5 -101 0 -97 Q5 -101 11 -95 Q0 -84 -11 -95Z');
  else line('M-10 -96 Q0 -89 10 -96', 4.5);

  // Kính và mũi
  for (const d of [-1, 1]) {
    g.beginPath();
    if (rank === 11) g.roundRect(d * 18 - 14, -141, 28, 21, 6); else g.arc(d * 18, -131, 13, 0, 7);
    g.fillStyle = PAPER; g.fill();
    g.strokeStyle = ink; g.lineWidth = 5; g.stroke();
    dot(d * 18, -130, 3.6);
  }
  line('M-5 -133 Q0 -137 5 -133', 4.5);
  if (rank !== 13) line('M0 -120 L-4 -109 H2', 3.5);
}

function flatFace(g, { rank, suit: s }) {
  const ink = flatColor(s), cx = W / 2, cy = H / 2, fx = 130, fy = 118;
  paper(g);
  g.strokeStyle = ink;
  g.lineWidth = 4;
  roundRect(g, fx, fy, W - fx * 2, H - fy * 2, 34);
  g.stroke();
  if (rank > 10) {
    const far = 400;
    for (const flip of [0, 1]) {
      g.save();
      g.translate(cx, cy);
      if (flip) g.rotate(Math.PI);
      g.beginPath();
      g.moveTo(-far, -far); g.lineTo(far, -far); g.lineTo(far, -far * SLOPE); g.lineTo(-far, far * SLOPE);
      g.clip();
      flatBust(g, rank, s, ink);
      g.restore();
    }
    // Dải băng chéo ghi tên, đọc được từ cả hai đầu
    g.save();
    g.translate(cx, cy);
    g.rotate(-Math.atan(SLOPE));
    g.fillStyle = PAPER;
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath(); g.rect(-150, -29, 300, 58); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -29); g.lineTo(0, 29); g.stroke();
    for (const flip of [0, 1]) { g.save(); if (flip) g.rotate(Math.PI); text(g, COURT_NAMES[rank], -75, 15, 42, 700, 120, ink); g.restore(); }
    g.restore();
  } else if (rank === 1) drawSuit(g, s, cx, cy, 104, false, ink);
  else for (const [x, y] of PIPS[rank]) drawSuit(g, s, cx + (x - C) * 350, cy + (y - 0.5) * 540, 64, false, ink);
  for (const flip of [false, true]) {
    g.save();
    if (flip) { g.translate(W, H); g.rotate(Math.PI); }
    text(g, rankChar(rank), 65, 122, 128, 700, 92, ink);
    drawSuit(g, s, 65, 186, 88, false, ink);
    g.restore();
  }
  edge(g);
}

export const FACES = [
  {
    id: 'chuan', name: 'Cổ điển', note: 'Đủ hình như bộ bài Tây thật',
    async draw(g, { rank, suit: s }) {
      paper(g);
      if (rank > 10) {
        const img = await court(rank, s), x = 96, y = 62, w = W - x * 2, h = H - y * 2;
        g.drawImage(img, x, y, w, h);
        g.strokeStyle = '#2c3f74';
        g.lineWidth = 3.5;
        roundRect(g, x, y, w, h, 8);
        g.stroke();
      } else if (rank === 1) {
        if (s === 0) {
          drawSuit(g, 0, W / 2, H / 2, 330);
          drawSuit(g, 0, W / 2, H / 2 + 12, 190, false, PAPER);
          drawSuit(g, 0, W / 2, H / 2 + 14, 158);
        } else drawSuit(g, s, W / 2, H / 2, 190);
      } else for (const [x, y] of PIPS[rank]) drawSuit(g, s, W * x, H * y, 104, y > 0.5);
      corners(g, rank, s);
      edge(g);
    },
  },
  {
    id: 'lon', name: 'Chữ lớn', note: 'Số và chất thật to, nhìn xa vẫn rõ',
    draw(g, { rank, suit: s }) {
      paper(g);
      g.fillStyle = suitColor(s);
      text(g, rankChar(rank), 128, 226, 268, 700, 214);
      drawSuit(g, s, 126, 338, 168);
      drawSuit(g, s, W - 176, H - 172, 268);
      edge(g);
    },
  },
  { id: 'phang', name: 'Nét phẳng', note: 'Hai màu tối giản, bồi đầm già đeo kính', draw: flatFace },
  {
    id: 'hoanggia', name: 'Hoàng gia', note: 'Vẽ tay, mỗi lá hình một nhân vật riêng', // ảnh xuất từ "card design/faces/*.eps"
    async draw(g, { rank, suit: s }) {
      g.drawImage(await loadImage(`/faces/hoang-gia/${rankChar(rank)}${'SCDH'[s]}.webp`), 0, 0, W, H);
      edge(g);
    },
  },
  {
    id: 'artdeco', name: 'Art Deco', note: 'Nền đen, mỗi chất một màu: bạc, lục, vàng, đỏ', // ảnh cắt từ "card design/faces/Art Deco/*.png"
    async draw(g, { rank, suit: s }) {
      g.drawImage(await loadImage(`/faces/art-deco/${rankChar(rank)}${'SCDH'[s]}.webp`), 0, 0, W, H);
      edge(g, RIM);
    },
  },
];

// ───────── Lưng bài ─────────
const TAU = Math.PI * 2;
const ring = (g, x, y, r, lw) => { g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const mirrored = (g, fn) => { for (const f of [0, 1]) { g.save(); if (f) { g.translate(W, H); g.rotate(Math.PI); } fn(); g.restore(); } };

function wheel(g, x, y, r) {
  ring(g, x, y, r, 7);
  ring(g, x, y, r * 0.86, 3);
  ring(g, x, y, r * 0.2, 5);
  g.lineWidth = 2.6;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, b = a + (i % 2 ? 0.5 : -0.5);
    g.beginPath();
    g.moveTo(x + Math.cos(b) * r * 0.2, y + Math.sin(b) * r * 0.2);
    g.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
    g.stroke();
  }
}
function scroll(g, x, y, r, dir, start) {
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, a = start + dir * t * TAU * 1.35, q = r * (1 - t * 0.86);
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.stroke();
}

function xeDap(color) {
  return g => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);
    g.fillStyle = color;
    roundRect(g, 30, 30, W - 60, H - 60, 14);
    g.fill();
    g.strokeStyle = g.fillStyle = PAPER;
    g.lineCap = 'round';
    g.lineWidth = 3;
    roundRect(g, 44, 44, W - 88, H - 88, 8);
    g.stroke();
    // Nền mắt cáo mảnh
    g.save();
    roundRect(g, 56, 56, W - 112, H - 112, 4);
    g.clip();
    g.globalAlpha = 0.34;
    g.lineWidth = 2;
    for (let i = -H; i < W + H; i += 22) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke();
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i - H, H); g.stroke();
    }
    g.restore();
    // Bốn bánh xe ở góc, hoa văn cuốn và bánh lớn chính giữa
    const disc = (x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    mirrored(g, () => {
      for (const x of [132, W - 132]) { disc(x, 142, 78); wheel(g, x, 142, 66); }
      g.lineWidth = 8;
      disc(W / 2, 236, 40);
      for (const d of [1, -1]) {
        disc(W / 2 + d * 92, 268, 48);
        scroll(g, W / 2 + d * 92, 268, 40, -d, d > 0 ? Math.PI : 0);
        disc(W / 2 + d * 164, 300, 32);
        scroll(g, W / 2 + d * 164, 300, 25, d, d > 0 ? Math.PI : 0);
      }
      for (let i = -2; i <= 2; i++) {
        g.save();
        g.translate(W / 2, 252); g.rotate(i * 0.42);
        g.fillStyle = PAPER;
        g.beginPath(); g.ellipse(0, -30, 7, 26, 0, 0, TAU); g.fill();
        g.restore();
      }
    });
    disc(W / 2, H / 2, 116);
    g.strokeStyle = PAPER;
    wheel(g, W / 2, H / 2, 100);
    disc(W / 2, H / 2, 44);
    ring(g, W / 2, H / 2, 40, 5);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU - Math.PI / 2; drawSuit(g, [0, 3, 1, 2][i], W / 2 + Math.cos(a) * 19, H / 2 + Math.sin(a) * 19, 20, false, PAPER); }
    edge(g);
  };
}

function poker(g) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1d1b22';
  roundRect(g, 26, 26, W - 52, H - 52, 16);
  g.fill();
  g.save();
  g.clip();
  const sx = 46, sy = 62;
  for (let j = -1; j < H / sy + 1; j++) for (let i = -1; i < W / sx + 1; i++) {
    const x = W / 2 + (i - 5) * sx + (j % 2 ? sx / 2 : 0), y = H / 2 + (j - 6) * (sy / 2);
    g.fillStyle = (i + (j >> 1)) % 2 ? '#b3262b' : '#8f1c22';
    g.beginPath();
    g.moveTo(x, y - sy / 2 + 4); g.lineTo(x + sx / 2 - 3, y); g.lineTo(x, y + sy / 2 - 4); g.lineTo(x - sx / 2 + 3, y);
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#d9b25f';
  g.lineWidth = 4;
  roundRect(g, 42, 42, W - 84, H - 84, 8);
  g.stroke();
  g.fillStyle = '#1d1b22';
  g.beginPath(); g.moveTo(W / 2, 210); g.lineTo(W / 2 + 112, H / 2); g.lineTo(W / 2, H - 210); g.lineTo(W / 2 - 112, H / 2); g.closePath(); g.fill(); g.stroke();
  drawSuit(g, 0, W / 2, H / 2 - 56, 74, false, '#d9b25f');
  drawSuit(g, 0, W / 2, H / 2 + 56, 74, true, '#d9b25f');
  edge(g);
}

/** Lấy cảm hứng từ mặt trống đồng Đông Sơn: sao mười bốn cánh và các vành hoa văn. */
function trongDong(g) {
  const bg = '#143a33', br = '#d7a957';
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.fillStyle = bg;
  roundRect(g, 26, 26, W - 52, H - 52, 16);
  g.fill();
  g.strokeStyle = g.fillStyle = br;
  g.lineWidth = 4;
  roundRect(g, 40, 40, W - 80, H - 80, 8);
  g.stroke();
  const x = W / 2, y = H / 2;
  // Răng cưa dọc viền
  for (let i = 0; i < 26; i++) {
    const px = 52 + (i * (W - 104)) / 26, d = (W - 104) / 26;
    for (const [a, b] of [[52, 68], [H - 52, H - 68]]) { g.beginPath(); g.moveTo(px, a); g.lineTo(px + d / 2, b); g.lineTo(px + d, a); g.fill(); }
  }
  g.beginPath();
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, r = i % 2 ? 22 : 62; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.fill();
  ring(g, x, y, 70, 4);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 82, y + Math.sin(a) * 82, 4.2, 0, TAU); g.fill(); }
  ring(g, x, y, 94, 3);
  // Vành chim bay cách điệu
  for (let i = 0; i < 10; i++) {
    g.save();
    g.translate(x, y); g.rotate((i / 10) * TAU); g.translate(0, -122);
    g.beginPath();
    g.moveTo(-33, 6); g.lineTo(-14, -2); g.lineTo(-4, -19); g.lineTo(4, -4); g.lineTo(17, -7); g.lineTo(34, 1); g.lineTo(16, 2); g.lineTo(5, 7); g.lineTo(-8, 19); g.lineTo(-10, 6);
    g.closePath(); g.fill();
    g.restore();
  }
  ring(g, x, y, 148, 3);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU, b = ((i + 0.5) / 48) * TAU, c = ((i + 1) / 48) * TAU;
    g.beginPath(); g.moveTo(x + Math.cos(a) * 153, y + Math.sin(a) * 153); g.lineTo(x + Math.cos(b) * 172, y + Math.sin(b) * 172); g.lineTo(x + Math.cos(c) * 153, y + Math.sin(c) * 153); g.fill();
  }
  ring(g, x, y, 177, 5);
  mirrored(g, () => {
    g.lineWidth = 5;
    for (const i of [-1.5, -0.5, 0.5, 1.5]) { scroll(g, x + i * 92, 122, 30, i > 0 ? 1 : -1, 0); }
  });
  edge(g);
}

/** Một viên gạch bông, dùng chung cho lưng bài và nền nhà. */
export function tile(g, x, y, s, [bg, a, b, c]) {
  g.save();
  g.translate(x, y);
  g.beginPath(); g.rect(0, 0, s, s); g.clip();
  g.fillStyle = bg;
  g.fillRect(0, 0, s, s);
  for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s]]) {
    g.fillStyle = a; g.beginPath(); g.arc(cx, cy, s * 0.46, 0, TAU); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, s * 0.38, 0, TAU); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(cx, cy, s * 0.27, 0, TAU); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, s * 0.11, 0, TAU); g.fill();
  }
  g.translate(s / 2, s / 2);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU);
    g.fillStyle = i % 2 ? a : b;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.11, -s * 0.16, 0, -s * (i % 2 ? 0.27 : 0.4)); g.quadraticCurveTo(-s * 0.11, -s * 0.16, 0, 0); g.fill();
    g.restore();
  }
  g.fillStyle = bg;
  g.beginPath(); g.arc(0, 0, s * 0.055, 0, TAU); g.fill();
  g.restore();
}

function gachBong(g) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  const s = 115, pal = ['#f1e7d0', '#1f5f6b', '#c4402a', '#d99a3a'];
  g.save();
  roundRect(g, 26, 26, W - 52, H - 52, 16);
  g.clip();
  for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) tile(g, 26 + i * s, 26 + (H - 52 - 6 * 110.7) / 2 + j * 110.7, s, pal);
  g.restore();
  g.strokeStyle = '#1f5f6b';
  g.lineWidth = 7;
  roundRect(g, 28, 28, W - 56, H - 56, 14);
  g.stroke();
  edge(g);
}

async function hoangGia(g) {
  paper(g);
  const img = await loadImage('/faces/hoang-gia/lung.webp');
  g.save();
  roundRect(g, 26, 26, W - 52, H - 52, 16);
  g.clip();
  g.drawImage(img, 26, 26, W - 52, H - 52);
  g.restore();
  edge(g);
}

async function artDeco(g) {
  g.drawImage(await loadImage('/faces/art-deco/lung.webp'), 0, 0, W, H);
  edge(g, RIM);
}

export const BACKS = [
  { id: 'xedap-do', name: 'Bicycle đỏ', draw: xeDap('#b5222a') },
  { id: 'xedap-xanh', name: 'Bicycle xanh', draw: xeDap('#1d3f86') },
  { id: 'poker', name: 'Poker', draw: poker },
  { id: 'trongdong', name: 'Trống đồng', draw: trongDong },
  { id: 'gachbong', name: 'Gạch bông', draw: gachBong },
  { id: 'hoanggia', name: 'Hoàng gia', draw: hoangGia },
  { id: 'artdeco', name: 'Art Deco', draw: artDeco },
];

const pick = (list, id) => list.find(x => x.id === id) || list[0];

async function paint(def, arg) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (def.image) {
    try { g.drawImage(await loadImage(def.image(arg)), 0, 0, W, H); } catch { paper(g); if (arg) corners(g, arg.rank, arg.suit, 110); edge(g); }
  } else await def.draw(g, arg);
  return c;
}
export const paintFace = (id, card) => paint(pick(FACES, id), { rank: rankOf(card), suit: suitOf(card), card });
export const paintBack = id => paint(pick(BACKS, id));
