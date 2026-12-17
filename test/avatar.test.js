import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, DEFAULT_AVATAR, EMOTIONS, NUDGE, cleanAvatar, isEmotion, randomAvatar, replyTo } from '../shared/avatar.js';
import { react } from '../shared/reactions.js';
import { GAMES, getGame, cleanOptions } from '../shared/games/index.js';
import { Table } from '../shared/table.js';
import { fromHands } from '../shared/games/tienlen.js';
import { fromDeal as taLaDeal } from '../shared/games/tala.js';
import { fromDeal as tanDeal } from '../shared/games/tan.js';
import { parse, seeded, fullDeck } from '../shared/cards.js';

const moods = (id, s, type) => {
  const e = s.events.findLast(x => x.type === type), out = {};
  for (const r of react(id, e, getGame(id).view(s, 0))) (out[r.seat] ||= []).push(r.emo);
  return out;
};

test('nhân vật: ngẫu nhiên luôn hợp lệ, dữ liệu bậy được thay', () => {
  for (let i = 0; i < 500; i++) for (const name of ['', 'Cô Tám', 'Ông Chín', 'Cậu Út']) { const a = randomAvatar(seeded(i), name); assert.deepEqual(cleanAvatar(a), a); }
  for (const bad of [null, 1, 'x', [], { hair: {}, skin: -1, eyeColor: 1.5, topColor: '2' }]) assert.deepEqual(cleanAvatar(bad), DEFAULT_AVATAR);
  for (let i = 0; i < 200; i++) assert.equal(randomAvatar(seeded(i), 'Cô Tám').beard, 'khong');
  assert.deepEqual(Object.keys(DEFAULT_AVATAR).sort(), PARTS.flatMap(g => g.parts.map(p => p.id)).sort());
  for (const e of EMOTIONS) assert.ok(isEmotion(replyTo(e.id)));
});

test('Tiến lên: chặt heo bằng 3 đôi thông', () => {
  const s = fromHands('nam', ['2♥ 3♠ 4♠', '5♠ 5♥ 6♠ 6♥ 7♠ 7♥ 9♠', '10♠ J♠ K♠'].map(parse), { opts: { toiTrang: false }, lead: 0 });
  const g = getGame('tlmn');
  g.apply(s, 0, { type: 'play', cards: parse('2♥') });
  assert.deepEqual(moods('tlmn', s, 'play')[0], ['smirk']);
  g.apply(s, 1, { type: 'play', cards: parse('5♠ 5♥ 6♠ 6♥ 7♠ 7♥') });
  const m = moods('tlmn', s, 'chop');
  assert.deepEqual(m[1], ['laugh']);
  assert.deepEqual(m[0], ['shock', 'angry']);
  assert.equal(m[2].length, 1);
});

test('Tá lả: bị ăn bài thì sốc', () => {
  const hands = ['9♠ K♠ K♦ Q♣ J♦ 2♠ 3♣ 5♥ 6♦ A♥', '9♦ 9♥ 2♦ 4♠ 6♣ 7♠ J♠ Q♥ K♣'].map(parse), used = hands.flat();
  const s = taLaDeal(hands, fullDeck().filter(c => !used.includes(c)), 0, { uKhan: false }), g = getGame('tala');
  g.apply(s, 0, { type: 'discard', card: parse('9♠')[0] });
  g.apply(s, 1, { type: 'eat' });
  const m = moods('tala', s, 'eat');
  assert.deepEqual(m[0], ['shock']);
  assert.deepEqual(m[1], ['smirk']);
});

test('Tấn: ôm bài thì bị trêu', () => {
  const hands = ['7♣ 8♣ 9♣', '3♦ 4♦ 5♦', '3♥ 4♥ 5♥'].map(parse);
  const s = tanDeal(hands, parse('6♠ 10♠'), { prev: { winner: 0, loser: 1 } }), g = getGame('tan');
  g.apply(s, 0, { type: 'attack', card: parse('7♣')[0] });
  g.apply(s, 1, { type: 'take' });
  const m = moods('tan', s, 'take');
  assert.deepEqual(m[0], ['mock']);
  assert.deepEqual(m[1], ['angry']);
});

