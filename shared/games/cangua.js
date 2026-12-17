// Cá ngựa: một hoặc hai xúc xắc, đi ngược chiều kim đồng hồ (ra khỏi chuồng rồi rẽ phải). Bàn 56 ô hình chữ thập, mỗi người một màu.
// Vị trí một con ngựa tính theo đường đi của chủ nó: -1 trong chuồng, 0 ô xuất quân, 1–56 là 56 ô đường đua (56: cửa chuồng), 57–62 là bậc 1–6.
// Ô xuất quân nằm ngoài đường đua, của riêng từng người: người khác không đứng và không đi qua đó, nên ra quân không bao giờ đá ai.
import { fail, placeName, pushEvent } from '../cards.js';

export const CELLS = 56, GATE = CELLS, SIDE = CELLS / 4;
/** Cạnh bàn của từng ghế: 0 dưới, 1 phải, 2 trên, 3 trái. Hai người thì ngồi đối diện. */
export const ARMS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
/** Ô chung trên đường đua (0..55) của con ngựa ở vị trí p, hoặc -1 nếu không ở trên đường (trong chuồng, ô xuất quân, trên bậc). */
export const cellOf = (n, seat, p) => (p < 1 || p > GATE ? -1 : (ARMS[n][seat] * SIDE + p - 1) % CELLS);

// Nhịp hoạt cảnh (mili giây): máy chủ chờ bằng đúng thời gian người xem cần để thấy hết
export const PACE = { dice: 1400, step: 150, hop: 300, fly: 800, kick: 450, pause: 350 };
const span = m => (m.kind === 'bay' ? PACE.fly : m.kind === 'go' && m.d > 1 ? m.d * PACE.step : PACE.hop);

function create(n, { rng, opts, prev }) {
  return fromHorses(Array.from({ length: n }, () => Array(+(opts?.ngua ?? 2)).fill(-1)), prev ? prev.winner : Math.floor(rng() * n), { opts, rng });
}
export function fromHorses(horses, turn = 0, { opts = {}, rng = Math.random } = {}) {
  const n = horses.length, s = { n, opts, horses: horses.map(h => [...h]), hands: horses.map(() => []), turn, phase: 'roll', dice: null, left: [], dieBy: null, moves: [], kicks: horses.map(() => 0), kicked: horses.map(() => 0), wait: 0, over: false, result: null, events: [], eventN: 0 };
  Object.defineProperty(s, 'rng', { value: rng, writable: true }); // không lọt vào dữ liệu gửi đi
  pushEvent(s, 'deal', null, '');
  return s;
}

/** Ngựa đang đứng ở ô chung c: { seat, horse } hoặc null. */
function at(s, c) {
  for (let seat = 0; seat < s.n; seat++) for (let horse = 0; horse < s.horses[seat].length; horse++) if (cellOf(s.n, seat, s.horses[seat][horse]) === c) return { seat, horse };
  return null;
}

/** k ô liền sau ô chung c (dir = -1: liền trước) đều trống. */
function clear(s, c, k, dir = 1) {
  for (let i = 1; i <= k; i++) if (at(s, (c + dir * i + CELLS) % CELLS)) return false;
  return true;
}

/**
 * Các nước của một con ngựa với số d. both: d là tổng hai xúc xắc, chỉ dùng để đi một mạch hoặc đá hậu.
 * kind: exit ra quân, go đi, climb lên bậc, bay nhọt bay, hau đá hậu
 */
function horseMoves(s, seat, horse, d, both) {
  const mine = s.horses[seat], from = mine[horse], out = [], add = (kind, to, kick = null) => out.push({ horse, kind, d, both, from, to, kick });
  const here = (ARMS[s.n][seat] * SIDE + from - 1 + CELLS) % CELLS; // ô chung đang đứng; ở ô xuất quân thì tính là ngay trước ô đầu tiên
  if (from < 0) {
    if (d === 6 && !both && !mine.includes(0)) add('exit', 0);
    return out;
  }
  if (from < GATE) {
    const to = from + d, there = to <= GATE && at(s, cellOf(s.n, seat, to));
    if (to <= GATE && clear(s, here, d - 1) && there?.seat !== seat) add('go', to, there); // phải dừng đúng cửa chuồng
    // Đứng ở ô xuất quân hoặc cửa chuồng của bất kỳ ai, phía trước trống thì bay tới cửa chuồng kế tiếp
    if (s.opts.nhotbay && d === 1 && from % SIDE === 0 && clear(s, here, SIDE)) add('bay', from + SIDE);
  } else if (!both && d <= 6 && GATE + d > from && !mine.some(p => p > from && p <= GATE + d)) add('climb', GATE + d); // đổ mấy lên đúng bậc đó
  if (s.opts.dahau && from > 0 && from <= GATE) {
    const back = at(s, (here - d + CELLS) % CELLS);
    if (back && back.seat !== seat && clear(s, here, d - 1, -1)) add('hau', from, back);
  }
  return out;
}

