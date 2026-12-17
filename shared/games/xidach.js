// Xì dách chơi ngửa: bài nhà con luôn lật. Nhà cái chỉ lộ một cây cho tới khi cả làng đánh xong.
import { rank, make, fullDeck, shuffle, fail, pushEvent, record, parse } from '../cards.js';

export const MIN = 16; // nhà cái phải bốc cho tới khi đủ 16 điểm; nhà con dằn lúc nào cũng được
export const HOUSE_ROUNDS = 5; // mỗi người cầm cái 5 ván rồi chuyển cho người kế tiếp
export const BETS = [2, 4, 6, 8, 10]; // số chẵn để xì dách ăn 1,5 lần vẫn ra điểm tròn
const MAX_CARDS = 5;
const KIND = { quac: 0, diem: 1, ngulinh: 2, xidach: 3, xiban: 4 };

/** Bài trên tay: { kind, points, text }. A tính 1, 10 hoặc 11, chọn cách lợi nhất.
 * split: tay tách từ đôi khác A, A với lá 10 chỉ tính là 21 điểm thường. */
export function score(hand, split = false) {
  const r = hand.map(rank);
  if (!split && r.length === 2 && r[0] === 1 && r[1] === 1) return { kind: 'xiban', points: 21, text: 'Xì bàn' };
  if (!split && r.length === 2 && r.includes(1) && r.some(x => x >= 10)) return { kind: 'xidach', points: 21, text: 'Xì dách' };
  let sums = [0];
  for (const x of r) sums = [...new Set(sums.flatMap(s => (x === 1 ? [s + 1, s + 10, s + 11] : [s + Math.min(x, 10)])))];
  const low = Math.min(...sums), ok = sums.filter(s => s <= 21);
  if (!ok.length) return { kind: 'quac', points: low, text: `Quắc ${low}` };
  if (r.length >= MAX_CARDS) return { kind: 'ngulinh', points: low, text: `Ngũ linh ${low}` };
  return { kind: 'diem', points: Math.max(...ok), text: `${Math.max(...ok)} điểm` };
}

/** Nhà con so với nhà cái: 1 con thắng, -1 cái thắng, 0 hòa. */
export function compare(con, cai, split = false) {
  const a = score(con, split), b = score(cai);
  if (a.kind !== b.kind) return Math.sign(KIND[a.kind] - KIND[b.kind]);
  if (a.kind === 'diem') return Math.sign(a.points - b.points);
  return a.kind === 'ngulinh' ? Math.sign(b.points - a.points) : 0; // ngũ linh: ít điểm hơn thì thắng
}

/** house: { seat, round } do bàn chơi theo dõi; round từ 1 tới HOUSE_ROUNDS. */
function create(n, { rng, opts, round = 0, house }) {
  const deck = shuffle(fullDeck(), rng);
  const h = house ?? { seat: Math.floor(round / HOUSE_ROUNDS) % n, round: (round % HOUSE_ROUNDS) + 1 };
  const hands = Array.from({ length: n }, () => deck.splice(-2));
  if (opts?.hole === false) deck.push(hands[h.seat].pop()); // nhà cái chỉ nhận một cây ngửa, cây thứ hai chia sau
  return fromHands(hands, deck, h.seat, { opts, round: h.round });
}

export function fromHands(hands, deck, banker = 0, { opts = {}, round = 1 } = {}) {
  const n = hands.length;
  return {
    n, opts, hands, deck, banker, houseRound: round, bets: Array(n).fill(0), side: Array(n).fill(0), settled: Array(n).fill(false),
    second: Array(n).fill(null), at: Array(n).fill(0), doubled: Array.from({ length: n }, () => [false, false]), // tay bài thứ hai khi tách, tay đang đánh, tay nào đã gấp đôi
    phase: 'bet', turn: null, revealed: false, over: false, result: null, events: [], eventN: 0,
  };
}

/** Đã tách từ một đôi khác A. Tách đôi A thì mỗi tay vẫn được tính xì dách, xì bàn như bài mới chia. */
const plain = (x, i) => !!x.second[i] && rank((x.shown ?? x.hands)[i][0]) !== 1;

/** Các tay bài của một người: { hand, stake, score }. Dùng được cho cả ván bài lẫn góc nhìn của người chơi. */
export function boxes(x, i) {
  const first = (x.shown ?? x.hands)[i], split = plain(x, i);
  return (x.second[i] ? [first, x.second[i]] : [first]).map((hand, k) => ({ hand, stake: x.bets[i] * (x.doubled[i][k] ? 2 : 1), score: score(hand, split) }));
}

