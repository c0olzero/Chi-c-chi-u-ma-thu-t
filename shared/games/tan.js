import { suit, rank, make, fullDeck, shuffle, fail, label, pushEvent, record, RANK_POINTS, placeName, parse } from '../cards.js';

const HAND = 8;
export const pow = c => (rank(c) === 1 ? 14 : rank(c));
export const canDefend = (d, a, trump) => (suit(d) === suit(a) ? pow(d) > pow(a) : suit(d) === trump);
export const sortHand = (h, trump) => [...h].sort((a, b) => (suit(a) === trump) - (suit(b) === trump) || pow(a) - pow(b) || suit(a) - suit(b));

const active = (s, i) => !s.finished.includes(i);
const nextActive = (s, i) => { do i = (i + 1) % s.n; while (!active(s, i)); return i; };
const tableRanks = t => new Set(t.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d])).map(rank));
const throwable = (s, i) => s.hands[i].filter(c => tableRanks(s.table).has(rank(c)));
const take = (s, i) => {
  let k = 0;
  while (s.hands[i].length < HAND && s.deck.length) { s.hands[i].push(s.deck.pop()); k++; }
  return k;
};

function create(n, { rng, opts, prev }) {
  const deck = shuffle(fullDeck(), rng);
  const hands = Array.from({ length: n }, () => deck.splice(-HAND));
  return fromDeal(hands, deck, { opts, rng, prev });
}

/** deck[0] là lá lật ngửa xác định chất chủ, bốc từ cuối mảng. */
export function fromDeal(hands, deck, { opts = {}, rng = Math.random, prev } = {}) {
  const n = hands.length;
  const s = {
    n, opts, hands, deck, trump: deck[0], trumpSuit: suit(deck[0]), table: [], discard: [], finished: [], attacker: 0, defender: 0,
    main: 0, passed: new Set(), phase: 'attack', turn: 0, over: false, result: null, events: [], eventN: 0, tribute: null,
  };
  pushEvent(s, 'deal', null, '');
  record(s, null, 'Lật chủ #', [s.trump]);
  s.attacker = prev?.winner ?? Math.floor(rng() * n);
  if (opts.cungChu && prev?.winner != null && prev?.loser != null) {
    const gift = hands[prev.loser].filter(c => suit(c) === s.trumpSuit).sort((a, b) => pow(b) - pow(a))[0];
    if (gift != null) {
      hands[prev.loser] = hands[prev.loser].filter(c => c !== gift);
      hands[prev.winner].push(gift);
      hands[prev.loser].push(deck.pop());
      pushEvent(s, 'info', prev.loser, 'Cúng chủ ' + label(gift), { to: prev.winner });
      record(s, prev.loser, 'Cúng chủ # cho @', [gift], { to: prev.winner });
    }
  }
  const white = hands.findIndex(h => h.filter(c => suit(c) === s.trumpSuit).length >= HAND);
  if (white >= 0) {
    s.over = true;
    const deltas = hands.map((_, i) => (i === white ? 8 * (n - 1) : -8));
    s.result = { title: 'thắng trắng: 8 lá chủ', order: [white, ...hands.map((_, i) => i).filter(i => i !== white)], deltas, tags: hands.map((_, i) => (i === white ? 'Thắng trắng' : 'Thua')), notes: [] };
    pushEvent(s, 'win', white, 'Thắng trắng!');
    record(s, white, 'Thắng trắng, 8 lá chủ #', hands[white], { hot: true });
    return s;
  }
  const two = make(2, s.trumpSuit);
  const holder = hands.findIndex(h => h.includes(two));
  if (opts.doi2 && holder >= 0) { s.phase = 'swap'; s.turn = holder; } else startBout(s, s.attacker);
  return s;
}

function startBout(s, attacker) {
  s.attacker = s.main = attacker;
  s.defender = nextActive(s, attacker);
  s.table = [];
  s.passed.clear();
  s.phase = 'attack';
  s.turn = attacker;
  record(s, null, 'Lượt mới, @ tấn trước', null, { to: attacker });
}

/** Át chủ (hoặc K chủ khi Át chủ còn nằm dưới nọc) thì không đỡ được. */
const unstoppable = (s, c) => suit(c) === s.trumpSuit && (rank(c) === 1 || (rank(c) === 13 && s.deck.length > 0 && rank(s.trump) === 1));

