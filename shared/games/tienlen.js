import { suit, rank, make, isRed, fullDeck, shuffle, without, combos, fail, assertOwned, pushEvent, record, RANK_POINTS, placeName, parse } from '../cards.js';

// Thứ tự trong Tiến lên: 3 < 4 < … < K < A < 2, ♠ < ♣ < ♦ < ♥
export const tr = c => (rank(c) >= 3 ? rank(c) - 3 : rank(c) + 10);
export const strength = c => tr(c) * 4 + suit(c);
const HEO = 12;
const BA_BICH = make(3, 0);
export const sortHand = h => [...h].sort((a, b) => strength(a) - strength(b));
const isHang = k => k.type === 'tuquy' || k.type === 'doithong';
const isHeo = k => k.rank === HEO && ['don', 'doi', 'ba'].includes(k.type);

export function classify(cards, variant) {
  const cs = sortHand(cards), n = cs.length;
  if (!n) return null;
  const rs = cs.map(tr), top = strength(cs[n - 1]), r = rs[n - 1];
  const same = rs.every(x => x === r);
  const bac = variant === 'bac';
  if (same) {
    if (n === 1) return { type: 'don', len: 1, rank: r, top, key: suit(cs[0]) };
    if (n === 2) {
      if (bac && isRed(cs[0]) !== isRed(cs[1])) return null;
      return { type: 'doi', len: 2, rank: r, top, key: +isRed(cs[0]) };
    }
    if (n === 3) {
      const reds = cs.filter(isRed).length;
      const odd = cs.find(c => isRed(c) === (reds === 1));
      return { type: 'ba', len: 3, rank: r, top, key: suit(odd) };
    }
    if (n === 4) return { type: 'tuquy', len: 4, rank: r, top, key: 0 };
    return null;
  }
  if (r === HEO || n < 3) return null;
  if (rs.every((x, i) => i === 0 || x === rs[i - 1] + 1)) {
    if (bac && !cs.every(c => suit(c) === suit(cs[0]))) return null;
    return { type: 'sanh', len: n, rank: r, top, key: suit(cs[0]) };
  }
  if (!bac && n >= 6 && n % 2 === 0 && rs.every((x, i) => x === rs[0] + (i >> 1))) {
    return { type: 'doithong', len: n / 2, rank: r, top, key: 0 };
  }
  return null;
}

/** a có đè/chặt được b không? */
export function beats(a, b, variant, opts = {}) {
  if (variant === 'bac') {
    if (a.type === 'tuquy') return b.type === 'tuquy' ? a.rank > b.rank : b.rank === HEO && (b.type === 'don' || b.type === 'doi');
    if (opts.sanhChat && a.type === 'sanh' && b.rank === HEO) {
      if ((b.type === 'don' && a.len >= 5) || (b.type === 'doi' && a.len >= 6)) return true;
    }
    if (a.type !== b.type || a.len !== b.len) return false;
    if (a.type !== 'sanh' && a.rank === HEO) return b.rank === HEO ? a.key > b.key : true;
    return a.key === b.key && a.rank > b.rank;
  }
  if (a.type === b.type && a.len === b.len) return a.top > b.top;
  if (a.type === 'tuquy') return (b.rank === HEO && (b.type === 'don' || b.type === 'doi')) || (b.type === 'doithong' && b.len === 3);
  if (a.type === 'doithong') {
    if (b.type === 'doithong') return a.len > b.len;
    if (b.type === 'tuquy') return a.len >= 4;
    if (b.rank !== HEO) return false;
    if (b.type === 'don') return true;
    if (b.type === 'doi') return a.len >= 4;
    if (b.type === 'ba') return a.len >= 5;
  }
  return false;
}

/** Giá trị phạt: ♠2=1, ♣2=2, ♦2=3, ♥2=4, mỗi bộ hàng=4. */
const penalty = (cards, variant) => {
  let v = cards.filter(c => tr(c) === HEO).reduce((s, c) => s + suit(c) + 1, 0);
  if (variant === 'nam') {
    const cnt = Array(12).fill(0);
    cards.forEach(c => tr(c) < HEO && cnt[tr(c)]++);
    let run = 0, dt = false;
    cnt.forEach(x => { if (x === 4) v += 4; run = x >= 2 ? run + 1 : 0; if (run >= 3) dt = true; });
    if (dt) v += 4;
  }
  return v;
};
const comboPenalty = k => k.cards.filter(c => tr(c) === HEO).reduce((s, c) => s + suit(c) + 1, 0) || (isHang(k) ? 4 : 0);