/** Điểm nhà con thứ i ăn (+) hoặc mất (-) nếu so bài ngay bây giờ. */
export function net(x, i) {
  const cai = (x.shown ?? x.hands)[x.banker], split = plain(x, i);
  return boxes(x, i).reduce((sum, b) => {
    const c = compare(b.hand, cai, split), kind = (c > 0 ? b.score : score(cai)).kind;
    const times = { ngulinh: 5, xiban: 2, xidach: 1.5 }[kind] ?? 1; // theo bài của người thắng
    return sum + c * b.stake * times;
  }, 0);
}

/** Gấp đôi được: 8 tới 11 điểm, hoặc Át với 7, 8, 9 (Át tính 1 thì là 8, 9, 10). */
const canDouble = hand => { const p = score(hand).points, low = hand.reduce((sum, c) => sum + Math.min(rank(c), 10), 0); return (p >= 8 && p <= 11) || (hand.some(c => rank(c) === 1) && low >= 8 && low <= 10); };

/** Người đang có lượt được làm gì. young: nhà cái chưa đủ 16 điểm nên phải bốc. */
export function legal(s, i) {
  const hand = s.at[i] ? s.second[i] : s.hands[i], con = i !== s.banker, two = con && hand.length === 2, sc = score(hand, plain(s, i)), house = !con;
  const left = s.deck.length - (s.hands[s.banker].length < 2); // chừa cây thứ hai của nhà cái
  const draw = left > 0 && canDraw(hand) && KIND[sc.kind] < KIND.xidach, [a, b] = hand.map(c => Math.min(rank(c), 10));
  return { draw, young: house && draw && !!tooYoung(hand), split: two && !s.second[i] && a === b && left > 1, double: two && draw && canDouble(hand) };
}

const cons = s => Array.from({ length: s.n - 1 }, (_, k) => (s.banker + 1 + k) % s.n);

/** Hai lá đầu đã là xì dách hoặc xì bàn, chờ nhà cái lật bài. Xì dách thì khỏi đi, xì bàn còn được chọn tách. */
const natural = (s, i) => !s.second[i] && KIND[score(s.hands[i]).kind] >= KIND.xidach;

/** Đặt xong mới chia. */
function deal(s) {
  s.phase = 'play';
  pushEvent(s, 'deal', null, '');
  for (const i of cons(s)) record(s, i, `Được chia #, ${score(s.hands[i]).text}`, s.hands[i], natural(s, i) ? { hot: true } : null);
  record(s, s.banker, 'Cái ngửa #', s.hands[s.banker].slice(0, 1)); // cây úp còn bí mật
  for (const i of cons(s)) if (natural(s, i)) pushEvent(s, 'open', i, score(s.hands[i]).text, { big: true });
  s.turn = s.banker;
  next(s);
}

function next(s) {
  do s.turn = (s.turn + 1) % s.n; while (s.turn !== s.banker && natural(s, s.turn) && score(s.hands[s.turn]).kind === 'xidach');
  if (s.turn === s.banker) reveal(s);
}

/** Cả làng đánh xong: nhà cái lật (hoặc nhận) cây thứ hai. Ai có xì dách, xì bàn thì ăn thua ngay. */
function reveal(s) {
  const hand = s.hands[s.banker];
  if (hand.length < 2) hand.push(s.deck.pop());
  s.revealed = true;
  const big = natural(s, s.banker);
  pushEvent(s, big ? 'open' : 'reveal', s.banker, score(hand).text, { big });
  record(s, s.banker, `Lật cây thứ hai #, ${score(hand).text}`, hand.slice(1), big ? { hot: true } : null);
  if (big) return settleAll(s);
  for (const i of cons(s)) if (natural(s, i)) settle(s, i);
  if (cons(s).every(i => s.settled[i])) finish(s);
}

function settle(s, i) {
  const d = net(s, i);
  s.side[i] += d;
  s.side[s.banker] -= d;
  s.settled[i] = true;
  record(s, s.banker, `So với @ (${say(s, i)}): ${d ? `nhà cái ${d < 0 ? 'ăn' : 'trả'} ${String(Math.abs(d)).replace('.', ',')}` : 'hòa'}`, null, { to: i });
  return Math.sign(d);
}

function settleAll(s) {
  for (const i of cons(s)) if (!s.settled[i]) settle(s, i);
  finish(s);
}

const say = (s, i) => boxes(s, i).map(b => b.score.text + (b.stake > s.bets[i] ? ' (gấp đôi)' : '')).join(' và ');

