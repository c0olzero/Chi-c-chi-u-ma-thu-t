import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, seeded, fullDeck, label } from '../shared/cards.js';
import { GAMES, cleanOptions } from '../shared/games/index.js';
import * as TL from '../shared/games/tienlen.js';
import * as TA from '../shared/games/tala.js';
import * as TN from '../shared/games/tan.js';
import * as BC from '../shared/games/bacay.js';
import * as XX from '../shared/games/xapxam.js';

const REPEAT = +process.env.REPEAT || 8;
const variants = g => g.options.reduce((acc, o) => acc.flatMap(a => (o.type === 'bool' ? [true, false] : o.choices.map(c => c[0])).map(v => ({ ...a, [o.id]: v }))), [{}]);

/** Số lá đang có trên bàn, để chắc chắn không mất hay nhân đôi bài. */
function allCards(id, s) {
  if (id === 'tala') return [...s.hands, s.deck, ...s.discards, ...s.melds.map(m => m.cards)].flat();
  if (id === 'tan') return [...s.hands, s.deck, s.discard, s.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d]))].flat();
  return s.hands.flat();
}

for (const g of GAMES) {
  test(`${g.name}: máy tự chơi hết ván, điểm tổng bằng 0`, () => {
    const rng = seeded(7);
    for (const opts of variants(g)) for (let n = g.minPlayers; n <= g.maxPlayers; n++) {
      let prev = null;
      for (let r = 0; r < REPEAT; r++) {
        const s = g.create(n, { rng, opts: cleanOptions(g, opts), prev, round: r });
        let steps = 0;
        while (!s.over) {
          assert.ok(++steps < 3000, 'ván không kết thúc');
          const act = g.actors(s);
          assert.ok(act.length, 'không ai được đi');
          const seat = act[Math.floor(rng() * act.length)], v = g.view(s, seat);
          g.apply(s, seat, rng() < 0.1 ? g.timeout(v, rng) : g.bot(v, rng));
          const all = allCards(g.id, s);
          assert.equal(new Set(all).size, all.length);
          if (g.id === 'tala' || g.id === 'tan') assert.equal(all.length, 52);
        }
        assert.ok(Math.abs(s.result.deltas.reduce((a, b) => a + b, 0)) < 0.5, JSON.stringify(s.result));
        assert.equal(new Set(s.result.order).size, n);
        assert.ok(s.result.tags.every(Boolean));
        prev = { winner: s.result.order[0], loser: s.result.order[n - 1] };
      }
    }
  });
  test(`${g.name}: không lộ bài người khác`, () => {
    const rng = seeded(3);
    let s;
    do s = g.create(g.minPlayers, { rng, opts: cleanOptions(g), prev: null, round: 0 }); while (s.over);
    const before = JSON.stringify(g.view(s, 0));
    s.hands[1] = s.hands[1].map(() => 99);
    if (s.deck) s.deck = s.deck.map(() => 98);
    assert.equal(JSON.stringify(g.view(s, 0)), before);
    assert.deepEqual(g.view(s, -1).hand, []);
  });
}

const K = (t, v) => TL.classify(parse(t), v);
const nam = (a, b) => TL.beats(K(a, 'nam'), K(b, 'nam'), 'nam');
const bac = (a, b, o) => TL.beats(K(a, 'bac'), K(b, 'bac'), 'bac', o);

