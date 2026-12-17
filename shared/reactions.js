// Cảm xúc tự động: mỗi sự kiện trên bàn khiến ai làm mặt gì.
// Chỉ dùng thông tin công khai (sự kiện và kết quả), nên máy của mọi người tính ra giống nhau và không lộ bài.
//
// react(gameId, e, v) → [{ seat, emo, delay, dur, weight }]
//   delay, dur: mili giây;  weight: việc lớn (3) không bị việc nhỏ (1) che mất

const r = (seat, emo, weight = 1, delay = 0, dur = 2600) => ({ seat, emo, weight, delay, dur });
const rest = (v, ...seats) => Array.from({ length: v.n }, (_, i) => i).filter(i => !seats.includes(i));
/** Chọn ổn định theo số sự kiện và ghế, để nhiều người không làm cùng một mặt. */
const vary = (e, seat, list) => list[(e.n * 7 + seat * 3) % list.length];
const crowd = (v, e, skip, list, weight = 1, delay = 350) => rest(v, ...skip).map((i, k) => r(i, vary(e, i, list), weight, delay + k * 180));

const tienLen = {
  play(e, v) {
    const out = [];
    if (e.hang) out.push(r(e.seat, 'smirk', 2), ...crowd(v, e, [e.seat], ['surprise', 'shock'], 2)); // thả hàng ra đánh
    else if (e.heo) out.push(r(e.seat, 'smirk', 1));
    else if (e.len >= 6) out.push(r(e.seat, 'smirk', 1), ...crowd(v, e, [e.seat], ['surprise']));
    if (e.left === 1) out.push(r(e.seat, 'mock', 2, 500), ...crowd(v, e, [e.seat], ['surprise'], 1, 800)); // báo một lá
    return out;
  },
  chop(e, v) {
    const { to, chain } = e;
    return [
      r(e.seat, 'laugh', 3, 0, 3600),
      r(to, 'shock', 3, 150, 2300), r(to, 'angry', 3, 2450, 2600),
      // Chặt chồng: người vừa bị chặt lúc nãy hả dạ
      ...rest(v, e.seat, to).map((i, k) => r(i, i === e.freed ? 'mock' : chain ? 'shock' : vary(e, i, ['surprise', 'laugh']), 2, 400 + k * 200)),
    ];
  },
  newtrick: e => (e.heo ? [r(e.seat, 'mock', 1)] : []), // heo qua được một vòng không ai chặt
  out: (e, v) => (e.place === 1 ? [r(e.seat, 'laugh', 3, 0, 3600), ...crowd(v, e, [e.seat], ['surprise', 'angry'], 1)] : [r(e.seat, 'smirk', 2)]),
  bad: (e, v) => [r(e.seat, 'shock', 3, 100, 2300), r(e.seat, 'angry', 3, 2400), ...crowd(v, e, [e.seat], ['mock', 'laugh'], 2, 700)], // cóng, về bằng heo
};

const taLa = {
  eat(e, v) {
    const n = e.count;
    return [
      r(e.seat, n >= 3 ? 'mock' : n === 2 ? 'laugh' : 'smirk', 2),
      r(e.from, 'shock', 2, 150, 2000), ...(n >= 2 ? [r(e.from, 'angry', 2, 2200)] : []),
      ...(n >= 2 ? crowd(v, e, [e.seat, e.from], ['surprise'], 1) : []),
    ];
  },
  ha: e => [r(e.seat, 'smirk', 1)],
  bad: (e, v) => [r(e.seat, 'shock', 3, 0, 2300), r(e.seat, 'angry', 3, 2400), ...crowd(v, e, [e.seat], ['mock', 'laugh'], 2)], // móm
  play: e => (e.owner == null ? [] : [r(e.seat, 'smirk', 1), ...(e.owner !== e.seat ? [r(e.owner, 'surprise', 1, 250)] : [])]), // gửi bài
};

const tan = {
  play(e, v) {
    if (e.hot) return [r(e.seat, 'mock', 2), r(e.to, 'shock', 2, 200)]; // Át chủ: khỏi đỡ
    if (e.to != null) return [...(e.count >= 3 ? [r(e.seat, 'smirk', 1), r(e.to, 'angry', 1, 200)] : e.trump ? [r(e.to, 'surprise', 1, 200)] : [])];
    return e.trump ? [r(e.seat, 'smirk', 1)] : []; // đỡ bằng chủ
  },
  held: (e, v) => (e.count >= 2 ? [r(e.seat, e.count >= 3 ? 'laugh' : 'smirk', 2), r(e.by, e.count >= 3 ? 'angry' : 'surprise', 1, 300)] : []),
  take: (e, v) => [
    ...(e.count >= 5 ? [r(e.seat, 'shock', 3, 0, 2000), r(e.seat, 'angry', 3, 2100)] : [r(e.seat, 'angry', 2)]),
    r(e.by, e.count >= 5 ? 'laugh' : 'mock', 2, 250), ...crowd(v, e, [e.seat, e.by], e.count >= 5 ? ['laugh', 'mock'] : ['mock', 'smirk'], 1, 500),
  ],
  out: tienLen.out,
  info: e => (e.to != null ? [r(e.seat, 'angry', 1, 700), r(e.to, 'mock', 1, 900)] : [r(e.seat, 'smirk', 1)]), // cúng chủ, đổi 2 chủ
};

