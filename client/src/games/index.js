// Cách bày bàn và nút bấm cho từng trò. Mỗi mục:
//   select   'multi' | 'single' | 'swap' | 'flip' | 'none'  – cách chạm vào bài trên tay
//   sorts    [{ label, fn(hand, v) | ways(hand, v) }]      – các kiểu xếp bài; ways trả về nhiều cách bày của cùng một kiểu
//   items(t) → danh sách lá cho sân khấu;  status(t) → dòng trạng thái;  actions(t) → nút bấm;  seat(t, i) → chú thích ghế
//   drop(t, lá[]) → thao tác khi kéo bài ra giữa bàn, hoặc câu báo lỗi;  take(t, lá) → kéo lá trên bàn về tay
//   muck(t) → { cards, trump, at, word, ranks } chồng bài bỏ, at là chỗ đặt trên bàn; chỉ chơi đơn mới mở ra xem được (t.canMuck)
//   table(t, tên vùng) → thao tác khi bấm vào vùng có `tap` trên bàn, hoặc câu báo lỗi
//   tag(t, lá) → nhãn gắn trên lá;  focus(t) → lá đang được soi (rê chuột), đổi thì vẽ lại
import { label, rank, suit, without, SUIT_NAMES, SUIT_CHARS } from '@shared/cards.js';
import * as TL from '@shared/games/tienlen.js';
import * as TA from '@shared/games/tala.js';
import * as TN from '@shared/games/tan.js';
import * as BC from '@shared/games/bacay.js';
import * as XX from '@shared/games/xapxam.js';
import * as XD from '@shared/games/xidach.js';
import * as CN from '@shared/games/cangua.js';
import { getBoard } from '../art/boards.js';
import { settings } from '../settings.js';
import { sound } from '../sound.js';
import { fmt } from '../dom.js';
import { at, angle, row, otherHand, myHand, deckStack, others, turnText, jitter } from './layout.js';

const COMBO = { don: 'Lá lẻ', doi: 'Đôi', ba: 'Sám cô', sanh: 'Sảnh', tuquy: 'Tứ quý', doithong: 'đôi thông' };

/** Chỗ đặt chồng bài bỏ úp trên bàn. */
const MUCK = { x: 5, z: -0.7 };
const muckStack = (t, count) => deckStack(Math.min(count, 24), MUCK.x, MUCK.z, 'muck', 0.28).map(c => (t.canMuck ? { ...c, tap: 'muck' } : c));

// ───────── Tiến lên ─────────
const placeTitle = tag => (tag === 'Ba' ? 'Hạng ba' : tag);
/** Màn kết quả của trò xếp hạng: chữ lớn là thứ hạng của mình. */
const rankFinale = t => {
  const { result: r, seat } = t.v, top = r.order[0], tag = r.tags[seat] ?? '', white = r.tags[top].endsWith('trắng'), name = t.view.players[top].name;
  const why = white ? r.title.split(': ')[1] ?? '' : '';
  if (white && seat !== top) return { title: `${name} ${r.tags[top].toLowerCase()}!`, text: why, mood: seat < 0 ? 'even' : 'bad' };
  if (seat < 0) return { title: `${name} nhất`, text: '', mood: 'even' };
  if (seat === top) return { title: white ? `${tag}!` : tag, text: why, mood: 'good', confetti: white };
  return { title: placeTitle(tag), text: `${name} về nhất`, mood: seat === r.order.at(-1) || tag === 'Cóng' || tag === 'Thua chót' ? 'bad' : 'even' };
};
/** Màn kết quả của trò so điểm: chữ lớn là thắng hay thua. */
const scoreFinale = t => {
  const { result: r, seat } = t.v, top = r.order[0], d = r.deltas[seat] ?? 0, text = `${top === seat ? 'Bạn' : t.view.players[top].name} ${r.title}`;
  return seat < 0 ? { title: 'Hết ván', text, mood: 'even' } : { title: d > 0 ? 'Thắng' : d < 0 ? 'Thua' : 'Hòa', text, mood: d > 0 ? 'good' : d < 0 ? 'bad' : 'even' };
};

const tienLen = {
  finale: rankFinale,
  select: 'multi',
  // Xem được cả những lá còn nằm giữa bàn, xếp từ 3 tới 2 như thứ tự trong trò
  muck: t => ({ cards: [...t.v.discard, ...t.v.pile.flatMap(p => p.cards)], at: MUCK, word: 'đánh', ranks: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1, 2] }),
  sorts: [
    { label: 'Theo số', fn: h => TL.sortHand(h) },
    { label: 'Theo chất', fn: h => [...h].sort((a, b) => suit(a) - suit(b) || TL.strength(a) - TL.strength(b)) },
  ],
  items(t) {
    const { v } = t, out = others(t).flatMap(i => otherHand(t, i));
    out.push(...muckStack(t, v.discard.length));
    const pile = v.pile.slice(-4), off = v.pile.length - pile.length;
    pile.forEach((p, k) => {
      const id = off + k, last = k === pile.length - 1;
      out.push(...row(p.cards, {
        x: last ? 0 : jitter(id, 1.1), z: -0.75 + (last ? 0 : -0.55 + jitter(id + 9, 0.5)), y: k * 0.24, s: 1.5, gap: p.cards.length > 8 ? 0.42 : 0.6, yaw: jitter(id + 3, last ? 0.03 : 0.14), zone: 'pile', from: 'hand:' + p.seat, dim: !last,
      }));
    });
    if (v.seat >= 0) out.push(...(v.over ? row(t.order, { x: 0, z: 3.6, s: 1.15, zone: 'me' }) : myHand(t)));
    return out;
  },
  drop: (t, cards) => TL.checkPlay(t.v, cards) || { type: 'play', cards },
  status(t) {
    const { v } = t;
    if (v.seat >= 0 && !v.counts[v.seat]) return 'Bạn đã hết bài';
    const mine = [...t.sel];
    if (mine.length && t.visible) {
      const k = TL.classify(mine, v.variant), why = TL.checkPlay(v, mine);
      if (!k) return 'Bộ này không hợp lệ';
      const name = k.type === 'doithong' ? `${k.len} đôi thông` : `${COMBO[k.type]}${k.type === 'sanh' ? ` ${k.len} lá` : ''}`;
      return why ? `${name}: ${why.toLowerCase()}` : name;
    }
    if (v.turn === v.seat) {
      if (!v.trick) return v.mustCard != null ? `Bạn đi trước, phải có ${label(v.mustCard)}` : 'Bạn được ra bài trước';
      return 'Đến lượt bạn';
    }
    return v.passed[v.seat] ? `Bạn đã bỏ lượt. ${turnText(t)}` : turnText(t);
  },
  actions(t) {
    const { v } = t, mine = [...t.sel], my = v.turn === v.seat;
    if (v.seat < 0 || !v.counts[v.seat]) return [];
    const ok = mine.length > 0 && TL.checkPlay(v, mine) === null;
    return [
      my && v.trick && { label: 'Bỏ lượt', key: 'X', run: () => t.act({ type: 'pass' }) },
      my && { label: 'Gợi ý', icon: 'bulb', run: () => t.hint() },
      (my || ok) && { label: my ? 'Đánh' : 'Chặt ngay', key: 'Enter', primary: true, disabled: !ok, run: () => t.act({ type: 'play', cards: mine }) },
    ];
  },
  seat(t, i) {
    const { v } = t, f = v.finished.indexOf(i);
    if (f >= 0) return ['Nhất', 'Nhì', 'Ba', 'Bét'][f];
    if (v.cong.includes(i)) return 'Cóng';
    if (v.dq.includes(i)) return 'Thua chót';
    return v.passed[i] ? 'Bỏ lượt' : '';
  },
  hintCards: a => (a.type === 'play' ? a.cards : null),
};