/** Mọi nước đi với các xúc xắc còn lại; còn đủ hai con thì tính thêm nước đi một mạch bằng tổng. */
export function legal(s, seat, left) {
  const out = [], sum = left.length === 2 ? left[0] + left[1] : 0;
  let yard = false;
  s.horses[seat].forEach((p, i) => {
    if (p < 0 && yard) return; // ngựa trong chuồng con nào ra cũng như nhau
    if (p < 0) yard = true;
    for (const d of new Set(left)) out.push(...horseMoves(s, seat, i, d, false));
    if (sum) out.push(...horseMoves(s, seat, i, sum, true));
  });
  return out;
}

const home = (s, seat) => s.horses[seat].filter(p => p > GATE).length;
/** Điểm trong ván: mỗi ngựa lên chuồng 5, đá một con được 1, bị đá mất 1. */
const points = s => s.horses.map((_, i) => home(s, i) * 5 + s.kicks[i] - s.kicked[i]);
/** Thắng khi ngựa xếp kín các bậc trên cùng: 6, 5, 4, 3. */
const won = (s, seat) => s.horses[seat].every(p => p > GATE + 6 - s.horses[seat].length);

function go(s, m) {
  const seat = s.turn, dur = span(m);
  s.horses[seat][m.horse] = m.to;
  if (m.kick) { s.horses[m.kick.seat][m.kick.horse] = -1; s.kicks[seat]++; s.kicked[m.kick.seat]++; }
  if (m.both) s.left = []; else s.left.splice(s.left.indexOf(m.d), 1);
  s.wait += dur;
  pushEvent(s, m.kick ? 'kick' : m.kind === 'exit' || m.kind === 'climb' ? m.kind : 'move', seat, '', { ...m, dur, delay: s.wait });
  if (m.kick) s.wait += PACE.kick;
  if (won(s, seat)) finish(s);
}

/** Chỉ có một con đi được và không có gì để cân nhắc thì đi luôn một mạch. */
function forced(moves) {
  if (moves.length === 1) return moves[0];
  const all = moves.find(m => m.both);
  return all && moves.every(m => m.horse === all.horse && m.kind === 'go' && (m.both || !m.kick)) ? all : null;
}

/** Sau khi đổ hoặc đi một nước: chờ chọn, tự đi nước duy nhất, hoặc hết lượt. */
function settle(s, moved) {
  while (!s.over) {
    s.moves = legal(s, s.turn, s.left);
    const m = forced(s.moves);
    if (m) { go(s, m); moved = true; continue; }
    if (s.moves.length) { s.phase = 'move'; return; }
    if (!moved) { pushEvent(s, 'stuck', s.turn, '', { delay: s.wait }); s.wait += PACE.pause; }
    s.left = [];
    s.phase = 'roll';
    if (!s.dice.every(d => d === 6)) s.turn = (s.turn + 1) % s.n; // toàn 6 thì được đổ thêm
    return;
  }
}

function finish(s) {
  const far = s.horses.map(h => h.reduce((a, p) => a + p + 1, 0)), first = s.turn, n = s.n;
  // Xếp theo điểm; bằng điểm thì người về đích trước, rồi tới người đi được xa hơn
  const deltas = points(s), tags = Array(n);
  const order = far.map((_, i) => i).sort((a, b) => deltas[b] - deltas[a] || (b === first) - (a === first) || far[b] - far[a] || a - b);
  order.forEach((seat, i) => { tags[seat] = placeName(i, n); });
  Object.assign(s, { over: true, phase: 'over', turn: null, moves: [] });
  s.result = { title: 'về nhất', order, deltas, tags, first, kicks: s.kicks, kicked: s.kicked, home: far.map((_, i) => home(s, i)), total: s.horses[0].length, notes: [] };
  pushEvent(s, 'win', first, '');
}