test('Tiến lên miền Nam: đè và chặt', () => {
  assert.ok(nam('5♦ 5♣', '4♦ 4♥'));
  assert.ok(nam('Q♥ K♦ A♠', '10♣ J♦ Q♥'));
  assert.ok(nam('5♦ 6♠ 7♣', '5♥ 6♥ 7♠'));
  assert.ok(!nam('3♠ 4♠ 5♠ 6♠', '3♠ 4♠ 5♠'));
  assert.ok(nam('2♠', 'A♥') && nam('2♥', '2♦'));
  assert.equal(TL.classify(parse('Q♥ K♦ A♠ 2♠'), 'nam'), null);
  const d3 = '3♠ 3♥ 4♠ 4♥ 5♠ 5♥', d4 = d3 + ' 6♠ 6♥', d5 = d4 + ' 7♠ 7♥', tq = '9♠ 9♣ 9♦ 9♥';
  assert.ok(nam(d3, '2♥') && !nam(d3, '2♥ 2♠') && !nam(d3, 'A♥') && !nam(d3, tq));
  assert.ok(nam(tq, '2♥') && nam(tq, '2♥ 2♠') && nam(tq, d3) && !nam(tq, '2♥ 2♠ 2♣') && !nam(tq, d4));
  assert.ok(nam(d4, '2♥ 2♠') && nam(d4, tq) && nam(d4, d3) && !nam(d4, '2♥ 2♠ 2♣'));
  assert.ok(nam(d5, '2♥ 2♠ 2♣') && nam(d5, d4));
});

test('Tiến lên miền Bắc: đồng chất, đồng màu', () => {
  assert.ok(bac('6♦', '4♦') && !bac('6♥', '4♦'));
  assert.ok(bac('2♠', 'A♥') && bac('2♦', '2♣') && !bac('2♠', '2♣'));
  assert.ok(bac('9♥ 9♦', '6♥ 6♦') && !bac('9♠ 9♣', '6♥ 6♦'));
  assert.equal(TL.classify(parse('9♥ 9♠'), 'bac'), null);
  assert.ok(bac('10♥ 10♦ 10♠', '5♥ 5♦ 5♠') && !bac('10♥ 10♦ 10♣', '5♥ 5♦ 5♠'));
  assert.ok(bac('9♣ 10♣ J♣', '5♣ 6♣ 7♣') && !bac('9♠ 10♠ J♠', '5♣ 6♣ 7♣'));
  assert.equal(TL.classify(parse('5♣ 6♠ 7♣'), 'bac'), null);
  assert.ok(bac('4♠ 4♣ 4♦ 4♥', '2♥') && bac('4♠ 4♣ 4♦ 4♥', '2♥ 2♦'));
  assert.ok(!bac('5♦ 6♦ 7♦ 8♦ 9♦', '2♥') && bac('5♦ 6♦ 7♦ 8♦ 9♦', '2♥', { sanhChat: true }));
});

const tlnam = TL.tienLenNam, tlbac = TL.tienLenBac;
const play = (g, s, seat, t) => g.apply(s, seat, t ? { type: 'play', cards: parse(t) } : { type: 'pass' });

test('Tiến lên: 3♠ đi đầu, chặt chồng, chặt không cần vòng', () => {
  const s = TL.fromHands('nam', ['3♠ 2♥ 9♠ 9♣ 10♠', '4♠ 4♣ 4♦ 4♥ 5♠ J♠', '6♠ 6♣ 6♦ 6♥ 7♠'].map(parse), { opts: { toiTrang: false } });
  assert.equal(s.turn, 0);
  assert.throws(() => play(tlnam, s, 0, '9♠'), /3♠/);
  play(tlnam, s, 0, '3♠');
  play(tlnam, s, 1, '5♠');
  play(tlnam, s, 2);
  play(tlnam, s, 0, '2♥');
  play(tlnam, s, 1, '4♠ 4♣ 4♦ 4♥'); // chặt heo cơ: 4 điểm
  assert.equal(s.turn, 0);
  assert.throws(() => play(tlnam, s, 2, '7♠'), /lượt/);
  play(tlnam, s, 2, '6♠ 6♣ 6♦ 6♥'); // đã bỏ lượt, không tới lượt, vẫn được chặt chồng
  play(tlnam, s, 0);
  play(tlnam, s, 1);
  assert.deepEqual(s.deltas, [0, -8, 8]); // người bị chặt sau cùng chịu hết
  assert.equal(s.turn, 2);
});

