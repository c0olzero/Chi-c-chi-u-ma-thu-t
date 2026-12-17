import { getGame, cleanOptions } from './games/index.js';
import { RuleError, record } from './cards.js';
import { cleanAvatar, randomAvatar, isEmotion, replyTo, NUDGE } from './avatar.js';

const KEEP = 10; // nhật ký giữ lại chừng này ván gần nhất
export const NUDGE_GAP = 3000; // mili giây giữa hai lần giục của một người
export const BOT_NAMES = ['Cô Tám', 'Bác Ba', 'Anh Tư', 'Chị Năm', 'Chú Sáu', 'Dì Bảy', 'Ông Chín', 'Cậu Út'];

/**
 * Một bàn chơi: chạy nhiều ván, điều khiển máy, đồng hồ và điểm.
 * Dùng chung cho chơi đơn (trong trình duyệt) và chơi mạng (trên máy chủ).
 * players: [{ id, name, bot, away, avatar }]
 */
export class Table {
  constructor({ gameId, options, players, rng = Math.random, timed = false, botDelay = [800, 1500], nudgeAfter = 12000, onChange = () => {}, onEmote = () => {} }) {
    this.game = getGame(gameId);
    if (!this.game) throw new RuleError('Trò chơi không tồn tại.');
    Object.assign(this, { options: cleanOptions(this.game, options), players, rng, timed, botDelay, nudgeAfter, onChange, onEmote });
    this.looks = new Map(); // ngoại hình của máy, giữ nguyên qua các ván
    this.emoted = new Map();
    this.nudged = new Map();
    this.nudgeKey = null;
    this.replies = new Set();
    this.scores = new Map();
    this.round = 0;
    this.prev = null;
    this.history = []; // nhật ký từng ván: { round, players, log }
    this.timers = new Map();
    this.deadline = null;
    this.state = null;
    this.settled = false;
  }

  start(players = this.players) {
    this.stop();
    this.players = players;
    for (const p of players) {
      if (!this.scores.has(p.id)) this.scores.set(p.id, 0);
      if (p.bot && !this.looks.has(p.id)) this.looks.set(p.id, randomAvatar(Math.random, p.name));
      p.avatar = p.bot ? this.looks.get(p.id) : cleanAvatar(p.avatar);
    }
    const winner = this.prev ? this.seatOf(this.prev.winner) : -1, loser = this.prev ? this.seatOf(this.prev.loser) : -1;
    const prev = winner < 0 ? null : { winner, loser: loser < 0 ? null : loser };
    this.state = this.game.create(players.length, { rng: this.rng, opts: this.options, prev, round: this.round, house: this.nextHouse() });
    this.round++;
    this.history.push({ round: this.round, players: players.map(p => ({ id: p.id, name: p.name })), log: (this.state.log ??= []) });
    if (this.history.length > KEEP) this.history.shift();
    this.settled = false;
    this.deadline = null;
    this.changed(1600);
  }

  /** Trò xoay nhà cái (houseRounds): nhớ theo người chứ không theo ghế, vì giữa các ván có người vào ra. */
  nextHouse() {
    const limit = this.game.houseRounds, n = this.players.length, h = this.house;
    if (!limit) return undefined;
    let seat = h ? this.seatOf(h.id) : Math.floor(this.rng() * n), round = 1;
    if (h && seat < 0) seat = h.seat % n; // nhà cái đã rời bàn: người ngồi vào chỗ đó cầm cái
    else if (h && h.round >= limit) seat = (seat + 1) % n;
    else if (h) round = h.round + 1;
    this.house = { id: this.players[seat].id, seat, round };
    return { seat, round };
  }

  get over() { return !this.state || this.state.over; }
  seatOf(id) { return this.players.findIndex(p => p.id === id); }

  act(id, action) {
    const seat = this.seatOf(id);
    if (seat < 0 || !this.state) throw new RuleError('Bạn chưa ngồi vào bàn.');
    this.game.apply(this.state, seat, action);
    this.changed();
  }

  changed(extra = 0) {
    if (this.state.over && !this.settled) {
      const r = this.state.result;
      this.players.forEach((p, i) => this.scores.set(p.id, Math.round((this.scores.get(p.id) + r.deltas[i]) * 10) / 10));
      for (const i of r.order) record(this.state, i, r.tags[i].replaceAll(' · ', ', ') + (this.game.leftover && this.state.hands[i].length ? ', còn #' : ''), this.game.leftover ? this.state.hands[i] : null, { delta: r.deltas[i], end: true });
      for (const x of r.notes) record(this.state, x.seat, x.text + (x.to != null ? ' (trả @)' : ''), null, { to: x.to ?? undefined, end: true });
      this.prev = { winner: this.players[r.order[0]].id, loser: this.players[r.order[r.order.length - 1]].id };
    }
    this.settled = this.state.over;
    this.schedule(extra + (this.game.pause?.(this.state) ?? 0)); // trò có hoạt cảnh dài: chờ diễn xong rồi mới tới lượt sau
    this.onChange();
  }