function apply(s, seat, a) {
  if (s.over) fail('Ván đã kết thúc.');
  if (seat !== s.turn) fail('Chưa đến lượt bạn.');
  if (s.phase === 'roll') {
    if (a?.type !== 'roll') fail('Đổ xúc xắc trước đã.');
    s.dice = Array.from({ length: s.opts.xucxac === '1' ? 1 : 2 }, () => 1 + Math.floor(s.rng() * 6));
    s.left = [...s.dice];
    s.dieBy = seat;
    s.wait = PACE.dice;
    pushEvent(s, 'dice', seat, '', { values: s.dice });
    return settle(s, false);
  }
  const m = a?.type === 'move' && s.moves.find(x => x.horse === a.horse && x.kind === a.kind && x.d === a.d);
  if (!m) fail('Con ngựa này không đi được.');
  s.wait = 0;
  go(s, m);
  settle(s, true);
}

const view = (s, seat) => ({
  n: s.n, opts: s.opts, seat, horses: s.horses, dice: s.dice, left: s.left, dieBy: s.dieBy, moves: s.moves, phase: s.phase, side: points(s), home: s.horses.map((_, i) => home(s, i)),
  counts: Array(s.n).fill(0), hand: [], turn: s.turn ?? -1, over: s.over, result: s.result, events: s.events, hands: s.over ? s.hands : null,
});

/** Con ngựa ở ô này đang bị mấy ngựa đối thủ rình trong tầm một lần đổ. */
function threat(v, seat, p) {
  const c = cellOf(v.n, seat, p);
  if (c < 0) return 0;
  let k = 0;
  v.horses.forEach((hs, i) => {
    if (i === seat) return;
    for (const q of hs) {
      const d = q < 0 || q >= GATE ? 0 : (c - ARMS[v.n][i] * SIDE - q + 1 + 2 * CELLS) % CELLS;
      if (d >= 1 && d <= 6 && q + d <= GATE) k++;
    }
  });
  return k;
}

function bot(v, rng = Math.random) {
  if (v.phase === 'roll') return { type: 'roll' };
  const worth = m => {
    let x = rng() * 2;
    if (m.kick) x += 30 + v.horses[m.kick.seat][m.kick.horse];
    if (m.kind === 'exit') x += 24;
    if (m.both && !m.kick) x -= 100; // cứ đi từng con một, biết đâu con sau có nước hay hơn
    if (m.to === GATE) x += 16;
    if (m.to > GATE) x += m.to === GATE + 6 ? 20 : 6;
    return x + (m.to - Math.max(0, m.from)) + (threat(v, v.seat, m.from) - threat(v, v.seat, m.to)) * (4 + m.to / 5);
  };
  const best = v.moves.map(m => [worth(m), m]).sort((a, b) => b[0] - a[0])[0][1];
  return { type: 'move', horse: best.horse, kind: best.kind, d: best.d };
}

export const caNgua = {
  id: 'cangua', name: 'Cá ngựa', blurb: 'Đổ xúc xắc, đưa ngựa chạy một vòng rồi lên chuồng. Gặp ngựa người khác thì đá về.', board: true,
  minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, turnTime: 20, tempo: 0.45, create, apply, view, bot, timeout: bot, pause: s => s.wait,
  actors: s => (s.over ? [] : [s.turn]),
  options: [
    { id: 'ngua', label: 'Số ngựa mỗi người', type: 'choice', def: '2', choices: [['2', '2 con'], ['3', '3 con'], ['4', '4 con']] },
    { id: 'xucxac', label: 'Số xúc xắc', type: 'choice', def: '2', choices: [['1', '1 con'], ['2', '2 con']] },
    { id: 'nhotbay', label: 'Nhọt bay', type: 'bool', def: true },
    { id: 'dahau', label: 'Đá hậu', type: 'bool', def: true },
  ],
};