test('Tiến lên miền Nam: cóng và thối heo', () => {
  const s = TL.fromHands('nam', ['3♠', '4♠ 2♥', '5♠ 2♠'].map(parse), { opts: { toiTrang: false } });
  play(tlnam, s, 0, '3♠');
  assert.ok(s.over);
  assert.deepEqual(s.deltas, [4 + 4 + 4 + 4 + 1, -4 - 4, -4 - 4 - 1]);
});

test('Tiến lên miền Bắc: về bằng heo là thua chót', () => {
  const s = TL.fromHands('bac', ['3♠ 2♥', '4♥ 5♥', '6♥ 7♥ 9♦'].map(parse), {});
  play(tlbac, s, 0, '3♠'); play(tlbac, s, 1); play(tlbac, s, 2);
  play(tlbac, s, 0, '2♥');
  assert.deepEqual(s.dq, [0]);
  play(tlbac, s, 1); play(tlbac, s, 2);
  play(tlbac, s, 1, '4♥'); play(tlbac, s, 2); play(tlbac, s, 1, '5♥');
  assert.deepEqual(s.result.order, [1, 2, 0]);
});

test('Tiến lên miền Nam: tới trắng', () => {
  const w = (t, f) => TL.whiteWin(parse(t), f);
  assert.equal(w('3♠ 4♣ 5♦ 6♥ 7♥ 8♠ 9♦ 10♠ J♣ Q♦ K♣ A♥ A♠'), 'Sảnh rồng');
  assert.equal(w('3♥ 3♣ 5♦ 5♥ 6♠ 6♣ 8♠ 8♣ 9♦ 9♣ Q♠ Q♥ K♣'), '6 đôi');
  assert.equal(w('3♥ 3♣ 4♦ 4♥ 5♠ 5♣ 6♠ 6♣ 7♦ 7♣ Q♠ K♥ A♣'), '5 đôi thông');
  assert.equal(w('3♠ 3♣ 4♦ 4♥ 5♠ 5♣ 8♠ 9♣ 10♦ J♣ Q♠ K♥ 2♣', true), '3 đôi thông có 3♠');
  assert.equal(w('3♠ 3♣ 4♦ 4♥ 5♠ 5♣ 8♠ 9♣ 10♦ J♣ Q♠ K♥ 2♣', false), null);
});

test('Tá lả: xếp phỏm, ăn, ù, gửi', () => {
  assert.equal(TA.arrange(parse('4♠ 4♦ 4♥ 5♥ 6♥ 7♥ K♠ 2♣ 9♦')).points, 24);
  assert.ok(TA.canEat(parse('4♠ 4♦ 9♣'), [], parse('4♥')[0]));
  assert.ok(!TA.canEat(parse('4♠ 4♦ 4♣'), parse('4♣'), parse('4♥')[0])); // một phỏm chỉ chứa một lá ăn
  assert.ok(TA.noCa(parse('A♠ 4♠ 7♠ 10♠ K♠ 2♣ 5♣ 8♣ J♣')));
  assert.ok(!TA.noCa(parse('A♠ 3♠ 7♠ 10♠')));
  const [c7] = parse('7♠'), phom = (hand, eaten = '7♠') => TA.meldsWith(parse(hand), parse(eaten), c7).map(m => m.length).sort();
  assert.deepEqual(phom('7♠ 7♦ 7♥ 5♠ 6♠ 8♠ K♣'), [3, 4]); // ba lá 7 hoặc sảnh 5-6-7-8
  assert.deepEqual(phom('7♠ 7♦ 7♥ 7♣ 2♣'), [4]);
  assert.deepEqual(phom('7♠ 7♦ 7♥ 5♠ 6♠ 5♦ 5♥', '7♠ 5♦'), [3]); // 5♠ phải giữ cho phỏm 5♦ đã ăn
  assert.ok(TA.discardError(parse('4♠ 4♦ 4♥ 9♣'), parse('4♥'), parse('4♠')[0]));
  assert.deepEqual(TA.sendTargets([{ cards: parse('4♠ 4♦ 4♥') }, { cards: parse('5♣ 6♣ 7♣') }], parse('4♣')[0]), [0, 1]);
  const hands = ['4♠ 4♦ 4♥ 5♥ 6♥ 7♥ K♠ K♦ K♣ 9♦', 'A♠ 2♠ 8♠ 9♠ J♦ Q♦ 3♣ 5♣ 10♥'].map(parse);
  const s = TA.fromDeal(hands, fullDeck().filter(c => !hands.flat().includes(c)), 0);
  TA.taLa.apply(s, 0, { type: 'u' });
  assert.deepEqual(s.result.deltas, [5, -5]);
});