function markOut(s, i) {
  if (active(s, i) && !s.hands[i].length && !s.deck.length) {
    s.finished.push(i);
    pushEvent(s, 'out', i, s.finished.length === 1 ? 'Về nhất!' : 'Hết bài!', { place: s.finished.length });
    record(s, i, s.finished.length === 1 ? 'Hết bài, về nhất' : 'Hết bài', null, { hot: true });
  }
}
const remaining = s => s.hands.map((_, i) => i).filter(i => active(s, i));

function nextThrower(s) {
  // Người tấn chính trước, rồi lần lượt theo vòng; ai không có lá hợp lệ thì tự bỏ qua
  for (let d = 0; d < s.n; d++) {
    const i = (s.main + d) % s.n;
    if (i === s.defender || !active(s, i) || s.passed.has(i) || !throwable(s, i).length) continue;
    s.phase = 'attack';
    s.turn = i;
    return true;
  }
  return false;
}

function endBout(s, taken) {
  const cards = s.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d]));
  if (taken) s.hands[s.defender].push(...cards);
  else { s.discard.push(...cards); pushEvent(s, 'held', s.defender, '', { by: s.main, count: s.table.length }); record(s, s.defender, 'Đỡ được hết'); }
  s.table = [];
  const order = [s.attacker];
  order.push(s.defender);
  for (let d = 1; d < s.n; d++) { const i = (s.attacker + d) % s.n; if (i !== s.defender) order.push(i); }
  let drew = 0;
  for (const i of order) if (active(s, i)) {
    const k = take(s, i);
    if (k) record(s, i, `Bốc ${k} lá`);
    drew += k;
  }
  for (const i of order) markOut(s, i);
  if (drew) pushEvent(s, 'draw', null, '');
  if (remaining(s).length <= 1) return finish(s);
  const d = s.defender;
  startBout(s, taken ? nextActive(s, d) : active(s, d) ? d : nextActive(s, d));
}

function finish(s) {
  const order = [...s.finished, ...remaining(s)], tags = Array(s.n), deltas = Array(s.n);
  order.forEach((seat, i) => { tags[seat] = placeName(i, s.n); deltas[seat] = RANK_POINTS[s.n][i]; });
  s.over = true;
  s.phase = 'over';
  s.result = { title: 'về nhất', order, deltas, tags, notes: [] };
  pushEvent(s, 'win', order[0], '');
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (seat !== s.turn) fail('Chưa đến lượt bạn.');
  const hand = s.hands[seat];
  if (s.phase === 'swap') {
    if (a?.type === 'swap') {
      const two = make(2, s.trumpSuit);
      s.hands[seat] = hand.map(c => (c === two ? s.trump : c));
      s.trump = s.deck[0] = two;
      pushEvent(s, 'info', seat, 'Đổi 2 chủ');
      record(s, seat, 'Đổi # lấy #', [[two], [hand.includes(two) ? s.hands[seat][hand.indexOf(two)] : two]], { hot: true });
      return startBout(s, nextActive(s, seat)); // ai đổi thì mất lượt đi trước
    }
    if (a?.type !== 'noswap') fail('Hãy chọn đổi hoặc không đổi 2 chủ.');
    record(s, seat, 'Không đổi 2 chủ');
    return startBout(s, s.attacker);
  }
  if (s.phase === 'defend') {
    if (a?.type === 'take') {
      pushEvent(s, 'take', seat, 'Ôm bài', { by: s.main, count: s.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d])).length });
      record(s, seat, 'Ôm #', s.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d])), { bad: true });
      return endBout(s, true);
    }
    if (a?.type !== 'defend') fail('Bạn phải đỡ hoặc ôm bài.');
    if (!hand.includes(a.card)) fail('Bạn không có lá bài này.');
    const open = s.table[s.table.length - 1];
    if (unstoppable(s, open.a)) fail('Lá này không đỡ được, bạn phải ôm bài.');
    if (!canDefend(a.card, open.a, s.trumpSuit)) fail('Lá này không đỡ được.');
    open.d = a.card;
    s.hands[seat] = hand.filter(c => c !== a.card);
    s.passed.clear();
    pushEvent(s, 'play', seat, '', { trump: suit(a.card) === s.trumpSuit });
    record(s, seat, 'Đỡ # bằng #', [[open.a], [a.card]]);
    if (!s.hands[seat].length) return endBout(s, false);
    if (!nextThrower(s)) endBout(s, false);
    return;
  }
  // Tấn
  if (a?.type === 'pass') {
    if (!s.table.length) fail('Bạn là người tấn trước, phải ra bài.');
    s.passed.add(seat);
    pushEvent(s, 'pass', seat, 'Thôi');
    record(s, seat, 'Thôi tấn');
    if (!nextThrower(s)) endBout(s, false);
    return;
  }
  if (a?.type !== 'attack') fail('Thao tác không hợp lệ.');
  if (!hand.includes(a.card)) fail('Bạn không có lá bài này.');
  if (s.table.length && !tableRanks(s.table).has(rank(a.card))) fail('Chỉ được tấn thêm lá cùng số với bài trên bàn.');
  s.table.push({ a: a.card, d: null, by: seat });
  s.hands[seat] = hand.filter(c => c !== a.card);
  pushEvent(s, 'play', seat, s.table.length > 1 ? 'Tấn thêm' : 'Tấn!', { to: s.defender, count: s.table.length, trump: suit(a.card) === s.trumpSuit, hot: unstoppable(s, a.card) });
  record(s, seat, s.table.length > 1 ? 'Tấn thêm #' : 'Tấn @ #', [a.card], { to: s.defender });
  markOut(s, seat);
  if (remaining(s).length <= 1) return finish(s);
  s.phase = 'defend';
  s.turn = s.defender;
}

