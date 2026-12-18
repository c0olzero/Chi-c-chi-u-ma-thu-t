import { suit, rank, make, fullDeck, shuffle, without, fail, pushEvent, record, label, combos, placeName, parse } from '../cards.js';

const pts = cs => cs.reduce((s, c) => s + rank(c), 0);
export const sortHand = h => [...h].sort((a, b) => rank(a) - rank(b) || suit(a) - suit(b));

export function isMeld(cards) {
  if (cards.length < 3) return false;
  const cs = sortHand(cards);
  if (cs.every(c => rank(c) === rank(cs[0]))) return true;
  return cs.every((c, i) => suit(c) === suit(cs[0]) && (i === 0 || rank(c) === rank(cs[i - 1]) + 1));
}

function allMelds(hand) {
  const out = [], has = new Set(hand);
  for (let r = 1; r <= 13; r++) {
    const g = [0, 1, 2, 3].map(s => make(r, s)).filter(c => has.has(c));
    if (g.length >= 3) out.push(...combos(g, 3));
    if (g.length === 4) out.push(g);
  }
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 11; r++) {
    const run = [];
    for (let q = r; q <= 13 && has.has(make(q, s)); q++) { run.push(make(q, s)); if (run.length >= 3) out.push([...run]); }
  }
  return out;
}

/**
 * Xếp phỏm tối ưu: ít điểm rác nhất. Mọi lá đã ăn phải nằm trong phỏm, mỗi phỏm tối đa một lá ăn.
 * Trả về null nếu không thể xếp thỏa các lá đã ăn.
 */
export function arrange(hand, eaten = []) {
  const melds = allMelds(hand).filter(m => m.filter(c => eaten.includes(c)).length <= 1);
  let best = null;
  const rec = (from, left, used) => {
    if (eaten.every(c => !left.includes(c))) {
      const p = hand.length >= 10 && left.length <= 1 ? left.length * 0.01 : pts(left); // dư tối đa 1 lá là ù
      if (!best || p < best.points || (p === best.points && left.length < best.dead.length)) best = { points: p, melds: used, dead: left };
    }
    for (let i = from; i < melds.length; i++) if (melds[i].every(c => left.includes(c))) rec(i + 1, without(left, melds[i]), [...used, melds[i]]);
  };
  rec(0, hand, []);
  return best;
}

/**
 * Gửi hết những lá gửi được, chọn chỗ gửi sao cho còn ít điểm nhất.
 * left: rác còn lại; points: điểm sau khi đánh nốt lá lớn nhất; sends: thứ tự gửi.
 */
export function bestSends(melds, dead) {
  for (const card of dead) {
    const targets = sendTargets(melds, card);
    if (!targets.length) continue;
    const rest = without(dead, [card]);
    return targets.map(meld => {
      const r = bestSends(melds.map((m, i) => (i === meld ? { ...m, cards: [...m.cards, card] } : m)), rest);
      return { ...r, sends: [{ card, meld }, ...r.sends] };
    }).reduce((a, b) => (b.points < a.points ? b : a));
  }
  return { left: dead, points: pts(dead) - Math.max(0, ...dead.map(rank)), sends: [] };
}

/** Hai dây nối liền nhau thì tách chỗ nào cũng như nhau, nên gộp lại khi so sánh. */
function shapeOf(melds) {
  const out = [], runs = [];
  for (const m of melds) (suit(m[0]) === suit(m[1]) ? runs : out).push(m);
  runs.sort((a, b) => a[0] - b[0]);
  for (const m of runs) {
    const before = out.find(x => suit(x[0]) === suit(x[1]) && isMeld([...x, ...m]));
    if (before) before.push(...m); else out.push([...m]);
  }
  return out.map(m => sortHand(m).join()).sort().join('|');
}

/**
 * Mọi cách hạ phỏm khác nhau, cách tốt nhất (tính cả gửi bài vào các phỏm trên bàn) đứng đầu.
 * Bỏ những cách để thừa lá mà cách khác hạ được. Mỗi cách: { key, melds, dead, points, sends }.
 */