test('Tá lả: xoay phỏm', () => {
  const ways = (hand, eaten = '', table = []) => TA.layouts(parse(hand), parse(eaten), table.map(m => ({ cards: parse(m) })));
  const show = w => w.melds.map(m => TA.sortHand(m).map(label).join(' ')).sort().join(' | ');
  // Hai phỏm cùng cần 2♥: chỉ chọn được một
  assert.deepEqual(ways('A♠ A♣ 2♣ 2♦ 2♥ 3♦ 3♥ 4♣ 4♥').map(show).sort(), ['2♣ 2♦ 2♥', '2♥ 3♥ 4♥']);
  assert.equal(ways('A♠ 5♣ 9♦').length, 0);
  assert.equal(ways('4♥ 5♥ 6♥ 7♥ 8♥ 9♥ K♠').length, 1); // tách một dây dài không tính là cách khác
  assert.equal(ways('3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ K♠', '3♥ 9♥').length, 1);
  assert.equal(ways('3♠ 3♣ 3♦ 4♠ 4♣ 4♦ 5♠ 5♣ 5♦').length, 2); // ba phỏm ngang hoặc ba phỏm dọc
  assert.deepEqual(ways('5♠ 5♣ 5♥ 6♥ 7♥ K♠', '5♠').map(show), ['5♠ 5♣ 5♥']); // lá ăn phải nằm trong phỏm
  // Tính cả gửi: hạ 5 5 5 rồi gửi 7♥, 6♥ hơn hạ 5♥ 6♥ 7♥
  assert.equal(show(ways('5♠ 5♣ 5♥ 6♥ 7♥ K♠')[0]), '5♥ 6♥ 7♥');
  const best = ways('5♠ 5♣ 5♥ 6♥ 7♥ K♠', '', ['8♥ 9♥ 10♥'])[0];
  assert.equal(show(best), '5♠ 5♣ 5♥');
  assert.deepEqual([best.points, best.sends.map(x => label(x.card))], [0, ['7♥', '6♥']]);

  const start = () => {
    const hands = ['A♠ A♣ 2♣ 2♦ 2♥ 3♦ 3♥ 4♣ 4♥ 8♦', '6♠ 7♣ 9♠ 10♣ J♦ Q♠ K♣ 6♦ 8♠'].map(parse);
    const s = TA.fromDeal(hands, fullDeck().filter(c => !hands.flat().includes(c)), 0, { uKhan: false });
    s.discards[0] = [50, 51, 49]; // đã đánh ba lá
    s.phase = 'ha';
    return s;
  };
  for (const w of ways('A♠ A♣ 2♣ 2♦ 2♥ 3♦ 3♥ 4♣ 4♥ 8♦')) {
    const s = start();
    TA.taLa.apply(s, 0, { type: 'ha', key: w.key });
    assert.equal(show({ melds: s.melds.map(m => m.cards) }), show(w));
    assert.equal(s.hands[0].length, 7);
  }
  for (const key of ['0,1,2', '', {}, 5]) assert.throws(() => TA.taLa.apply(start(), 0, { type: 'ha', key }), /cách này/);
});

