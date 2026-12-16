// Vòng cảm xúc: giữ nút rồi kéo tới mặt muốn chọn và thả; hoặc bấm để mở, bấm tiếp để chọn.
import { EMOTIONS } from '@shared/avatar.js';
import { h } from './dom.js';

const RADIUS = 142, FROM = 98, STEP = 34; // độ; 0 là bên phải, 90 là phía trên
const spots = EMOTIONS.map((e, i) => { const a = FROM - i * STEP, r = (a * Math.PI) / 180; return { ...e, a, x: Math.cos(r) * RADIUS, y: -Math.sin(r) * RADIUS }; });

export class EmotionWheel {
  /** onPick(id);  paint(canvas, id): vẽ mặt của người chơi với cảm xúc đó */
  constructor({ onPick, paint }) {
    this.onPick = onPick;
    this.paint = paint;
    this.face = h('canvas', { width: 176, height: 176, 'aria-hidden': 'true' });
    this.hub = h('button.hub', { type: 'button', title: 'Tỏ cảm xúc: giữ rồi kéo', 'aria-label': 'Tỏ cảm xúc', 'aria-expanded': 'false' }, this.face);
    this.items = spots.map(s => h('button.emo', { type: 'button', role: 'menuitem', tabIndex: -1, style: { '--x': `${s.x}px`, '--y': `${s.y}px` }, onclick: () => this.pick(s.id) },
      h('canvas', { width: 132, height: 132, 'aria-hidden': 'true' }), h('span', s.name)));
    this.el = h('div.wheel', h('div.ring', { role: 'menu', 'aria-label': 'Cảm xúc' }, this.items), this.hub);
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
      const dx = e.clientX - this.drag.cx, dy = e.clientY - this.drag.cy, far = Math.hypot(dx, dy) > 44;
      if (far) this.drag.moved = true;
      const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
      this.aim(far ? spots.findIndex(s => Math.abs(((a - s.a + 540) % 360) - 180) <= STEP / 2) : -1);
    });
    this.hub.addEventListener('pointerup', () => {
      const d = this.drag, on = this.aimed;
      this.drag = null;
      if (!d) return;
      if (on >= 0) this.pick(spots[on].id); else if (d.moved || d.was) this.show(false);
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
  /** look: ngoại hình hiện tại; đổi thì vẽ lại sáu khuôn mặt. */
  setLook(look) {
    const key = JSON.stringify(look);
    if (key === this.look) return;
    this.look = key;
    this.items.forEach((el, i) => this.paint(el.firstChild, spots[i].id));
  }
  show(on) {
    this.open = on;
    this.aim(-1);
    this.el.classList.toggle('open', on);
    this.hub.setAttribute('aria-expanded', String(on));
    this.items.forEach(el => { el.tabIndex = on ? 0 : -1; });
  }
  pick(id) { this.show(false); this.onPick(id); }
}