test('mọi trò: phản ứng luôn hợp lệ, hết ván nhất cười và bét không cười', () => {
  for (const game of GAMES) for (let seed = 1; seed <= (game.id === 'xapxam' ? 3 : 40); seed++) {
    const rng = seeded(seed), n = game.minPlayers + (seed % (game.maxPlayers - game.minPlayers + 1));
    const s = game.create(n, { rng, opts: cleanOptions(game, { cuoc: seed % 2 ? 'cai' : 'tat' }), round: seed });
    let seen = 0, steps = 0;
    const check = () => {
      const v = game.view(s, -1);
      for (const e of s.events.filter(x => x.n > seen)) {
        const list = react(game.id, e, v);
        for (const r of list) assert.ok(r.seat >= 0 && r.seat < n && isEmotion(r.emo) && r.delay >= 0 && r.dur > 0 && r.weight > 0, `${game.id}/${e.type}: ${JSON.stringify(r)}`);
        if (e.type !== 'win') continue;
        const last = seat => list.filter(r => r.seat === seat).sort((a, b) => a.delay - b.delay).at(-1)?.emo, d = s.result.deltas.map((x, i) => x - (s.result.side?.[i] ?? 0)); // không kể điểm ăn
        d.forEach((x, i) => { if (x > 0 && x === Math.max(...d)) assert.equal(last(i), 'laugh'); if (x < 0 && x === Math.min(...d)) assert.equal(last(i), 'angry'); });
      }
      seen = s.eventN;
    };
    check();
    while (!s.over && steps++ < 12000) { const seat = game.actors(s)[0]; game.apply(s, seat, game.bot(game.view(s, seat), rng)); check(); }
    assert.ok(s.over);
  }
});

test('bàn chơi: máy giữ ngoại hình qua các ván, cảm xúc bị giới hạn nhịp', () => {
  const got = [], t = new Table({ gameId: 'tlmn', options: {}, players: [{ id: 'me', name: 'Tôi' }, { id: 'bot0', name: 'Ông Chín', bot: true }], onEmote: (id, emo) => got.push([id, emo]) });
  t.start();
  const look = t.viewFor('me').players[1].avatar;
  t.start([{ id: 'me', name: 'Tôi' }, { id: 'bot0', name: 'Ông Chín', bot: true }]);
  assert.deepEqual(t.viewFor('me').players[1].avatar, look);
  t.emote('me', 'laugh'); t.emote('me', 'angry'); t.emote('la', 'laugh'); t.emote('me', 'constructor');
  assert.deepEqual(got, [['me', 'laugh']]);
  t.emoted.clear(); t.emote('me', 'nudge', 0); // chỉ Tá lả mới giục được
  assert.equal(got.length, 1);
  t.stop();
});

test('Tá lả: giục người nghĩ lâu', async () => {
  const got = [], seats = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'bot0', name: 'Cô Tám', bot: true }];
  const t = new Table({ gameId: 'tala', options: { uKhan: false }, players: seats, nudgeAfter: 30, onEmote: (id, emo, say) => { if (emo === 'nudge') got.push([id, say]); } });
  t.start();
  t.state.turn = 0;
  t.emote('a', 'nudge', 1); // đang tới lượt mình
  assert.deepEqual(got, []);
  t.emote('b', 'nudge', 2); t.emoted.clear(); t.emote('b', 'nudge', 1); // lần hai quá sớm
  assert.deepEqual(got, [['b', 2]]);
  t.nudged.clear(); t.emoted.clear(); t.emote('b', 'nudge', 99);
  assert.ok(got[1][1] >= 0 && got[1][1] < NUDGE.lines.length);
  got.length = 0;
  t.stop(); t.schedule();
  await new Promise(r => setTimeout(r, 120));
  assert.equal(got.length, 1); // máy giục đúng một lần mỗi lượt
  assert.equal(got[0][0], 'bot0');
  t.stop(); got.length = 0; t.state.turn = 2; t.planNudge(2, 'x');
  await new Promise(r => setTimeout(r, 60));
  assert.equal(got.length, 0); // không giục máy
  t.stop();
});