function finish(s) {
  const order = s.hands.map((_, i) => i).sort((a, b) => s.side[b] - s.side[a] || a - b);
  s.over = true;
  s.phase = 'over';
  s.turn = null;
  s.result = { title: s.side[order[0]] ? 'thắng nhiều nhất' : 'và cả làng hòa', order, deltas: s.side.map(d => d || 0), tags: s.hands.map((_, i) => (i === s.banker ? 'Cái, ' : '') + say(s, i)), notes: [] };
  pushEvent(s, 'win', order[0], '');
}

/** Vì sao nhà cái chưa được dằn; null nếu được. */
export const tooYoung = hand => (score(hand).kind === 'diem' && score(hand).points < MIN ? `Chưa đủ ${MIN} điểm, phải bốc thêm.` : null);
export const canDraw = hand => hand.length < MAX_CARDS && score(hand).kind !== 'quac';

/** Xong một tay bài: còn tay thứ hai thì đánh tiếp, không thì tới người sau. */
function done(s, seat) {
  if (!s.second[seat] || s.at[seat]) return next(s);
  s.at[seat] = 1;
}

function apply(s, seat, a) {
  if (s.over) fail('Ván bài đã kết thúc.');
  if (s.phase === 'bet') {
    if (a?.type !== 'bet' || seat === s.banker || s.bets[seat]) fail('Chờ mọi người đặt điểm đã.');
    if (!BETS.includes(a.amount)) fail(`Chỉ được đặt ${BETS.join(', ')} điểm.`);
    s.bets[seat] = a.amount;
    pushEvent(s, 'bet', seat, `Đặt ${a.amount}`, { amount: a.amount });
    record(s, seat, `Đặt ${a.amount} điểm`);
    if (cons(s).every(i => s.bets[i])) deal(s);
    return;
  }
  if (seat !== s.turn) fail('Chưa đến lượt bạn.');
  const house = seat === s.banker, can = legal(s, seat), k = s.at[seat], hand = k ? s.second[seat] : s.hands[seat];
  if (a?.type === 'split') {
    if (!can.split) fail('Chỉ được tách hai lá đầu giống nhau, hoặc hai lá cùng 10 điểm.');
    s.second[seat] = [hand.pop()];
    hand.push(s.deck.pop());
    s.second[seat].push(s.deck.pop());
    record(s, seat, 'Tách bài thành # và #', [hand, s.second[seat]], { hot: true });
    return pushEvent(s, 'split', seat, 'Tách bài');
  }
  if (a?.type === 'draw' || a?.type === 'double') {
    const double = a.type === 'double';
    if (double && !can.double) fail('Chỉ nhà con có hai lá từ 8 đến 11 điểm, hoặc Át với 7, 8, 9 mới được gấp đôi.');
    if (!can.draw) fail('Không được bốc thêm.');
    if (double) s.doubled[seat][k] = true;
    hand.push(s.deck.pop());
    pushEvent(s, a.type, seat, double ? 'Gấp đôi' : '');
    const sc = score(hand);
    record(s, seat, `${double ? 'Gấp đôi, bốc' : 'Bốc'} #, ${score(hand, plain(s, seat)).text}`, hand.slice(-1), sc.kind === 'quac' ? { bad: true } : sc.kind === 'ngulinh' || double ? { hot: true } : null);
    if (sc.kind === 'quac') pushEvent(s, 'bad', seat, `${sc.text}!`);
    else if (sc.kind === 'ngulinh') pushEvent(s, 'open', seat, sc.text, { big: true });
    else if (!double) return; // gấp đôi chỉ được thêm đúng một lá
    return house ? settleAll(s) : done(s, seat);
  }
  if (a?.type !== 'stand') fail('Thao tác không hợp lệ.');
  if (can.young) fail(tooYoung(hand));
  pushEvent(s, 'pass', seat, can.split && score(hand).kind === 'xiban' ? 'Ăn 2 lần' : 'Dằn');
  record(s, seat, `Dằn, ${score(hand, plain(s, seat)).text}`);
  if (house) settleAll(s); // bài ngửa cả rồi: nhà cái dằn là so với cả làng
  else done(s, seat);
}

