// Màn chơi: nhận trạng thái từ bàn (nội bộ hoặc mạng), bày bài lên sân khấu và vẽ phần điều khiển.
import { getGame } from '@shared/games/index.js';
import { PRESENTERS } from './games/index.js';
import { RX, RZ } from './stage.js';
import { fmt, h, icon, toast } from './dom.js';
import { SUIT_CHARS, SUIT_NAMES, make, rankChar } from '@shared/cards.js';
import { settings, set, onSettings } from './settings.js';
import { sound } from './sound.js';
import { confetti } from './confetti.js';
import { Crowd } from './avatar/crowd.js';
import { EmotionWheel } from './wheel.js';
import { LogPanel } from './log.js';
import { NUDGE } from '@shared/avatar.js';
import { NUDGE_GAP } from '@shared/table.js';

const SLOW = 8000; // người khác nghĩ lâu hơn chừng này thì hiện nút Giục
const total = d => (d < 0 ? '−' : '') + String(Math.abs(d)).replace('.', ',');

export class GameView {
  /** link: { act(action), emote(id), next(), leave(), canNext(), isNet } */
  constructor(stage, root, link) {
    Object.assign(this, { stage, root, link });
    this.sel = new Set();
    this.peek = new Set();
    this.order = [];
    this.plates = new Map();
    this.seen = 0;
    this.sortMode = 0;
    this.sortWay = 0;
    this.crowd = stage.actors = new Crowd(stage);
    this.build();
    stage.handlers = {
      onTap: c => this.tap(c),
      onHover: c => this.hover(c),
      group: c => (this.p?.select === 'multi' && this.sel.has(c) ? this.order.filter(x => this.sel.has(x)) : [c]),
      onDrag: d => this.dragHint(d),
      onDrop: (cards, target, after, close) => this.drop(cards, target, after, close),
      onPlay: (c, cards) => this.dropPlay(cards),
      onTake: c => this.dropTake(c),
      onTable: name => (name === 'muck' ? this.openMuck() : this.tapTable(name)),
      onEmpty: () => { if (this.p?.select !== 'swap' && this.sel.size) { this.sel.clear(); this.refresh(); } },
      onResize: () => this.place(),
    };
    this.keys = e => this.key(e);
    this.blur = () => this.reveal(false);
    addEventListener('keydown', this.keys);
    addEventListener('keyup', this.keys);
    addEventListener('blur', this.blur);
    document.addEventListener('visibilitychange', this.blur);
    this.unsub = onSettings(p => {
      if ('view' in p) this.setView();
      if ('board' in p && this.view) this.refresh();
      if (('cover' in p || 'table' in p || 'avatar' in p) && this.view) this.refresh();
    });
    this.clock = setInterval(() => this.tick(), 250);
    this.setView();
  }

  destroy() {
    removeEventListener('keydown', this.keys);
    removeEventListener('keyup', this.keys);
    removeEventListener('blur', this.blur);
    document.removeEventListener('visibilitychange', this.blur);
    this.unsub();
    clearInterval(this.clock);
    clearTimeout(this.overTimer);
    this.stopConfetti?.();
    this.stage.handlers = {};
    this.stage.actors = null;
    this.stage.look.to = 0;
    this.stage.studio.live.delete(this.portrait);
    this.crowd.dispose();
    this.wheel.destroy();
    this.stage.setItems([], true);
    this.stage.setBoard(null);
    this.stage.setChips();
    this.root.replaceChildren();
    this.root.hidden = true;
  }

  applyPose() {
    const wide = innerWidth / innerHeight > 1.15;
    this.stage.setPose(this.pov ? { elev: 66, span: 14, tz: 0.75, pov: 1 } : wide ? { elev: 66, span: 14, tz: 0.75 } : { elev: 80, span: 15, tz: 4.2, fit: 0.9 });
  }

  // ───────── Góc nhìn người chơi ─────────
  get pov() { return settings.view === 'pov'; }
  setView() {
    this.crowd.setOn(this.pov);
    this.root.classList.toggle('pov', this.pov);
    this.viewBtn.setAttribute('aria-pressed', String(this.pov));
    if (!this.pov) this.stage.look.to = 0;
    this.applyPose();
    if (this.view) this.refresh();
  }
  /** Ai đó (hoặc máy) tỏ cảm xúc. */
  emote(id, emo, say) {
    const seat = this.view?.players.findIndex(p => p.id === id) ?? -1, line = emo === NUDGE.id && NUDGE.lines[say];
    if (seat < 0) return;
    this.crowd.emote(seat, line ? NUDGE.face : emo, { dur: 3200, weight: 5 });
    if (line) { this.bubble(seat, line, 'giuc'); sound('nudge'); }
  }
  /** Giục người đang nghĩ: hiện ngay trên máy mình rồi báo cho cả bàn. */
  nudge() {
    const { v } = this, now = performance.now();
    if (v.over || v.seat < 0) return;
    if (v.turn === v.seat) return toast('Đang tới lượt bạn mà!');
    if (now - (this.nudgedAt ?? -1e9) < NUDGE_GAP) return;
    this.nudgedAt = now;
    const say = (this.lastLine = ((this.lastLine ?? Math.floor(Math.random() * 4)) + 1 + Math.floor(Math.random() * (NUDGE.lines.length - 1))) % NUDGE.lines.length); // không lặp lại câu vừa nói
    this.emote(this.view.players[v.seat].id, NUDGE.id, say);
    this.link.emote(NUDGE.id, say);
    this.tick();
  }

