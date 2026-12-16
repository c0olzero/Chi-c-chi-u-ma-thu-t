// Công cụ chung để bày bài quanh bàn. Ghế 0 (tương đối) luôn là người chơi, ngồi phía dưới;
// các ghế tiếp theo đi ngược chiều kim đồng hồ (người kế tiếp ngồi bên phải).

export const angle = (t, seat) => (t.rel(seat) * 2 * Math.PI) / t.v.n;
export const at = (t, seat, kx, kz) => { const a = angle(t, seat); return { x: Math.sin(a) * kx, z: Math.cos(a) * kz, a }; };
export const jitter = (n, k) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return (x - Math.floor(x) - 0.5) * 2 * k; };

/** Một hàng lá đặt ngang, chữ xuôi về phía người chơi. */
export function row(cards, { x, z, y = 0, gap = 0.62, s = 1.25, yaw = 0, zone, from, delay, dim, face = true }) {
  const mid = (cards.length - 1) / 2, c = Math.cos(yaw), n = Math.sin(yaw);
  return cards.map((card, i) => ({
    card, face: face && card != null, zone, from, delay, dim, s, yaw,
    x: x + (i - mid) * gap * s * c, z: z - (i - mid) * gap * s * n, y: y + i * 0.016,
  }));
}

/** Bài của người khác: xòe úp trước mặt họ, ngửa ra khi hết ván. */
export function otherHand(t, seat, { count = t.v.counts[seat], s = 0.95, gap = 0.3, kx = 7.9, kz = 4.95, sideZ = 0 } = {}) {
  const { x, z, a } = at(t, seat, kx, kz), open = t.v.hands?.[seat], zone = 'hand:' + seat;
  if (open) {
    const side = Math.abs(Math.sin(a)) > 0.8;
    return row(t.sort(open), { x: x * (side ? 0.88 : 1), z: z + (side ? sideZ : 0), gap: Math.min(0.5, (side ? 4.4 : 7) / Math.max(1, open.length)), s: s * 1.08, zone, from: zone });
  }
  const mid = (count - 1) / 2;
  return Array.from({ length: count }, (_, i) => {
    const d = (i - mid) * gap * s, back = (i - mid) ** 2 * 0.012;
    return { card: null, face: false, zone, from: t.v.deckCount != null ? 'deck' : undefined, s, yaw: a - (i - mid) * 0.035, x: x + Math.cos(a) * d + Math.sin(a) * back, z: z - Math.sin(a) * d + Math.cos(a) * back, y: i * 0.014 };
  });
}

/** Bài trên tay người chơi. */
export const myHand = (t, dim, mark) => t.order.map((card, i) => ({
  card, face: t.visible, zone: 'me', from: t.v.deckCount != null ? 'deck' : undefined, hand: { row: 0, i, n: t.order.length }, sel: t.sel.has(card), dim: t.visible && dim?.(card), mark: mark?.(card), delay: t.fresh ? i * 45 : 0,
}));

export const deckStack = (count, x, z, zone = 'deck', messy = 0) => Array.from({ length: count }, (_, i) => ({
  card: null, face: false, zone, x: x + jitter(i, messy), z: z + jitter(i + 50, messy), y: i * 0.016, yaw: jitter(i + 99, messy * 1.6) + 0.04, s: 1.2,
}));

export const others = t => Array.from({ length: t.v.n }, (_, i) => i).filter(i => i !== t.v.seat);
export const turnText = t => (t.v.turn === t.v.seat ? 'Đến lượt bạn' : t.v.turn >= 0 ? `Chờ ${t.name(t.v.turn)}…` : '');