const view = (s, seat) => {
  // Cây úp của nhà cái: không ai thấy, kể cả chính nhà cái
  const seen = s.hands.map((h, i) => (i === s.banker && !s.revealed ? h.slice(0, 1) : h));
  return {
    n: s.n, opts: s.opts, seat, banker: s.banker, houseRound: s.houseRound, houseRounds: HOUSE_ROUNDS, bets: s.bets, side: s.side, settled: s.settled, phase: s.phase,
    counts: s.hands.map((h, i) => (s.phase === 'bet' ? 0 : h.length + (s.second[i]?.length ?? 0))), deckCount: s.deck.length,
    second: s.second, at: s.at, doubled: s.doubled, can: s.turn === seat && s.phase === 'play' ? legal(s, seat) : null,
    hand: seat >= 0 && s.phase !== 'bet' ? [...seen[seat], ...(s.second[seat] ?? [])] : [], shown: seen.map(h => (s.phase === 'bet' ? null : h)), revealed: s.revealed, hole: s.phase === 'play' && !s.revealed && s.hands[s.banker].length > 1,
    turn: s.turn ?? -1, over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
  };
};

/** Bốn lá còn thấp: bốc thêm để cầu ngũ linh ăn gấp 5 thì lợi hơn dằn. */
const hopeful = hand => hand.length === MAX_CARDS - 1 && hand.reduce((sum, c) => sum + Math.min(rank(c), 10), 0) <= 17;

function bot(v, rng = Math.random) {
  if (v.phase === 'bet') return { type: 'bet', amount: BETS[Math.floor(rng() * BETS.length)] };
  const { seat, banker, shown, can } = v, cai = shown[banker];
  if (seat !== banker) {
    const split = plain(v, seat), hand = v.at[seat] ? v.second[seat] : shown[seat], p = score(hand, split).points, up = score(cai).points; // up: cây ngửa của nhà cái, A là 11
    const low = hand.reduce((sum, c) => sum + Math.min(rank(c), 10), 0), r = rank(hand[0]), soft = p !== low; // soft: có Át còn tính lại được
    if (can.split && (r === 8 || ([2, 3, 6, 7, 9].includes(r) && up <= 7))) return { type: 'split' };
    if (can.double && (soft ? low === 8 && up >= 3 && up <= 6 : p >= 10 ? up <= 9 : p === 9 && up <= 6)) return { type: 'double' };
    // Xì bàn thì lấy chắc 2 lần chứ không tách. 12 tới 16 điểm: nhà cái lộ cây nhỏ thì dằn chờ cái quắc, lộ cây lớn thì bốc
    const risk = low <= 11 ? p <= 17 : p <= 16 && up >= 7;
    return { type: can.draw && (hopeful(hand) || risk) ? 'draw' : 'stand' };
  }
  return { type: can.young || (can.draw && houseOdds(v)) ? 'draw' : 'stand' };
}

/** Nhà cái: bốc thêm có lợi hơn dằn không, tính trên bài ngửa của cả làng và những lá chưa lộ. */
function houseOdds(v) {
  const { banker, shown, second, settled } = v, left = Array(14).fill(4), memo = new Map();
  for (const c of [...shown, ...second].flatMap(h => h ?? [])) left[rank(c)]--;
  const open = settled.map((_, i) => i).filter(i => i !== banker && !settled[i]);
  const stand = cai => { const all = shown.map((h, i) => (i === banker ? cai : h)); return -open.reduce((sum, i) => sum + net({ ...v, shown: all }, i), 0); };
  const draw = cai => {
    let sum = 0, n = 0;
    for (let r = 1; r <= 13; r++) if (left[r] > 0) {
      const k = left[r]--;
      sum += k * best([...cai, make(r, 0)]);
      n += k;
      left[r]++;
    }
    return n ? sum / n : -Infinity;
  };
  const best = cai => {
    const key = cai.map(rank).sort((a, b) => a - b).join();
    if (!memo.has(key)) memo.set(key, !canDraw(cai) ? stand(cai) : tooYoung(cai) ? draw(cai) : Math.max(stand(cai), draw(cai)));
    return memo.get(key);
  };
  return draw(shown[banker]) > stand(shown[banker]);
}

function timeout(v) {
  if (v.phase === 'bet') return { type: 'bet', amount: BETS[0] };
  return { type: v.can.young ? 'draw' : 'stand' };
}

export const xiDach = {
  id: 'xidach', name: 'Xì dách', blurb: `Chơi ngửa bài, bốc sao cho gần 21 điểm mà không quắc. Mỗi người cầm cái ${HOUSE_ROUNDS} ván rồi chuyển.`, sample: parse('A♠ K♥'),
  minPlayers: 2, maxPlayers: 8, defaultPlayers: 4, turnTime: 25, houseRounds: HOUSE_ROUNDS, create, apply, view, bot, timeout,
  actors: s => (s.over ? [] : s.phase === 'bet' ? cons(s).filter(i => !s.bets[i]) : [s.turn]),
  options: [{ id: 'hole', label: 'Nhà cái chia 1 cây úp 1 cây ngửa', type: 'bool', def: true }],
};