// ───────── Tá lả ─────────
const ownEaten = (v, i) => v.eaten[i].filter(c => !v.melds.some(m => m.cards.includes(c)));
const myEaten = v => (v.seat < 0 ? [] : v.eaten[v.seat].filter(c => v.hand.includes(c)));
/** Phỏm ghép được với cây ăn đang rê chuột hoặc đang chọn. Không hiện khi đang che bài. */
const focusMelds = t => { const c = taLa.focus(t); return c == null ? [] : TA.meldsWith(t.v.hand, myEaten(t.v), c); };
/** Các cách hạ phỏm lúc này; cách đang xem là cách sẽ hạ. */
const layWays = t => {
  const { v } = t;
  if (v.over || v.seat < 0 || v.turn !== v.seat || v.canU || !(v.phase === 'ha' || (v.phase === 'discard' && v.laid.includes(v.seat)))) return [];
  return TA.layouts(v.hand, myEaten(v), v.melds);
};
const layNow = (t, ways = layWays(t)) => ways.find(w => w.key === t.layKey) ?? ways[0];
const layAct = t => ({ type: 'ha', key: layNow(t)?.key });
/** Nút xoay phỏm, chỉ có khi hạ được nhiều cách. */
const turnBtn = t => {
  const ways = layWays(t);
  return ways.length > 1 && {
    label: 'Xoay phỏm', icon: 'turn', key: 'X', run: () => {
      const next = ways[(ways.indexOf(layNow(t, ways)) + 1) % ways.length];
      t.layKey = next.key;
      t.setOrder([...next.melds.flat(), ...TA.sortHand(next.dead)]);
    },
  };
};
const sameRank = m => rank(m[0]) === rank(m[1]);
const eatenIn = (h, v) => v.eaten[v.seat]?.filter(c => h.includes(c)) || [];
/** Mọi cách xếp phỏm của tay bài, ít rác nhất đứng đầu. */
const meldWays = (h, v) => {
  const eaten = eatenIn(h, v), ways = TA.layouts(h, eaten);
  const all = ways.length ? ways : TA.layouts(h);
  return all.length ? all.sort((a, b) => a.rac - b.rac) : [{ melds: [], dead: h }];
};
/** Rác: để các cạ đứng cạnh nhau. */
const caOrder = dead => {
  const left = TA.sortHand(dead), out = [];
  while (left.length) {
    const c = left.shift();
    out.push(c);
    const k = left.findIndex(x => rank(x) === rank(c) || (suit(x) === suit(c) && Math.abs(rank(x) - rank(c)) <= 2));
    if (k > 0) left.unshift(...left.splice(k, 1));
  }
  return out;
};
/** Xếp theo số hoặc chất nhưng phỏm của cây ăn luôn đứng liền nhau ở bên trái. */
const keepEaten = order => (h, v) => TA.eatenWays(h, eatenIn(h, v)).map(ms => [...ms.flat(), ...order(without(h, ms.flat()))]);
const taLa = {
  tag: (t, c) => (myEaten(t.v).includes(c) ? 'Cây ăn' : ''),
  focus: t => (t.visible && !t.v.over ? [t.hovered, ...t.sel].find(c => myEaten(t.v).includes(c)) : undefined),
  drop(t, [c]) {
    const { v } = t;
    if (v.turn !== v.seat) return 'Chưa đến lượt bạn';
    if (v.phase === 'draw') return 'Hãy ăn hoặc bốc trước khi đánh';
    if (v.phase === 'ha') return 'Hãy hạ phỏm trước khi đánh lá cuối';
    return TA.discardError(v.hand, v.eaten[v.seat], c) || { type: 'discard', card: c };
  },
  /** Nhắc khi sắp đánh cây chốt hạ. */
  warn(t) {
    const { v } = t, next = (v.seat + 1) % v.n;
    if (v.turn !== v.seat || v.phase !== 'discard' || v.canU || !TA.isChot(v.discards, v.seat)) return null;
    const name = t.name(next);
    return { title: 'CÂY CHỐT HẠ', text: `${v.n > 2 && v.eaten[next].length === 2 ? `${name} đã ăn 2 lá của bạn. ` : 'Đánh cẩn thận! '}Để ${name} ăn lá này là mất 4 điểm${v.n > 2 ? ', có người ù thì bạn đền cả làng' : ''}!` };
  },
  /** Màn kết quả lớn cuối ván. */
  tagText: (r, i) => r.tags[i].replace(' · ', ', còn '),
  finale(t) {
    const { result: r, seat } = t.v, top = r.order[0], place = seat < 0 ? '' : r.tags[seat].split(' · ')[0], name = t.view.players[top].name;
    const cap = s => s[0].toUpperCase() + s.slice(1);
    if (place === 'Ù') return { title: 'Ù!', text: r.title === 'ù' ? '' : cap(r.title), mood: 'good', confetti: true };
    if (r.tags[top] === 'Ù') return { title: `${name} ù!`, text: place === 'Đền' ? `Bạn ${r.notes.find(x => x.seat === seat).text}` : r.title === 'ù' ? '' : cap(r.title), mood: seat < 0 ? 'even' : 'bad', told: place === 'Đền' };
    if (seat < 0) return { title: `${name} nhất`, text: '', mood: 'even' };
    return { title: placeTitle(place), text: place === 'Móm' ? 'Không có phỏm nào' : '', mood: place === 'Nhất' ? 'good' : place === 'Bét' || place === 'Móm' ? 'bad' : 'even' };
  },
  take: (t, c) => (t.v.turn !== t.v.seat || t.v.phase !== 'draw' || t.v.last?.card !== c ? null : t.v.canEat ? { type: 'eat' } : 'Không ăn được lá này'),
  /** Bấm vào nọc để bốc, bấm vào lá vừa đánh để ăn. */
  table: (t, name) => (name === 'deck' ? (t.v.turn === t.v.seat && t.v.phase === 'draw' ? { type: 'draw' } : null) : taLa.take(t, t.v.last?.card)),
  select: 'single',
  sorts: [
    { label: 'Phỏm bên trái', ways: (h, v) => meldWays(h, v).map(w => Object.assign([...w.melds.flat(), ...caOrder(w.dead)], { key: w.key })) },
    { label: 'Phỏm bên phải', ways: (h, v) => meldWays(h, v).map(w => Object.assign([...caOrder(w.dead), ...w.melds.flat()], { key: w.key })) },
    { label: 'Theo số', ways: keepEaten(TA.sortHand) },
    { label: 'Theo chất', ways: keepEaten(h => [...h].sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b))) },
  ],
  items(t) {
    const { v } = t, out = deckStack(v.deckCount, -0.65, -0.75), eaten = myEaten(v), focus = focusMelds(t), melds = focus.length ? focus : (t.visible && layNow(t)?.melds) || [], lit = melds.flat();
    const mark = c => (eaten.includes(c) ? 'an' : lit.includes(c) ? (sameRank(melds.find(m => m.includes(c))) ? 'bo' : 'sanh') : null);
    const canGrab = v.seat >= 0 && v.turn === v.seat && v.phase === 'draw' && !v.over;
    if (canGrab) for (const c of out) c.tap = 'deck';
    for (let i = 0; i < v.n; i++) {
      const me = i === v.seat, a = angle(t, i), side = Math.abs(Math.sin(a)) > 0.8, below = Math.cos(a) > 0.5;
      const keep = ownEaten(v, i), melds = v.melds.filter(m => m.owner === i);
      if (!me) {
        const n = v.counts[i] - (v.over ? 0 : keep.length);
        out.push(...otherHand(t, i, { count: n, kx: 8.2, kz: 5.3, sideZ: melds.length ? 0.6 + melds.length * 0.75 : 0 }));
        if (!v.over) out.push(...row(keep, { ...at(t, i, side ? 6.5 : 6.2, 3.9), s: 0.95, gap: 0.5, zone: 'eaten' }));
      } else out.push(...(v.over ? row(t.order, { x: 0, z: 4.3, s: 1.1, zone: 'me' }) : myHand(t, c => (focus.length || v.phase === 'ha') && lit.length && !lit.includes(c), mark)));
      const widths = melds.map(m => (m.cards.length - 1) * 0.4 + 1.25), total = widths.reduce((s, w) => s + w, 0);
      let off = -total / 2;
      const p = side ? { x: Math.sin(a) * 5.9, z: -0.4 } : { x: Math.sin(a) * 6.3, z: below ? 2.75 : Math.cos(a) * 3.75 };
      melds.forEach((m, k) => {
        const pos = side ? { x: p.x, z: p.z + (k - (melds.length - 1) / 2) * 1.5 } : { x: p.x + off + widths[k] / 2, z: p.z };
        off += widths[k];
        out.push(...row(m.cards, { ...pos, s: 1, gap: 0.4, zone: 'meld', from: 'hand:' + i, y: 0.03 }));
      });
      const d = side ? { x: Math.sin(a) * 3.2, z: -0.7 } : { x: below ? 0 : Math.sin(a) * 3.9, z: below ? 1.15 : Math.cos(a) * 2.3 - (v.n === 3 ? 0.6 : 0) };
      out.push(...row(v.discards[i], { ...d, s: 1.2, gap: side ? 0.48 : 0.66, zone: 'discard', from: 'hand:' + i }).map(x => ({ ...x, dim: v.last && x.card !== v.last.card && !v.over, ...(canGrab && x.card === v.last?.card && { grab: true, tap: 'last' }) })));
    }
    return out;
  },
  status(t) {
    const { v } = t, found = focusMelds(t);
    if (found.length) return `Phỏm với ${label(taLa.focus(t))}: ${found.map(m => TA.sortHand(m).map(label).join(' ')).join(' hoặc ')}`;
    if (v.turn !== v.seat) return turnText(t);
    const again = v.n > 2 ? TA.extraTurn(v, v.seat) : null;
    if (v.phase === 'draw') return v.canEat && t.visible ? `Ăn được ${label(v.last.card)}, +${TA.eatPoints(v.discards, v.eaten[v.seat].length)} điểm!${again == null ? '' : ` Nhưng ${t.name(again)} được đi thêm, họ ù thì bạn đền làng`}` : v.last ? `Ăn ${label(v.last.card)} hay bốc?` : 'Bốc một lá';
    const ways = t.visible ? layWays(t) : [], way = layNow(t, ways);
    if (ways.length > 1) {
      const text = cs => cs.map(label).join(' ');
      return `Cách ${ways.indexOf(way) + 1}/${ways.length}: ${way.melds.map(m => text(TA.sortHand(m))).join(' và ')}. Rác ${way.rac} điểm${way.sends.length ? `, gửi được ${text(way.sends.map(x => x.card))}` : ''}`;
    }
    if (v.phase === 'ha') return 'Vòng cuối: hạ phỏm trước khi đánh';
    if (v.finalTurn && sendable(t).length && t.visible) return 'Bạn có thể gửi bài, rồi đánh lá cuối';
    const c = [...t.sel][0];
    return (c != null && t.visible && TA.discardError(v.hand, v.eaten[v.seat], c)) || (taLa.warn(t) ? '' : 'Chọn một lá để đánh');
  },
  actions(t) {
    const { v } = t, c = [...t.sel][0];
    if (v.turn !== v.seat) return [];
    const u = v.canU && { label: 'Ù!', primary: true, run: () => t.act({ type: 'u' }) };
    if (v.phase === 'draw') return [
      { label: 'Ăn', key: 'E', tone: 'gold', primary: v.canEat, disabled: !v.canEat, run: () => t.act({ type: 'eat' }) },
      { label: 'Bốc', key: 'B', primary: !v.canEat, run: () => t.act({ type: 'draw' }) },
    ];
    if (v.phase === 'ha') return u ? [u] : [turnBtn(t), { label: 'Hạ phỏm', key: 'Enter', primary: true, run: () => t.act(layAct(t)) }];
    const laid = v.laid.includes(v.seat);
    return [
      turnBtn(t),
      laid && layNow(t) && { label: 'Hạ thêm phỏm', run: () => t.act(layAct(t)) },
      laid && sendable(t).length > 0 && { label: 'Gửi bài', key: 'G', tone: 'gold', run: () => t.act({ type: 'gui', card: sendable(t).includes(c) ? c : sendable(t)[0] }) },
      { label: 'Gợi ý', icon: 'bulb', run: () => t.hint() },
      { label: 'Đánh', key: 'Enter', tone: 'red', primary: !u, disabled: c == null || !!TA.discardError(v.hand, v.eaten[v.seat], c), run: () => t.act({ type: 'discard', card: c }) },
      u,
    ];
  },
  seat(t, i) { return t.v.mom.includes(i) ? 'Móm' : t.v.laid.includes(i) ? 'Đã hạ' : t.v.eaten[i].length ? `Ăn ${t.v.eaten[i].length}` : ''; },
  hintCards: a => (a.card != null ? [a.card] : null),
  hintText: { u: 'Bạn ù được rồi!', ha: 'Nên hạ phỏm' },
};
const sendable = ({ v }) => (v.laid.includes(v.seat) && !v.mom.includes(v.seat) ? v.hand.filter(c => TA.sendTargets(v.melds, c).length) : []);