test('Tá lả: cây chốt hạ là lá khép vòng ba', () => {
  const piles = (...n) => n.map(k => Array(k).fill(0));
  // Ghế 3 đi đầu nên đã đánh ba lá: ghế 0 và 1 chưa phải cây chốt, ghế 2 mới là người chốt
  assert.ok(!TA.isChot(piles(2, 2, 2, 3), 0));
  assert.ok(!TA.isChot(piles(3, 2, 2, 3), 1));
  assert.ok(TA.isChot(piles(3, 3, 2, 3), 2));
  const rng = seeded(3);
  let chot = 0, moved = 0;
  for (let r = 0; r < 300; r++) {
    const s = TA.taLa.create(4, { rng, opts: {}, prev: null });
    while (!s.over) {
      const seat = s.turn, hit = s.phase === 'discard' && TA.isChot(s.discards, seat);
      if (hit) assert.equal(s.laid.length, 0);
      TA.taLa.apply(s, seat, TA.taLa.bot(TA.taLa.view(s, seat)));
      if (!hit || s.over) continue;
      chot++;
      const next = s.turn;
      TA.taLa.apply(s, next, TA.taLa.bot(TA.taLa.view(s, next)));
      if (s.phase === 'ha') assert.equal(next, (seat + 1) % 4); else moved++; // bị ăn thì vòng kéo dài, chưa ai hạ
    }
    if (!s.result.title.startsWith('ù')) assert.ok(chot > 0);
  }
  assert.ok(chot > 200 && moved > 0);
});

test('Tá lả: điểm ăn 1, 2, cây chốt 4, đền 15', () => {
  const pile = k => Array(k).fill(0);
  assert.deepEqual([0, 1, 2].map(k => TA.eatPoints([1, 2, 1, 1].map(pile), k)), [1, 2, 4]);
  assert.deepEqual([0, 1, 2].map(k => TA.eatPoints([3, 3, 3, 3].map(pile), k)), [4, 4, 4]); // cây chốt

  // Ghế 1 ăn cả ba lá của ghế 0 rồi ù: ghế 0 mất 1 + 2 + 4 + 15
  const hands = ['4♥ 8♥ Q♥ A♠ 3♠ 6♣ 9♦ J♣ K♣ 2♦', '4♠ 4♦ 8♠ 8♦ Q♠ Q♦ A♣ 5♦ 10♠', '2♠ 5♠ 7♠ 9♠ 3♦ 6♦ 10♣ K♦ A♥', '2♣ 5♣ 7♣ 9♣ 3♥ 6♥ 10♥ K♥ A♦'].map(parse);
  const s = TA.fromDeal(hands, fullDeck().filter(c => !hands.flat().includes(c)), 0, { uKhan: false });
  const go = (seat, type, card) => TA.taLa.apply(s, seat, { type, card: card && parse(card)[0] });
  const others = () => { while (s.turn !== 0) { const seat = s.turn; go(seat, 'draw'); TA.taLa.apply(s, seat, { type: 'discard', card: s.hands[seat].at(-1) }); } };
  go(0, 'discard', '4♥'); go(1, 'eat');
  assert.deepEqual([s.side, TA.taLa.view(s, 2).side], [[-1, 1, 0, 0], [-1, 1, 0, 0]]);
  go(1, 'discard', '10♠'); others();
  go(0, 'draw'); go(0, 'discard', '8♥'); go(1, 'eat');
  assert.deepEqual(s.side, [-3, 3, 0, 0]);
  go(1, 'discard', '5♦'); others();
  go(0, 'draw'); go(0, 'discard', 'Q♥'); go(1, 'eat');
  assert.deepEqual(s.side, [-7, 7, 0, 0]);
  go(1, 'u');
  assert.deepEqual(s.result.deltas, [-22, 22, 0, 0]);
  assert.equal(s.result.tags[0], 'Đền');
});

