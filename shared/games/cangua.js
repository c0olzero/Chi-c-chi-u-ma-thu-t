// Cá ngựa: một hoặc hai xúc xắc, đi ngược chiều kim đồng hồ (ra khỏi chuồng rồi rẽ phải). Bàn 56 ô hình chữ thập, mỗi người một màu.
// Vị trí một con ngựa tính theo đường đi của chủ nó: -1 trong chuồng, 0 ô xuất quân, 1–56 là 56 ô đường đua (56: cửa chuồng), 57–62 là bậc 1–6.
// Ô xuất quân nằm ngoài đường đua, của riêng từng người: người khác không đứng và không đi qua đó, nên ra quân không bao giờ đá ai.
import { fail, placeName, pushEvent, record } from '../cards.js';

export const CELLS = 56, GATE = CELLS, SIDE = CELLS / 4;
/** Cạnh bàn của từng ghế: 0 dưới, 1 phải, 2 trên, 3 trái. Hai người thì ngồi đối diện. */
export const ARMS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
/** Ô chung trên đường đua (0..55) của con ngựa ở vị trí p, hoặc -1 nếu không ở trên đường (trong chuồng, ô xuất quân, trên bậc). */
export const cellOf = (n, seat, p) => (p < 1 || p > GATE ? -1 : (ARMS[n][seat] * SIDE + p - 1) % CELLS);

// Nhịp hoạt cảnh (mili giây): máy chủ chờ bằng đúng thời gian người xem cần để thấy hết
export const PACE = { dice: 2100, step: 150, hop: 300, back: 600, fly: 800, kick: 450, pause: 350 };
const span = m => (m.kind === 'bay' ? PACE.fly : m.kind === 'hau' ? PACE.back : m.kind === 'go' && m.d > 1 ? m.d * PACE.step : PACE.hop);

function create(n, { rng, opts, prev }) {
  return fromHorses(Array.from({ length: n }, () => Array(+(opts?.ngua ?? 2)).fill(-1)), prev ? prev.winner : Math.floor(rng() * n), { opts, rng });
}
export function fromHorses(horses, turn = 0, { opts = {}, rng = Math.random } = {}) {
  const n = horses.length, s = { n, opts, horses: horses.map(h => [...h]), hands: horses.map(() => []), turn, phase: 'roll', dice: null, left: [], dieBy: null, moves: [], kicks: horses.map(() => 0), kicked: horses.map(() => 0), wait: 0, over: false, result: null, events: [], eventN: 0 };
  Object.defineProperty(s, 'rng', { value: rng, writable: true }); // không lọt vào dữ liệu gửi đi
  pushEvent(s, 'deal', null, '');
  return s;
}

/** Cửa chuồng gần nhất phía trước ô p trên đường đi (14, 28, 42, 56). */
const nextGate = p => (Math.floor(p / SIDE) + 1) * SIDE;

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
 * kind: exit ra quân, go đi, climb lên bậc, bay nhọt bay, hau đá hậu (lùi d ô về chỗ con bị đá)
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
    // Đứng đâu cũng được, phía trước trống thì bay tới cửa chuồng gần nhất; đối thủ đứng đúng cửa chuồng đó thì bị đá. Còn cách 1 ô thì cứ đi thường
    const goal = nextGate(from);
    if (s.opts.nhotbay && d === 1 && goal - from > 1 && clear(s, here, goal - from - 1)) {
      const gate = at(s, cellOf(s.n, seat, goal));
      if (gate?.seat !== seat) add('bay', goal, gate);
    }
  } else if (!both && d <= 6 && GATE + d > from && !mine.some(p => p > from && p <= GATE + d)) add('climb', GATE + d); // đổ mấy lên đúng bậc đó
  if (s.opts.dahau && from <= GATE) {
    // Lùi từ ô xuất quân hay ô 1 thì gặp ngay cửa chuồng mình (56): vừa ra quân mà đá hậu được là coi như đã chạy hết vòng
    const first = Math.max(1, from), base = from ? here : here + 1, back = at(s, (base - d + CELLS) % CELLS);
    if (back && back.seat !== seat && clear(s, base, d - 1, -1)) add('hau', first > d ? first - d : first - d + CELLS, back);
  }
  return out;
}