// ───────── Tấn ─────────
const tan = {
  finale: rankFinale,
  muck: t => ({ cards: t.v.discard, trump: t.v.trumpSuit, at: MUCK }),
  select: 'single',
  dropVerb: t => (t.v.turn === t.v.seat && t.v.phase === 'defend' ? 'đỡ' : 'tấn'),
  drop(t, [c]) {
    const { v } = t;
    if (v.turn !== v.seat) return 'Chưa đến lượt bạn';
    if (v.phase === 'swap') return 'Hãy chọn đổi chủ hay không trước';
    if (v.mustTake) return 'Lá này không đỡ được, phải ôm bài';
    if (!TN.playable(v).includes(c)) return v.phase === 'defend' ? `Không đỡ được lá ${label(v.table[v.table.length - 1].a)}` : 'Chỉ tấn thêm được số đã có trên bàn';
    return { type: v.phase === 'defend' ? 'defend' : 'attack', card: c };
  },
  sorts: [
    { label: 'Chủ riêng', fn: (h, v) => TN.sortHand(h, v.trumpSuit) },
    { label: 'Theo chất', fn: (h, v) => [...h].sort((a, b) => (suit(a) === v.trumpSuit) - (suit(b) === v.trumpSuit) || suit(a) - suit(b) || TN.pow(a) - TN.pow(b)) },
  ],
  items(t) {
    const { v } = t, out = others(t).flatMap(i => otherHand(t, i, { s: 1.02, gap: Math.min(0.42, 4.4 / Math.max(1, v.counts[i])) }));
    const dx = -4.7, dz = -0.7;
    if (v.deckCount) out.push({ card: v.trump, face: true, zone: 'trump', x: dx + 0.75, z: dz, y: 0, yaw: Math.PI / 2, s: 1.2 });
    out.push(...deckStack(Math.max(0, v.deckCount - 1), dx, dz).map(c => ({ ...c, y: c.y + 0.02 })));
    out.push(...muckStack(t, v.discard.length));
    const m = v.table.length, cols = m <= 4 ? m : Math.ceil(m / 2), rows = Math.ceil(m / Math.max(1, cols)), s = m <= 4 ? 1.35 : 1.12;
    v.table.forEach((p, k) => {
      const r = Math.floor(k / cols), inRow = r === rows - 1 ? m - r * cols : cols;
      const x = 0.35 + ((k % cols) - (inRow - 1) / 2) * 1.5 * s, z = -0.95 + (r - (rows - 1) / 2) * 2.2;
      const unit = { s, zone: 'table' };
      out.push({ ...unit, card: p.a, face: true, x, z: z - 0.1, y: 0.01, yaw: 0.04, from: 'hand:' + p.by });
      if (p.d != null) out.push({ ...unit, card: p.d, face: true, x: x + 0.3, z: z + 0.42, y: 0.05, yaw: -0.12, from: 'hand:' + v.defender });
    });
    if (v.seat >= 0) {
      const ok = new Set(TN.playable(v));
      out.push(...(v.over ? row(t.order, { x: 0, z: 3.6, s: 1.15, zone: 'me' }) : myHand(t, c => v.turn === v.seat && v.phase !== 'swap' && !ok.has(c))));
    }
    return out;
  },
  status(t) {
    const { v } = t, chu = `Chủ ${SUIT_NAMES[v.trumpSuit]} ${SUIT_CHARS[v.trumpSuit]}`;
    if (v.seat >= 0 && v.finished.includes(v.seat)) return 'Bạn đã hết bài';
    if (v.turn !== v.seat) return `${chu}. ${v.turn >= 0 ? `${t.name(v.turn)} đang ${v.phase === 'defend' ? 'đỡ' : 'tấn'}…` : ''}`;
    if (v.phase === 'swap') return `Đổi 2 chủ lấy ${label(v.trump)}? Đổi thì mất lượt đi trước`;
    if (v.phase === 'defend') return v.mustTake ? 'Lá này không đỡ được, phải ôm bài' : `${chu}. Đỡ lá ${label(v.table[v.table.length - 1].a)}`;
    return v.table.length ? `Tấn thêm ${t.name(v.defender)}?` : `${chu}. Bạn tấn ${t.name(v.defender)}`;
  },
  actions(t) {
    const { v } = t, c = [...t.sel][0], ok = c != null && TN.playable(v).includes(c);
    if (v.turn !== v.seat) return [];
    if (v.phase === 'swap') return [{ label: 'Không đổi', run: () => t.act({ type: 'noswap' }) }, { label: 'Đổi 2 chủ', primary: true, run: () => t.act({ type: 'swap' }) }];
    const hint = { label: 'Gợi ý', icon: 'bulb', run: () => t.hint() };
    if (v.phase === 'defend') return [
      { label: 'Ôm bài', key: 'X', primary: v.mustTake, run: () => t.act({ type: 'take' }) },
      !v.mustTake && hint,
      !v.mustTake && { label: 'Đỡ', key: 'Enter', primary: true, disabled: !ok, run: () => t.act({ type: 'defend', card: c }) },
    ];
    return [
      v.table.length > 0 && { label: 'Thôi', key: 'X', run: () => t.act({ type: 'pass' }) },
      hint,
      { label: v.table.length ? 'Tấn thêm' : 'Tấn', key: 'Enter', primary: true, disabled: !ok, run: () => t.act({ type: 'attack', card: c }) },
    ];
  },
  seat(t, i) {
    const { v } = t, f = v.finished.indexOf(i);
    if (f >= 0) return ['Nhất', 'Nhì', 'Ba'][f];
    return v.over ? '' : i === v.defender ? 'Đỡ' : i === v.attacker ? 'Tấn' : '';
  },
  hintCards: a => (a.card != null ? [a.card] : null),
  hintText: { take: 'Nên ôm bài', pass: 'Nên thôi, giữ bài' },
};

