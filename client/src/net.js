import { settings } from './settings.js';

/** Kết nối tới máy chủ, tự nối lại khi rớt mạng. */
class Net extends EventTarget {
  constructor() {
    super();
    this.status = 'off'; // off | connecting | on
    this.rooms = null;
    this.room = null;
    this.id = null;
  }

  get token() {
    // Mỗi tab là một người chơi; tải lại trang vẫn giữ chỗ
    let t = sessionStorage.getItem('chieu-bai:ma');
    if (!t) {
      t = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('chieu-bai:ma', t);
    }
    return t;
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(type, fn) { const f = e => fn(e.detail); this.addEventListener(type, f); return () => this.removeEventListener(type, f); }

  connect() {
    if (this.status !== 'off') return;
    this.want = true;
    this.setStatus('connecting');
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', token: this.token, name: settings.name, avatar: settings.avatar }));
    ws.onmessage = e => this.receive(JSON.parse(e.data));
    ws.onclose = e => {
      if (this.ws !== ws) return;
      this.setStatus('off');
      if (e.code === 4000) { this.want = false; this.emit('error', 'Bàn chơi này đang mở ở một cửa sổ khác.'); return; }
      if (this.want) this.retry = setTimeout(() => this.connect(), 1500);
    };
  }

  disconnect() {
    this.want = false;
    clearTimeout(this.retry);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.room = this.rooms = null;
    this.setStatus('off');
  }

  setStatus(s) { this.status = s; this.emit('status', s); }

  receive(m) {
    switch (m.t) {
      case 'welcome':
        this.id = m.id;
        this.hadRoom = !!this.room;
        this.setStatus('on');
        break;
      case 'rooms': {
        const lost = this.room;
        this.rooms = m.rooms;
        this.room = null;
        if (lost) this.emit('left');
        this.emit('rooms', m.rooms);
        break;
      }
      case 'room': {
        const entered = !this.room;
        this.room = m.room;
        this.emit('room', { room: m.room, entered });
        break;
      }
      case 'state': this.emit('state', m.view); break;
      case 'log': this.emit('log', m.log); break;
      case 'emote': this.emit('emote', m); break;
      case 'error': this.emit('error', m.msg); break;
    }
  }

  send(t, data = {}) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ ...data, t }));
    else this.emit('error', 'Đang mất kết nối, hãy đợi một chút.');
  }
}
export const net = new Net();