/** Mọi cách ra bài hợp lệ đáng xét từ một tay bài (dùng cho máy và gợi ý). */
export function generate(hand, variant) {
  const by = Array.from({ length: 13 }, () => []);
  sortHand(hand).forEach(c => by[tr(c)].push(c));
  const out = [], bac = variant === 'bac';
  for (const g of by) {
    for (const c of g) out.push([c]);
    for (const p of combos(g, 2)) if (!bac || isRed(p[0]) === isRed(p[1])) out.push(p);
    if (g.length >= 3) out.push(...combos(g, 3));
    if (g.length === 4) out.push([...g]);
  }
  if (bac) {
    for (let s = 0; s < 4; s++) for (let i = 0; i < 12; i++) {
      const run = [];
      for (let j = i; j < 12; j++) {
        const c = by[j].find(x => suit(x) === s);
        if (c === undefined) break;
        run.push(c);
        if (run.length >= 3) out.push([...run]);
      }
    }
    return out;
  }
  for (let i = 0; i < 12; i++) {
    const run = [];
    for (let j = i; j < 12 && by[j].length; j++) {
      if (run.length >= 2) for (const c of by[j]) out.push([...run, c]);
      run.push(by[j][0]);
    }
    const dt = [];
    for (let j = i; j < 12 && by[j].length >= 2; j++) {
      if (dt.length >= 4) for (const p of combos(by[j], 2)) out.push([...dt, ...p]);
      dt.push(by[j][0], by[j][1]);
    }
  }
  return out;
}

/** Ước lượng số lượt cần để đánh hết bài. */
function turnsLeft(hand, variant) {
  let best = 99;
  for (const runsFirst of [true, false]) {
    let h = hand, t = 0;
    while (h.length) {
      let pick = null, pv = -1;
      for (const m of generate(h, variant)) {
        if (m.length < 2) continue;
        const isSet = tr(m[0]) === tr(m[1]) && (m.length < 5);
        const v = m.length * 10 + (isSet !== runsFirst ? 100 : 0) - tr(m[0]) * 0.1;
        if (v > pv) { pv = v; pick = m; }
      }
      if (!pick) { t += h.reduce((s, c) => s + (tr(c) === HEO ? 0.3 : tr(c) === 11 ? 0.8 : 1), 0); break; }
      t += tr(pick[0]) === HEO ? 0.3 : 1;
      h = without(h, pick);
    }
    best = Math.min(best, t);
  }
  return best;
}

export function whiteWin(hand, first) {
  const cnt = Array(13).fill(0);
  hand.forEach(c => cnt[tr(c)]++);
  const has3 = hand.includes(BA_BICH);
  const longest = (min) => { let b = 0, r = 0; for (let i = 0; i < 12; i++) { r = cnt[i] >= min ? r + 1 : 0; b = Math.max(b, r); } return b; };
  if (cnt[HEO] === 4) return 'Tứ quý heo';
  if (cnt.slice(0, 12).every(x => x >= 1)) return 'Sảnh rồng';
  if (longest(2) >= 5) return '5 đôi thông';
  if (cnt.reduce((s, x) => s + (x >> 1), 0) >= 6) return '6 đôi'; // gồm cả 5 đôi 1 sám
  const reds = hand.filter(isRed).length;
  if (reds === 0 || reds === hand.length) return 'Đồng màu';
  if (hand.every(c => rank(c) <= 10)) return 'Không có quân đầu người';
  if (first) {
    if (cnt[0] === 4) return 'Tứ quý 3';
    if (longest(4) >= 3) return '3 tứ quý liên tiếp';
    if (longest(3) >= 3) return '3 sám cô liên tiếp';
    if (has3) {
      let r = 0;
      while (r < 12 && cnt[r] >= 2) r++;
      if (r >= 3) return `${r} đôi thông có 3♠`;
    }
  }
  return null;
}

function create(variant, n, { rng, opts, prev }) {
  let hands, deck;
  do {
    deck = shuffle(fullDeck(), rng);
    hands = Array.from({ length: n }, (_, i) => sortHand(deck.slice(i * 13, i * 13 + 13)));
  } while (variant === 'bac' && hands.some(h => h.filter(c => tr(c) === HEO).length === 4)); // đủ 4 heo: chia lại
  return fromHands(variant, hands, { opts, lead: prev?.winner });
}