// ───────── Ba cây ─────────
const bcSpot = (t, i) => {
  const { x, z, a } = at(t, i, t.v.n > 4 ? 7.1 : 7, 4.1), k = t.pov && innerWidth < innerHeight ? 3.9 : 99; // màn dọc: kéo bài hai bên vào cho khỏi tràn mép
  return { x: Math.max(-k, Math.min(k, x)), z, a };
};
/** Phỉnh đặt cược (chỉ khi có cái): giữa bài của người đặt và giữa chiếu; của mình thì cạnh bài. */
const bcChip = (t, i) => {
  const tall = innerWidth < innerHeight;
  if (i === t.v.seat) return tall ? { x: 0, z: 0.2, dir: 1 } : t.v.shown[i] ? { x: -2.75, z: 2.6, dir: -1 } : { x: -4.2, z: 4.6, dir: -1 };
  const { x, z } = at(t, i, tall && t.pov ? 2.1 : 4.3, 2.05);
  return { x, z, dir: Math.abs(x) < 1 || x > 0 === Math.abs(z) > 1 ? 1 : -1 };
};
const bcBets = v => (v.cai ? v.bets.map((n, i) => ({ n, i })).filter(b => b.n) : []);
const baCay = {
  finale: scoreFinale,
  select: 'flip',
  chips: t => bcBets(t.v).map(({ n, i }) => { const { x, z } = bcChip(t, i); return { id: `${t.view.round}:${i}`, n, k: 1, x, z, from: i === t.v.seat ? { x, z: z + 5 } : { x: x * 2.2, z: z * 2.2 } }; }),
  counts: t => (innerWidth < innerHeight ? [] : bcBets(t.v).map(({ n, i }) => { const { x, z, dir } = bcChip(t, i); return { id: 'dat' + i, text: `Đặt ${n}`, tone: 'bet', dir, x: x + dir * 0.65, z }; })), // màn dọc: số ghi ở bảng tên
  dropVerb: () => 'mở bài',
  drop: t => (t.v.phase === 'bet' ? 'Chờ mọi người đặt điểm xong' : { type: 'open' }), // kéo ra giữa là mở bài
  sorts: [],
  items(t) {
    const { v } = t, out = [];
    for (let i = 0; i < v.n; i++) {
      const me = i === v.seat, shown = v.shown[i], pos = bcSpot(t, i), zone = 'hand:' + i;
      if (me && !shown) {
        if (v.phase === 'bet') continue;
        out.push(...t.order.map((card, k) => ({ card, face: t.visible && t.peek.has(card), zone: 'me', hand: { row: 0, i: k, n: 3 }, delay: t.fresh ? k * 160 : 0 })));
      } else if (shown) out.push(...row(me ? t.order : shown, { x: pos.x, z: me ? 2.5 : pos.z, s: me ? 1.6 : v.n > 5 ? 1.12 : 1.3, gap: 0.74, zone: me ? 'me' : zone, from: zone }));
      else out.push(...row([null, null, null], { ...pos, s: v.n > 5 ? 1.05 : 1.2, gap: 0.34, yaw: pos.a, zone, face: false }));
    }
    return out;
  },
  status(t) {
    const { v } = t;
    if (v.seat < 0) return '';
    if (v.phase === 'bet') return v.seat === v.banker ? 'Bạn cầm cái. Chờ mọi người đặt điểm…' : v.bets[v.seat] ? `Bạn đặt ${v.bets[v.seat]} điểm` : `${t.name(v.banker)} cầm cái. Bạn đặt mấy điểm?`;
    if (v.opened[v.seat]) return `${BC.score(v.hand, v.kieu).text}. Chờ mọi người mở bài…`;
    if (t.visible && v.hand.every(c => t.peek.has(c))) return `Bạn được ${BC.score(v.hand, v.kieu).text}`;
    return 'Chạm từng lá để nặn bài';
  },
  actions(t) {
    const { v } = t;
    if (v.seat < 0 || v.opened[v.seat]) return [];
    if (v.phase === 'bet') return v.seat === v.banker || v.bets[v.seat] ? [] : [1, 2, 3, 4, 5].map(n => ({ label: `${n}`, round: true, chip: n, run: () => t.act({ type: 'bet', amount: n }) }));
    return [
      !v.hand.every(c => t.peek.has(c)) && { label: 'Xem cả ba lá', run: () => { v.hand.forEach(c => t.peek.add(c)); t.refresh(); } },
      { label: 'Mở bài', key: 'Enter', primary: true, run: () => t.act({ type: 'open' }) },
    ];
  },
  seat(t, i) {
    const { v } = t;
    const bet = i === v.banker ? 'Cái' : v.cai && v.bets[i] && innerWidth < innerHeight ? `Đặt ${v.bets[i]}` : ''; // màn ngang: ghi cạnh phỉnh
    return v.shown[i] ? [BC.score(v.shown[i], v.kieu).text, bet].filter(Boolean).join(' · ') : bet;
  },
};

