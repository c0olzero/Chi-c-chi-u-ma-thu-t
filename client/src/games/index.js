// Cách bày bàn và nút bấm cho từng trò. Mỗi mục:
//   select   'multi' | 'single' | 'swap' | 'flip' | 'none'  – cách chạm vào bài trên tay
//   sorts    [{ label, fn(hand, v) }]                      – các kiểu xếp bài
//   items(t) → danh sách lá cho sân khấu;  status(t) → dòng trạng thái;  actions(t) → nút bấm;  seat(t, i) → chú thích ghế
//   drop(t, lá[]) → thao tác khi kéo bài ra giữa bàn, hoặc câu báo lỗi;  take(t, lá) → kéo lá trên bàn về tay
//   muck(t) → { cards, trump, at } chồng bài bỏ mở ra xem được, at là chỗ đặt trên bàn
//   table(t, tên vùng) → thao tác khi bấm vào vùng có `tap` trên bàn, hoặc câu báo lỗi
//   tag(t, lá) → nhãn gắn trên lá;  focus(t) → lá đang được soi (rê chuột), đổi thì vẽ lại
import { label, rank, suit, SUIT_NAMES, SUIT_CHARS } from '@shared/cards.js';
import * as TL from '@shared/games/tienlen.js';
import * as TA from '@shared/games/tala.js';
import * as TN from '@shared/games/tan.js';
import * as BC from '@shared/games/bacay.js';
import * as XX from '@shared/games/xapxam.js';
import { at, angle, row, otherHand, myHand, deckStack, others, turnText, jitter } from './layout.js';

const COMBO = { don: 'Lá lẻ', doi: 'Đôi', ba: 'Sám cô', sanh: 'Sảnh', tuquy: 'Tứ quý', doithong: 'đôi thông' };

// ───────── Tiến lên ─────────
const tienLen = {
  select: 'multi',
  sorts: [
    { label: 'Theo số', fn: h => TL.sortHand(h) },
    { label: 'Theo chất', fn: h => [...h].sort((a, b) => suit(a) - suit(b) || TL.strength(a) - TL.strength(b)) },
  ],
  items(t) {
    const { v } = t, out = others(t).flatMap(i => otherHand(t, i));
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
    return { title: 'CÂY CHỐT HẠ', text: v.n > 2 && v.eaten[next].length === 2 ? `${name} đã ăn 2 lá của bạn. Ăn thêm lá này là bạn mất 4 điểm, họ ù thì đền cả làng!` : `Đánh cẩn thận, để ${name} ăn lá này là mất 4 điểm!` };
  },
  /** Màn kết quả lớn cuối ván. */
  finale(t) {
    const { result: r, seat } = t.v, top = r.order[0], place = seat < 0 ? '' : r.tags[seat].split(' · ')[0], name = t.view.players[top].name;
    const cap = s => s[0].toUpperCase() + s.slice(1);
    if (place === 'Ù') return { title: 'Ù!', text: r.title === 'ù' ? '' : cap(r.title), mood: 'good', confetti: true };
    if (r.tags[top] === 'Ù') return { title: `${name} ù!`, text: place === 'Đền' ? `Bạn ${r.notes.find(x => x.seat === seat).text}` : r.title === 'ù' ? '' : cap(r.title), mood: seat < 0 ? 'even' : 'bad' };
    if (seat < 0) return { title: `${name} nhất`, text: '', mood: 'even' };
    return { title: place, text: place === 'Móm' ? 'Không có phỏm nào' : '', mood: place === 'Nhất' ? 'good' : place === 'Bét' || place === 'Móm' ? 'bad' : 'even' };
  },
  take: (t, c) => (t.v.turn !== t.v.seat || t.v.phase !== 'draw' || t.v.last?.card !== c ? null : t.v.canEat ? { type: 'eat' } : 'Không ăn được lá này'),
  /** Bấm vào nọc để bốc, bấm vào lá vừa đánh để ăn. */
  table: (t, name) => (name === 'deck' ? (t.v.turn === t.v.seat && t.v.phase === 'draw' ? { type: 'draw' } : null) : taLa.take(t, t.v.last?.card)),
  select: 'single',
  sorts: [
    {
      label: 'Theo phỏm', fn(h, v) {
        const a = TA.arrange(h, v.eaten[v.seat]?.filter(c => h.includes(c)) || []) || TA.arrange(h);
        // Rác: để các cạ đứng cạnh nhau
        const left = TA.sortHand(a.dead), out = [];
        while (left.length) {
          const c = left.shift();
          out.push(c);
          const k = left.findIndex(x => rank(x) === rank(c) || (suit(x) === suit(c) && Math.abs(rank(x) - rank(c)) <= 2));
          if (k > 0) left.unshift(...left.splice(k, 1));
        }
        return [...a.melds.flat(), ...out];
      },
    },
    { label: 'Theo số', fn: h => TA.sortHand(h) },
    { label: 'Theo chất', fn: h => [...h].sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b)) },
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
      { label: 'Ăn', key: 'E', primary: v.canEat, disabled: !v.canEat, run: () => t.act({ type: 'eat' }) },
      { label: 'Bốc', key: 'B', primary: !v.canEat, run: () => t.act({ type: 'draw' }) },
    ];
    if (v.phase === 'ha') return u ? [u] : [turnBtn(t), { label: 'Hạ phỏm', key: 'Enter', primary: true, run: () => t.act(layAct(t)) }];
    const laid = v.laid.includes(v.seat);
    return [
      turnBtn(t),
      laid && layNow(t) && { label: 'Hạ thêm phỏm', run: () => t.act(layAct(t)) },
      laid && sendable(t).length > 0 && { label: 'Gửi bài', key: 'G', run: () => t.act({ type: 'gui', card: sendable(t).includes(c) ? c : sendable(t)[0] }) },
      { label: 'Gợi ý', icon: 'bulb', run: () => t.hint() },
      { label: 'Đánh', key: 'Enter', primary: !u, disabled: c == null || !!TA.discardError(v.hand, v.eaten[v.seat], c), run: () => t.act({ type: 'discard', card: c }) },
      u,
    ];
  },
  seat(t, i) { return t.v.mom.includes(i) ? 'Móm' : t.v.laid.includes(i) ? 'Đã hạ' : t.v.eaten[i].length ? `Ăn ${t.v.eaten[i].length}` : ''; },
  hintCards: a => (a.card != null ? [a.card] : null),
  hintText: { u: 'Bạn ù được rồi!', ha: 'Nên hạ phỏm' },
};
const sendable = ({ v }) => (v.laid.includes(v.seat) && !v.mom.includes(v.seat) ? v.hand.filter(c => TA.sendTargets(v.melds, c).length) : []);

