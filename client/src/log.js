// Nhật ký ván: mọi nước đã đi, mọi lá đã đánh, xem lại được cả những ván trước ở bàn này.
import { h, icon, miniCards, fmt } from './dom.js';

/** Một dòng nhật ký: '#' là chỗ của lá bài, '@' là tên người ở ghế to (xem record trong shared/cards.js). */
function line(e, name) {
  const groups = e.cards ? (Array.isArray(e.cards[0]) ? [...e.cards] : [e.cards]) : [];
  return e.text.split(/([#@])/).filter(Boolean).map(t => (t === '#' ? groups.length && miniCards(groups.shift()) : t === '@' ? h('b', name(e.to)) : t));
}

export class LogPanel {
  /** ask(round, from): xin nhật ký, trả lời về got(). me(): mã của người đang xem. */
  constructor({ ask, me, color }) {
    Object.assign(this, { ask, me, color, data: null });
    this.body = h('div.log-body', { tabIndex: 0 });
    this.title = h('p');
    const go = (d, label) => h('button.round', { title: label, 'aria-label': label, onclick: () => this.load(this.data.round + d) }, icon('back'));
    this.prev = go(-1, 'Ván trước');
    this.next = go(1, 'Ván sau');
    this.next.classList.add('flip');
    this.el = h('div.log', { hidden: true, onclick: e => { if (e.target === this.el) this.close(); } },
      h('section', { role: 'dialog', 'aria-label': 'Nhật ký ván', 'aria-modal': 'true' },
        h('header', h('h2', 'Nhật ký'), h('div.log-round', this.prev, this.title, this.next), (this.shut = h('button.round', { title: 'Đóng', 'aria-label': 'Đóng', onclick: () => this.close() }, icon('close')))),
        this.body));
  }

  get open() { return !this.el.hidden; }
  show(round) {
    if (this.open) return;
    this.from = document.activeElement;
    this.el.hidden = false;
    this.shut.focus({ preventScroll: true });
    this.load(round);
  }
  close() {
    if (!this.open) return;
    this.el.hidden = true;
    this.data = null;
    this.body.replaceChildren();
    if (this.from?.isConnected) this.from.focus({ preventScroll: true });
  }
  load(round) { this.want = round; this.ask(round, 0); }
  /** Ván đang xem có thêm nước mới (hoặc có ván mới thì mở được nút Ván sau). */
  refresh() { if (this.open && this.data) this.ask(this.data.round, this.data.items.length); }

  got(d) {
    if (!this.open || !d) return;
    const old = this.data, same = old?.round === d.round && d.round === this.want;
    if (!same && this.want !== d.round && old) return; // câu trả lời cũ đến muộn
    if (same && d.from > old.items.length) return this.ask(d.round, 0);
    const items = same && d.from ? [...old.items.slice(0, d.from), ...d.items] : d.items;
    const grown = !same || items.length !== old.items.length, b = this.body, stick = !same || b.scrollHeight - b.scrollTop - b.clientHeight < 60;
    this.want = d.round;
    this.data = { ...d, items };
    this.title.textContent = `Ván ${d.round}`;
    this.prev.disabled = d.round <= d.first;
    this.next.disabled = d.round >= d.last;
    if (!grown) return;
    this.draw();
    if (stick) b.scrollTop = b.scrollHeight;
  }

  draw() {
    const { players, items } = this.data, mine = players.findIndex(p => p.id === this.me());
    const who = i => (i === mine ? 'Bạn' : players[i]?.name ?? ''), name = i => (i === mine ? 'bạn' : who(i));
    const out = [];
    let group = null, seat = null, ended = false;
    for (const e of items) {
      if (e.end && !ended) { ended = true; group = null; out.push(h('h3', 'Kết quả')); }
      if (e.seat == null) {
        group = null;
        out.push(h('p.log-mark', line(e, name)));
        continue;
      }
      if (!group || seat !== e.seat) {
        seat = e.seat;
        group = h('ul');
        out.push(h(`div.log-turn${seat === mine ? '.me' : ''}`, h('b.log-who', { style: { '--mau': this.color(seat) ?? 'transparent' } }, who(seat)), group));
      }
      group.append(h(`li${e.hot ? '.hot' : e.bad ? '.bad' : ''}`, h('span', line(e, name)), e.delta != null && h(`b.delta.${e.delta > 0 ? 'up' : e.delta < 0 ? 'down' : 'zero'}`, fmt(e.delta))));
    }
    this.body.replaceChildren(...(out.length ? out : [h('p.log-mark', 'Chưa ai đi nước nào')]));
  }
}