export function layouts(hand, eaten = [], table = []) {
  const melds = allMelds(hand).filter(m => m.filter(c => eaten.includes(c)).length <= 1), found = new Map();
  const rec = (from, left, used) => {
    if (used.length && eaten.every(c => !left.includes(c))) {
      const shape = shapeOf(used), old = found.get(shape);
      if (!old || used.length < old.melds.length) found.set(shape, { melds: used, dead: left });
    }
    for (let i = from; i < melds.length; i++) if (melds[i].every(c => left.includes(c))) rec(i + 1, without(left, melds[i]), [...used, melds[i]]);
  };
  rec(0, sortHand(hand), []);
  const all = [...found.values()];
  return all.filter(a => !all.some(b => b.dead.length < a.dead.length && b.dead.every(c => a.dead.includes(c)))).map(a => {
    const { points, sends } = bestSends([...table, ...a.melds.map(cards => ({ cards }))], a.dead);
    return { key: a.melds.map(m => m.join()).sort().join('|'), melds: a.melds, dead: a.dead, rac: pts(a.dead), points, sends };
  }).sort((a, b) => a.points - b.points || a.rac - b.rac || a.dead.length - b.dead.length || (a.key < b.key ? -1 : 1));
}

/**
 * Các cách ghép phỏm cho những cây đã ăn, cách ít rác nhất đứng đầu. Mỗi cách là danh sách phỏm có cây ăn.
 * Bỏ cách nằm trọn trong cách khác (4-5-6 khi đã có 3-4-5-6).
 */
export function eatenWays(hand, eaten = []) {
  if (!eaten.length) return [[]];
  const seen = new Map();
  for (const w of layouts(hand, eaten).sort((a, b) => a.rac - b.rac)) {
    const ms = w.melds.filter(m => m.some(c => eaten.includes(c))), key = ms.map(m => m.join()).sort().join('|');
    if (!seen.has(key)) seen.set(key, ms);
  }
  const all = [...seen.values()], flat = all.map(ms => ms.flat());
  const out = all.filter((ms, i) => !flat.some((f, j) => j !== i && f.length > flat[i].length && flat[i].every(c => f.includes(c))));
  return out.length ? out : [[]];
}

/** Mọi phỏm (dài nhất có thể) ghép được với một lá đã ăn mà không phá phỏm của lá ăn khác. */
export function meldsWith(hand, eaten, card) {
  const others = eaten.filter(c => c !== card && hand.includes(c));
  const ok = allMelds(hand).filter(m => m.includes(card) && !m.some(c => others.includes(c)) && arrange(without(hand, m), others));
  return ok.filter(m => !ok.some(x => x.length > m.length && m.every(c => x.includes(c))));
}

export const canEat = (hand, eaten, card) => card != null && eaten.length < 3 && !!arrange([...hand, card], [...eaten, card]);
const isCa = (a, b) => rank(a) === rank(b) || (suit(a) === suit(b) && Math.abs(rank(a) - rank(b)) <= 2);
export const noCa = hand => hand.every((a, i) => hand.every((b, j) => j <= i || !isCa(a, b)));
/** Các phỏm trên bàn có thể nhận lá này. */
export const sendTargets = (melds, card) => melds.map((m, i) => i).filter(i => isMeld([...melds[i].cards, card]));

function create(n, { rng, opts, prev }) {
  const deck = shuffle(fullDeck(), rng), start = prev?.winner ?? Math.floor(rng() * n);
  const hands = Array.from({ length: n }, (_, i) => deck.splice(i === start ? -10 : -9));
  return fromDeal(hands, deck, start, opts);
}

export function fromDeal(hands, deck, start, opts = {}) {
  const n = hands.length;
  const s = {
    n, opts, hands: hands.map(sortHand), deck, starter: start, turn: start, phase: 'discard', discards: hands.map(() => []), eaten: hands.map(() => []),
    eatenFrom: hands.map(() => []), side: hands.map(() => 0), extraBy: hands.map(() => null), late: [], melds: [], laid: [], mom: [], last: null, over: false, result: null, events: [], eventN: 0,
  };
  pushEvent(s, 'deal', null, '');
  record(s, null, '@ đánh trước', null, { to: start });
  if (opts.uKhan !== false) for (let d = 0; d < n; d++) {
    const i = (start + d) % n;
    if (noCa(s.hands[i])) { declareU(s, i, 'ù khan'); break; }
  }
  return s;
}

/**
 * Cây chốt hạ: lá khép lại vòng ba, ngay trước khi người đầu tiên hạ phỏm. Cả làng đã đủ ba lá rác, chỉ người này còn thiếu một.
 * Có người ăn thì lá rác được chuyển bù, nên cây chốt tự sang tay người khác.
 */