test('Tá lả: ăn bài cho người đã hạ đi thêm rồi ù thì phải đền', () => {
  // Vòng cuối: ghế 0 đã hạ và đánh lá thứ tư; ghế sau ăn thì ghế 0 được đi thêm lượt
  const setup = eater => {
    const hands = ['A♣', '8♠ 8♦ 2♣ 5♠ 7♦ 10♣ J♠ Q♣ K♦', '8♣ 9♠ 10♠ 2♦ 5♦ 6♣ J♣ Q♦ 3♥', '9♣ 9♥ 2♥ 5♥ 6♠ 7♣ J♥ Q♠ 3♦'].map(parse);
    const melds = [{ owner: 0, cards: parse('4♠ 4♦ 4♥') }, { owner: 0, cards: parse('K♠ K♣ K♥') }], last = parse('8♥')[0];
    const rest = fullDeck().filter(c => ![...hands.flat(), ...melds.flatMap(m => m.cards), last, ...parse('4♣')].includes(c));
    const s = TA.fromDeal(hands, [], 0, { uKhan: false });
    const done = [0, 1, 2, 3].map(() => rest.splice(0, 3));
    Object.assign(s, { melds, laid: [0], discards: done.map((d, i) => (i < eater ? [...d, i === eater - 1 ? last : rest.pop()] : d)), turn: eater, phase: 'draw', last: { card: last, seat: eater - 1 }, deck: [...rest, ...parse('4♣')] });
    for (let i = 1; i < eater; i++) s.laid.push(i);
    if (eater === 2) s.hands[2] = parse('8♠ 8♦ 2♣ 5♠ 7♦ 10♣ J♠ Q♣ K♦');
    return s;
  };
  for (const eater of [1, 2]) {
    const s = setup(eater);
    assert.equal(TA.extraTurn(TA.taLa.view(s, eater), eater), 0);
    TA.taLa.apply(s, eater, { type: 'eat' });
    assert.equal(s.discards[0].length, 3);
    const side = [...s.side];
    Object.assign(s, { turn: 0, phase: 'draw' }); // tới lượt đi thêm của ghế 0
    TA.taLa.apply(s, 0, { type: 'draw' });
    TA.taLa.apply(s, 0, { type: 'gui', card: parse('4♣')[0] });
    TA.taLa.apply(s, 0, { type: 'discard', card: parse('A♣')[0] });
    assert.ok(s.over);
    assert.deepEqual(s.result.deltas.map((d, i) => d - side[i]), [0, 1, 2, 3].map(i => (i === 0 ? 15 : i === eater ? -15 : 0)));
    assert.equal(s.result.tags[eater], 'Đền');
    assert.match(s.result.notes[0].text, /đi thêm lượt/);
  }
  // Chưa ai hạ (kể cả ăn cây chốt) thì chưa ai được đi thêm
  assert.equal(TA.extraTurn({ laid: [], starter: 1 }, 0), null);
});

test('Tá lả 4 người: nọc vừa hết sau 4 vòng dù có ăn bài', () => {
  const rng = seeded(11);
  let eaten = 0;
  for (let r = 0; r < 200; r++) {
    const s = TA.taLa.create(4, { rng, opts: {}, prev: null });
    while (!s.over) TA.taLa.apply(s, s.turn, TA.taLa.bot(TA.taLa.view(s, s.turn)));
    eaten += s.eaten.flat().length;
    if (!s.result.title.startsWith('ù')) { assert.equal(s.deck.length, 0); assert.ok(s.discards.every(d => d.length === 4)); }
  }
  assert.ok(eaten > 100);
});

