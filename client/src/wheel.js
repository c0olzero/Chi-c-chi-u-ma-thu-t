// Vòng cảm xúc: giữ nút rồi kéo tới mặt muốn chọn và thả; hoặc bấm để mở, bấm tiếp để chọn.
import { EMOTIONS, NUDGE } from '@shared/avatar.js';
import { h, icon } from './dom.js';

const FROM = 100, TO = -50; // độ; 0 là bên phải, 90 là phía trên. Bán kính vòng nằm ở --r trong style.css
const ALL = [...EMOTIONS, NUDGE];

export class EmotionWheel {
  /** onPick(id);  paint(canvas, id): vẽ mặt của người chơi với cảm xúc đó */
  constructor({ onPick, paint, onNudge }) {
    this.onPick = onPick;
    this.paint = paint;
    this.face = h('canvas', { width: 640, height: 640, 'aria-hidden': 'true' });
    this.hub = h('button.hub', { type: 'button', title: 'Tỏ cảm xúc: giữ rồi kéo', 'aria-label': 'Tỏ cảm xúc', 'aria-expanded': 'false' }, h('i.disc'), this.face);
    this.all = ALL.map(s => h(`button.emo${s === NUDGE ? '.giuc' : ''}`, { type: 'button', role: 'menuitem', tabIndex: -1, onclick: () => this.pick(s.id) },
      h('canvas', { width: 160, height: 160, 'aria-hidden': 'true' }), s === NUDGE && icon('clock'), h('span.ten', s.name)));
    this.hurryBtn = h('button.hurry-btn', { type: 'button', hidden: true, onclick: onNudge }, icon('clock'), 'Giục!');
    this.el = h('div.wheel', h('div.ring', { role: 'menu', 'aria-label': 'Cảm xúc' }, this.all), this.hub, this.hurryBtn);
    this.setNudge(false);
    this.hub.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault();
      this.hub.setPointerCapture(e.pointerId);
      const r = this.hub.getBoundingClientRect();
      this.drag = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, was: this.open, moved: false };
      this.show(true);
    });
    this.hub.addEventListener('pointermove', e => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.cx, dy = e.clientY - this.drag.cy, far = Math.hypot(dx, dy) > this.el.offsetWidth * 0.42;
      if (far) this.drag.moved = true;
      const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
      this.aim(far ? this.spots.findIndex(s => Math.abs(((a - s.a + 540) % 360) - 180) <= this.step / 2) : -1);
    });
    this.hub.addEventListener('pointerup', () => {
      const d = this.drag, on = this.aimed;
      this.drag = null;
      if (!d) return;
      if (on >= 0) this.pick(this.spots[on].id); else if (d.moved || d.was) this.show(false);
    });
    this.hub.addEventListener('pointercancel', () => { this.drag = null; this.show(false); });
    this.hub.addEventListener('contextmenu', e => e.preventDefault());
    // detail = 0: bấm bằng bàn phím
    this.hub.addEventListener('click', e => { if (e.detail === 0) { this.show(!this.open); if (this.open) this.items[0].focus(); } });
    this.away = e => { if (this.open && !this.el.contains(e.target)) this.show(false); };
    this.keys = e => {
      if (!this.open) return;
      if (e.key === 'Escape') { this.show(false); this.hub.focus(); }
      const i = this.items.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d && i >= 0) { e.preventDefault(); this.items[(i + d + this.items.length) % this.items.length].focus(); }
    };
    addEventListener('pointerdown', this.away, true);
    addEventListener('keydown', this.keys);
    this.aim(-1);
  }
  destroy() { removeEventListener('pointerdown', this.away, true); removeEventListener('keydown', this.keys); }

  aim(i) {
    if (this.aimed === i) return;
    this.aimed = i;
    this.items.forEach((el, k) => el.classList.toggle('on', k === i));
  }
  /** Có mặt "Giục" trên vòng hay không; chia đều các mặt theo cung tròn. */
  setNudge(on) {
    if (this.nudge === on) return;
    this.nudge = on;
    const list = on ? ALL : EMOTIONS;
    this.step = (FROM - TO) / (list.length - 1);
    this.spots = list.map((e, i) => ({ ...e, a: FROM - i * this.step }));
    this.items = this.all.slice(0, list.length);
    this.all.forEach((el, i) => {
      el.hidden = i >= list.length;
      if (el.hidden) return;
      const r = (this.spots[i].a * Math.PI) / 180;
      el.style.setProperty('--x', Math.cos(r).toFixed(4));
      el.style.setProperty('--y', (-Math.sin(r)).toFixed(4));
    });
  }
  /** look: ngoại hình hiện tại; đổi thì vẽ lại các khuôn mặt. */
  setLook(look) {
    const key = JSON.stringify(look);
    if (key === this.look) return;
    this.look = key;
    this.all.forEach((el, i) => this.paint(el.firstChild, ALL[i].face ?? ALL[i].id));
  }
  show(on) {
    this.open = on;
    if (on) this.hurryBtn.hidden = true;
    this.aim(-1);
    this.el.classList.toggle('open', on);
    this.hub.setAttribute('aria-expanded', String(on));
    this.items.forEach(el => { el.tabIndex = on ? 0 : -1; });
  }
  pick(id) { this.show(false); this.onPick(id); }
}