export function fromHands(variant, hands, { opts = {}, lead } = {}) {
  const n = hands.length, first = lead == null;
  let mustCard = null;
  if (first) {
    mustCard = hands.flat().reduce((a, b) => (strength(b) < strength(a) ? b : a));
    lead = hands.findIndex(h => h.includes(mustCard));
  }
  const s = {
    variant, opts, n, hands, first, mustCard, turn: lead, trick: null, pile: [], discard: [], passed: Array(n).fill(false),
    played: Array(n).fill(false), finished: [], dq: [], cong: [], chop: null, deltas: Array(n).fill(0), notes: [],
    over: false, result: null, events: [], eventN: 0,
  };
  pushEvent(s, 'deal', null, '');
  if (variant === 'nam' && opts.toiTrang !== false) {
    for (let i = 0; i < n; i++) {
      const w = (lead + i) % n, why = whiteWin(hands[w], first);
      if (!why) continue;
      for (let k = 0; k < n; k++) s.deltas[k] = k === w ? 8 * (n - 1) : -8;
      s.over = true;
      s.white = { seat: w, why };
      const order = [w, ...hands.map((_, k) => k).filter(k => k !== w)];
      s.result = { title: `tới trắng: ${why}`, order, deltas: s.deltas, tags: hands.map((_, k) => (k === w ? 'Tới trắng' : 'Thua')), notes: [] };
      pushEvent(s, 'win', w, 'Tới trắng!');
      record(s, w, `Tới trắng (${why}) #`, hands[w], { hot: true });
      break;
    }
  }
  return s;
}

const inPlay = (s, i) => s.hands[i].length > 0 && !s.cong.includes(i);

/** Được chặt ngoài vòng (không cần tới lượt) bằng bộ này không? */
function mayInterrupt(s, k) {
  const o = s.opts.chatNgoaiVong ?? 'moi';
  if (s.variant !== 'nam' || !s.trick || !isHang(k) || o === 'khong') return false;
  return o === 'moi' || (k.type === 'doithong' && k.len >= 4);
}

function settleChop(s) {
  const c = s.chop;
  s.chop = null;
  if (!c || s.hands[c.victim].length === 0) return; // người bị chặt đã tới thì không phạt
  s.deltas[c.victim] -= c.pot;
  s.deltas[c.by] += c.pot;
  s.notes.push({ seat: c.victim, text: `bị chặt, mất ${c.pot} điểm`, to: c.by });
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (!inPlay(s, seat)) fail('Bạn đã hết bài.');
  if (a?.type === 'pass') {
    if (s.turn !== seat) fail('Chưa đến lượt bạn.');
    if (!s.trick) fail('Bạn được ra bài trước, không thể bỏ lượt.');
    s.passed[seat] = true;
    pushEvent(s, 'pass', seat, 'Bỏ lượt');
    record(s, seat, 'Bỏ lượt');
    return advance(s, seat);
  }
  if (a?.type !== 'play') fail('Thao tác không hợp lệ.');
  assertOwned(s.hands[seat], a.cards);
  const k = classify(a.cards, s.variant);
  if (!k) fail(s.variant === 'bac' ? 'Bộ này không hợp lệ (miền Bắc phải đồng chất, đồng màu).' : 'Bộ bài không hợp lệ.');
  k.cards = sortHand(a.cards);
  if (s.turn !== seat && !mayInterrupt(s, k)) fail('Chưa đến lượt bạn.');
  if (!s.trick && s.mustCard != null && !a.cards.includes(s.mustCard)) fail('Lượt đầu phải có lá nhỏ nhất (3♠).');
  if (s.trick && !beats(k, s.trick, s.variant, s.opts)) fail('Bài này không đè được.');

  // Kèm vào sự kiện những gì cả bàn đều thấy, để nhân vật tỏ cảm xúc
  const about = { heo: isHeo(k), hang: isHang(k), len: k.cards.length, left: s.hands[seat].length - k.cards.length };
  const lead = !s.trick, over = s.trick?.seat;
  let text = '', type = 'play';
  if (s.trick && (isHeo(s.trick) || isHang(s.trick)) && (s.variant === 'bac' || isHang(k))) {
    Object.assign(about, { to: s.trick.seat, chain: !!s.chop, freed: s.chop?.victim ?? null });
    s.chop = { pot: (s.chop?.pot || 0) + comboPenalty(s.trick), victim: s.trick.seat, by: seat };
    text = s.pile.length && s.chop.pot > comboPenalty(s.trick) ? 'Chặt chồng!' : 'Chặt!';
    type = 'chop';
  }
  s.hands[seat] = without(s.hands[seat], a.cards);
  s.played[seat] = true;
  s.passed[seat] = false;
  s.mustCard = null;
  s.trick = { ...k, seat };
  s.pile.push({ seat, cards: k.cards });
  pushEvent(s, type, seat, text, about);
  record(s, seat, lead ? 'Ra #' : type === 'chop' ? `${text.slice(0, -1)} @ bằng #` : 'Đè #', k.cards, type === 'chop' ? { to: over, hot: true } : null);

  if (!s.hands[seat].length) {
    const bad = s.variant === 'bac' && (k.type === 'tuquy' || k.cards.some(c => tr(c) === HEO));
    if (bad) {
      s.dq.push(seat);
      pushEvent(s, 'bad', seat, 'Về bằng ' + (k.type === 'tuquy' ? 'tứ quý' : 'heo') + ': thua chót!');
      record(s, seat, 'Về bằng ' + (k.type === 'tuquy' ? 'tứ quý' : 'heo') + ', thua chót', null, { bad: true });
    } else {
      s.finished.push(seat);
      pushEvent(s, 'out', seat, s.finished.length === 1 ? 'Về nhất!' : 'Hết bài!', { place: s.finished.length });
      record(s, seat, s.finished.length === 1 ? 'Hết bài, về nhất' : 'Hết bài', null, { hot: true });
      if (s.finished.length === 1 && s.variant === 'nam' && s.opts.cong !== false) {
        for (let i = 0; i < s.n; i++) if (!s.played[i]) { s.cong.push(i); pushEvent(s, 'bad', i, 'Cóng!'); record(s, i, 'Cóng', null, { bad: true }); }
      }
    }
    const left = s.hands.map((_, i) => i).filter(i => inPlay(s, i));
    if (left.length <= 1) return finish(s, left);
  }
  advance(s, seat);
}