// ───────── Xì dách ─────────
const xdTall = () => innerWidth < innerHeight; // màn dọc: ít chỗ
/** Chỗ đặt bài trên chiếu của ghế i. */
const xdSpot = (t, i) => {
  const me = i === t.v.seat, { x, z } = at(t, i, t.v.n > 4 ? 6.6 : 6.2, 4.1), k = t.pov && xdTall() ? 3.9 : 99; // màn dọc: kéo bài hai bên vào cho khỏi tràn mép
  return { x: Math.max(-k, Math.min(k, x)), z: me ? 2.9 : z, s: me ? 1.45 : t.v.n > 5 ? 1.05 : 1.25 };
};
const xdFrom = v => (v.opts.hole ? 'cai' : 'deck'); // cây thứ hai của nhà cái lật từ cây úp, hoặc chia từ nọc
const xdGap = h => (h.length > 3 ? 0.5 : 0.66);
const xdRow = (split, k, s) => (split ? (k - 0.5) * 0.85 * s : 0);
/** Chỗ để phỉnh: giữa người đặt và bài của họ; của mình thì cạnh bài trên tay (màn dọc: dưới nọc). */
const xdChip = (t, i) => {
  const { v } = t;
  const tall = xdTall(), { x, z, s } = xdSpot(t, i), top = Math.abs(x) < 1;
  if (i === v.seat) return tall ? { x: -0.7, z: 1.35, dir: 1 } : { x: -Math.min(6.4, 1.6 + 0.87 * Math.max(2, v.hand.length + !!v.second[i])), z: 4.6, dir: -1 };
  if (top && t.pov && v.n <= 5) return { x: -(((v.shown[i]?.length ?? 2) / 2) * 0.66 * s + 1.1), z, dir: -1 }; // cạnh bài, kẻo khuất sau đầu gối
  if (!t.pov && (top || tall)) return { x: top ? -1.4 : x, z: z + 1.75 * s + (v.second[i] ? 0.5 : 0), dir: top || x > 1 ? -1 : 1 }; // nhìn từ trên: phía sau bài là bảng tên
  return { x, z: z - 1.62 * s + (v.second[i] && v.n <= 5 ? xdRow(true, 0, s) : 0), dir: (x > 1) === Math.abs(z) > 2 ? 1 : -1 };
};
/** Mỗi tay một chồng phỉnh; gấp đôi thì thêm một phỉnh. */
const xdStakes = (v, i) => (v.bets[i] ? (v.second[i] ? [0, 1] : [0]).map(k => (v.doubled[i][k] ? 2 : 1)) : []);
const xiDach = {
  select: 'none',
  faceUp: true, // ai cũng thấy bài của nhau nên không có chuyện che bài
  sorts: [],
  /** Bảng NHÀ CÁI: dựng giữa người cầm cái và bài của họ. */
  plaque(t) {
    const { v } = t, me = v.banker === v.seat, tall = xdTall();
    if (me) return tall ? t.pov ? { x: 0, z: 0.5, s: 0.62 } : { x: 0, z: 2.9, s: 0.9 } : v.n > 5 ? { x: 5.5, z: 5.3, s: 0.9 } : { x: 6.6, z: 4.1, s: 1 };
    const { x, z } = xdSpot(t, v.banker), s = v.n > 5 ? 0.85 : 1;
    if (!t.pov && (Math.abs(x) < 1 || tall)) return Math.abs(x) < 1 ? { x: tall ? -3.2 : -4, z: z + 0.4, s } : { x, z: z + 2, s }; // nhìn từ trên: phía sau bài là bảng tên
    if (!tall && v.n > 5 && z > 2) return { x: x * 1.02, z: z + 1.9, s }; // ghế sát mình: phía trên là bài người khác
    if (tall && z > 2) return { x: x + 0.4, z: 0.6, s: 0.75 }; // đừng chui dưới dòng trạng thái
    return { x, z: z - (v.n > 5 ? 2.05 : 2.35) * s, s };
  },
  /** Phỉnh trước mặt từng nhà con. */
  chips(t) {
    return t.v.bets.flatMap((n, i) => {
      const { x, z, dir } = xdChip(t, i), from = i === t.v.seat ? { x, z: z + 5 } : { x: x * 1.5, z: z * 1.5 - 1 };
      return xdStakes(t.v, i).map((k, j) => ({ id: `${t.view.round}:${i}:${j}`, n, k, x: x + dir * j * 1.35, z, from }));
    });
  },
  items(t) {
    const { v } = t, out = deckStack(v.deckCount, 0, -0.75).map(c => ({ ...c, tap: 'deck' }));
    for (let i = 0; i < v.n; i++) {
      const me = i === v.seat, hands = v.shown[i] && [v.shown[i], v.second[i]].filter(Boolean), split = hands?.length > 1;
      if (!hands) continue;
      const idle = k => split && v.turn === i && v.at[i] !== k; // đang đánh tay kia
      if (me && !v.over && !v.settled[i]) {
        if (i === v.banker) {
          const up = t.order, n = up.length + v.hole;
          out.push(...up.map((card, j) => ({ card, face: true, zone: 'me', from: j ? xdFrom(v) : 'deck', hand: { row: 0, i: j, n } })));
          if (v.hole) out.push({ card: null, face: false, zone: 'cai', from: 'deck', hand: { row: 0, i: 1, n } });
          continue;
        }
        if (!split) { out.push(...myHand(t)); continue; }
        const n = v.hand.length + 1;
        hands.forEach((h, k) => h.forEach((card, j) => out.push({ card, face: true, zone: 'me', from: 'deck', hand: { row: 0, i: j + k * (hands[0].length + 1), n }, dim: idle(k) })));
        continue;
      }
      const { x, z, s } = xdSpot(t, i);
      hands.forEach((h, k) => out.push(...row(me && !split ? t.order : i === v.banker && v.hole ? [...h, null] : h, { x, z: z + xdRow(split, k, s), y: k * 0.1, s, gap: xdGap(h), zone: me ? 'me' : 'hand:' + i, from: 'deck', dim: idle(k) || (!v.over && v.settled[i]) }).map((c, j) => ({ ...c, ...(i === v.banker && j === 1 && (c.card == null ? { zone: 'cai' } : { from: xdFrom(v) })) }))));
    }
    return out;
  },
  /** Số điểm cỡ lớn cạnh từng tay bài. */
  counts(t) {
    const { v } = t, tall = t.pov && xdTall(), sign = this.plaque(t);
    const bets = v.bets.flatMap((n, i) => {
      const piles = xdStakes(v, i);
      if (!n || (xdTall() && v.n > 5)) return []; // màn dọc đông người: số trên mặt phỉnh là đủ
      const { x, z, dir } = xdChip(t, i);
      return [{ id: 'dat' + i, text: `Đặt ${piles.map(k => k * n).join(' + ')}`, tone: 'bet', dir, x: x + dir * (0.65 + (piles.length - 1) * 1.35), z }];
    });
    const turn = { id: 'cai', text: `Ván ${v.houseRound}/${v.houseRounds}`, tone: 'house', under: true, dir: 0, x: sign.x, z: sign.z + 0.55 * sign.s };
    return [turn, ...bets, ...v.shown.flatMap((first, i) => {
      if (!first) return [];
      const bx = XD.boxes(v, i), split = bx.length > 1, { x, z, s } = xdSpot(t, i), held = i === v.seat && !v.over && !v.settled[i];
      const dir = Math.abs(x) < 1 ? 1 : Math.sign(x) * (tall ? -1 : 1); // phía ngoài bài; màn dọc thì phía trong
      return bx.map(({ hand, score: sc }, k) => ({
        id: `${i}:${k}`, text: `${sc.points}`, small: split && !held, me: i === v.seat,
        tone: sc.kind === 'quac' ? 'bust' : sc.kind !== 'diem' || sc.points === 21 ? 'best' : '',
        ...(held ? { cards: hand } : { dir, x: x + dir * (((hand.length + (i === v.banker && v.hole) - 1) / 2) * xdGap(hand) + 0.5) * s, z: z + xdRow(split, k, s) }),
      }));
    })];
  },
  /** Bấm nọc để bốc. */
  table({ v }) {
    if (v.turn !== v.seat || v.phase !== 'play') return null;
    return v.can.draw ? { type: 'draw' } : 'Không được bốc thêm';
  },
  status(t) {
    const { v } = t, house = v.banker === v.seat, count = `ván ${v.houseRound}/${v.houseRounds}`;
    if (v.phase === 'bet') return house ? `Bạn cầm cái, ${count}. Chờ mọi người đặt điểm…` : v.bets[v.seat] ? `Bạn đặt ${v.bets[v.seat]} điểm. Chờ mọi người…` : `${t.name(v.banker)} cầm cái, ${count}. Bạn đặt mấy điểm?`;
    if (v.seat < 0) return turnText(t);
    if (house && !v.revealed) return `Bạn mới lật một cây. ${v.turn === v.seat ? '' : turnText(t)}`;
    const bx = XD.boxes(v, v.seat), low = b => b.score.text.toLowerCase();
    const mine = bx.length > 1 ? (v.turn === v.seat ? `Tay ${v.at[v.seat] + 1}: ${low(bx[v.at[v.seat]])}. ` : `Bạn có ${bx.map(low).join(' và ')}. `) : `Bạn có ${low(bx[0])}. `;
    if (v.turn !== v.seat) return mine + (v.turn === v.banker ? `Chờ nhà cái ${t.name(v.banker)}…` : turnText(t));
    const top = bx[v.at[v.seat]]?.score.kind;
    if (!house && top === 'xiban' && v.can.split) return 'Xì bàn! Ăn 2 lần hay tách bài?';
    if (!house && (top === 'xiban' || top === 'xidach')) return `${mine}Bấm Dằn để đi tiếp`;
    if (v.can.young) return `${mine}Chưa đủ ${XD.MIN}, phải bốc thêm`;
    return mine + (v.can.draw ? 'Bốc hay dằn?' : 'Hết bài để bốc');
  },
  actions(t) {
    const { v } = t;
    if (v.seat < 0) return [];
    if (v.phase === 'bet') return v.seat === v.banker || v.bets[v.seat] ? [] : XD.BETS.map(n => ({ label: `${n}`, round: true, chip: n, run: () => t.act({ type: 'bet', amount: n }) }));
    if (v.turn !== v.seat) return [];
    const { young, split, double } = v.can, safe = young || (v.can.draw && (v.at[v.seat] ? v.second : v.shown)[v.seat].reduce((sum, c) => sum + Math.min(rank(c), 10), 0) <= 11); // safe: bốc lá nào cũng không quắc
    const draw = { label: 'Bốc', key: 'B', primary: safe, disabled: !v.can.draw, run: () => t.act({ type: 'draw' }) };
    if (v.seat !== v.banker && split && XD.boxes(v, v.seat)[0].score.kind === 'xiban') return [{ label: 'Tách bài', key: 'T', run: () => t.act({ type: 'split' }) }, { label: 'Ăn 2 lần', key: 'Enter', primary: true, run: () => t.act({ type: 'stand' }) }];
    return [split && { label: 'Tách bài', key: 'T', run: () => t.act({ type: 'split' }) }, double && { label: 'Gấp đôi', key: 'G', run: () => t.act({ type: 'double' }) }, draw, { label: 'Dằn', key: 'Enter', primary: !safe, disabled: young, run: () => t.act({ type: 'stand' }) }].filter(Boolean);
  },
  seat(t, i) {
    const { v } = t, bx = v.shown[i] && XD.boxes(v, i), house = i === v.banker;
    return [house && 'Cái', // số điểm đặt và số ván cầm cái ghi ngay trên chiếu
      bx?.filter(b => b.score.kind !== 'diem').map(b => b.score.text.replace(/ \d+$/, '')).join(' và ')].filter(Boolean).join(' · ');
  },
  finale(t) {
    const { v } = t, { seat, banker } = v, P = t.view.players, d = seat < 0 ? 0 : v.result.deltas[seat], bx = seat < 0 ? [] : XD.boxes(v, seat);
    const name = i => (i === seat ? 'Bạn' : P[i].name), last = v.houseRound >= v.houseRounds;
    const text = last ? `Hết ${v.houseRounds} ván, ${name((banker + 1) % v.n)} lên cầm cái` : `${name(banker)} cầm cái, ván ${v.houseRound}/${v.houseRounds}`;
    if (seat < 0) return { title: 'Hết ván', text, mood: 'even' };
    const names = { xiban: 'Xì bàn!', xidach: 'Xì dách!', ngulinh: 'Ngũ linh!' }, big = d > 0 && names[bx.find(b => names[b.score.kind])?.score.kind];
    const title = big || (d > 0 ? 'Thắng' : d < 0 ? (bx.every(b => b.score.kind === 'quac') ? 'Quắc!' : 'Thua') : 'Hòa');
    return { title, text, mood: d > 0 ? 'good' : d < 0 ? 'bad' : 'even', confetti: !!big };
  },
};

