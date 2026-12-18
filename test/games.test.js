import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, seeded, fullDeck, label } from '../shared/cards.js';
import { GAMES, cleanOptions } from '../shared/games/index.js';
import * as TL from '../shared/games/tienlen.js';
import * as TA from '../shared/games/tala.js';
import * as TN from '../shared/games/tan.js';
import * as BC from '../shared/games/bacay.js';
import * as XX from '../shared/games/xapxam.js';
import * as CN from '../shared/games/cangua.js';
import * as XD from '../shared/games/xidach.js';
import { Table } from '../shared/table.js';

const REPEAT = +process.env.REPEAT || 8;
const variants = g => g.options.reduce((acc, o) => acc.flatMap(a => (o.type === 'bool' ? [true, false] : o.choices.map(c => c[0])).map(v => ({ ...a, [o.id]: v }))), [{}]);

/** Số lá đang có trên bàn, để chắc chắn không mất hay nhân đôi bài. */
function allCards(id, s) {
  if (id === 'tala') return [...s.hands, s.deck, ...s.discards, ...s.melds.map(m => m.cards)].flat();
  if (id === 'tan') return [...s.hands, s.deck, s.discard, s.table.flatMap(x => (x.d == null ? [x.a] : [x.a, x.d]))].flat();
  if (id === 'xidach') return [...s.hands, ...s.second.map(h => h ?? []), s.deck].flat();
  return s.hands.flat();
}