function advance(s, from) {
  for (let d = 1; d <= s.n; d++) {
    const i = (from + d) % s.n;
    if (i !== s.trick.seat && inPlay(s, i) && !s.passed[i]) { s.turn = i; return; }
  }
  // Không ai đè: hết vòng
  settleChop(s);
  const heo = isHeo(s.trick) && inPlay(s, s.trick.seat);
  let lead = s.trick.seat;
  while (!inPlay(s, lead)) lead = (lead + 1) % s.n; // "hưởng sái"
  s.trick = null;
  s.discard.push(...s.pile.flatMap(p => p.cards)); // hết vòng: úp cả vào chồng bài bỏ
  s.pile = [];
  s.passed.fill(false);
  s.turn = lead;
  pushEvent(s, 'newtrick', lead, '', { heo });
  record(s, null, 'Vòng mới, @ ra trước', null, { to: lead });
}

function finish(s, left) {
  settleChop(s);
  const order = [...s.finished, ...left, ...s.cong, ...[...s.dq].reverse()];
  const pts = RANK_POINTS[s.n];
  order.forEach((seat, i) => { s.deltas[seat] += pts[i]; });
  const tags = Array(s.n);
  order.forEach((seat, i) => { tags[seat] = placeName(i, s.n); });
  const pay = (from, to, v, text) => { s.deltas[from] -= v; s.deltas[to] += v; s.notes.push({ seat: from, text, to }); };
  for (const i of s.cong) {
    tags[i] = 'Cóng';
    pay(i, order[0], 4, 'bị cóng, phạt thêm 4 điểm');
    const v = penalty(s.hands[i], s.variant);
    if (v) pay(i, order[0], v, `thối heo/hàng, mất ${v} điểm`);
  }
  for (const i of left) {
    const v = penalty(s.hands[i], s.variant), pos = order.indexOf(i);
    if (v && pos > 0) pay(i, order[pos - 1], v, `thối heo/hàng, mất ${v} điểm`);
  }
  for (const i of s.dq) tags[i] = 'Thua chót';
  s.over = true;
  s.result = { title: 'về nhất', order, deltas: s.deltas, tags, notes: s.notes };
  pushEvent(s, 'win', order[0], '');
}

function view(s, seat) {
  return {
    variant: s.variant, opts: s.opts, n: s.n, seat, hand: seat >= 0 ? s.hands[seat] : [], counts: s.hands.map(h => h.length),
    turn: s.over ? -1 : s.turn, trick: s.trick, pile: s.pile, discard: s.discard, passed: s.passed, finished: s.finished, cong: s.cong, dq: s.dq,
    mustCard: s.mustCard, over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
  };
}