test('Tấn: đỡ, chủ, Át chủ', () => {
  const T = 2, c = t => parse(t)[0];
  assert.ok(TN.canDefend(c('A♠'), c('K♠'), T));
  assert.ok(TN.canDefend(c('2♦'), c('A♠'), T));
  assert.ok(!TN.canDefend(c('A♠'), c('2♦'), T) && !TN.canDefend(c('K♥'), c('3♠'), T));
  const hands = ['A♦ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠', '2♠ 2♣ 2♥ 3♥ 4♥ 5♥ 6♥ K♦'].map(parse);
  const s = TN.fromDeal(hands, [c('3♦'), ...fullDeck().filter(x => label(x) !== '3♦' && !hands.flat().includes(x))], { prev: { winner: 0 } });
  TN.tan.apply(s, 0, { type: 'attack', card: c('A♦') });
  assert.ok(TN.tan.view(s, 1).mustTake);
  assert.throws(() => TN.tan.apply(s, 1, { type: 'defend', card: c('K♦') }));
  TN.tan.apply(s, 1, { type: 'take' });
  assert.deepEqual(TN.tan.view(s, 0).discard, []); // bài bị ôm về tay, không vào chồng bài bỏ
  assert.equal(s.hands[1].length, 9);
  assert.equal(s.turn, 0);
});

test('Ba cây và bài cào', () => {
  const b = t => BC.score(parse(t)), c = t => BC.score(parse(t), 'baicao');
  assert.equal(b('A♥ 7♣ 3♠').points, 1);
  assert.ok(b('A♠ 7♣ 2♦').value > b('3♥ 4♣ 3♠').value);
  assert.ok(b('A♦ 3♣ 6♥').value > b('2♠ 2♣ 6♦').value);
  assert.ok(c('J♠ Q♦ K♥').value > c('9♠ K♦ K♥').value);
  assert.equal(c('10♠ Q♦ K♥').value, 0);
});

test('Binh xập xám: chấm chi, tới trắng, tự xếp', () => {
  const e = t => XX.evaluate(parse(t));
  const asc = ['A♠ K♦ 9♥ 5♣ 2♠', '2♠ 2♦ 5♥ 6♣ 7♠', '3♠ 3♦ 2♥ 2♣ 7♠', '2♠ 2♦ 2♥ 6♣ 7♠', 'A♠ 2♦ 3♥ 4♣ 5♠', '2♠ 3♦ 4♥ 5♣ 6♠', '10♠ J♦ Q♥ K♣ A♠', '2♠ 4♠ 6♠ 8♠ 9♠', '2♠ 2♦ 2♥ 3♣ 3♠', '2♠ 2♦ 2♥ 2♣ 3♠', 'A♥ 2♥ 3♥ 4♥ 5♥'];
  for (let i = 1; i < asc.length; i++) assert.ok(e(asc[i]).v > e(asc[i - 1]).v, asc[i]);
  assert.ok(e('K♠ K♦ 2♥').v > e('Q♠ Q♦ 8♥ 6♣ 7♠').v);
  assert.equal(XX.whiteWin(parse('A♠ 2♠ 3♦ 4♦ 5♠ 6♣ 7♦ 8♥ 9♥ 10♠ J♠ Q♦ K♥')).name, 'Sảnh rồng');
  assert.equal(XX.whiteWin(parse('A♠ 2♦ 3♥ 4♠ 5♠ 6♦ 7♠ 4♥ 5♥ 6♥ 7♣ 8♦ 8♠')).name, '3 sảnh');
  assert.equal(XX.whiteWin(parse('A♠ 2♦ 3♥ 4♠ 5♠ 6♦ 7♠ 4♥ 5♥ 6♥ 9♣ 10♦ J♠'))?.name, undefined);
  assert.equal(XX.whiteWin(parse('A♠ 2♦ 3♥ 4♠ 5♠ 6♦ 7♠ 8♥ 9♥ 10♥ 4♣ 5♦ 6♠')).name, '3 sảnh');
  const rng = seeded(5), t0 = Date.now();
  for (let i = 0; i < 10; i++) {
    for (const h of XX.xapXam.create(4, { rng, opts: {} }).hands) { const a = XX.autoArrange(h); assert.ok(!XX.isFoul(a)); assert.equal(new Set(a.flat()).size, 13); }
  }
  assert.ok((Date.now() - t0) / 40 < 250, 'tự xếp quá chậm: ' + (Date.now() - t0) / 40 + 'ms');
});