  // ───────── Dữ liệu cho phần bày bàn ─────────
  get v() { return this.view.g; }
  get visible() { return !settings.cover || this.revealing || this.v.over || !!this.p.faceUp; }
  rel(seat) { const b = Math.max(0, this.v.seat); return (seat - b + this.v.n) % this.v.n; }
  name(seat) { return seat === this.v.seat ? 'bạn' : this.view.players[seat].name; }
  /** Các cách bày của một kiểu xếp: thường chỉ một, Tá lả có thêm các cách xoay phỏm. */
  sortWays(s, hand) { return s.ways ? s.ways(hand, this.v) : [s.fn(hand, this.v)]; }
  sort(hand) {
    const s = this.p.sorts[this.sortMode % (this.p.sorts.length || 1)];
    if (!s) return [...hand];
    const ways = this.sortWays(s, hand);
    return ways[Math.min(this.sortWay, ways.length - 1)];
  }

  update(view) {
    const first = !this.view || this.view.round !== view.round, wasOver = this.view?.g.over;
    this.view = view;
    this.p = PRESENTERS[view.gameId];
    this.endAt = view.remain != null ? performance.now() + view.remain : null;
    this.nextAt = view.nextIn != null ? performance.now() + view.nextIn : null;
    const v = view.g, think = `${view.round}|${v.turn}|${v.phase}|${v.events.at(-1)?.n}`;
    if (think !== this.think) { this.think = think; this.thinkAt = performance.now(); }
    if (first) {
      this.sel.clear(); this.peek.clear(); this.hovered = null;
      this.sortMode = 0; this.sortWay = 0;
      this.layKey = null;
      this.seen = 0;
      this.closeResult();
      this.closeMuck();
      this.stage.setItems([]);
      this.stage.origin = { x: 0, z: -0.7 };
      this.order = this.p.initial ? this.p.initial(v) : this.sort(v.hand);
    } else {
      const has = new Set(v.hand), keep = this.order.filter(c => has.has(c));
      // Thứ tự do người chơi xếp được giữ nguyên, lá mới thêm vào bên phải
      this.order = v.mine ? v.mine.flat() : [...keep, ...v.hand.filter(c => !keep.includes(c))];
      for (const c of this.sel) if (!has.has(c)) this.sel.delete(c);
    }
    this.fresh = first && !v.over;
    this.justOver = v.over && !wasOver;
    this.announce(v, first);
    this.refresh();
    this.fresh = false;
    if (v.over && (this.justOver || first)) {
      clearTimeout(this.overTimer);
      this.overTimer = setTimeout(() => this.openResult(), this.justOver ? (this.p.overDelay ?? 1500) + (this.pov ? 1600 : 0) : 300); // ngồi vào bàn thì chậm lại cho kịp nhìn mặt mọi người
    }
    this.justOver = false;
  }

  announce(v, first) {
    const fresh = v.events.filter(e => e.n > this.seen && !(first && e.type !== 'deal' && e.type !== 'win'));
    this.seen = v.events.at(-1)?.n ?? this.seen;
    this.news = fresh;
    let delay = 0;
    for (const e of fresh) {
      if (e.type === 'win') {
        const won = v.seat < 0 || v.result.deltas[v.seat] >= 0;
        setTimeout(() => sound(won ? 'win' : 'lose'), (this.p.overDelay ?? 900) - 300);
      } else if (!this.p.board || (e.type !== 'deal' && e.type !== 'dice')) setTimeout(() => sound(e.type), delay);
      if (e.text && e.seat != null && e.type !== 'win') this.bubble(e.seat, e.text, e.type);
      delay += 90;
    }
    const my = v.turn === v.seat && v.seat >= 0;
    if (my && !this.wasMine) setTimeout(() => sound('turn'), 260);
    this.wasMine = my;
  }

  // ───────── Thao tác ─────────
  act(action) {
    this.link.act(action);
    if (action.type !== 'edit') this.sel.clear();
    if (this.view) this.refresh();
  }