export const isChot = (discards, seat) => discards.every((d, i) => d.length === (i === seat ? 2 : 3));
/** Lá vừa đánh là cây chốt hoặc lá đánh sau cây chốt: cả làng đã đủ ba lá rác. */
const fromChot = discards => discards.every(d => d.length >= 3);
/** Điểm ăn lá vừa đánh: lá đầu 1, lá thứ hai 2, lá thứ ba 4; từ cây chốt trở đi luôn 4. count: số lá người ăn đã ăn trước đó. */
export const eatPoints = (discards, count) => (fromChot(discards) ? 4 : [1, 2, 4][count]);
/** Người đã hạ phỏm sẽ được đi thêm lượt nếu `seat` ăn lá vừa đánh (người đi đầu mất một lá rác để bù); không có thì null. */
export const extraTurn = (s, seat) => (s.laid.includes(s.starter) && s.starter !== seat ? s.starter : null);
const finalTurn = (s, i) => s.discards[i].length === 3;
const canU = (s, i) => {
  if (s.laid.includes(i)) return false;
  const a = arrange(s.hands[i], s.eaten[i]);
  return !!a && a.dead.length <= 1 && s.hands[i].length === 10;
};

function declareU(s, seat, how) {
  const n = s.n, deltas = Array(n).fill(0), notes = [];
  const a = arrange(s.hands[seat], s.eaten[seat]);
  if (a) a.melds.forEach(m => s.melds.push({ owner: seat, cards: sortHand(m) }));
  if (a) s.hands[seat] = a.dead;
  // Đền làng: ăn bài làm người đã hạ được đi thêm rồi ù, cho ăn cả ba lá, hoặc cho ăn từ cây chốt trở đi rồi có người khác ù
  const from = s.eatenFrom[seat], gave = s.extraBy[seat], three = from.length >= 3 ? from[0] : null;
  const payer = n < 3 ? null : gave ?? three ?? s.late.findLast(i => i !== seat) ?? null;
  for (let i = 0; i < n; i++) if (i !== seat) deltas[payer ?? i] -= 5;
  deltas[seat] = 5 * (n - 1);
  if (payer != null) notes.push({ seat: payer, text: gave != null ? 'ăn bài ở vòng cuối cho người đã hạ đi thêm lượt, phải đền cả làng' : three != null ? 'cho ăn 3 lá, phải đền cả làng' : 'cho ăn từ cây chốt trở đi, phải đền cả làng', to: seat });
  s.over = true;
  s.phase = 'over';
  s.side.forEach((d, i) => { deltas[i] += d; });
  s.result = { side: s.side, title: how, order: [seat, ...s.hands.map((_, i) => i).filter(i => i !== seat)], deltas, tags: s.hands.map((_, i) => (i === seat ? 'Ù' : i === payer ? 'Đền' : 'Thua')), notes };
  pushEvent(s, 'win', seat, 'Ù!');
  record(s, seat, how[0].toUpperCase() + how.slice(1) + (a?.melds.length ? ' ' + a.melds.map(() => '#').join(' ') : ''), a?.melds.map(sortHand), { hot: true });
}

function finish(s) {
  const p = s.hands.map(pts), isMom = i => s.mom.includes(i);
  const order = s.hands.map((_, i) => i).sort((a, b) => isMom(a) - isMom(b) || (isMom(a) ? 0 : p[a] - p[b]) || s.laid.indexOf(a) - s.laid.indexOf(b));
  const deltas = Array(s.n).fill(0), tags = Array(s.n);
  order.forEach((seat, i) => {
    tags[seat] = (isMom(seat) && i > 0 ? 'Móm' : placeName(i, s.n)) + (isMom(seat) ? '' : ` · ${p[seat]} điểm`);
    if (!i) return;
    const pay = isMom(seat) ? 4 : i;
    deltas[seat] -= pay;
    deltas[order[0]] += pay;
  });
  s.over = true;
  s.phase = 'over';
  s.side.forEach((d, i) => { deltas[i] += d; });
  s.result = { side: s.side, title: 'về nhất', order, deltas, tags, notes: [] };
  pushEvent(s, 'win', order[0], '');
}