const baCay = {
  bet: e => (e.amount >= 5 ? [r(e.seat, 'mock', 1)] : e.amount === 4 ? [r(e.seat, 'smirk', 1)] : []),
  open(e, v) {
    const p = e.points;
    if (p >= 10) return [r(e.seat, 'laugh', 2), ...crowd(v, e, [e.seat], ['shock', 'surprise'], 1)];
    if (p >= 8) return [r(e.seat, 'smirk', 1)];
    if (p <= 1) return [r(e.seat, 'shock', 2), ...crowd(v, e, [e.seat], ['mock', 'laugh'], 1)];
    return p <= 3 ? [r(e.seat, 'angry', 1)] : [];
  },
};

const xiDach = {
  bet: e => baCay.bet({ ...e, amount: e.amount / 2 }),
  split: e => [r(e.seat, 'smirk', 1)],
  double: (e, v) => [r(e.seat, 'mock', 2), ...crowd(v, e, [e.seat], ['surprise'], 1)],
  open: (e, v) => (e.big ? [r(e.seat, 'laugh', 2), ...crowd(v, e, [e.seat], ['shock', 'surprise'], 1)] : [r(e.seat, 'shock', 2)]),
  bad: (e, v) => [r(e.seat, 'shock', 3, 0, 2300), ...crowd(v, e, [e.seat], ['laugh', 'mock'], 2)], // nhà cái quắc
  check: e => (e.won ? [r(e.seat, e.won > 0 ? 'laugh' : 'angry', 2, 200), r(e.by, e.won > 0 ? 'angry' : 'smirk', 1, 350)] : [r(e.seat, 'smirk', 1)]),
};

const caNgua = {
  dice: e => (e.values.every(x => x === 6) ? [r(e.seat, 'smirk', 1, 1400)] : []),
  kick: (e, v) => [r(e.seat, 'laugh', 3, e.delay, 3200), r(e.kick.seat, 'shock', 3, e.delay + 100, 1900), r(e.kick.seat, 'angry', 3, e.delay + 2000), ...crowd(v, e, [e.seat, e.kick.seat], ['laugh', 'surprise', 'mock'], 2, e.delay + 300)],
  climb: e => [r(e.seat, 'smirk', 2, e.delay)],
  stuck: e => [r(e.seat, vary(e, e.seat, ['angry', 'surprise']), 1, e.delay, 1500)],
};

const xapXam = { ready: e => (e.place === 1 ? [r(e.seat, 'smirk', 1)] : []) };

/** Hết ván: mặt mỗi người theo điểm thắng thua và chuyện đặc biệt ghi trong kết quả. */
function ending(gameId, e, v) {
  const { tags, order, info, chiDeltas, side } = v.result;
  const deltas = v.result.deltas.map((d, i) => d - (side?.[i] ?? 0)); // vui buồn theo thứ hạng, không theo điểm ăn
  const out = [], last = Math.min(...deltas), top = Math.max(...deltas);
  let base = 200;
  if (gameId === 'xapxam' && !info.some(x => x.white)) {
    // Bài lật từng chi: phản ứng theo từng chi rồi mới tới kết quả
    chiDeltas.forEach((d, k) => d.forEach((x, i) => { if (x) out.push(r(i, x > 0 ? (x >= 3 ? 'laugh' : 'smirk') : x <= -3 ? 'shock' : 'angry', 2, 900 + k * 1600, 1300)); }));
    base = 5300;
  }
  const white = tags.some(t => /^(Tới trắng|Thắng trắng)/.test(t)), u = tags.includes('Ù');
  deltas.forEach((d, i) => {
    const t = tags[i], long = 6000;
    if (d === top && d > 0) return out.push(r(i, 'laugh', 4, base, long));
    if (/^(Đền|Móm|Cóng|Thua chót|Binh lủng)/.test(t) || white || (u && d < 0 && vary(e, i, [0, 1]))) return out.push(r(i, 'shock', 4, base + 150, 2300), r(i, 'angry', 4, base + 2500, long));
    if (d === last && d < 0) return out.push(r(i, 'angry', 4, base + 200, long));
    if (d < 0) return out.push(r(i, vary(e, i, ['angry', 'surprise']), 4, base + 250));
    out.push(r(i, d > 0 ? vary(e, i, ['smirk', 'mock']) : 'smirk', 4, base + 250));
  });
  return out;
}

const GAMES = { tlmn: tienLen, tlmb: tienLen, tala: taLa, tan, bacay: baCay, xidach: xiDach, xapxam: xapXam, cangua: caNgua };
export function react(gameId, e, v) {
  if (e.type === 'win') return v.result ? ending(gameId, e, v) : [];
  return (GAMES[gameId]?.[e.type]?.(e, v) ?? []).filter(x => x.seat >= 0 && x.seat < v.n);
}

/** Sắp hết giờ: người kế tiếp sốt ruột. */
export const impatient = (seat, n) => [r((seat + 1) % n, 'angry', 1)];