/** Vì sao không đánh được? Trả về null nếu hợp lệ. */
export function checkPlay(v, cards) {
  const k = classify(cards, v.variant);
  if (!k) return 'Bộ không hợp lệ';
  if (v.turn !== v.seat && !mayInterrupt(v, k)) return 'Chưa đến lượt bạn';
  if (!v.trick && v.mustCard != null && !cards.includes(v.mustCard)) return 'Phải có 3♠ hoặc lá nhỏ nhất';
  if (v.trick && (v.trick.seat === v.seat || !beats(k, v.trick, v.variant, v.opts))) return 'Không đè được';
  return null;
}

function bot(v) {
  const { hand, variant, trick } = v;
  const others = v.counts.filter((c, i) => i !== v.seat && c > 0 && !v.cong.includes(i));
  const danger = Math.min(...others, 13);
  const endsBad = m => variant === 'bac' && (m.some(c => tr(c) === HEO) || (m.length === 4 && tr(m[0]) === tr(m[3])));
  let moves = generate(hand, variant).filter(m => checkPlay({ ...v, turn: v.seat }, m) === null);
  if (!moves.length) return { type: 'pass' };
  const win = moves.find(m => m.length === hand.length && !endsBad(m));
  if (win) return { type: 'play', cards: win };
  const now = turnsLeft(hand, variant);
  const hangCards = new Set(generate(hand, variant).filter(m => isHang(classify(m, variant))).flat());
  let best = null, bs = Infinity;
  for (const m of moves) {
    const k = classify(m, variant), rest = without(hand, m);
    let sc = (turnsLeft(rest, variant) - now + 1) * 7;
    const heo = m.filter(c => tr(c) === HEO).length;
    sc += k.rank * (danger <= 2 ? -0.35 : 0.45);
    if (heo) sc += (danger <= 3 || hand.length <= 5 ? 3 : 9) * heo;
    if (isHang(k)) sc += trick && (isHeo(trick) || isHang(trick)) ? -22 : hand.length > m.length + 2 ? 9 : 2;
    else if (m.some(c => hangCards.has(c))) sc += 7;
    if (!trick) {
      sc -= m.length * 1.2;
      if (danger === 1 && m.length === 1) sc += 12;
    }
    // Miền Bắc: đừng để lại toàn heo hay tứ quý ở nước cuối
    if (variant === 'bac' && rest.length && rest.every(c => tr(c) === HEO)) sc += 40;
    if (variant === 'bac' && !rest.length && endsBad(m)) sc += 60;
    if (variant === 'bac' && heo && trick && hand.length <= 6) sc -= 6;
    if (sc < bs) { bs = sc; best = m; }
  }
  if (trick && bs > (danger <= 3 ? 16 : 9.5)) return { type: 'pass' };
  return { type: 'play', cards: best };
}

const common = {
  leftover: true, // hết ván còn bài trên tay: ghi vào nhật ký
  minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, turnTime: 30, apply, view, bot,
  actors: s => (s.over ? [] : [s.turn]),
  timeout: v => (v.trick ? { type: 'pass' } : bot(v)),
};

export const tienLenNam = {
  ...common, id: 'tlmn', name: 'Tiến lên miền Nam', blurb: 'Đánh hết bài trước là thắng. Chặt heo bằng tứ quý, đôi thông.', sample: parse('6♠ 6♥ 7♣ 7♦ 8♠ 8♥'),
  create: (n, ctx) => create('nam', n, ctx),
  options: [
    { id: 'toiTrang', label: 'Tới trắng', type: 'bool', def: true },
    { id: 'cong', label: 'Cóng (cháy bài)', type: 'bool', def: true },
    { id: 'chatNgoaiVong', label: 'Chặt không cần vòng', type: 'choice', def: 'moi', choices: [['moi', 'Mọi loại hàng'], ['4doi', 'Chỉ 4 đôi thông'], ['khong', 'Không cho phép']] },
  ],
};
export const tienLenBac = {
  ...common, id: 'tlmb', name: 'Tiến lên miền Bắc', blurb: 'Phải đồng chất, đồng màu. Không được về bằng heo.', sample: parse('5♦ 6♦ 7♦ 8♦ 9♦'),
  create: (n, ctx) => create('bac', n, ctx),
  options: [{ id: 'sanhChat', label: 'Sảnh 5 lá trở lên chặt được heo', type: 'bool', def: false }],
};
