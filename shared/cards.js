// Lá bài là số nguyên 0..51: (hạng-1)*4 + chất. Hạng A=1 … K=13. Chất: ♠0 ♣1 ♦2 ♥3.
export const SUIT_CHARS = ['♠', '♣', '♦', '♥'];
export const SUIT_NAMES = ['bích', 'chuồn', 'rô', 'cơ'];
const RANK_CHARS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export const suit = c => c & 3;
export const rank = c => (c >> 2) + 1;
export const make = (r, s) => (r - 1) * 4 + s;
export const isRed = c => suit(c) >= 2;
export const rankChar = r => RANK_CHARS[r];
export const label = c => RANK_CHARS[rank(c)] + SUIT_CHARS[suit(c)];
export const labels = cs => cs.map(label).join(' ');

/** "10♥ A♠" → [39, 0] – tiện cho kiểm thử và phần hướng dẫn. */
export const parse = str => str.trim().split(/\s+/).filter(Boolean).map(t => {
  const s = SUIT_CHARS.indexOf(t.slice(-1));
  const r = RANK_CHARS.indexOf(t.slice(0, -1));
  if (s < 0 || r < 1) throw new Error('Lá bài không hợp lệ: ' + t);
  return make(r, s);
});

export const fullDeck = () => Array.from({ length: 52 }, (_, i) => i);

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Sinh số ngẫu nhiên có hạt giống (mulberry32) để tái hiện ván bài khi kiểm thử. */
export function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const without = (hand, cards) => hand.filter(c => !cards.includes(c));

/** Mọi tổ hợp k phần tử. */
export function combos(a, k) {
  if (k === 0) return [[]];
  if (a.length < k) return [];
  const [h, ...t] = a;
  return [...combos(t, k - 1).map(c => [h, ...c]), ...combos(t, k)];
}

/** Lỗi luật chơi: thông báo hiển thị thẳng cho người chơi. */
export class RuleError extends Error {}
export const fail = msg => { throw new RuleError(msg); };

/** Kiểm tra danh sách lá do người chơi gửi lên thật sự nằm trên tay họ. */
export function assertOwned(hand, cards) {
  if (!Array.isArray(cards) || !cards.length || cards.length > hand.length) fail('Hãy chọn bài trước.');
  if (new Set(cards).size !== cards.length || !cards.every(c => Number.isInteger(c) && hand.includes(c))) fail('Bạn không có lá bài này.');
}

export function pushEvent(state, type, seat, text, extra) {
  state.events.push({ n: ++state.eventN, type, seat, text, ...extra });
  if (state.events.length > 16) state.events.shift();
}

/**
 * Ghi vào nhật ký của ván để xem lại. Ai cũng đọc được nên chỉ ghi những gì cả bàn đều thấy.
 * Trong text: '#' là chỗ của lá bài (không có thì bài nằm cuối câu), '@' là tên người ở ghế to.
 * cards: một nhóm lá, hoặc nhiều nhóm ứng với từng '#'. extra: { to, hot: nước đáng chú ý, bad, delta, end: dòng kết quả }
 */
export function record(state, seat, text, cards, extra) {
  (state.log ??= []).push({ seat, text, ...(cards?.length ? { cards: structuredClone(cards) } : null), ...extra });
}

/** Điểm theo thứ hạng, tổng luôn bằng 0. */
export const RANK_POINTS = { 2: [4, -4], 3: [4, 0, -4], 4: [4, 2, -2, -4] };
export const PLACE_NAMES = ['Nhất', 'Nhì', 'Ba', 'Bét'];
export const placeName = (i, n) => (i === 0 ? 'Nhất' : i === n - 1 ? 'Bét' : PLACE_NAMES[i]);