for (const g of GAMES) {
  test(`${g.name}: máy tự chơi hết ván, điểm tổng đúng`, () => {
    const rng = seeded(7);
    for (const opts of variants(g)) for (let n = g.minPlayers; n <= g.maxPlayers; n++) {
      let prev = null;
      for (let r = 0; r < REPEAT; r++) {
        const s = g.create(n, { rng, opts: cleanOptions(g, opts), prev, round: r });
        let steps = 0;
        while (!s.over) {
          assert.ok(++steps < 12000, 'ván không kết thúc');
          const act = g.actors(s);
          assert.ok(act.length, 'không ai được đi');
          const seat = act[Math.floor(rng() * act.length)], v = g.view(s, seat);
          g.apply(s, seat, rng() < 0.1 ? g.timeout(v, rng) : g.bot(v, rng));
          const all = allCards(g.id, s);
          assert.equal(new Set(all).size, all.length);
          if (['tala', 'tan', 'xidach'].includes(g.id)) assert.equal(all.length, 52);
        }
        const bank = g.id === 'cangua' ? 5 * s.result.home.reduce((a, b) => a + b, 0) : 0; // cá ngựa: điểm lên chuồng không lấy của ai
        assert.ok(Math.abs(s.result.deltas.reduce((a, b) => a + b, 0) - bank) < 0.5, JSON.stringify(s.result));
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
  // Xếp bài: phỏm của cây ăn có mấy cách ghép
  const ways = (hand, eaten) => TA.eatenWays(parse(hand), parse(eaten)).map(ms => ms.map(m => m.length).join('+')).sort();
  assert.deepEqual(ways('7♠ 7♦ 7♥ 5♠ 6♠ 8♠ K♣', '7♠'), ['3', '4']);
  assert.deepEqual(ways('7♠ 7♦ 7♥ 2♣ K♣', '7♠'), ['3']);
  assert.deepEqual(ways('7♠ 7♦ 7♥ 2♣ K♣', ''), ['']);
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
  assert.deepEqual([0, 1, 2].map(k => TA.eatPoints([4, 4, 3, 3].map(pile), k)), [4, 4, 4]); // sau cây chốt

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

test('Tá lả: cho ăn từ cây chốt trở đi thì mất 4 điểm, có người khác ù thì đền', () => {
  // Ghế 1 vừa đánh, ghế 2 ăn; sau đó ghế 'winner' ù
  const play = (piles, winner) => {
    const hands = ['A♣ 5♦ 9♠', 'A♦ 6♣ 10♠', '8♠ 8♦ 2♣ 5♠ 7♦ 10♣ J♠ Q♣ K♦', '2♦ 6♦ J♣'].map(parse), last = parse('8♥')[0];
    const full = parse('4♠ 4♦ 4♥ 5♥ 6♥ 7♥ K♠ K♥ K♣ 9♦');
    const rest = fullDeck().filter(c => ![...hands.flat(), ...full, last].includes(c));
    const s = TA.fromDeal(hands, [], 0, { uKhan: false });
    Object.assign(s, { discards: piles.map((k, i) => (i === 1 ? [...rest.splice(0, k - 1), last] : rest.splice(0, k))), laid: piles[0] === 4 ? [0, 1] : [], turn: 2, phase: 'draw', last: { card: last, seat: 1 }, deck: rest });
    TA.taLa.apply(s, 2, { type: 'eat' });
    const side = [...s.side];
    Object.assign(s, { turn: winner, phase: 'discard', laid: s.laid.filter(i => i !== winner) });
    s.extraBy[winner] = null;
    s.hands[winner] = full;
    s.eaten[winner] = [];
    TA.taLa.apply(s, winner, { type: 'u' });
    return { side, pay: s.result.deltas.map((d, i) => d - side[i]), tags: s.result.tags };
  };
  for (const piles of [[3, 3, 3, 3], [4, 4, 3, 3]]) {
    for (const winner of [2, 3]) {
      const { side, pay, tags } = play(piles, winner);
      assert.deepEqual(side, [0, -4, 4, 0]);
      assert.deepEqual(pay, [0, 1, 2, 3].map(i => (i === winner ? 15 : i === 1 ? -15 : 0)));
      assert.equal(tags[1], 'Đền');
    }
    assert.deepEqual(play(piles, 1).pay, [-5, 15, -5, -5]); // chính người cho ăn ù thì không ai đền
  }
  const early = play([3, 3, 2, 2], 2); // trước cây chốt: vẫn 1 điểm, không đền
  assert.deepEqual([early.side, early.pay], [[0, -1, 1, 0], [-5, -5, 15, -5]]);
});

test('Tá lả: móm trả 4 điểm, bét có phỏm trả 3', () => {
  const end = mom => {
    const s = TA.fromDeal(['A♣ 2♦', '3♣ 5♦', '6♣ 8♦', '9♣ J♦'].map(parse), [], 0, { uKhan: false });
    Object.assign(s, { phase: 'draw', laid: [0, 1, 2, 3], mom });
    TA.taLa.apply(s, 0, { type: 'draw' }); // hết nọc thì tính điểm
    return s.result.deltas;
  };
  assert.deepEqual(end([]), [6, -1, -2, -3]);
  assert.deepEqual(end([3]), [7, -1, -2, -4]);
  assert.deepEqual(end([1, 3]), [9, -4, -1, -4]);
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

test('Xì dách: điểm và so bài', () => {
  const sc = t => { const x = XD.score(parse(t)); return [x.kind, x.points]; }, cmp = (a, b) => XD.compare(parse(a), parse(b));
  assert.equal(sc('A♠ A♥')[0], 'xiban');
  assert.equal(sc('A♠ 10♥')[0], 'xidach');
  assert.deepEqual(sc('A♠ 9♥'), ['diem', 20]);
  assert.deepEqual(sc('A♠ 6♥ 5♦'), ['diem', 21]); // A = 10
  assert.deepEqual(sc('A♠ K♥ 9♦'), ['diem', 20]); // A = 1
  assert.deepEqual(sc('K♠ Q♥ 2♦'), ['quac', 22]);
  assert.deepEqual(sc('2♠ 3♦ A♣ 4♥ 6♠'), ['ngulinh', 16]);
  assert.ok(cmp('A♠ A♥', 'A♦ K♥') > 0 && cmp('A♠ K♠', '7♠ 7♦ 7♥') > 0 && cmp('2♠ 2♦ 2♥ 3♠ 4♠', '7♠ 7♦ 7♥') > 0);
  assert.ok(cmp('2♠ 2♦ 2♥ 3♠ 4♠', '3♦ 3♥ 3♣ 4♦ 5♠') > 0); // ngũ linh ít điểm hơn thắng
  assert.equal(cmp('K♠ Q♥ 2♦', 'K♦ Q♦ 9♦'), 0); // cùng quắc thì hòa
  assert.ok(cmp('K♠ 8♥', 'K♦ 7♥') > 0 && cmp('K♠ Q♥ 2♦', 'K♦ 6♥') < 0);
});

test('Xì dách: đặt, bốc, dằn, nhà cái so với cả làng', () => {
  const fresh = XD.fromHands(['A♠ K♠', '2♠ 3♠'].map(parse), [], 0);
  assert.deepEqual(XD.xiDach.view(fresh, 1).shown, [null, null]); // chưa đặt xong thì chưa lật
  assert.deepEqual(XD.xiDach.view(fresh, 1).hand, []);
  const start = (hands, deck, opts) => { // deck: lá bốc trước đứng trước
    const s = XD.fromHands(hands.map(parse), parse(deck).reverse(), 0, { opts });
    for (let i = 1; i < s.n; i++) go(s, i, 'bet', { amount: 2 * i });
    return s;
  };
  const go = (s, seat, type, x) => XD.xiDach.apply(s, seat, { type, ...x });
  const s = start(['10♠ 6♦', 'K♠ 5♦', 'A♠ K♥', '10♦ 9♦'], '9♠ 2♠ 3♠');
  assert.deepEqual(s.side, [0, 0, 0, 0]); // xì dách phải chờ nhà cái lật bài
  assert.equal(s.turn, 1);
  for (const i of [-1, 0, 3]) { // thấy bài nhà con, còn cây úp của nhà cái thì không ai thấy, kể cả nhà cái
    const seen = XD.xiDach.view(s, i);
    assert.deepEqual(seen.shown, [parse('10♠'), ...s.hands.slice(1)]);
    assert.ok(seen.hole && !seen.hand.includes(parse('6♦')[0]));
  }
  go(s, 1, 'draw'); // 24, quắc là hết lượt
  assert.equal(s.turn, 3); // bỏ qua người đã ăn xì dách
  go(s, 3, 'stand');
  assert.equal(s.turn, 0);
  assert.deepEqual(s.side, [-6, 0, 6, 0]); // lật bài xong, xì dách ăn ngay 1,5 lần
  assert.deepEqual(XD.xiDach.view(s, 3).shown, s.hands);
  for (const type of ['check', 'checkall']) assert.throws(() => go(s, 0, type, { seat: 1 })); // không còn xét từng người
  go(s, 0, 'draw'); // 18
  go(s, 0, 'draw'); // 21
  go(s, 0, 'stand');
  assert.deepEqual(s.result.deltas, [2, -2, 6, -6]);
  // Nhà con dằn lúc nào cũng được, nhà cái phải đủ 16
  const low = start(['10♠ 2♦', '5♠ 4♦'], '3♠ A♦ 5♥');
  go(low, 1, 'stand');
  assert.throws(() => go(low, 0, 'stand'), /16/);
  go(low, 0, 'draw'); // 15
  assert.throws(() => go(low, 0, 'stand'), /16/);
  assert.deepEqual(XD.xiDach.bot(XD.xiDach.view(low, 0)), { type: 'draw' });
  go(low, 0, 'draw'); // 16
  go(low, 0, 'stand');
  assert.deepEqual(low.result.deltas, [2, -2]);

  const bj = start(['A♠ K♠', 'A♦ A♥', 'K♦ Q♦', 'A♣ Q♥'], '2♠');
  assert.equal(bj.turn, 1); // xì bàn được chọn ăn 2 lần hoặc tách
  go(bj, 1, 'stand');
  assert.equal(bj.turn, 2); // chưa ai biết nhà cái có xì dách
  go(bj, 2, 'stand');
  assert.deepEqual(bj.result.deltas, [2, 4, -6, 0]); // cái xì dách: so ngay, ai thua cũng trả 1,5 lần
  const one = start(['10♠', 'K♠ 7♦'], '9♥', { hole: false }); // chỉ một cây ngửa, cây sau chia khi cả làng xong
  assert.deepEqual([XD.xiDach.view(one, 1).hole, XD.xiDach.view(one, 1).counts], [false, [1, 2]]);
  go(one, 1, 'stand');
  assert.deepEqual(one.hands[0], parse('10♠ 9♥'));
  assert.equal(XD.xiDach.create(4, { rng: seeded(1), opts: { hole: false }, house: { seat: 2, round: 1 } }).hands[2].length, 1);
  // Máy cầm cái: thua hết thì liều bốc, đang ăn hết thì dằn
  const house = hands => { const b = start(hands, '2♥ 3♥'); for (let i = 1; i < b.n; i++) go(b, i, 'stand'); return XD.xiDach.bot(XD.xiDach.view(b, 0)).type; };
  assert.equal(house(['10♠ 6♦', 'K♠ 7♦', 'K♦ 8♥']), 'draw');
  assert.equal(house(['10♠ 7♦', 'K♠ 6♦', '9♦ 6♠']), 'stand');
  // Máy làm nhà con: 13 điểm thì dằn khi cái lộ cây nhỏ, bốc khi cái lộ cây lớn
  assert.equal(XD.xiDach.bot(XD.xiDach.view(start(['5♠ 6♦', 'K♠ 3♦'], '2♥'), 1)).type, 'stand');
  assert.equal(XD.xiDach.bot(XD.xiDach.view(start(['10♠ 6♦', 'K♠ 3♦'], '2♥'), 1)).type, 'draw');
  const q = start(['10♠ 5♦', 'K♠ 7♦'], 'K♥'); // cái quắc
  go(q, 1, 'stand'); go(q, 0, 'draw');
  assert.deepEqual(q.result.deltas, [-2, 2]);
});

test('Xì dách: tách bài và gấp đôi', () => {
  const go = (s, seat, type, x) => XD.xiDach.apply(s, seat, { type, ...x });
  const start = (hands, deck) => {
    const s = XD.fromHands(hands.map(parse), parse(deck).reverse(), 0);
    for (let i = 1; i < s.n; i++) go(s, i, 'bet', { amount: 2 });
    return s;
  };
  const can = (s, i) => { const { split, double } = XD.xiDach.view(s, i).can; return [split, double]; };
  for (const [hand, want] of [['8♠ 8♦', [true, false]], ['K♠ 10♦', [true, false]], ['J♠ Q♦', [true, false]], ['4♠ 4♦', [true, true]], ['9♠ 10♦', [false, false]], ['5♠ 6♦', [false, true]], ['4♠ 3♦', [false, false]], ['2♠ A♦', [false, false]], ['A♠ 6♦', [false, false]], ['A♠ 7♦', [false, true]], ['8♠ A♦', [false, true]], ['A♠ 9♦', [false, true]]]) {
    assert.deepEqual(can(start(['9♠ 7♦', hand], '2♠ 3♠ 4♣'), 1), want, hand);
  }
  // Gấp đôi: đúng một lá rồi hết lượt, dù chưa đủ 16
  const d = start(['10♠ 8♦', '5♠ 6♦'], '2♠ 3♠');
  go(d, 1, 'double');
  assert.equal(d.turn, 0);
  assert.equal(d.hands[1].length, 3);
  go(d, 0, 'stand');
  assert.deepEqual(d.result.deltas, [4, -4]);
  // Tách rồi gấp đôi một tay; K với A sau khi tách chỉ là 21 điểm thường
  const s = start(['10♠ 8♦', '8♠ 8♥'], '3♠ 10♦ K♣');
  go(s, 1, 'split');
  assert.deepEqual([s.hands[1], s.second[1]], [parse('8♠ 3♠'), parse('8♥ 10♦')]);
  assert.deepEqual(can(s, 1), [false, true]); // không tách lần hai
  go(s, 1, 'double'); // 21, ăn 4
  assert.deepEqual([s.turn, s.at[1]], [1, 1]);
  go(s, 1, 'stand'); // 18, hòa
  go(s, 0, 'stand');
  assert.deepEqual(s.result.deltas, [-4, 4]);
  const k = start(['10♠ 8♦', 'K♠ Q♥'], 'A♠ 9♦');
  go(k, 1, 'split'); go(k, 1, 'stand'); go(k, 1, 'stand'); go(k, 0, 'stand');
  assert.deepEqual(k.result.deltas, [-4, 4]);
  // Xì bàn: ăn 2 lần, hoặc tách mà mỗi tay vẫn tính xì dách, xì bàn
  const take = start(['10♠ 8♦', 'A♠ A♥'], '3♠ 4♣');
  assert.deepEqual([can(take, 1), XD.xiDach.view(take, 1).can.draw], [[true, false], false]);
  assert.throws(() => go(take, 1, 'draw'));
  assert.deepEqual(XD.xiDach.bot(XD.xiDach.view(take, 1)), { type: 'stand' });
  go(take, 1, 'stand');
  assert.deepEqual(take.result.deltas, [-4, 4]);
  const aces = start(['10♠ 8♦', 'A♠ A♥'], 'K♠ 6♥');
  go(aces, 1, 'split');
  assert.deepEqual(can(aces, 1), [false, false]);
  go(aces, 1, 'stand'); // A K: xì dách, +3
  go(aces, 1, 'stand'); // A 6: 17, -2
  go(aces, 0, 'stand');
  assert.deepEqual(aces.result.deltas, [-1, 1]);
  // Ngũ linh ăn gấp 5
  const n = start(['10♠ 8♦', '2♠ 3♥'], 'A♠ 4♦ 6♠');
  for (let i = 0; i < 3; i++) go(n, 1, 'draw');
  go(n, 0, 'stand');
  assert.deepEqual(n.result.deltas, [-10, 10]);
  // Nhà cái không được tách hay gấp đôi
  const h = start(['5♠ 5♦', 'K♠ 7♥'], '2♠ 3♠');
  go(h, 1, 'stand');
  assert.deepEqual(can(h, 0), [false, false]);
  assert.throws(() => go(h, 0, 'double'));
  assert.throws(() => go(h, 0, 'split'));
});

test('Xì dách: mỗi người cầm cái 5 ván, theo người chứ không theo ghế', () => {
  const P = ids => [...ids].map(id => ({ id, name: id }));
  const t = new Table({ gameId: 'xidach', options: {}, players: P('abc'), rng: () => 0 }), seen = [];
  const play = ids => { t.start(P(ids)); seen.push(t.players[t.state.banker].id + t.state.houseRound); t.stop(); };
  for (let i = 0; i < 16; i++) play('abc');
  assert.equal(seen.join(' '), 'a1 a2 a3 a4 a5 b1 b2 b3 b4 b5 c1 c2 c3 c4 c5 a1');
  seen.length = 0;
  play('xabc'); play('bca'); play('bc'); play('bc'); // có người vào, đổi ghế, rồi nhà cái rời bàn
  assert.equal(seen.join(' '), 'a2 a3 b1 b2');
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
  const all = XX.arrangements(parse('A♠ A♦ K♥ K♣ Q♠ Q♦ J♥ 10♣ 9♠ 5♦ 5♥ 3♣ 2♠'));
  assert.ok(all.length > 1);
  assert.equal(new Set(all.map(a => a.flat().join())).size, all.length);
  for (const a of all) { assert.ok(!XX.isFoul(a)); assert.equal(new Set(a.flat()).size, 13); }
});

// Cá ngựa: 0 ô xuất quân, 1–56 đường đua, 57–62 bậc
const cnMoves = (hs, left, opts, seat = 0) => CN.legal(CN.fromHorses(hs, seat, { opts }), seat, left).map(m => [m.horse, m.kind, m.d, m.to, m.kick?.seat ?? null]);
const cnRoll = (s, ...dice) => { s.rng = () => (dice.shift() - 0.5) / 6; CN.caNgua.apply(s, s.turn, { type: 'roll' }); };
const one = { xucxac: '1' }, none = [-1, -1];

test('Cá ngựa: ra quân, cản, đá, lên chuồng', () => {
  assert.deepEqual(cnMoves([none, none], [6]), [[0, 'exit', 6, 0, null]]);
  assert.deepEqual(cnMoves([none, none], [1]), []); // chỉ 6 mới ra quân
  assert.deepEqual(cnMoves([[0, -1], none], [6]), [[0, 'go', 6, 6, null]]); // ô xuất quân đang có ngựa mình
  // Ô xuất quân nằm ngoài đường đua: đối thủ đứng ngay trước cửa cũng không cản, không bị đá
  assert.equal(CN.cellOf(2, 0, 0), -1);
  for (const p of [28, 29, 30]) assert.deepEqual(cnMoves([none, [p, -1]], [6]), [[0, 'exit', 6, 0, null]]);
  assert.deepEqual(cnMoves([[26, -1], [0, -1]], [5]), [[0, 'go', 5, 31, null]]); // đi ngang ô xuất quân của người khác
  // Hai người ngồi đối diện: ô đua đầu tiên của ghế 1 là ô 29 của ghế 0
  assert.equal(CN.cellOf(2, 1, 1), CN.cellOf(2, 0, 29));
  assert.deepEqual(cnMoves([[26, -1], [1, -1]], [3]), [[0, 'go', 3, 29, 1]]);
  assert.deepEqual(cnMoves([[26, -1], [1, -1]], [4]), []);
  assert.deepEqual(cnMoves([[26, 28], none], [2]), [[1, 'go', 2, 30, null]]);
  // Cửa chuồng phải dừng đúng; từ đó đổ mấy lên bậc mấy
  assert.deepEqual(cnMoves([[54, -1], none], [2]), [[0, 'go', 2, 56, null]]);
  assert.deepEqual(cnMoves([[54, -1], none], [3]), []);
  assert.deepEqual(cnMoves([[56, 59], none], [2]), [[0, 'climb', 2, 58, null]]);
  assert.deepEqual(cnMoves([[56, 59], none], [5]), [[1, 'climb', 5, 61, null]]);
});

test('Cá ngựa: hai xúc xắc chia nước, hai mặt 6 mới đổ thêm', () => {
  assert.deepEqual(cnMoves([[10, 30], none], [3, 4]).map(m => [m[0], m[2]]), [[0, 3], [0, 4], [0, 7], [1, 3], [1, 4], [1, 7]]);
  assert.deepEqual(cnMoves([[10, -1], none], [3, 3]).map(m => m[2]), [3, 6]);
  const s = CN.fromHorses([[10, 30], none]);
  cnRoll(s, 3, 4);
  assert.deepEqual([s.phase, s.turn, s.left], ['move', 0, [3, 4]]);
  assert.throws(() => CN.caNgua.apply(s, 0, { type: 'move', horse: 0, kind: 'go', d: 5 }));
  assert.throws(() => CN.caNgua.apply(s, 1, { type: 'move', horse: 0, kind: 'go', d: 3 }));
  CN.caNgua.apply(s, 0, { type: 'move', horse: 0, kind: 'go', d: 3 });
  assert.deepEqual([s.horses[0], s.phase, s.turn, s.left], [[13, 30], 'move', 0, [4]]);
  CN.caNgua.apply(s, 0, { type: 'move', horse: 1, kind: 'go', d: 4 });
  assert.deepEqual([s.horses[0], s.phase, s.turn], [[13, 34], 'roll', 1]);
  // Một con duy nhất đi được thì tự đi cả hai số; một mặt 6 không được đổ thêm
  const a = CN.fromHorses([none, none]);
  cnRoll(a, 6, 4);
  assert.deepEqual([a.horses[0], a.turn], [[4, -1], 1]);
  // Hai mặt 6: ra hai con (sau khi con đầu rời ô xuất quân) hoặc đi tiếp, rồi đổ thêm
  cnRoll(a, 6, 6);
  assert.deepEqual([a.horses[1], a.turn, a.phase], [[6, -1], 1, 'roll']);
  cnRoll(a, 5, 5);
  assert.equal(a.turn, 0); // đôi thường không được đổ thêm
  // Một xúc xắc: 6 được đổ thêm
  const b = CN.fromHorses([none, none], 0, { opts: one });
  cnRoll(b, 6);
  assert.deepEqual([b.horses[0], b.turn, b.dice], [[0, -1], 0, [6]]);
  cnRoll(b, 2);
  assert.deepEqual([b.horses[0], b.turn], [[2, -1], 1]);
});

test('Cá ngựa: nhọt bay và đá hậu', () => {
  const nhot = { nhotbay: true }, hau = { dahau: true }, kinds = (...a) => cnMoves(...a).filter(m => m[1] === 'bay' || m[1] === 'hau');
  assert.deepEqual(kinds([[0, -1], none], [1], nhot), [[0, 'bay', 1, 14, null]]);
  assert.deepEqual(kinds([[14, -1], none], [1], nhot), [[0, 'bay', 1, 28, null]]);
  assert.deepEqual(kinds([[42, -1], none], [1], nhot), [[0, 'bay', 1, 56, null]]);
  assert.deepEqual(kinds([[0, -1], none], [1], {}), []);
  assert.deepEqual(kinds([[5, -1], none], [1], nhot), [[0, 'bay', 1, 14, null]]); // đứng đâu cũng bay tới cửa chuồng gần nhất
  assert.deepEqual(kinds([[50, -1], none], [1], nhot), [[0, 'bay', 1, 56, null]]);
  assert.deepEqual(kinds([[13, -1], none], [1], nhot), []); // còn 1 ô: đi thường cũng tới
  assert.deepEqual(kinds([[56, -1], none], [1], nhot), []);
  assert.deepEqual(kinds([[14, 20], none], [1], nhot), [[1, 'bay', 1, 28, null]]); // con sau bị con trước chắn
  assert.deepEqual(kinds([[14, -1], [56, -1]], [1], nhot), [[0, 'bay', 1, 28, 1]]); // đối thủ đứng đúng cửa chuồng (ô 56 của ghế 1 là ô 28) thì bị đá
  assert.deepEqual(kinds([[14, 28], none], [1], nhot).filter(m => m[0] === 0), []); // ngựa mình ở đó thì không
  assert.deepEqual(kinds([[0, -1], none], [2], nhot), []);
  // Ghế 1 ở ô 1 là ô 29 của ghế 0
  assert.deepEqual(kinds([[33, -1], [1, -1]], [4], hau), [[0, 'hau', 4, 29, 1]]); // lùi về chỗ con bị đá
  assert.deepEqual(kinds([[33, -1], [1, -1]], [3, 1], hau), [[0, 'hau', 4, 29, 1]]); // tính cả tổng
  assert.deepEqual(kinds([[33, -1], [1, -1]], [3], hau), []);
  assert.deepEqual(kinds([[33, 31], [1, -1]], [4], hau), []); // có con chắn giữa
  // May mắn: vừa ra quân (hoặc mới đi vài ô) mà đá hậu được thì lùi về cửa chuồng mình. Ô 28 của ghế 1 là ô 56 của ghế 0
  assert.deepEqual(kinds([[0, -1], [28, -1]], [1], hau), [[0, 'hau', 1, 56, 1]]);
  assert.deepEqual(kinds([[0, -1], [25, -1]], [4], hau), [[0, 'hau', 4, 53, 1]]);
  assert.deepEqual(kinds([[1, -1], [28, -1]], [1], hau), [[0, 'hau', 1, 56, 1]]);
  assert.deepEqual(kinds([[3, -1], [26, -1]], [5], hau), [[0, 'hau', 5, 54, 1]]);
  assert.deepEqual(kinds([[0, 56], [25, -1]], [4], hau), []); // ngựa mình chắn ở cửa chuồng
  assert.deepEqual(kinds([[1, -1], [0, -1]], [1], hau), []); // ô xuất quân của người khác thì an toàn
  const lucky = CN.fromHorses([none, [28, 40]], 0, { opts: hau });
  cnRoll(lucky, 6, 1);
  while (lucky.phase === 'move' && lucky.turn === 0) CN.caNgua.apply(lucky, 0, CN.caNgua.bot(CN.caNgua.view(lucky, 0), () => 0));
  assert.deepEqual(lucky.horses, [[56, -1], [-1, 40]]);
  const s = CN.fromHorses([[33, -1], [1, 40]], 0, { opts: { ...one, ...hau } });
  cnRoll(s, 4);
  assert.equal(s.phase, 'move');
  CN.caNgua.apply(s, 0, { type: 'move', horse: 0, kind: 'hau', d: 4 });
  assert.deepEqual([s.horses, s.turn, s.events.at(-1).type], [[[29, -1], [-1, 40]], 1, 'kick']);
});

test('Cá ngựa: máy tính trước cả hai xúc xắc để nhọt bay và đá hậu', () => {
  const opts = { nhotbay: true, dahau: true }, play = (s, ...dice) => { cnRoll(s, ...dice); while (s.phase === 'move' && s.turn === 0) CN.caNgua.apply(s, 0, CN.caNgua.bot(CN.caNgua.view(s, 0), () => 0)); return s.horses; };
  assert.deepEqual(play(CN.fromHorses([[14, -1], none], 0, { opts }), 1, 3)[0], [31, -1]); // bay rồi đi 3
  assert.deepEqual(play(CN.fromHorses([[10, -1], none], 0, { opts }), 1, 4)[0], [28, -1]); // đi 4 tới cửa chuồng rồi bay
  assert.deepEqual(play(CN.fromHorses([none, none], 0, { opts }), 6, 1)[0], [14, -1]); // vừa ra quân đã bay
  // Đi 2 cho vừa tầm rồi đá hậu bằng 5, lùi về ô 29 (ô 1 của ghế 1)
  assert.deepEqual(play(CN.fromHorses([[32, -1], [1, 40]], 0, { opts }), 2, 5), [[29, -1], [-1, 40]]);
  // Không bật luật thì đi một mạch như thường
  const s = CN.fromHorses([[10, -1], none]);
  cnRoll(s, 1, 4);
  assert.deepEqual([s.horses[0], s.turn], [[15, -1], 1]);
});

test('Cá ngựa: thắng khi kín bậc trên, xếp hạng, không lộ rng', () => {
  const w = CN.fromHorses([[62, 58], [40, 3], [10, -1]], 0, { opts: one });
  cnRoll(w, 5);
  assert.ok(w.over);
  assert.deepEqual([w.result.order, w.result.deltas, w.result.home], [[0, 1, 2], [10, 0, 0], [2, 0, 0]]);
  assert.ok(!JSON.stringify(CN.caNgua.view(w, 0)).includes('rng'));
  // Đá +1, bị đá −1, tính ngay trong ván; ít điểm hơn thì về đích trước vẫn đứng dưới
  const s = CN.fromHorses([[26, 62], [1, 20]], 0, { opts: one });
  cnRoll(s, 3);
  assert.deepEqual(CN.caNgua.view(s, 0).side, [6, -1]);
  const z = CN.fromHorses([[62, 58], [61, -1]], 0, { opts: one });
  z.kicks = [0, 7]; z.kicked = [7, 0];
  cnRoll(z, 5);
  assert.deepEqual([z.result.order, z.result.deltas, z.result.first], [[1, 0], [3, 12], 0]);
});

test('Nhật ký: mọi trò ghi đủ từng nước, không lộ bài kín, xem lại được ván trước', () => {
  for (const g of GAMES) for (const opts of variants(g).slice(0, 8)) {
    const rng = seeded(11), n = g.defaultPlayers, players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'N' + i }));
    const t = new Table({ gameId: g.id, options: opts, players, rng }), cardsOf = l => l.flatMap(e => e.cards ?? []).flat();
    for (let r = 1; r <= 2; r++) {
      t.start();
      const s = t.state, seen = new Set();
      // Những lá người ngoài nhìn thấy được trên bàn
      const look = () => {
        const v = g.view(s, -1), all = [v.trick?.cards, v.pile?.map(x => x.cards), v.discards, v.melds?.map(m => m.cards), v.eaten, v.last?.card, v.table?.map(x => [x.a, x.d]), v.discard, v.trump, v.shown, v.second, v.chi, v.hands];
        for (const c of all.flat(4)) if (Number.isInteger(c)) seen.add(c);
      };
      let guard = 0;
      while (!s.over) {
        assert.ok(guard++ < 5000);
        const seat = g.actors(s)[0], a = g.bot(g.view(s, seat), rng), had = s.log.length;
        look();
        t.act('p' + seat, a);
        look();
        assert.ok(s.log.length > had, `${g.id}: ${JSON.stringify(a)} không được ghi`);
        const mine = s.log.slice(had).filter(e => e.seat === seat && !e.end);
        if (a.type !== 'noswap') assert.ok(mine.length, g.id + JSON.stringify(a));
        const played = a.type === 'submit' ? [] : [a.cards ?? (a.card != null ? [a.card] : [])].flat();
        for (const c of played) seen.add(c); // đánh ra là cả bàn thấy, dù vòng kết thúc ngay và bài được dọn
        for (const c of played) assert.ok(cardsOf(mine).includes(c), `${g.id}: thiếu lá ${label(c)}`);
        const gift = s.log.filter(e => e.text.startsWith('Cúng')).flatMap(e => e.cards), swap = s.log.filter(e => e.text.startsWith('Đổi #')).flatMap(e => e.cards).flat();
        if (!s.over) for (const c of cardsOf(s.log)) assert.ok(seen.has(c) || gift.includes(c) || swap.includes(c), `${g.id}: lộ lá ${label(c)}`);
      }
      for (const e of s.log) {
        assert.ok(!/undefined|null|NaN/.test(e.text), e.text);
        if (e.text.includes('@')) assert.ok(e.to >= 0 && e.to < n, g.id + ' ' + e.text);
        const marks = e.text.split('#').length - 1;
        assert.equal(marks, e.cards ? (Array.isArray(e.cards[0]) ? e.cards.length : 1) : 0, g.id + ' ' + e.text);
      }
      assert.deepEqual(s.log.filter(e => e.delta != null).map(e => e.delta), s.result.order.map(i => s.result.deltas[i]));
      assert.ok(!('log' in g.view(s, 0)));
    }
    const now = t.logOf(2, 0), part = t.logOf(2, 3), old = t.logOf(1, 0);
    assert.deepEqual([now.first, now.last, now.round, old.round], [1, 2, 2, 1]);
    assert.deepEqual(part.items, now.items.slice(3));
    assert.deepEqual([t.logOf('x', {}).round, t.logOf(2, -5).from, t.logOf(2, 1e9).from], [2, 0, 0]);
    t.stop();
  }
});

test('Cá ngựa: nói rõ ngựa nào chắn đường nhọt bay', () => {
  const opts = { nhotbay: true }, block = (horses, ...dice) => { const s = CN.fromHorses(horses, 0, { opts }); s.left = dice; return CN.flyBlock(s); };
  assert.equal(block([[0, -1], none], 1, 6), null);
  assert.equal(block([[0, -1], [33, -1]], 1, 6), 1); // ô 33 của ghế 1 là ô 5 của ghế 0
  assert.equal(block([[0, -1], [42, -1]], 1, 6), null); // đối thủ ngay cửa chuồng: bay tới đá
  assert.equal(block([[0, -1], [41, -1]], 1), 1); // ngay trước cửa chuồng thì vẫn chắn
  assert.equal(block([[14, 20], none], 1), null); // con ở 20 vẫn bay được
  assert.equal(block([[14, 27], none], 1), 0); // ngựa của mình chắn, con ở 27 chỉ còn 1 ô
  // Đổ 5 và 1 khi ngựa đang giữa đường: bay trước (còn một nước 5 thì tự đi) hay đi 5 trước đều được
  for (const order of [['bay', 'go'], ['go', 'bay']]) {
    const f = CN.fromHorses([[17, -1], none], 0, { opts });
    cnRoll(f, 5, 1);
    for (const kind of order) if (f.turn === 0) CN.caNgua.apply(f, 0, { type: 'move', horse: 0, kind, d: kind === 'bay' ? 1 : 5 });
    assert.equal(f.horses[0][0], order[0] === 'bay' ? 33 : 28);
  }
  assert.equal(block([[0, 14], none], 1), null); // con đứng ở 14 vẫn bay được
  assert.equal(block([[0, -1], [33, -1]], 2, 6), null);
  const k = CN.fromHorses([[0, -1], [42, 3]], 0, { opts });
  cnRoll(k, 1, 6);
  CN.caNgua.apply(k, 0, { type: 'move', horse: 0, kind: 'bay', d: 1 });
  assert.deepEqual([k.horses, k.kicks, k.log.at(-1).text], [[[14, -1], [-1, 3]], [1, 0], 'Ngựa 1 nhọt bay, đá @']);
  // Đổ 1 và 6 mà đường trống: bay rồi vẫn còn 6 để đi tiếp hoặc ra quân
  const s = CN.fromHorses([[0, -1], none], 0, { opts });
  cnRoll(s, 1, 6);
  CN.caNgua.apply(s, 0, { type: 'move', horse: 0, kind: 'bay', d: 1 });
  assert.deepEqual(s.moves.map(m => [m.horse, m.kind, m.d]), [[0, 'go', 6], [1, 'exit', 6]]);
});