function nextTurn(s) {
  if (s.discards.every(d => d.length >= 4)) return finish(s);
  s.turn = (s.turn + 1) % s.n;
  s.phase = 'draw';
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (seat !== s.turn) fail('Chưa đến lượt bạn.');
  const laid = s.laid.includes(seat);
  if (s.phase === 'draw') {
    if (a?.type === 'eat') {
      const c = s.last?.card, from = s.last?.seat;
      if (!canEat(s.hands[seat], s.eaten[seat], c)) fail('Không ăn được lá này.');
      const worth = eatPoints(s.discards, s.eaten[seat].length); // tính trước khi chuyển lá rác
      s.side[seat] += worth;
      s.side[from] -= worth;
      if (fromChot(s.discards)) s.late.push(from); // ai ù sau đó thì người cho ăn phải đền
      const again = extraTurn(s, seat);
      if (again != null) s.extraBy[again] = seat; // người này mà ù thì người vừa ăn phải đền
      s.discards[from] = s.discards[from].filter(x => x !== c);
      // Bù lá cho người bị ăn để số lá rác của mọi người vẫn đều ("né hạ")
      if (s.starter !== from && s.discards[s.starter].length > s.discards[from].length) s.discards[from].push(s.discards[s.starter].pop());
      s.starter = (s.starter + 1) % s.n;
      s.hands[seat] = [...s.hands[seat], c];
      s.eaten[seat].push(c);
      s.eatenFrom[seat].push(from);
      s.last = null;
      pushEvent(s, 'eat', seat, `Ăn ${label(c)}, +${worth}`, { from, count: s.eaten[seat].length, points: worth });
      record(s, seat, `Ăn # của @, +${worth} điểm`, [c], { to: from, hot: true });
    } else if (a?.type === 'draw') {
      if (!s.deck.length) return finish(s);
      s.hands[seat] = [...s.hands[seat], s.deck.pop()];
      pushEvent(s, 'draw', seat, '');
      record(s, seat, 'Bốc bài'); // lá gì thì chỉ người bốc biết
    } else fail('Hãy ăn hoặc bốc bài.');
    s.phase = finalTurn(s, seat) && !laid ? 'ha' : 'discard';
    return;
  }
  if (a?.type === 'u') {
    if (!canU(s, seat)) fail('Bài chưa ù được.');
    return declareU(s, seat, arrange(s.hands[seat], s.eaten[seat]).dead.length ? 'ù' : 'ù tròn');
  }
  if (a?.type === 'ha') {
    if (!finalTurn(s, seat)) fail('Chưa đến lúc hạ bài.');
    const own = s.eaten[seat].filter(c => s.hands[seat].includes(c));
    const ways = layouts(s.hands[seat], own, s.melds);
    const r = a.key == null ? ways[0] ?? { melds: [], dead: s.hands[seat] } : ways.find(w => w.key === a.key);
    if (!r) fail('Không hạ được theo cách này.');
    if (laid && !r.melds.length) fail('Không có phỏm mới để hạ.');
    r.melds.forEach(m => s.melds.push({ owner: seat, cards: sortHand(m) }));
    s.hands[seat] = r.dead;
    if (!laid) {
      s.laid.push(seat);
      if (!r.melds.length) s.mom.push(seat);
    } else s.mom = s.mom.filter(i => i !== seat);
    pushEvent(s, r.melds.length ? 'ha' : 'bad', seat, r.melds.length ? 'Hạ phỏm' : 'Móm!');
    if (r.melds.length) r.melds.forEach(m => record(s, seat, 'Hạ phỏm #', sortHand(m)));
    else record(s, seat, 'Móm', null, { bad: true });
    s.phase = 'discard';
    if (!s.hands[seat].length) declareU(s, seat, 'ù tròn');
    return;
  }
  if (s.phase === 'ha') fail('Bạn phải hạ phỏm trước khi đánh lá cuối.');
  if (a?.type === 'gui') {
    if (!laid) fail('Phải hạ phỏm trước khi gửi.');
    if (s.mom.includes(seat)) fail('Bạn bị móm nên không được gửi.');
    if (!s.hands[seat].includes(a.card)) fail('Bạn không có lá bài này.');
    const t = sendTargets(s.melds, a.card);
    if (!t.length) fail('Không gửi được lá này.');
    const m = s.melds[t.includes(a.meld) ? a.meld : bestSends(s.melds, s.hands[seat]).sends.find(x => x.card === a.card)?.meld ?? t[0]];
    m.cards = sortHand([...m.cards, a.card]);
    s.hands[seat] = without(s.hands[seat], [a.card]);
    pushEvent(s, 'play', seat, 'Gửi ' + label(a.card), { owner: m.owner });
    record(s, seat, m.owner === seat ? 'Gửi # vào phỏm của mình' : 'Gửi # vào phỏm của @', [a.card], { to: m.owner });
    if (!s.hands[seat].length) declareU(s, seat, 'ù tròn');
    return;
  }
  if (a?.type !== 'discard') fail('Thao tác không hợp lệ.');
  if (!s.hands[seat].includes(a.card)) fail('Bạn không có lá bài này.');
  const why = discardError(s.hands[seat], s.eaten[seat], a.card);
  if (why) fail(why);
  s.hands[seat] = without(s.hands[seat], [a.card]);
  s.discards[seat].push(a.card);
  s.last = { card: a.card, seat };
  pushEvent(s, 'play', seat, '');
  record(s, seat, 'Đánh #', [a.card]);
  if (laid && !s.hands[seat].length) return declareU(s, seat, 'ù');
  nextTurn(s);
}

