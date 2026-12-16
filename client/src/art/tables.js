// Mặt bàn và nền nhà, vẽ bằng canvas. Thêm kiểu bàn mới bằng cách thêm một mục vào TABLES.
import { seeded } from '@shared/cards.js';
import { chieu, gachHoa } from './patterns.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** Dải hoa văn viền chiếu, dùng cho giao diện. */
export function borderStrip() {
  const n = 22, k = 3, [c, g] = canvas(5 * k, n * k);
  for (let j = 0; j < n; j++) for (let i = 0; i < 5; i++) {
    const p = Math.abs((j % 11) - 5), q = Math.abs(i - 2);
    g.fillStyle = shade(p + q < 1.5 ? '#e6d09c' : p + q < 4 ? '#c2392c' : '#e6d09c', (i + j) % 2 ? 1 : 0.92);
    g.fillRect(i * k, j * k, k, k);
  }
  return c.toDataURL();
}

function felt(base, line) {
  return () => {
    const [c, g] = canvas(2048, 1360), r = seeded(9);
    g.fillStyle = base;
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 90000; i++) {
      g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)';
      const x = r() * c.width, y = r() * c.height, a = r() * 6.3, l = 3 + r() * 7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.strokeStyle = line;
    g.globalAlpha = 0.75;
    g.lineWidth = 6;
    g.beginPath(); g.roundRect(330, 290, c.width - 660, c.height - 580, 250); g.stroke();
    g.lineWidth = 2;
    g.beginPath(); g.roundRect(346, 306, c.width - 692, c.height - 612, 234); g.stroke();
    return c;
  };
}

function wood(light, dark, planks) {
  return () => {
    const [c, g] = canvas(2048, 1360), r = seeded(21), ph = c.height / planks;
    for (let p = 0; p < planks; p++) {
      const k = 0.9 + r() * 0.18, seed = r() * 100;
      g.fillStyle = shade(light, k);
      g.fillRect(0, p * ph, c.width, ph);
      g.save();
      g.beginPath(); g.rect(0, p * ph, c.width, ph); g.clip();
      for (let i = 0; i < 70; i++) {
        const y0 = p * ph + (i / 70) * ph * 1.1 - ph * 0.05;
        g.strokeStyle = dark;
        g.globalAlpha = 0.08 + r() * 0.2;
        g.lineWidth = 1 + r() * 3.5;
        g.beginPath();
        for (let x = 0; x <= c.width; x += 32) {
          const y = y0 + Math.sin(x * 0.0023 + seed + i * 0.05) * 16 + Math.sin(x * 0.0071 + seed * 2 + i * 0.11) * 5;
          g[x ? 'lineTo' : 'moveTo'](x, y);
        }
        g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(0,0,0,.4)';
      if (p) g.fillRect(0, p * ph - 1.5, c.width, 3);
    }
    return c;
  };
}

/** Sơn mài: nền cánh gián, vỏ trứng và vàng quỳ rắc. */
function sonMai() {
  const [c, g] = canvas(2048, 1360), r = seeded(33), w = c.width, h = c.height;
  const gr = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.62);
  gr.addColorStop(0, '#6d1a14');
  gr.addColorStop(1, '#2c0b09');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    const t = r(), x = r() * w, y = r() * h, d = Math.min(x, y, w - x, h - y);
    if (d > 60 + t * 190) continue;
    g.fillStyle = `rgba(226,176,84,${0.2 + r() * 0.6})`;
    g.fillRect(x, y, 1.5 + r() * 5, 1.5 + r() * 5);
  }
  // Hoa sen vỏ trứng ở hai góc chéo
  const lotus = (x, y, s, rot) => {
    g.save();
    g.translate(x, y); g.rotate(rot); g.scale(s, s);
    for (const [a, len, col] of [[-1.15, 92, '#d9c9a6'], [1.15, 92, '#d9c9a6'], [-0.75, 112, '#e7dabb'], [0.75, 112, '#e7dabb'], [-0.36, 126, '#f0e6cd'], [0.36, 126, '#f0e6cd'], [0, 132, '#f8f1de']]) {
      g.save(); g.rotate(a); g.fillStyle = col; g.strokeStyle = '#4b110d'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(34, -38, 30, -len * 0.75, 0, -len); g.bezierCurveTo(-30, -len * 0.75, -34, -38, 0, 0); g.fill(); g.stroke();
      g.globalAlpha = 0.5; g.lineWidth = 0.8; // rạn vỏ trứng
      for (let i = 0; i < 16; i++) { const yy = -r() * len * 0.85, xx = (r() - 0.5) * 30; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + (r() - 0.5) * 18, yy + (r() - 0.5) * 18); g.stroke(); }
      g.restore();
    }
    g.restore();
  };
  lotus(250, 300, 1.15, -0.5); lotus(w - 250, h - 250, 1.15, 0.5 + Math.PI * 0); lotus(410, 210, 0.6, 0.2); lotus(w - 420, h - 190, 0.6, -0.2);
  return c;
}

const floors = {
  gach: () => gachHoa(1024),
  go: wood('#5d3d28', '#24130a', 8),
  da: () => {
    const [c, g] = canvas(512, 512), r = seeded(2);
    g.fillStyle = '#3d4a4b'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(r() * 512, r() * 512, 3, 3); }
    g.strokeStyle = '#222b2c'; g.lineWidth = 5; g.strokeRect(0, 0, 512, 512);
    return c;
  },
};

/** flat: trải thẳng trên sàn (không có thành bàn). rim: màu gỗ thành bàn. */
export const TABLES = [
  { id: 'chieu', name: 'Chiếu cói', paint: chieu, rough: 0.92, flat: true, floor: floors.gach, floorRepeat: 8, floorRough: 0.5 },
  { id: 'ni-xanh', name: 'Nỉ xanh lá', paint: felt('#1d6146', '#e0c27a'), rough: 1, rim: '#4a2614', floor: floors.go, floorRepeat: 2.2, floorRough: 0.55 },
  { id: 'ni-lam', name: 'Nỉ xanh lam', paint: felt('#1e4468', '#d8dfe6'), rough: 1, rim: '#2b1d18', floor: floors.da, floorRepeat: 7, floorRough: 0.8 },
  { id: 'go', name: 'Gỗ lim', paint: wood('#8a4f2b', '#33160a', 5), rough: 0.42, rim: '#572c14', floor: floors.gach, floorRepeat: 8, floorRough: 0.5 },
  { id: 'sonmai', name: 'Sơn mài', paint: sonMai, rough: 0.36, rim: '#1c0807', floor: floors.go, floorRepeat: 2.2, floorRough: 0.55 },
];
export const getTable = id => TABLES.find(t => t.id === id) || TABLES[0];