  tap(c) {
    const mode = this.p.select, v = this.v;
    if (v.over || !this.order.includes(c)) return;
    if (mode === 'flip') {
      if (!this.peek.delete(c)) this.peek.add(c);
      sound('draw');
    } else if (mode === 'multi') {
      if (!this.sel.delete(c)) this.sel.add(c);
      sound('select');
    } else if (mode === 'single') {
      const again = this.sel.has(c);
      this.sel.clear();
      if (!again) this.sel.add(c);
      sound('select');
    } else if (mode === 'swap') {
      const [other] = this.sel;
      this.sel.clear();
      if (other == null) this.sel.add(c); else if (other !== c) this.swap(other, c);
      sound('select');
    }
    this.refresh();
  }

  swap(a, b) {
    const o = this.order, i = o.indexOf(a), j = o.indexOf(b);
    [o[i], o[j]] = [o[j], o[i]];
  }

  drop(cards, target, after, close) {
    cards = cards.filter(c => this.order.includes(c));
    if (!cards.length || !this.order.includes(target)) return;
    if (this.p.select === 'swap') { if (close) { this.swap(cards[0], target); sound('select'); } this.sel.clear(); } else {
      const o = this.order.filter(x => !cards.includes(x));
      o.splice(o.indexOf(target) + after, 0, ...cards);
      this.order = o;
    }
    this.refresh();
  }

  /** Kéo bài từ tay thả ra giữa bàn: đánh luôn nếu hợp lệ. Trả về false nếu trò này không đánh bằng cách kéo. */
  dropPlay(cards) {
    if (!this.p.drop) return false;
    if (this.v.over || this.v.seat < 0 || !cards.every(c => this.order.includes(c))) return true;
    const a = this.p.drop(this, cards);
    if (typeof a === 'string') toast(a, 'bad'); else this.act(a);
    return true;
  }

  /** Kéo lá trên bàn về tay (Tá lả: ăn). */
  dropTake(card) {
    const a = this.p.take?.(this, card);
    if (typeof a === 'string') toast(a, 'bad'); else if (a) this.act(a);
  }

  /** Bấm vào nọc hoặc lá bài trên bàn. Chơi mạng thì bấm đúp cũng chỉ gửi một lần. */
  tapTable(name) {
    const a = this.p.table?.(this, name);
    if (typeof a === 'string') return toast(a, 'bad');
    if (!a || this.tapped === this.view) return;
    this.tapped = this.view;
    this.act(a);
  }

  /** Vùng thả trên bàn, hiện khi đang kéo. */
  dragHint(d) {
    const show = d && !d.take && this.p.drop && !this.v.over && this.v.seat >= 0;
    this.zoneEl.hidden = !show;
    if (!show) return;
    this.zoneEl.classList.toggle('on', d.over);
    this.zoneEl.firstChild.textContent = `Thả ra bàn để ${this.p.dropVerb?.(this) || 'đánh'}`;
  }

  hover(c) {
    const had = this.p?.focus?.(this);
    this.hovered = c;
    if (this.view && this.p.focus && this.p.focus(this) !== had) this.refresh();
  }

  setOrder(o) { this.order = o; this.sel.clear(); sound('draw'); this.refresh(); }

  hint() {
    const a = getGame(this.view.gameId).bot(this.v), cards = this.p.hintCards?.(a);
    this.sel.clear();
    if (cards) cards.forEach(c => this.sel.add(c));
    else toast(this.p.hintText?.[a.type] || 'Nên bỏ lượt');
    sound('select');
    this.refresh();
  }

  reveal(on) {
    if (!!this.revealing === on) return;
    this.revealing = on;
    this.holdBtn.classList.toggle('on', on);
    if (this.view) this.refresh();
  }

