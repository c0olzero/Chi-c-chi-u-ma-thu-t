import { suit, rank, fullDeck, shuffle, fail, pushEvent, record, parse } from '../cards.js';

// So chất trong Ba cây: ♦ > ♥ > ♣ > ♠
const SUIT_ORD = [0, 1, 3, 2];
export const sortHand = h => [...h].sort((a, b) => rank(a) - rank(b) || suit(a) - suit(b));
const cardKey = c => SUIT_ORD[suit(c)] * 100 + (rank(c) === 1 && suit(c) === 2 ? 99 : rank(c)); // A♦ là "át cụ"

export function score(hand, kieu = 'bacay') {
  if (kieu === 'baicao') {
    if (hand.every(c => rank(c) > 10)) return { value: 1000, text: 'Ba tiên' };
    const p = hand.reduce((s, c) => s + Math.min(rank(c), 10), 0) % 10;
    return { value: p, text: p ? `${p} nút` : 'Bù' };
  }
  const p = hand.reduce((s, c) => s + rank(c), 0) % 10 || 10;
  const top = hand.reduce((a, b) => (cardKey(b) > cardKey(a) ? b : a));
  return { value: p * 1000 + cardKey(top), points: p, text: p === 10 && top === 2 ? '10 át cụ' : `${p} điểm`, top };
}

function create(n, { rng, opts, round = 0 }) {
  const kieu = opts.kieu ?? 'bacay';
  const deck = shuffle(kieu === 'baicao' ? fullDeck() : fullDeck().filter(c => rank(c) <= 9), rng);
  return fromHands(Array.from({ length: n }, () => deck.splice(-3)), opts, round % n);
}

export function fromHands(hands, opts = {}, banker = 0) {
  const n = hands.length, cai = opts.cuoc === 'cai';
  const s = {
    n, opts, kieu: opts.kieu ?? 'bacay', cai, banker: cai ? banker : -1, hands: hands.map(sortHand), bets: Array(n).fill(cai ? 0 : 2),
    opened: Array(n).fill(false), phase: cai ? 'bet' : 'open', over: false, result: null, events: [], eventN: 0,
  };
  pushEvent(s, 'deal', null, '');
  if (cai) record(s, null, '@ cầm cái', null, { to: banker });
  return s;
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (a?.type === 'bet') {
    if (s.phase !== 'bet' || seat === s.banker || s.bets[seat]) fail('Không thể đặt lúc này.');
    if (!Number.isInteger(a.amount) || a.amount < 1 || a.amount > 5) fail('Chỉ được đặt từ 1 đến 5 điểm.');
    s.bets[seat] = a.amount;
    pushEvent(s, 'bet', seat, `Đặt ${a.amount}`, { amount: a.amount });
    record(s, seat, `Đặt ${a.amount} điểm`);
    if (s.bets.every((b, i) => b || i === s.banker)) s.phase = 'open';
    return;
  }
  if (a?.type !== 'open') fail('Thao tác không hợp lệ.');
  if (s.phase !== 'open') fail('Chờ mọi người đặt điểm đã.');
  if (s.opened[seat]) fail('Bạn đã mở bài rồi.');
  s.opened[seat] = true;
  const sc = score(s.hands[seat], s.kieu);
  pushEvent(s, 'open', seat, sc.text, { points: sc.points ?? sc.value }); // ba tiên = 1000
  record(s, seat, `Mở #, ${sc.text}`, s.hands[seat]);
  if (s.opened.every(Boolean)) finish(s);
}

function finish(s) {
  const sc = s.hands.map(h => score(h, s.kieu)), n = s.n, deltas = Array(n).fill(0), notes = [];
  const order = sc.map((_, i) => i).sort((a, b) => sc[b].value - sc[a].value);
  let title = 'ăn cả làng';
  if (s.cai) {
    title = 'cao điểm nhất';
    for (let i = 0; i < n; i++) {
      if (i === s.banker) continue;
      const d = Math.sign(sc[i].value - sc[s.banker].value) * s.bets[i];
      deltas[i] += d;
      deltas[s.banker] -= d;
    }
  } else {
    const win = order.filter(i => sc[i].value === sc[order[0]].value);
    if (win.length > 1) {
      title = 'cùng hòa cao nhất';
      notes.push({ seat: null, text: `${win.length} người cùng điểm cao nhất, chia đều` });
    }
    const pot = 2 * n;
    for (let i = 0; i < n; i++) deltas[i] = (win.includes(i) ? pot / win.length : 0) - 2;
  }
  s.over = true;
  s.phase = 'over';
  s.result = { title, order, deltas: deltas.map(d => Math.round(d * 10) / 10), tags: sc.map((x, i) => x.text + (i === s.banker ? ' · Cái' : '')), notes };
  pushEvent(s, 'win', order[0], '');
}

const view = (s, seat) => ({
  n: s.n, opts: s.opts, kieu: s.kieu, seat, cai: s.cai, banker: s.banker, bets: s.bets, opened: s.opened, phase: s.phase, counts: s.hands.map(() => 3),
  hand: seat >= 0 && s.phase !== 'bet' ? s.hands[seat] : [], shown: s.hands.map((h, i) => (s.opened[i] || s.over ? h : null)),
  turn: -1, over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
});

const bot = (v, rng = Math.random) => (v.phase === 'bet' ? { type: 'bet', amount: 1 + Math.floor(rng() * 5) } : { type: 'open' });

export const baCay = {
  id: 'bacay', name: 'Ba cây', blurb: 'Ba lá, cộng điểm, hơn thua chớp nhoáng. A♦ là át cụ.', sample: parse('A♦ 3♣ 6♥'),
  minPlayers: 2, maxPlayers: 8, defaultPlayers: 5, turnTime: 25, create, apply, view, bot, timeout: bot,
  actors: s => (s.over ? [] : s.hands.map((_, i) => i).filter(i => (s.phase === 'bet' ? i !== s.banker && !s.bets[i] : !s.opened[i]))),
  options: [
    { id: 'kieu', label: 'Bộ bài', type: 'choice', def: 'bacay', choices: [['bacay', 'Ba cây (36 lá)'], ['baicao', 'Bài cào (52 lá)']] },
    { id: 'cuoc', label: 'Cách tính', type: 'choice', def: 'tat', choices: [['tat', 'Nhất ăn tất'], ['cai', 'Cầm chương (có cái)']] },
  ],
};