/** Đổ được 1 mà ngựa trên đường bị chắn, không nhọt bay được: ghế của con chắn gần nhất. Còn bay được hoặc không liên quan thì null. */
export function flyBlock({ n, opts, horses, turn, left }) {
  if (!opts.nhotbay || !left.includes(1)) return null;
  const s = { n, opts, horses };
  let wall = null;
  for (const p of horses[turn]) {
    const far = nextGate(p) - p; // còn cách cửa chuồng gần nhất mấy ô
    if (p < 0 || p >= GATE || far < 2) continue;
    let k = 1, who = null;
    while (k <= far && !(who = at(s, cellOf(n, turn, p + k)))) k++;
    if (!who || (k === far && who.seat !== turn)) return null; // trống, hoặc chỉ có đối thủ ở đích: bay tới đá luôn
    wall ??= who.seat;
  }
  return wall;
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

const doing = m => ({
  exit: 'ra quân', climb: `lên bậc ${m.to - GATE}`, bay: `nhọt bay${m.to === GATE ? ' tới cửa chuồng mình' : ''}${m.kick ? ', đá @' : ''}`, hau: `đá hậu @, ${m.to === GATE ? 'về thẳng cửa chuồng mình' : `lùi ${m.d} ô`}`,
}[m.kind] ?? `đi ${m.d} ô${m.kick ? ', đá @' : ''}${m.to === GATE ? ', tới cửa chuồng mình' : ''}`);

function go(s, m) {
  const seat = s.turn, dur = span(m);
  s.horses[seat][m.horse] = m.to;
  if (m.kick) { s.horses[m.kick.seat][m.kick.horse] = -1; s.kicks[seat]++; s.kicked[m.kick.seat]++; }
  if (m.both) s.left = []; else s.left.splice(s.left.indexOf(m.d), 1);
  s.wait += dur;
  pushEvent(s, m.kick ? 'kick' : m.kind === 'exit' || m.kind === 'climb' ? m.kind : 'move', seat, '', { ...m, dur, delay: s.wait });
  record(s, seat, `Ngựa ${m.horse + 1} ${doing(m)}`, null, m.kick ? { to: m.kick.seat, hot: true } : m.kind === 'bay' || m.to >= GATE ? { hot: true } : null);
  if (m.kick) s.wait += PACE.kick;
  if (won(s, seat)) finish(s);
}

/** Bàn cờ sau khi đi nước m, chưa tính lượt và điểm: dùng để nhìn trước. */
function after(s, seat, left, m) {
  const horses = s.horses.map(h => [...h]), rest = m.both ? [] : [...left];
  horses[seat][m.horse] = m.to;
  if (m.kick) horses[m.kick.seat][m.kick.horse] = -1;
  if (!m.both) rest.splice(rest.indexOf(m.d), 1);
  return [{ n: s.n, opts: s.opts, horses }, rest];
}

/** Nước đi không cần hỏi: chỉ có một, hoặc đi kiểu nào thì con ngựa đó cũng tới cùng một ô. */
function forced(s) {
  const { moves, turn, left } = s;
  if (moves.length === 1) return moves[0];
  const all = moves.find(m => m.both), plain = m => m.horse === all.horse && m.kind === 'go';
  if (!all || !moves.every(m => plain(m) && (m.both || !m.kick))) return null;
  const same = moves.every(m => { // đi một xúc xắc trước rồi có mở ra nước khác (nhọt bay, đá hậu, con khác) không
    if (m.both) return true;
    const [x, rest] = after(s, turn, left, m);
    return legal(x, turn, rest).every(y => plain(y) && y.to === all.to);
  });
  return same ? all : null;
}

/** Sau khi đổ hoặc đi một nước: chờ chọn, tự đi nước duy nhất, hoặc hết lượt. */
function settle(s, moved) {
  while (!s.over) {
    s.moves = legal(s, s.turn, s.left);
    const m = forced(s);
    if (m) { go(s, m); moved = true; continue; }
    if (s.moves.length) { s.phase = 'move'; return; }
    if (!moved) { pushEvent(s, 'stuck', s.turn, '', { delay: s.wait }); record(s, s.turn, 'Không đi được'); s.wait += PACE.pause; }
    s.left = [];
    s.phase = 'roll';
    if (!s.dice.every(d => d === 6)) s.turn = (s.turn + 1) % s.n;
    else record(s, s.turn, 'Được đổ thêm lần nữa'); // toàn 6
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
    record(s, seat, `Đổ được ${s.dice.join(' và ')}`);
    const wall = flyBlock(s);
    if (wall != null) record(s, seat, wall === seat ? 'Chưa nhọt bay được, ngựa mình chắn đường' : 'Chưa nhọt bay được, ngựa của @ chắn đường', null, { to: wall });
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

/** Ngựa của seat ở ô p đang bị rình tới mức nào: đối thủ phía sau đá tới, và phía trước đá hậu lại. */
function threat(s, seat, p) {
  const c = cellOf(s.n, seat, p);
  if (c < 0) return 0;
  let k = 0;
  s.horses.forEach((hs, i) => {
    if (i === seat) return;
    for (const q of hs) {
      if (q < 0 || q > GATE) continue;
      const here = ARMS[s.n][i] * SIDE + q - 1, ahead = (c - here + 2 * CELLS) % CELLS, behind = (here + !q - c + 2 * CELLS) % CELLS;
      if (q < GATE && ahead >= 1 && ahead <= 6 && q + ahead <= GATE) k++;
      else if (s.opts.nhotbay && q < GATE && ahead === nextGate(q) - q && clear(s, (here + CELLS) % CELLS, ahead - 1)) k++;
      else if (s.opts.dahau && behind >= 1 && behind <= 6) k += 0.8;
    }
  });
  return k;
}

/** Một nước đáng giá bao nhiêu (tính bằng ô đi được). */
function worth(s, seat, m) {
  let x = m.to - Math.max(0, m.from);
  if (m.kick) x += 30 + s.horses[m.kick.seat][m.kick.horse];
  if (m.kind === 'exit') x += 24;
  if (m.to === GATE) x += 16;
  if (m.to > GATE) x += (m.from === GATE ? 12 : 0) + (m.to === GATE + 6 ? 20 : 6);
  return x + (threat(s, seat, m.from) - threat(after(s, seat, [m.d], m)[0], seat, m.to)) * (4 + m.to / 5);
}
/** Giá trị cao nhất của cả lượt với các xúc xắc còn lại. */
function plan(s, seat, left) {
  return Math.max(0, ...legal(s, seat, left).map(m => value(s, seat, left, m)));
}
function value(s, seat, left, m) {
  const [x, rest] = after(s, seat, left, m);
  return worth(s, seat, m) + (rest.length ? plan(x, seat, rest) : 0);
}

/** Máy tính trọn lượt: đi con nào trước để xúc xắc sau còn nhọt bay, đá hay đá hậu được. */
function bot(v, rng = Math.random) {
  if (v.phase === 'roll') return { type: 'roll' };
  const best = v.moves.map(m => [value(v, v.seat, v.left, m) + rng() * 2, m]).sort((a, b) => b[0] - a[0])[0][1];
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