export function discardError(hand, eaten, card) {
  const own = eaten.filter(c => hand.includes(c));
  if (own.includes(card)) return 'Không được đánh lá đã ăn.';
  if (own.length && !arrange(without(hand, [card]), own)) return 'Lá này đang giữ phỏm đã ăn, không được đánh.';
  return null;
}

const view = (s, seat) => ({
  n: s.n, opts: s.opts, seat, hand: seat >= 0 ? s.hands[seat] : [], counts: s.hands.map(h => h.length), eaten: s.eaten, side: s.side, starter: s.starter, discards: s.discards, melds: s.melds,
  deckCount: s.deck.length, phase: s.phase, laid: s.laid, mom: s.mom, turn: s.over ? -1 : s.turn, last: s.last, finalTurn: seat >= 0 && finalTurn(s, seat),
  canEat: !s.over && s.phase === 'draw' && s.turn === seat && canEat(s.hands[seat], s.eaten[seat], s.last?.card),
  canU: !s.over && s.turn === seat && s.phase !== 'draw' && canU(s, seat),
  over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
});

function bot(v) {
  const { hand, seat } = v, eaten = v.eaten[seat], laid = v.laid.includes(seat);
  if (v.phase === 'draw') {
    if (!v.canEat) return { type: 'draw' };
    const before = arrange(hand, eaten).points, after = arrange([...hand, v.last.card], [...eaten, v.last.card]).points;
    return { type: after <= before + 4 ? 'eat' : 'draw' };
  }
  if (v.canU) return { type: 'u' };
  if (v.phase === 'ha') return { type: 'ha' };
  if (v.finalTurn && laid) {
    if (allMelds(hand).length) return { type: 'ha' };
    if (!v.mom.includes(seat)) {
      const g = sortHand(hand).reverse().find(c => sendTargets(v.melds, c).length);
      if (g != null) return { type: 'gui', card: g };
    }
  }
  const seen = new Set([...v.discards.flat(), ...v.eaten.flat(), ...v.melds.flatMap(m => m.cards)]);
  const next = (seat + 1) % v.n, left = 3 - v.discards[seat].length;
  let best = null, bs = -Infinity;
  for (const c of hand) {
    if (discardError(hand, eaten, c)) continue;
    const rest = without(hand, [c]), own = eaten.filter(x => rest.includes(x)), r = arrange(rest, own);
    let sc = -r.points;
    // Giữ cạ còn cơ hội thành phỏm
    if (left > 0) for (const x of r.dead) for (const y of r.dead) if (x < y && isCa(x, y)) {
      const outs = fullDeck().filter(z => !seen.has(z) && !rest.includes(z) && isMeld([x, y, z])).length;
      sc += outs * (2.2 + left);
    }
    // Tránh đánh lá người kế tiếp dễ ăn
    const live = fullDeck().filter(z => z !== c && !seen.has(z) && !hand.includes(z) && isCa(z, c)).length;
    if (v.discards[next].length < 4) sc -= live * 0.7;
    if (sc > bs) { bs = sc; best = c; }
  }
  return { type: 'discard', card: best };
}

export const taLa = {
  leftover: true, id: 'tala', name: 'Tá lả (Phỏm)', blurb: 'Ăn, bốc, đánh để ghép phỏm. Ít điểm nhất sau 4 vòng là thắng.', sample: parse('8♠ 8♦ 8♥ 4♣ 5♣ 6♣'),
  minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, turnTime: 35, nudge: true, create, apply, view, bot,
  actors: s => (s.over ? [] : [s.turn]),
  timeout: v => (v.phase === 'draw' ? { type: 'draw' } : bot(v)),
  options: [{ id: 'uKhan', label: 'Ù khan', type: 'bool', def: true }],
};