const view = (s, seat) => ({
  n: s.n, opts: s.opts, seat, hand: seat >= 0 ? s.hands[seat] : [], counts: s.hands.map(h => h.length), trump: s.trump, trumpSuit: s.trumpSuit,
  deckCount: s.deck.length, discard: s.discard, table: s.table, attacker: s.main, defender: s.defender, phase: s.phase,
  turn: s.over ? -1 : s.turn, finished: s.finished, over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
  mustTake: s.phase === 'defend' && s.table.length > 0 && unstoppable(s, s.table[s.table.length - 1].a),
});

/** Những lá có thể đánh ngay lúc này. */
export function playable(v) {
  if (v.turn !== v.seat) return [];
  if (v.phase === 'defend') return v.mustTake ? [] : v.hand.filter(c => canDefend(c, v.table[v.table.length - 1].a, v.trumpSuit));
  if (v.phase === 'attack') return v.table.length ? v.hand.filter(c => tableRanks(v.table).has(rank(c))) : v.hand;
  return [];
}

function bot(v) {
  const isT = c => suit(c) === v.trumpSuit, cost = c => pow(c) + (isT(c) ? 14 : 0);
  if (v.phase === 'swap') return { type: rank(v.trump) >= 11 || rank(v.trump) === 1 ? 'swap' : 'noswap' };
  const ok = playable(v).sort((a, b) => cost(a) - cost(b)), late = v.deckCount === 0;
  if (v.phase === 'defend') {
    if (!ok.length) return { type: 'take' };
    const seen = tableRanks(v.table);
    const pick = [...ok].sort((a, b) => cost(a) - cost(b) - (seen.has(rank(a)) ? 2.5 : 0) + (seen.has(rank(b)) ? 2.5 : 0))[0];
    const loot = v.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d]));
    if (!late && cost(pick) >= 25 && loot.length <= 2 && v.deckCount > 8) return { type: 'take' };
    return { type: 'defend', card: pick };
  }
  if (!v.table.length) {
    const cnt = r => v.hand.filter(c => rank(c) === r && !isT(c)).length;
    return { type: 'attack', card: [...ok].sort((a, b) => cost(a) - cost(b) - (cnt(rank(a)) - cnt(rank(b))) * 2)[0] };
  }
  const c = ok[0];
  const limit = late ? 22 : v.counts[v.defender] <= 2 ? 16 : 11;
  return cost(c) <= limit || (late && v.hand.length <= 2) ? { type: 'attack', card: c } : { type: 'pass' };
}

export const tan = {
  leftover: true, id: 'tan', name: 'Tấn', blurb: 'Tấn và đỡ theo chất chủ. Ai còn bài sau cùng là thua.', sample: parse('7♣ J♣ 2♥ A♥'),
  minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, turnTime: 30, create, apply, view, bot,
  actors: s => (s.over ? [] : [s.turn]),
  timeout: v => (v.phase === 'defend' ? { type: 'take' } : v.phase === 'attack' && v.table.length ? { type: 'pass' } : bot(v)),
  options: [
    { id: 'doi2', label: 'Đổi 2 chủ', type: 'bool', def: false },
    { id: 'cungChu', label: 'Cúng chủ (chót cúng nhất từ ván sau)', type: 'bool', def: false },
  ],
};
