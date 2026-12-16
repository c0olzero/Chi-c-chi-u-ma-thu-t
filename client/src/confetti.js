// Pháo giấy khi ù: vẽ bằng canvas phủ lên phần tử cho trước, tự dọn khi rơi hết.
const COLORS = ['#edbb52', '#f8eed9', '#e2462f', '#9ed3ae', '#f58a5a', '#5fa8c9'];

export function confetti(root, ms = 6000) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1);
  c.className = 'confetti';
  c.setAttribute('aria-hidden', 'true');
  c.width = W * d; c.height = H * d;
  root.append(c);
  const rnd = (a, b) => a + Math.random() * (b - a), k = Math.min(1.15, Math.max(0.7, H / 800));
  // Hai góc dưới bắn lên, sau đó rắc thêm từ trên xuống
  const bits = Array.from({ length: W < 700 ? 130 : 240 }, (_, i) => {
    const burst = i % 5 < 3, left = i % 2;
    return {
      x: burst ? (left ? -10 : W + 10) : rnd(0, W), y: burst ? H * 0.85 : -20, at: burst ? rnd(0, 0.25) : rnd(0.4, 2.8),
      vx: burst ? (left ? 1 : -1) * rnd(0.15, 0.95) * Math.min(W, 1100) : rnd(-40, 40), vy: burst ? -rnd(700, 1500) * k : rnd(40, 120),
      w: rnd(7, 13), h: rnd(10, 18), a: rnd(0, 6), va: rnd(-5, 5), f: rnd(0, 6), vf: rnd(5, 11), color: COLORS[i % COLORS.length],
    };
  });
  let prev = performance.now(), raf;
  const t0 = prev, stop = () => { cancelAnimationFrame(raf); c.remove(); };
  const frame = now => {
    const dt = Math.min(0.04, (now - prev) / 1000), t = (now - t0) / 1000;
    prev = now;
    if (now - t0 > ms) return stop();
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = Math.min(1, (ms / 1000 - t) / 0.8);
    for (const b of bits) {
      if (t < b.at) continue;
      b.vx *= 1 - 1.1 * dt; b.vy += (b.vy < 0 ? 1100 : 420) * dt; b.vy = Math.min(b.vy, 240);
      b.x += (b.vx + Math.sin(b.f) * 30) * dt; b.y += b.vy * dt; b.a += b.va * dt; b.f += b.vf * dt;
      g.save();
      g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.f));
      g.fillStyle = b.color;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