// ───────── Tấn ─────────
const MUCK = { x: 5, z: -0.7 };
const tan = {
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
    out.push(...deckStack(Math.min(v.discard.length, 24), MUCK.x, MUCK.z, 'muck', 0.28).map(c => ({ ...c, tap: 'muck' })));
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
const baCay = {
  select: 'flip',
  dropVerb: () => 'mở bài',
  drop: t => (t.v.phase === 'bet' ? 'Chờ mọi người đặt điểm xong' : { type: 'open' }), // kéo ra giữa là mở bài
  sorts: [],
  items(t) {
    const { v } = t, out = [];
    for (let i = 0; i < v.n; i++) {
      const me = i === v.seat, shown = v.shown[i], pos = at(t, i, v.n > 4 ? 7.1 : 7, 4.1), zone = 'hand:' + i;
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
    if (v.phase === 'bet') return v.seat === v.banker || v.bets[v.seat] ? [] : [1, 2, 3, 4, 5].map(n => ({ label: `${n}`, round: true, run: () => t.act({ type: 'bet', amount: n }) }));
    return [
      !v.hand.every(c => t.peek.has(c)) && { label: 'Xem cả ba lá', run: () => { v.hand.forEach(c => t.peek.add(c)); t.refresh(); } },
      { label: 'Mở bài', key: 'Enter', primary: true, run: () => t.act({ type: 'open' }) },
    ];
  },
  seat(t, i) {
    const { v } = t;
    const bet = i === v.banker ? 'Cái' : v.cai && v.bets[i] ? `Đặt ${v.bets[i]}` : '';
    return v.shown[i] ? [BC.score(v.shown[i], v.kieu).text, bet].filter(Boolean).join(' · ') : bet;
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
    return XX.isFoul(XX.splitChi(t.order)) ? 'Binh lủng! Chi dưới phải mạnh hơn chi trên' : 'Chạm hai lá để đổi chỗ, hoặc kéo thả';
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
      { label: 'Tự xếp', icon: 'bulb', run: () => { t.setOrder(XX.autoArrange(v.hand).flat()); } },
      { label: foul ? 'Xong (binh lủng)' : 'Xong', key: 'Enter', primary: !foul, run: () => t.act({ type: 'submit', cards: t.order }) },
    ];
  },
  seat: (t, i) => (t.v.over ? '' : t.v.ready[i] ? 'Xếp xong' : 'Đang xếp'),
  overDelay: 5200,
};

export const PRESENTERS = { tlmn: tienLen, tlmb: tienLen, tala: taLa, tan, bacay: baCay, xapxam: xapXam };