  key(e) {
    if (e.target.closest?.('input, select, textarea') || !this.view) return;
    if (e.code === 'Space') {
      if (document.body.classList.contains('panel-open')) return;
      e.preventDefault();
      return this.reveal(e.type === 'keydown');
    }
    if (!this.muckEl.hidden) {
      if (e.type === 'keydown' && !e.repeat && (e.key === 'Escape' || e.key.toUpperCase() === 'R')) { e.preventDefault(); this.closeMuck(); }
      return; // đang xem bài đã bỏ thì không đánh nhầm bằng phím
    }
    if (this.log.open) {
      if (e.type === 'keydown' && !e.repeat && !document.body.classList.contains('panel-open') && (e.key === 'Escape' || e.key.toUpperCase() === 'L')) { e.preventDefault(); this.log.close(); }
      return;
    }
    if (e.type !== 'keydown' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || document.body.classList.contains('panel-open')) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === 'R' && this.p.muck && this.canMuck && !this.v.over) return this.openMuck();
    if (k === 'L') return this.openLog();
    if (k === 'C') return set({ cover: !settings.cover });
    if (k === 'V') return set({ view: this.pov ? 'top' : 'pov' });
    if (k === 'Enter' && e.target.closest?.('button')) return;
    const a = (this.v.over ? [] : this.p.actions(this)).find(x => x && x.key === k && !x.disabled);
    if (a) { e.preventDefault(); a.run(); } else if (k === 'Enter' && this.resultOpen && this.link.canNext()) this.link.next();
  }

  // ───────── Giao diện ─────────
  build() {
    const btn = (ic, label, onclick) => h('button.round', { title: label, 'aria-label': label, onclick }, icon(ic));
    this.title = h('p.game-title');
    this.platesEl = h('div.plates');
    this.warnEl = h('div.warn', { role: 'alert', hidden: true });
    this.statusEl = h('p.status', { role: 'status' });
    this.actionsEl = h('div.actions');
    this.rowsEl = h('div.chi-names');
    this.tagsEl = h('div.card-tags');
    this.countsEl = h('div.counts', { 'aria-hidden': 'true' }); // điểm đã có trong dòng trạng thái và nhãn ghế
    this.countEls = new Map();
    this.zoneEl = h('div.drop-zone', { hidden: true }, h('span'));
    this.coverBtn = h('button.switch', { role: 'switch', onclick: () => set({ cover: !settings.cover }) }, h('span.track'), h('span', 'Che bài'));
    this.holdBtn = h('button.hold', { title: 'Giữ chuột hoặc phím cách' }, icon('eye'), h('span', 'Giữ để xem'));
    this.holdBtn.addEventListener('pointerdown', e => { this.holdBtn.setPointerCapture(e.pointerId); this.reveal(true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.holdBtn.addEventListener(t, () => this.reveal(false));
    this.holdBtn.addEventListener('contextmenu', e => e.preventDefault());
    this.sortBtn = h('button.quiet', { onclick: () => this.resort() }, icon('sort'), h('span', 'Xếp bài'));
    this.muckBtn = h('button.muck-btn', { title: 'Xem bài đã bỏ (phím R)', hidden: true, onclick: () => this.openMuck() });
    this.muckEl = h('div.muck', { hidden: true, onclick: e => { if (e.target === this.muckEl) this.closeMuck(); } });
    this.viewBtn = h('button.round.view-btn', { title: 'Ngồi vào bàn / nhìn từ trên (phím V)', 'aria-label': 'Ngồi vào bàn', onclick: () => set({ view: this.pov ? 'top' : 'pov' }) }, icon('seat'), h('span', 'Góc nhìn'));
    const { studio } = this.stage;
    this.wheel = new EmotionWheel({
      onNudge: () => this.nudge(),
      onPick: id => { if (id === NUDGE.id) return this.nudge(); this.emote(this.view.players[this.v.seat]?.id, id); this.link.emote(id); sound('select'); },
      paint: (c, emo) => studio.still(c, settings.avatar, { emo, zoom: 1.12 }),
    });
    this.portrait = { canvas: this.wheel.face, avatar: this.crowd.me, opts: { zoom: 1 / 1.3, bg: null } };
    studio.live.add(this.portrait);
    this.resultEl = h('section.result', { 'aria-label': 'Kết quả ván bài', hidden: true });
    this.log = new LogPanel({ ask: (round, from) => this.link.log(round, from), me: () => this.view.players[this.v.seat]?.id, color: i => this.p.color?.(this, i) });
    this.root.replaceChildren(
      h('div.top', h('div.top-l', btn('door', 'Rời bàn', () => this.link.leave()), this.title),
        h('div.top-r', this.viewBtn, btn('log', 'Nhật ký ván (phím L)', () => this.openLog()), btn('book', 'Luật chơi', () => this.link.help()), btn('gear', 'Tuỳ chọn', () => this.link.options()), document.fullscreenEnabled && btn('full', 'Toàn màn hình', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())))),
      this.zoneEl, this.muckBtn, this.platesEl, this.rowsEl, this.tagsEl, this.countsEl,
      h('div.dock', this.warnEl, this.statusEl, this.actionsEl),
      this.wheel.el,
      h('div.corner', this.sortBtn, this.holdBtn, this.coverBtn),
      this.resultEl, this.muckEl, this.log.el,
    );
    this.root.hidden = false;
  }

  resort() {
    // Bài đang đúng kiểu hiện tại thì sang cách bày kế tiếp (hết cách thì sang kiểu sau), bỏ qua cách trông y hệt
    const now = this.order.join(), all = [];
    this.p.sorts.forEach((s, m) => this.sortWays(s, this.v.hand).forEach((o, w) => all.push({ m, w, o })));
    let next = this.sort(this.v.hand);
    if (next.join() === now) {
      const at = all.findIndex(x => x.m === this.sortMode % this.p.sorts.length && x.o.join() === now);
      for (let k = 1; k <= all.length; k++) {
        const x = all[(at + k) % all.length];
        if (x.o.join() !== now) { this.sortMode = x.m; this.sortWay = x.w; next = x.o; break; }
      }
    }
    if (next.key != null) this.layKey = next.key; // phỏm đang gom cũng là cách sẽ hạ
    this.order = [...next];
    sound('draw');
    this.refresh();
  }

  refresh() {
    const { v, p, view } = this;
    this.stage.exit = p.muck?.(this)?.at ?? null; // lá rời bàn bay về chồng bài bỏ
    this.crowd.sync(view, i => this.rel(i), settings.avatar);
    this.stage.setItems(this.pov ? this.crowd.hold(p.items(this)) : p.items(this));
    this.stage.setPlaque(p.plaque?.(this));
    this.stage.setChips(p.chips?.(this));
    this.stage.setBoard(p.board?.(this));
    if (this.news) { this.crowd.events(view.gameId, this.news, v); this.news = null; }
    this.wheel.el.hidden = !this.pov || v.seat < 0;
    if (!this.wheel.el.hidden) { this.wheel.setNudge(!!getGame(view.gameId).nudge); this.wheel.setLook(settings.avatar); }
    this.tick();
    this.title.textContent = `${getGame(view.gameId).name}, ván ${view.round}`;
    const spectator = v.seat < 0;
    this.statusEl.textContent = v.over ? '' : spectator ? 'Bạn đang xem, ván sau sẽ vào chơi' : p.status(this);
    this.statusEl.classList.toggle('mine', !v.over && v.turn === v.seat && !spectator);
    this.root.dataset.game = view.gameId;
    this.root.classList.toggle('crowded', v.n > 6);
    const warn = !v.over && !spectator && p.warn?.(this);
    if (warn && this.warnEl.hidden) sound('warn');
    if (warn && this.warnText !== warn.text) this.warnEl.replaceChildren(h('b', warn.title), h('span', warn.text));
    this.warnText = warn ? warn.text : null;
    this.warnEl.hidden = !warn;
    const acts = v.over ? (this.aside ? [{ label: 'Xem kết quả', primary: true, run: () => this.setAside(false) }] : []) : p.actions(this).filter(Boolean);
    const sig = acts.map(a => [a.label, a.key, a.primary, a.disabled, a.round, a.tone].join()).join('|');
    if (sig !== this.actSig) {
      this.actSig = sig;
      this.actionsEl.replaceChildren(...acts.map((a, i) => h(`button${a.primary ? '.primary' : ''}${a.tone ? `.tone-${a.tone}` : ''}${a.chip ? `.chip.chip-${a.chip}` : a.round ? '.num' : ''}`, { disabled: a.disabled, onclick: () => this.acts[i].run() }, a.icon && icon(a.icon), a.label, a.key && h('kbd', a.key === 'Escape' ? 'Esc' : a.key))));
    }
    this.acts = acts;
    this.root.classList.toggle('busy', acts.length > 3 && (!acts[0].round || !!acts[0].chip)); // nhiều nút: màn hẹp thì nâng lên khỏi ảnh nhân vật
    const holding = !spectator && !v.over && !v.mine;
    this.sortBtn.hidden = !p.sorts.length || !holding || !v.hand.length;
    this.coverBtn.setAttribute('aria-checked', settings.cover);
    this.coverBtn.hidden = !!p.faceUp;
    this.holdBtn.hidden = !settings.cover || p.faceUp || spectator || v.over;
    if (!this.stage.board?.busy) this.log.refresh(); // đang diễn thì chờ, kẻo lộ kết quả
    this.drawMuck();
    this.drawPlates();
    this.place();
  }

  openLog() {
    this.closeMuck();
    this.log.show(this.view.round);
    sound('select');
  }

  // ───────── Xem chồng bài bỏ ─────────
  /** Chỉ chơi đơn mới được lật chồng bài bỏ ra xem; chơi mạng thì phải tự nhớ bài. */
  get canMuck() { return !this.link.isNet; }
  openMuck() {
    if (!this.p.muck || !this.canMuck || this.v.over || !this.muckEl.hidden) return;
    this.muckFrom = document.activeElement;
    this.muckEl.hidden = false;
    this.drawMuck();
    this.muckEl.querySelector('button').focus({ preventScroll: true });
    sound('select');
  }
  closeMuck() {
    if (this.muckEl.hidden) return;
    this.muckEl.hidden = true;
    if (this.muckFrom?.isConnected) this.muckFrom.focus({ preventScroll: true });
  }
  drawMuck() {
    const m = !this.v.over && this.canMuck && this.p.muck?.(this), word = m?.word || 'bỏ';
    this.muckBtn.hidden = !m;
    if (!m) return this.closeMuck();
    this.muckBtn.replaceChildren(icon('eye'), h('span', `Bài đã ${word}`), h('b', String(m.cards.length)));
    this.muckBtn.setAttribute('aria-label', `Xem bài đã ${word}, ${m.cards.length} lá`);
    if (this.muckEl.hidden) return;
    const sig = m.cards.join();
    if (this.muckEl.firstChild && this.muckSig === sig + m.trump) return;
    this.muckSig = sig + m.trump;
    const gone = new Set(m.cards), focus = this.muckEl.contains(document.activeElement);
    // Chất chủ lên đầu; trong mỗi chất xếp từ 2 tới Át, lá chưa bỏ để ô trống
    const suits = [m.trump, ...[0, 1, 2, 3].filter(s => s !== m.trump)].filter(s => s != null), ranks = m.ranks || [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1];
    const close = h('button.round', { title: 'Đóng', 'aria-label': 'Đóng', onclick: () => this.closeMuck() }, icon('close'));
    this.muckEl.replaceChildren(h('section', { role: 'dialog', 'aria-label': `Bài đã ${word}` },
      h('header', h('h2', `Bài đã ${word}`), h('p', m.cards.length ? `${m.cards.length} lá. Ô mờ là lá chưa ${word}` : `Chưa có lá nào bị ${word}`), close),
      suits.map(s => h(`div.muck-row${s >= 2 ? '.red' : ''}`,
        h('span.muck-suit', SUIT_CHARS[s], s === m.trump && h('small', 'Chủ')),
        h('ul', { 'aria-label': `Chất ${SUIT_NAMES[s]}` }, ranks.map(r => h(`li${gone.has(make(r, s)) ? '.gone' : ''}`, { 'aria-label': `${rankChar(r)} ${SUIT_NAMES[s]}${gone.has(make(r, s)) ? `, đã ${word}` : `, chưa ${word}`}` }, rankChar(r), h('i', SUIT_CHARS[s]))))))));
    if (focus) close.focus({ preventScroll: true });
  }

  drawPlates() {
    const { v, view } = this;
    for (const [i, el] of this.plates) if (i >= v.n) { el.root.remove(); this.plates.delete(i); }
    view.players.forEach((pl, i) => {
      let el = this.plates.get(i);
      if (!el) {
        el = { name: h('b'), score: h('span.score'), tag: h('span.tag'), bar: h('i.bar'), bubble: h('span.bubble', { hidden: true }) };
        el.root = h('div.plate', h('div.plate-in', el.name, el.score, el.bar), el.tag, el.bubble);
        this.platesEl.append(el.root);
        this.plates.set(i, el);
      }
      const acting = !v.over && (v.turn === i || (v.turn === -1 && this.isActing(i)));
      const mau = this.p.color?.(this, i);
      if (mau) el.name.style.setProperty('--mau', mau);
      el.name.classList.toggle('mau', !!mau);
      el.name.textContent = pl.name + (i === v.seat ? ' (bạn)' : '');
      el.score.textContent = total(pl.score + (v.over ? 0 : (this.p.side ? this.p.side(this) : v.side)?.[i] ?? 0)); // Tá lả, cá ngựa: có điểm ngay trong ván
      el.tag.textContent = pl.away ? 'Mất kết nối' : v.over && this.resultOpen ? fmt(v.result.deltas[i]) : this.p.seat(this, i) || '';
      el.tag.hidden = !el.tag.textContent;
      el.root.className = `plate${acting ? ' acting' : ''}${this.rel(i) === 0 ? ' home' : ''}${pl.away ? ' away' : ''}`;
    });
  }
  isActing(i) { const v = this.v; return v.ready ? !v.ready[i] : v.phase === 'bet' ? i !== v.banker && !v.bets[i] : v.opened ? !v.opened[i] : false; }

  bubble(seat, text, type) {
    requestAnimationFrame(() => {
      const b = this.plates.get(seat)?.bubble;
      if (!b || this.plates.get(seat).tag.textContent === text.replace('!', '')) return; // nhãn ghế đã nói rồi
      b.textContent = text;
      b.className = `bubble ${type}`;
      b.hidden = false;
      b.style.left = '';
      if (this.rel(seat) !== 0) { // đừng để chữ tràn khỏi mép màn hình
        const w = b.offsetWidth / 2 + 8, x = b.parentElement.offsetLeft;
        b.style.left = `calc(50% + ${Math.max(w, Math.min(this.stage.w - w, x)) - x}px)`;
      }
      b.getAnimations().forEach(a => a.cancel());
      b.animate([{ opacity: 0, transform: 'translate(-50%, 6px) scale(.9)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 180, easing: 'cubic-bezier(.2,.9,.3,1)' });
      clearTimeout(b.timer);
      b.timer = setTimeout(() => { b.hidden = true; }, type === 'giuc' ? 3200 : type === 'chop' ? 2400 : 1600);
    });
  }

  /** Đặt bảng tên theo vị trí ghế trong không gian 3D. */
  place() {
    if (!this.view) return;
    const { w, h: H } = this.stage;
    for (const [i, el] of this.plates) {
      const r = this.rel(i), me = r === 0, a = (r * 2 * Math.PI) / this.v.n, s = el.root.style;
      if (me) { s.left = ''; s.top = ''; continue; }
      const side = Math.abs(Math.sin(a)) > 0.8;
      const at = this.pov && this.crowd.anchor(i), pt = at ? this.stage.project(at.x, at.y, at.z) : this.stage.project(Math.sin(a) * (RX + 0.3), 0, side ? Math.cos(a) * RZ - 3.6 : Math.cos(a) * (RZ + (Math.cos(a) < 0 ? 0.7 : 0.2)));
      if (!at && this.p.board && w < 700) pt.y = side ? 178 : 112; // bàn cờ choán hết bề ngang: bảng tên dồn lên trên
      const hw = el.root.offsetWidth / 2 + 8;
      // Đầu sát mép trên thì đặt bảng tên cạnh đầu, đừng che mặt
      if (at && w >= 700 && pt.y < 84) {
        const out = pt.x < w / 2 - 40 ? -1 : 1;
        pt.x = this.stage.project(at.x + out * 1.9, at.y - 1.4, at.z).x + out * hw;
        pt.y = 116;
      }
      s.left = Math.max(hw, Math.min(w - hw, pt.x)) + 'px';
      s.top = Math.max(w < 700 || at ? 84 : 34, Math.min(H * (at ? 0.45 : 0.66), pt.y)) + 'px';
    }
    const rows = this.v.over ? null : this.p.rows?.(this), homes = this.stage.homes;
    const px = (u, v) => ({ x: ((u / this.handW()) + 0.5) * w + this.stage.shift.x / 2, y: (0.5 - v / this.handH()) * H });
    this.rowsEl.hidden = !rows;
    if (rows) {
      this.rowsEl.replaceChildren(...rows.map((r, k) => {
        const hs = homes.filter(x => x.row === k);
        if (!hs.length) return '';
        const right = hs.reduce((m, x) => (x.u > m.u ? x : m)), p = px(right.u + right.w / 2, right.v);
        return h('span', { style: { left: `${Math.min(p.x + 12, w - 96)}px`, top: `${p.y}px` } }, h('b', r.name), r.text);
      }));
    }
    const tags = this.v.over ? [] : homes.filter(x => this.p.tag?.(this, x.card));
    this.tagsEl.replaceChildren(...tags.map(x => {
      const p = px(x.u - x.w / 2, x.v + x.h / 2), tight = (x.gap / this.handW()) * w < 58;
      return h('span', { style: { left: `${p.x}px`, top: `${p.y}px` } }, tight ? 'Ăn' : this.p.tag(this, x.card));
    }));
    const counts = this.p.counts?.(this) ?? [], live = new Set(counts.map(c => c.id));
    for (const [id, el] of this.countEls) if (!live.has(id)) { el.remove(); this.countEls.delete(id); }
    for (const c of counts) {
      let el = this.countEls.get(c.id);
      if (!el) { this.countEls.set(c.id, (el = h('b'))); this.countsEl.append(el); }
      const mine = c.cards && homes.filter(x => c.cards.includes(x.card));
      el.hidden = !!mine && !mine.length;
      if (el.hidden) continue;
      let p;
      if (mine) { // bài trên tay: nằm vắt ở mép dưới
        const u = mine.map(x => x.u), low = Math.min(...mine.map(x => x.v - x.h / 2));
        p = px((Math.min(...u) + Math.max(...u)) / 2, low);
        p.y = Math.min(p.y + (w < 700 ? -14 : 4), H - 34); // màn hẹp: đừng che nhãn của mình ngay bên dưới
      } else { p = this.stage.project(c.x, c.y ?? 0, c.z); p.x += c.dir * 6; }
      el.className = [c.tone, c.small && 'small', mine ? 'mine' : c.under ? 'under' : !c.dir ? 'over' : c.dir < 0 ? 'left' : 'right'].filter(Boolean).join(' ');
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      if (el.textContent !== c.text) {
        el.textContent = c.text;
        el.animate?.([{ scale: 1.35 }, { scale: 1 }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    }
    const top = homes.length ? Math.max(...homes.map(x => x.v + x.h / 2)) : -this.handH() / 2;
    this.root.style.setProperty('--hand-top', `${Math.round(H - (0.5 - top / this.handH()) * H) + (tags.length ? 16 : 0)}px`);
    const c = this.stage.project(0, 0, -0.7);
    this.zoneEl.style.left = `${c.x}px`;
    this.zoneEl.style.top = `${c.y}px`;
    const spot = this.canMuck && this.p.muck?.(this)?.at;
    if (spot) {
      const p = this.stage.project(spot.x, 0, spot.z + 1.15);
      this.muckBtn.style.left = `${p.x}px`;
      this.muckBtn.style.top = `${p.y}px`;
    }
  }
  handH() { return this.stage.handMetrics().H; }
  handW() { return this.stage.handMetrics().W; }

  tick() {
    if (!this.view) return;
    const left = this.endAt == null ? null : Math.max(0, this.endAt - performance.now());
    for (const [, el] of this.plates) {
      const on = left != null && el.root.classList.contains('acting');
      el.bar.style.transform = `scaleX(${on ? Math.min(1, left / this.view.total) : 0})`;
      el.root.classList.toggle('hurry', on && left < 8000);
    }
    if (left != null && left < 8000 && !this.v.over && this.v.turn >= 0 && this.hurried !== this.seen) { this.hurried = this.seen; this.crowd.hurry(this.v.turn); }
    const { v } = this, now = performance.now();
    this.wheel.hurryBtn.hidden = !(this.wheel.nudge && !v.over && !this.wheel.open && v.turn >= 0 && v.turn !== v.seat && now - this.thinkAt > SLOW && now - (this.nudgedAt ?? -1e9) > NUDGE_GAP);
    if (this.nextEl && this.nextAt) this.nextEl.textContent = `Tự sang ván mới sau ${Math.max(0, Math.ceil((this.nextAt - performance.now()) / 1000))} giây`;
  }

  // ───────── Kết quả ─────────
  openResult() {
    if (!this.v.over) return;
    const { result: r, seat, n } = this.v, P = this.view.players;
    const who = i => (i === seat ? 'Bạn' : P[i].name), again = this.resultOpen, fin = this.p.finale(this);
    this.resultOpen = true;
    this.nextEl = h('p.next-in');
    const said = r.notes.filter(x => !fin.told || x.seat !== seat); // chuyện của mình đã ghi dưới chữ lớn
    const notes = said.length ? h('ul.notes', said.map(x => h('li', x.seat == null ? x.text : `${who(x.seat)} ${x.text}${x.to != null ? ` (trả ${who(x.to)})` : ''}`))) : '';
    const buttons = h('div.result-actions', this.link.canNext() ? h('button.primary', { onclick: () => this.link.next() }, 'Ván mới', h('kbd', 'Enter')) : h('p', 'Chờ chủ xới bắt đầu ván mới'),
      this.link.stop && this.link.canNext() && h('button', { onclick: () => this.link.stop() }, 'Đổi trò'));
    this.resultEl.className = `result finale ${fin.mood}${again ? '' : ' intro'}${n > 4 ? ' many' : ''}`;
    this.resultEl.replaceChildren(h('div.finale-in',
      h(`h2${fin.title.length > 5 ? '.long' : ''}`, fin.title),
      fin.text && h('p.lead', fin.text),
      h('div.board',
        h('div.cols', { 'aria-hidden': 'true' }, h('span', ''), h('span', 'Ván này'), h('span', 'Tổng điểm')),
        h('ol', r.order.map(i => {
          return h(`li${i === seat ? '.me' : ''}`,
            h('span.who', h('b', who(i)), h('small', [this.p.tagText?.(r, i) ?? r.tags[i].replaceAll(' · ', ', '), r.side?.[i] && `điểm ăn ${fmt(r.side[i])}`].filter(Boolean).join(', '))),
            h(`span.delta.${r.deltas[i] > 0 ? 'up' : r.deltas[i] < 0 ? 'down' : 'zero'}`, fmt(r.deltas[i])),
            h('span.sum', total(P[i].score)));
        }))),
      notes, buttons,
      h('div.finale-foot', h('button.look', { onclick: () => this.setAside(true) }, icon('eye'), this.p.lookText ?? 'Xem bài trên bàn'), h('button.look', { onclick: () => this.openLog() }, icon('log'), 'Nhật ký ván'), this.nextAt ? this.nextEl : '')));
    this.resultEl.hidden = !!this.aside;
    this.root.classList.add('ended');
    if (fin.confetti && !again) this.stopConfetti = confetti(this.root);
    this.drawPlates();
    this.tick();
  }

  /** Tạm cất màn kết quả lớn để xem bài mọi người trên bàn. */
  setAside(on) {
    this.aside = on;
    this.resultEl.hidden = on;
    this.resultEl.classList.remove('intro');
    if (on) this.stopConfetti?.();
    this.refresh();
  }

  closeResult() {
    this.resultOpen = this.aside = false;
    this.stopConfetti?.();
    this.resultEl.hidden = true;
    this.root.classList.remove('ended');
    this.nextEl = null;
  }
}