// ───────── Binh xập xám ─────────
const ROWS = [5, 5, 3];
const block = (t, i, cards, { s, face, from, delays, zone }) => {
  const me = t.rel(i) === 0, { x, z } = at(t, i, t.v.over ? 6.4 : 7.3, t.v.over ? 3.9 : 4.4), out = [];
  let k = 0;
  ROWS.forEach((len, r) => {
    out.push(...row(cards.slice(k, k + len), { x, z: (me ? 2.7 : z) + (1 - r) * 1.02 * s, y: (2 - r) * 0.06, s, gap: 0.68, zone, from, face, delay: delays?.[r] }));
    k += len;
  });
  return out;
};
const xapXam = {
  finale(t) {
    const { result: r, seat } = t.v, me = r.info[seat], fin = scoreFinale(t);
    if (me?.white) return { title: 'Tới trắng!', text: me.white.name, mood: 'good', confetti: true };
    if (me && r.notes.some(x => x.seat === seat && x.text.includes('sập làng'))) return { ...fin, title: 'Sập làng!', text: 'Bắt sập cả làng, nhân đôi điểm', confetti: true, told: true };
    return me?.foul ? { ...fin, title: 'Binh lủng', mood: 'bad' } : fin;
  },
  /** Tên từng chi kèm điểm ăn thua của chi đó. */
  tagText: (r, i) => (r.info[i].white || r.info[i].foul ? r.tags[i] : r.info[i].names.map((x, k) => `${x} ${fmt(r.chiDeltas[k][i])}`).join(', ')),
  select: 'swap',
  sorts: [],
  initial: v => (v.mine ? v.mine.flat() : [...v.hand]),
  items(t) {
    const { v } = t, out = [];
    const delays = t.justOver ? [500, 2100, 3700] : [0, 0, 0];
    for (let i = 0; i < v.n; i++) {
      const zone = 'hand:' + i;
      if (v.over) out.push(...block(t, i, v.chi[i].flat(), { s: i === v.seat ? 1.16 : 1.02, face: true, zone, from: zone, delays }));
      else if (i !== v.seat) out.push(...block(t, i, Array(13).fill(null), { s: 0.78, zone }));
      else if (v.mine) out.push(...block(t, i, v.mine.flat(), { s: 1.16, zone: 'me', face: t.visible }));
      else {
        let k = 0;
        ROWS.forEach((n, r) => { for (let j = 0; j < n; j++, k++) out.push({ card: t.order[k], face: t.visible, zone: 'me', hand: { row: r, i: j, n, rows: 3 }, sel: t.sel.has(t.order[k]), delay: t.fresh ? k * 45 : 0 }); });
      }
    }
    return out;
  },
  status(t) {
    const { v } = t;
    if (v.seat < 0) return '';
    if (v.ready[v.seat]) return 'Đã xếp xong. Chờ mọi người…';
    if (!t.visible) return 'Chạm hai lá để đổi chỗ';
    if (v.white) return `Bạn có ${v.white.name}: tới trắng, cứ bấm Xong!`;
    if (XX.isFoul(XX.splitChi(t.order))) return 'Binh lủng! Chi dưới phải mạnh hơn chi trên';
    const ways = binhWays(v.hand), k = ways.findIndex(w => w.join() === t.order.join());
    return k >= 0 && ways.length > 1 ? `Cách ${k + 1}/${ways.length}. Bấm Tự xếp để xem cách khác` : 'Chạm hai lá để đổi chỗ, hoặc kéo thả';
  },
  /** Tên từng chi, hiện cạnh hàng bài. */
  rows(t) {
    if (t.v.mine || t.v.over || t.v.seat < 0) return null;
    return XX.splitChi(t.order).map((c, i) => ({ name: XX.CHI_NAMES[i], text: t.visible ? XX.evaluate(c).name : '•••' }));
  },
  actions(t) {
    const { v } = t;
    if (v.seat < 0) return [];
    if (v.ready[v.seat]) return [{ label: 'Xếp lại', run: () => t.act({ type: 'edit' }) }];
    const foul = t.visible && !v.white && XX.isFoul(XX.splitChi(t.order));
    return [
      { label: 'Tự xếp', icon: 'bulb', run: () => { const ways = binhWays(v.hand); t.setOrder(ways[(ways.findIndex(w => w.join() === t.order.join()) + 1) % ways.length]); } },
      { label: foul ? 'Xong (binh lủng)' : 'Xong', key: 'Enter', primary: !foul, run: () => t.act({ type: 'submit', cards: t.order }) },
    ];
  },
  seat: (t, i) => (t.v.over ? '' : t.v.ready[i] ? 'Xếp xong' : 'Đang xếp'),
  overDelay: 5200,
};