  /** Hẹn giờ cho máy và cho người chơi quá giờ. */
  schedule(extra = 0) {
    const s = this.state, acting = this.game.actors(s);
    // Trò tuần tự: mỗi thao tác mở lại đồng hồ. Trò đồng thời (turn = null): một đồng hồ cho cả giai đoạn.
    const key = s.turn == null ? s.phase : `${s.eventN}|${s.phase}`;
    if (key !== this.clockKey || !this.deadline) {
      this.clockKey = key;
      this.deadline = this.timed && acting.length ? Date.now() + this.game.turnTime * 1000 + extra : null;
    }
    if (!acting.length) this.deadline = null;
    this.planNudge(acting.length === 1 ? acting[0] : -1, key);
    for (const [seat, t] of this.timers) if (t.key !== key || !acting.includes(seat)) { clearTimeout(t.h); this.timers.delete(seat); }
    for (const seat of acting) {
      if (this.timers.has(seat)) continue;
      const p = this.players[seat], auto = !!(p.bot || p.away);
      if (!auto && !this.deadline) continue;
      const [lo, hi] = this.botDelay.map(x => x * (this.game.tempo ?? 1));
      const ms = auto ? extra + lo + this.rng() * (hi - lo) : Math.max(0, this.deadline - Date.now()) + 400;
      this.timers.set(seat, { key, h: setTimeout(() => this.auto(seat, auto), ms) });
    }
  }

  /** Người thật nghĩ quá lâu thì một người máy lên tiếng giục, mỗi lượt một lần. */
  planNudge(seat, key) {
    const p = this.players[seat], bots = this.players.filter(x => x.bot);
    const want = this.game.nudge && p && !p.bot && !p.away && bots.length ? key : null;
    if (want === this.nudgeKey) return;
    clearTimeout(this.nudgeTimer);
    this.nudgeKey = want;
    if (want != null) this.nudgeTimer = setTimeout(() => this.onEmote(bots[Math.floor(Math.random() * bots.length)].id, NUDGE.id, this.line()), this.nudgeAfter);
  }
  line() { return Math.floor(Math.random() * NUDGE.lines.length); }

  auto(seat, smart) {
    this.timers.delete(seat);
    if (this.over || !this.game.actors(this.state).includes(seat)) return;
    const v = this.game.view(this.state, seat);
    try {
      this.game.apply(this.state, seat, smart ? this.game.bot(v, this.rng) : this.game.timeout(v, this.rng));
    } catch (e) {
      console.error('Lỗi lượt tự động', this.game.id, e);
      this.game.apply(this.state, seat, this.game.timeout(v, this.rng));
    }
    this.changed();
  }

  /** Người chơi rời hoặc quay lại: máy đánh thay hoặc trả quyền. */
  setAway(id, away) {
    const seat = this.seatOf(id), p = this.players[seat];
    if (!p || !!p.away === away) return;
    p.away = away;
    const t = this.timers.get(seat);
    if (t) { clearTimeout(t.h); this.timers.delete(seat); }
    if (!this.over) this.schedule();
  }

  setAvatar(id, avatar) {
    const p = this.players[this.seatOf(id)];
    if (!p) return;
    p.avatar = cleanAvatar(avatar);
    if (this.state) this.onChange();
  }

  /** Đang chờ người khác đánh thì mới giục được. */
  canNudge(seat) { return !!this.game.nudge && !this.over && !this.game.actors(this.state).includes(seat); }

  /** Người chơi tỏ cảm xúc; thỉnh thoảng máy đáp lại. Bấm quá nhanh thì bỏ qua. say: câu giục, là số thứ tự trong NUDGE.lines. */
  emote(id, emo, say) {
    const now = Date.now(), seat = this.seatOf(id), nudge = emo === NUDGE.id;
    if (!this.state || seat < 0 || !(nudge ? this.canNudge(seat) : isEmotion(emo)) || now - (this.emoted.get(id) ?? 0) < 600) return;
    if (nudge && now - (this.nudged.get(id) ?? 0) < NUDGE_GAP) return;
    this.emoted.set(id, now);
    if (nudge) {
      this.nudged.set(id, now);
      this.onEmote(id, emo, Number.isInteger(say) && say in NUDGE.lines ? say : this.line());
    } else this.onEmote(id, emo);
    for (const p of this.players) {
      if (!p.bot || Math.random() > 0.45) continue;
      const h = setTimeout(() => { this.replies.delete(h); this.onEmote(p.id, replyTo(emo)); }, 700 + Math.random() * 1300);
      this.replies.add(h);
    }
  }

  stop() {
    clearTimeout(this.nudgeTimer);
    this.nudgeKey = null;
    for (const h of this.replies) clearTimeout(h);
    this.replies.clear();
    for (const t of this.timers.values()) clearTimeout(t.h);
    this.timers.clear();
  }

  /** Nhật ký một ván, từ dòng thứ from trở đi (người xem đã có phần trước). Không có ván đó thì lấy ván mới nhất. */
  logOf(round, from) {
    const h = this.history, r = h.find(x => x.round === round) ?? h.at(-1);
    if (!r) return null;
    const at = r.round === round && Number.isInteger(from) && from > 0 && from <= r.log.length ? from : 0;
    return { round: r.round, first: h[0].round, last: h.at(-1).round, players: r.players, from: at, items: r.log.slice(at) };
  }

  viewFor(id) {
    return {
      gameId: this.game.id, round: this.round, remain: this.deadline ? Math.max(0, this.deadline - Date.now()) : null, total: this.game.turnTime * 1000,
      players: this.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, away: !!p.away, avatar: p.avatar, score: this.scores.get(p.id) })),
      g: this.game.view(this.state, this.seatOf(id)),
    };
  }
}
