import { suit, rank, isRed, fullDeck, shuffle, combos, fail, assertOwned, pushEvent, record, parse } from '../cards.js';

const val = c => (rank(c) === 1 ? 14 : rank(c));
export const sortHand = h => [...h].sort((a, b) => val(b) - val(a) || suit(b) - suit(a));
export const HAND_NAMES = ['Mậu thầu', 'Đôi', 'Thú', 'Sám chi', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
export const CHI_NAMES = ['Chi đầu', 'Chi giữa', 'Chi cuối'];

/** Chấm một chi. Không xét chất; A-2-3-4-5 là sảnh nhỏ nhất. `v` so sánh trực tiếp được. */
export function evaluate(cards) {
  const g = new Map();
  for (const c of cards) g.set(val(c), (g.get(val(c)) || 0) + 1);
  const groups = [...g].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const shape = groups.map(x => x[1]).join('');
  let ks = groups.map(x => x[0]), cat;
  if (cards.length === 5 && groups.length === 5) {
    const flush = cards.every(c => suit(c) === suit(cards[0]));
    const wheel = ks.join() === '14,5,4,3,2', straight = ks[0] - ks[4] === 4 || wheel;
    if (wheel) ks = [5, 4, 3, 2, 1];
    cat = flush && straight ? 8 : flush ? 5 : straight ? 4 : 0;
  } else cat = { 41: 7, 32: 6, 311: 3, 3: 3, 221: 2, 2111: 1, 21: 1 }[shape] ?? 0;
  let v = cat;
  for (let i = 0; i < 5; i++) v = v * 15 + (ks[i] || 0);
  return { cat, v, name: HAND_NAMES[cat] };
}

export const splitChi = cards => [cards.slice(0, 5), cards.slice(5, 10), cards.slice(10, 13)];
export const isFoul = chi => {
  const [a, b, c] = chi.map(x => evaluate(x).v);
  return a < b || b < c;
};

/** Tới trắng: thắng ngay không cần so chi. */
export function whiteWin(hand) {
  const cnt = Array(15).fill(0), sc = [0, 0, 0, 0];
  hand.forEach(c => { cnt[val(c)]++; sc[suit(c)]++; });
  if (cnt.slice(2).every(x => x === 1)) return { name: 'Sảnh rồng', pts: 12 };
  const reds = hand.filter(isRed).length;
  if (reds === 0 || reds === 13) return { name: 'Đồng màu 13 lá', pts: 10 };
  if (reds === 1 || reds === 12) return { name: 'Đồng màu 12 lá', pts: 8 };
  if (cnt.reduce((s, x) => s + (x >> 1), 0) === 6) return { name: 'Lục phé bôn', pts: 6 };
  const key = sc.filter(Boolean).sort((a, b) => b - a).join();
  if (['10,3', '8,5', '5,5,3'].includes(key)) return { name: '3 thùng', pts: 6 };
  const c = [...cnt];
  const rec = sizes => {
    if (!sizes.length) return true;
    const [k, ...rest] = sizes;
    for (let lo = 1; lo + k - 1 <= 14; lo++) {
      const rs = Array.from({ length: k }, (_, i) => (lo + i === 1 ? 14 : lo + i));
      if (!rs.every(r => c[r] > 0)) continue;
      rs.forEach(r => c[r]--);
      const ok = rec(rest);
      rs.forEach(r => c[r]++);
      if (ok) return true;
    }
    return false;
  };
  return rec([5, 5, 3]) ? { name: '3 sảnh', pts: 6 } : null;
}

// Xác suất thắng ước lượng của từng loại bài ở từng chi (nội suy theo lá cao)
const ODDS = [
  [0.01, 0.04, 0.14, 0.24, 0.36, 0.56, 0.78, 0.94, 0.99, 1],
  [0.04, 0.2, 0.5, 0.7, 0.78, 0.87, 0.95, 0.99, 1, 1],
  [0.1, 0.5, 0.95, 0.97, 1, 1, 1, 1, 1, 1],
];
/** Điểm thưởng thêm: sám chi cuối, cù lũ chi giữa, tứ quý, thùng phá sảnh. */
const BONUS = (i, cat) => (i === 2 ? (cat === 3 ? 2 : 0) : i === 1 ? ({ 6: 1, 7: 7, 8: 9 }[cat] ?? 0) : ({ 7: 3, 8: 4 }[cat] ?? 0));

/**
 * Các cách xếp không lủng đáng cân nhắc, cách có kỳ vọng cao nhất đứng đầu.
 * Duyệt hết các cách chia 5-5-3; mỗi kiểu (loại bài của ba chi) giữ cách tốt nhất,
 * bỏ cách thua một cách khác ở mọi chi.
 */
export function arrangements(hand) {
  const h = sortHand(hand), idx = h.map((_, i) => i), B = 15 ** 5;
  const ev = (ids, i) => {
    const e = evaluate(ids.map(x => h[x])), f = (e.v - e.cat * B) / B, o = ODDS[i];
    return { v: e.v, cat: e.cat, w: o[e.cat] + (o[e.cat + 1] - o[e.cat]) * f + BONUS(i, e.cat) * 0.9 };
  };
  const mask = ids => ids.reduce((m, x) => m | (1 << x), 0);
  const fives = combos(idx, 5).map(ids => ({ ids, m: mask(ids), a: ev(ids, 0), b: ev(ids, 1) }));
  const threes = new Map(combos(idx, 3).map(ids => [mask(ids), { ids, c: ev(ids, 2) }]));
  fives.sort((x, y) => y.a.v - x.a.v);
  const found = new Map();
  for (let i = 0; i < fives.length; i++) for (let j = i + 1; j < fives.length; j++) {
    const x = fives[i], y = fives[j];
    if (x.m & y.m) continue;
    const z = threes.get(8191 & ~(x.m | y.m));
    if (z.c.v > y.b.v) continue;
    const sc = x.a.w + y.b.w + z.c.w, key = x.a.cat * 100 + y.b.cat * 10 + z.c.cat, old = found.get(key);
    if (!old || sc > old.sc) found.set(key, { sc, vs: [x.a.v, y.b.v, z.c.v], ids: [x.ids, y.ids, z.ids] });
  }
  const all = [...found.values()].sort((a, b) => b.sc - a.sc);
  return all.filter(a => !all.some(b => b.sc > a.sc && b.vs.every((v, i) => v >= a.vs[i]))).map(a => a.ids.map(ids => pretty(ids.map(x => h[x]))));
}
/** Tự xếp bài: cách có kỳ vọng cao nhất. */
export const autoArrange = hand => arrangements(hand)[0];
/** Xếp lá trong chi cho dễ nhìn: bộ trước, lẻ sau. */
export const pretty = chi => {
  const n = c => chi.filter(x => rank(x) === rank(c)).length;
  return [...chi].sort((a, b) => n(b) - n(a) || val(b) - val(a) || suit(b) - suit(a));
};

function create(n, { rng, opts }) {
  const deck = shuffle(fullDeck(), rng);
  return fromHands(Array.from({ length: n }, () => deck.splice(-13)), opts);
}
export function fromHands(hands, opts = {}) {
  const s = { n: hands.length, opts, hands: hands.map(sortHand), chi: hands.map(() => null), phase: 'arrange', over: false, result: null, events: [], eventN: 0 };
  pushEvent(s, 'deal', null, '');
  return s;
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (a?.type === 'edit') {
    if (!s.chi[seat]) fail('Bạn chưa xếp xong.');
    s.chi[seat] = null;
    record(s, seat, 'Xếp lại');
    return;
  }
  if (a?.type !== 'submit') fail('Thao tác không hợp lệ.');
  if (s.chi[seat]) fail('Bạn đã xếp xong rồi.');
  assertOwned(s.hands[seat], a.cards);
  if (a.cards.length !== 13) fail('Phải xếp đủ 13 lá.');
  s.chi[seat] = splitChi(a.cards);
  pushEvent(s, 'ready', seat, 'Xếp xong', { place: s.chi.filter(Boolean).length });
  record(s, seat, 'Xếp xong');
  if (s.chi.every(Boolean)) finish(s);
}

/** So bài hai người, trả về điểm của a (b là số đối). */
export function compare(a, b) {
  if (a.white || b.white) {
    const x = a.white?.pts || 0, y = b.white?.pts || 0;
    return { total: Math.sign(x - y) * Math.max(x, y), chi: [0, 0, 0], sap: false };
  }
  if (a.foul || b.foul) return { total: a.foul && b.foul ? 0 : a.foul ? -6 : 6, chi: [0, 0, 0], sap: a.foul !== b.foul };
  const chi = a.ev.map((x, i) => {
    const y = b.ev[i];
    return x.v === y.v ? 0 : x.v > y.v ? 1 + BONUS(i, x.cat) : -1 - BONUS(i, y.cat);
  });
  const sap = chi.every(x => x > 0) || chi.every(x => x < 0);
  return { total: chi.reduce((s, x) => s + x, 0) * (sap ? 2 : 1), chi, sap };
}

function finish(s) {
  const n = s.n;
  const info = s.chi.map((chi, i) => ({ white: s.opts.toiTrang === false ? null : whiteWin(s.hands[i]), foul: isFoul(chi), ev: chi.map(evaluate) }));
  const deltas = Array(n).fill(0), chiDeltas = [0, 1, 2].map(() => Array(n).fill(0)), notes = [], swept = Array(n).fill(0);
  const pair = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const r = compare(info[i], info[j]);
    pair.push({ i, j, ...r });
    if (r.sap) swept[r.total > 0 ? i : j]++;
  }
  const village = n > 2 ? swept.findIndex(x => x === n - 1) : -1; // bắt sập làng: nhân đôi
  for (const r of pair) {
    const t = r.total * (village === r.i || village === r.j ? 2 : 1);
    deltas[r.i] += t;
    deltas[r.j] -= t;
    r.chi.forEach((x, k) => { chiDeltas[k][r.i] += x; chiDeltas[k][r.j] -= x; });
    if (r.sap && village !== r.i && village !== r.j) {
      const [w, l] = r.total > 0 ? [r.i, r.j] : [r.j, r.i];
      if (!info[l].foul) notes.push({ seat: l, text: 'bị sập 3 chi', to: w });
    }
  }
  if (village >= 0) notes.push({ seat: village, text: 'bắt sập làng, nhân đôi điểm' });
  s.over = true;
  s.phase = 'over';
  const order = deltas.map((_, i) => i).sort((a, b) => deltas[b] - deltas[a]);
  s.result = {
    title: 'thắng lớn nhất', order, deltas, notes, chiDeltas,
    tags: info.map(x => (x.white ? 'Tới trắng: ' + x.white.name : x.foul ? 'Binh lủng' : x.ev.map(e => e.name).join(' · '))),
    info: info.map(x => ({ white: x.white, foul: x.foul, names: x.ev.map(e => e.name) })),
  };
  pushEvent(s, 'win', order[0], '');
  // Cả làng đã mở bài
  info.forEach((x, i) => {
    if (x.white) return record(s, i, `Tới trắng, ${x.white.name} #`, s.hands[i], { hot: true });
    s.chi[i].forEach((c, k) => record(s, i, `${CHI_NAMES[k]} #, ${x.ev[k].name}`, c));
    if (x.foul) record(s, i, 'Binh lủng', null, { bad: true });
  });
  for (const r of pair) {
    const t = r.total * (village === r.i || village === r.j ? 2 : 1), [w, l] = t > 0 ? [r.i, r.j] : [r.j, r.i];
    record(s, w, t ? `Ăn @ ${Math.abs(t)} điểm` : 'Hòa với @', null, { to: l });
  }
}

const view = (s, seat) => ({
  n: s.n, opts: s.opts, seat, hand: seat >= 0 ? s.hands[seat] : [], counts: s.hands.map(() => 13), ready: s.chi.map(Boolean), mine: seat >= 0 ? s.chi[seat] : null,
  white: seat >= 0 && s.opts.toiTrang !== false ? whiteWin(s.hands[seat]) : null, phase: s.phase, turn: -1,
  over: s.over, result: s.result, chi: s.over ? s.chi : null, events: s.events, hands: s.over ? s.hands : null,
});

const bot = v => ({ type: 'submit', cards: autoArrange(v.hand).flat() });

export const xapXam = {
  id: 'xapxam', name: 'Binh xập xám', blurb: 'Xếp 13 lá thành ba chi 5-5-3 rồi so từng chi.', sample: parse('K♠ K♦ K♥ 9♣ 9♦'),
  minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, turnTime: 90, create, apply, view, bot, timeout: bot,
  actors: s => (s.over ? [] : s.chi.map((_, i) => i).filter(i => !s.chi[i])),
  options: [{ id: 'toiTrang', label: 'Tới trắng', type: 'bool', def: true }],
};