/** Các cách xếp không lủng của tay bài, tốt nhất trước; nhớ lại vì mỗi lần tính phải duyệt hết các cách chia. */
let binhMemo = { key: '', ways: [] };
function binhWays(hand) {
  const key = hand.join();
  if (binhMemo.key !== key) binhMemo = { key, ways: XX.arrangements(hand).map(a => a.flat()) };
  return binhMemo.ways;
}

// ───────── Cá ngựa ─────────
/** Chỗ để cốc trên chiếu: mình, bên phải, đối diện, bên trái. */
const CUP_AT = { wide: [[9.8, 0, 4.4], [9.8, 0, -0.6], [-9.3, 0, -6.8], [-9.8, 0, -0.6]], tall: [[6, 0, 9.9], [6, 0, -6.6], [0, 0, -9.6], [-6, 0, 9.9]] };
const cnBusy = t => !!t.stage.board?.busy;
const cnMine = t => !t.v.over && t.v.turn === t.v.seat && !cnBusy(t);
const cnRoll = ds => (ds.length > 1 ? `${ds[0]} và ${ds[1]}` : `${ds[0]}`);
/** Chữ của một nước đi; short: khi đã chọn ngựa rồi. */
const cnText = (t, m, short) => {
  const who = short ? '' : `Ngựa ${m.horse + 1}: `, kick = m.kick ? `, đá ${t.name(m.kick.seat)}` : '';
  const what = m.kind === 'exit' ? 'ra quân' : m.kind === 'bay' ? `nhọt bay${kick}` : m.kind === 'hau' ? `đá hậu ${t.name(m.kick.seat)}, ${m.to === CN.GATE ? 'về thẳng cửa chuồng' : `lùi ${m.d} ô`}` : m.kind === 'climb' ? `lên bậc ${m.to - CN.GATE}` : m.to === CN.GATE ? `đi ${m.d} ô, tới cửa chuồng` : `đi ${m.d} ô${kick}`;
  return who + (short ? what[0].toUpperCase() + what.slice(1) : what);
};
const cnHorses = v => [...new Set(v.moves.map(m => m.horse))];
/** Con ngựa đang được chọn: người chơi vừa bấm, hoặc con duy nhất đi được. */
function cnPick(t) {
  const { v } = t, hs = cnHorses(v);
  if (hs.length < 2) return hs[0] ?? null;
  return t.cnSel?.at === v.events.at(-1).n && hs.includes(t.cnSel.horse) ? t.cnSel.horse : null;
}
const cnMove = m => ({ type: 'move', horse: m.horse, kind: m.kind, d: m.d });
/** Bấm một con ngựa: chỉ có một nước thì đi luôn, không thì hiện các ô tới được. */
function cnChoose(t, horse) {
  const { v } = t, ms = v.moves.filter(m => m.horse === horse);
  if (ms.length === 1) return t.act(cnMove(ms[0]));
  t.cnSel = cnPick(t) === horse ? null : { at: v.events.at(-1).n, horse };
  sound('select');
  t.refresh();
}
const caNgua = {
  finale: rankFinale,
  tagText: (r, i) => [`${r.home[i]} ngựa lên chuồng`, r.kicks[i] && `đá ${r.kicks[i]}`, r.kicked[i] && `bị đá ${r.kicked[i]}`, i === r.first && 'về đích trước'].filter(Boolean).join(', '),
  /** Điểm trong ván; đang diễn thì giữ điểm cũ để khỏi lộ kết quả. */
  side(t) {
    if (!cnBusy(t) || t.cnSide?.round !== t.view.round) t.cnSide = { round: t.view.round, list: t.v.side };
    return t.cnSide.list;
  },
  overDelay: 2600,
  lookText: 'Xem bàn cờ',
  select: 'none',
  faceUp: true,
  sorts: [],
  items: () => [],
  color: (t, i) => getBoard(settings.board).colors[CN.ARMS[t.v.n][i]],
  board(t) {
    const tall = innerWidth < innerHeight, { v } = t, pick = !v.over && v.turn === v.seat;
    return {
      view: v, key: `${t.view.round}|${v.n}`, seat: v.seat, skin: settings.board, pick, sel: pick && v.phase === 'move' ? cnPick(t) : null,
      // Cốc nằm trước mặt người tới lượt; ngồi vào bàn thì nằm trong tay nhân vật (màn hình dọc không thấy hai người hai bên)
      rest: seat => {
        const side = seat < 0 || v.seat < 0 ? 0 : (CN.ARMS[v.n][seat] - CN.ARMS[v.n][v.seat] + 4) % 4;
        return (t.pov && !(tall && side % 2) && t.crowd.grasp(seat)) || CUP_AT[tall ? 'tall' : 'wide'][side];
      },
      ...(t.pov ? (tall ? { cell: 0.6, z: -0.9 } : { cell: 0.7, z: -0.75 }) : tall ? { cell: 1.1, z: 2.8 } : { cell: 0.72, z: 0.2 }),
      onSay: (seat, text, type = 'play') => t.bubble(seat, text, type), onIdle: () => t.refresh(),
    };
  },
  table(t, name) {
    const { v } = t, [what, k] = name.split(':');
    if (what === 'ngua') return void cnChoose(t, +k);
    return what === 'dich' ? cnMove(v.moves[k]) : { type: 'roll' };
  },
  /** Số trên đầu những con ngựa chọn được, hoặc trên các ô con đang chọn tới được. */
  counts(t) {
    const { v } = t;
    if (!cnMine(t) || v.phase !== 'move') return [];
    const b = t.stage.board, sel = cnPick(t), at = ({ x, y, z }) => ({ small: true, dir: 0, x, y, z });
    if (sel == null) return cnHorses(v).map(i => ({ id: 'n' + i, text: `${i + 1}`, tone: 'best', ...at(b.top(v.seat, i)) }));
    return v.moves.filter(m => m.horse === sel).map(m => ({ id: `d${m.kind}${m.d}`, text: m.kind === 'exit' ? 'Ra' : m.kind === 'bay' ? 'Bay' : m.kick ? `${m.d}` : `+${m.d}`, tone: m.kick ? 'kick' : 'best', ...at(b.topOf(m)) }));
  },
  status(t) {
    const { v } = t, d = t.stage.board?.landed, said = d ? `${d.seat === v.seat ? 'Bạn' : t.view.players[d.seat].name} đổ được ${cnRoll(d.values)}. ` : '';
    if (cnBusy(t)) return said || 'Đang đổ xúc xắc…';
    if (v.turn !== v.seat) return said + turnText(t);
    if (v.phase === 'move') {
      const wall = CN.flyBlock(v);
      return `${v.left.length < v.dice.length ? `Còn ${cnRoll(v.left)}. ` : said}${wall == null ? '' : `Chưa nhọt bay được, ngựa của ${t.name(wall)} chắn đường. `}${cnPick(t) == null ? 'Bấm con ngựa muốn đi' : 'Chọn nước đi'}`;
    }
    return d?.seat === v.seat ? `${said}Được đổ thêm lần nữa` : `${said}Đến lượt bạn, kéo cốc vào giữa bàn`;
  },
  actions(t) {
    const { v } = t;
    if (!cnMine(t)) return [];
    if (v.phase === 'roll') return [{ label: 'Đổ xúc xắc', key: 'Enter', primary: true, run: () => t.act({ type: 'roll' }) }];
    const sel = cnPick(t), hs = cnHorses(v);
    if (sel == null) return hs.map(i => { const ms = v.moves.filter(m => m.horse === i); return { label: ms.length === 1 ? cnText(t, ms[0]) : `Ngựa ${i + 1}`, key: `${i + 1}`, primary: ms.some(m => m.kick), run: () => cnChoose(t, i) }; });
    return [
      ...v.moves.filter(m => m.horse === sel).map((m, i) => ({ label: cnText(t, m, true), key: `${i + 1}`, primary: !!m.kick, run: () => t.act(cnMove(m)) })),
      hs.length > 1 && { label: 'Chọn con khác', key: 'Escape', run: () => cnChoose(t, sel) },
    ].filter(Boolean);
  },
  seat: ({ v }, i) => `Lên chuồng ${v.home[i]}/${v.horses[i].length}`,
};

export const PRESENTERS = { tlmn: tienLen, tlmb: tienLen, tala: taLa, tan, bacay: baCay, xidach: xiDach, xapxam: xapXam, cangua: caNgua };
