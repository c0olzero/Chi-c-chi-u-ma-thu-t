import { getGame, cleanOptions } from './games/index.js';
import { RuleError } from './cards.js';

export const BOT_NAMES = ['Cô Tám', 'Bác Ba', 'Anh Tư', 'Chị Năm', 'Chú Sáu', 'Dì Bảy', 'Ông Chín', 'Cậu Út'];

/**
 * Một bàn chơi: chạy nhiều ván, điều khiển máy, đồng hồ và điểm.
 * Dùng chung cho chơi đơn (trong trình duyệt) và chơi mạng (trên máy chủ).
 * players: [{ id, name, bot, away }]
 */
export class Table {
  constructor({ gameId, options, players, rng = Math.random, timed = false, botDelay = [800, 1500], onChange = () => {} }) {
    this.game = getGame(gameId);
    if (!this.game) throw new RuleError('Trò chơi không tồn tại.');
    Object.assign(this, { options: cleanOptions(this.game, options), players, rng, timed, botDelay, onChange });
    this.scores = new Map();
    this.round = 0;
    this.prev = null;
    this.timers = new Map();
    this.deadline = null;
    this.state = null;
    this.settled = false;
  }

  start(players = this.players) {
    this.stop();
    this.players = players;
    for (const p of players) if (!this.scores.has(p.id)) this.scores.set(p.id, 0);
    const winner = this.prev ? this.seatOf(this.prev.winner) : -1, loser = this.prev ? this.seatOf(this.prev.loser) : -1;
    const prev = winner < 0 ? null : { winner, loser: loser < 0 ? null : loser };
    this.state = this.game.create(players.length, { rng: this.rng, opts: this.options, prev, round: this.round });
    this.round++;
    this.settled = false;
    this.deadline = null;
    this.changed(1600);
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
      this.prev = { winner: this.players[r.order[0]].id, loser: this.players[r.order[r.order.length - 1]].id };
    }
    this.settled = this.state.over;
    this.schedule(extra);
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
    for (const [seat, t] of this.timers) if (t.key !== key || !acting.includes(seat)) { clearTimeout(t.h); this.timers.delete(seat); }
    for (const seat of acting) {
      if (this.timers.has(seat)) continue;
      const p = this.players[seat], auto = !!(p.bot || p.away);
      if (!auto && !this.deadline) continue;
      const [lo, hi] = this.botDelay;
      const ms = auto ? extra + lo + this.rng() * (hi - lo) : Math.max(0, this.deadline - Date.now()) + 400;
      this.timers.set(seat, { key, h: setTimeout(() => this.auto(seat, auto), ms) });
    }
  }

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

  stop() {
    for (const t of this.timers.values()) clearTimeout(t.h);
    this.timers.clear();
  }

  viewFor(id) {
    return {
      gameId: this.game.id, round: this.round, remain: this.deadline ? Math.max(0, this.deadline - Date.now()) : null, total: this.game.turnTime * 1000,
      players: this.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, away: !!p.away, score: this.scores.get(p.id) })),
      g: this.game.view(this.state, this.seatOf(id)),
    };
  }
}
