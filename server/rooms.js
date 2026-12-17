import { randomUUID } from 'node:crypto';
import { Table, BOT_NAMES } from '../shared/table.js';
import { getGame, cleanOptions } from '../shared/games/index.js';
import { RuleError, fail } from '../shared/cards.js';
import { cleanAvatar } from '../shared/avatar.js';

const MAX_ROOMS = 200;
const NEXT_ROUND_MS = 25_000;
const GONE_MS = 90_000;

const clean = (s, max, def) => (typeof s === 'string' ? s.replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max) : '') || def;

/** Một người đang kết nối. Danh tính chỉ là mã ngẫu nhiên của trình duyệt, không cần đăng ký. */
class Client {
  constructor(token) {
    this.token = token;
    this.id = randomUUID().slice(0, 8);
    this.name = 'Khách';
    this.avatar = cleanAvatar();
    this.ws = null;
    this.room = null;
  }
  send(msg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg)); }
}

class Room {
  constructor(hub, host, { gameId, name, max, options, bots }) {
    const game = getGame(gameId) || fail('Trò chơi không tồn tại.');
    this.hub = hub;
    this.id = randomUUID().slice(0, 8);
    this.game = game;
    this.name = clean(name, 32, `Xới của ${host.name}`);
    this.setup({ max, options, bots });
    this.members = [];
    this.hostId = host.id;
    this.table = null;
  }

  setup({ max, options, bots }) {
    const g = this.game, m = Number.isInteger(max) ? max : g.defaultPlayers;
    this.max = Math.min(g.maxPlayers, Math.max(g.minPlayers, m));
    this.options = cleanOptions(g, options);
    this.bots = bots !== false;
  }

  get playing() { return !!this.table; }
  info() {
    return { id: this.id, name: this.name, gameId: this.game.id, players: this.members.length, max: this.max, playing: this.playing, full: this.members.length >= this.max };
  }
  detail() {
    return {
      ...this.info(), hostId: this.hostId, options: this.options, bots: this.bots,
      members: this.members.map(c => ({ id: c.id, name: c.name, online: !!c.ws, seated: !this.table || this.table.seatOf(c.id) >= 0 })),
    };
  }

  join(c) {
    if (this.members.length >= this.max) fail('Xới đã đủ người.');
    this.members.push(c);
    c.room = this;
    this.sync();
    this.hub.lobbyChanged();
  }

  leave(c) {
    this.members = this.members.filter(m => m !== c);
    c.room = null;
    clearTimeout(c.goneTimer);
    if (!this.members.length) return this.close();
    if (this.hostId === c.id) this.hostId = (this.members.find(m => m.ws) || this.members[0]).id;
    this.table?.setAway(c.id, true);
    this.sync();
    this.hub.lobbyChanged();
  }

  close() {
    this.table?.stop();
    clearTimeout(this.nextTimer);
    this.hub.rooms.delete(this.id);
    this.hub.lobbyChanged();
  }

  /** Ghép người chơi và máy cho ván kế tiếp, giữ nguyên chỗ ngồi cũ nếu được. */
  lineup() {
    const prev = this.table?.players.map(p => p.id) ?? [];
    const at = c => { const i = prev.indexOf(c.id); return i < 0 ? 99 : i; };
    const people = this.members.filter(c => c.ws).sort((a, b) => at(a) - at(b)).map(c => ({ id: c.id, name: c.name, avatar: c.avatar, bot: false, away: false }));
    const target = this.bots ? this.max : Math.max(people.length, this.game.minPlayers);
    for (let i = 0; people.length < target; i++) people.push({ id: 'bot' + i, name: BOT_NAMES[i], bot: true });
    return people;
  }

  startRound() {
    clearTimeout(this.nextTimer);
    this.nextTimer = null;
    if (!this.table) {
      this.table = new Table({ gameId: this.game.id, options: this.options, players: this.lineup(), timed: true, onChange: () => this.onTable(), onEmote: (id, emo, say) => { for (const c of this.members) c.send({ t: 'emote', id, emo, say }); } });
      this.table.start();
    } else this.table.start(this.lineup());
    this.sync();
    this.hub.lobbyChanged();
  }

  onTable() {
    if (this.table.over && !this.nextTimer) {
      this.nextAt = Date.now() + NEXT_ROUND_MS;
      this.nextTimer = setTimeout(() => {
        if (this.members.some(m => m.ws)) this.startRound();
      }, NEXT_ROUND_MS);
    }
    for (const c of this.members) this.sendState(c);
  }

  sendState(c) {
    if (!this.table) return;
    c.send({ t: 'state', view: { ...this.table.viewFor(c.id), nextIn: this.table.over && this.nextAt ? Math.max(0, this.nextAt - Date.now()) : null } });
  }

  sync() { const room = this.detail(); for (const c of this.members) c.send({ t: 'room', room }); }

  /** Chủ xới dừng trò, quay về chỗ chờ để đổi trò hoặc đổi luật. */
  stop() {
    this.table?.stop();
    clearTimeout(this.nextTimer);
    this.nextTimer = null;
    this.table = null;
    this.sync();
    this.hub.lobbyChanged();
  }
}

export class Hub {
  constructor() {
    this.clients = new Map(); // token → Client
    this.rooms = new Map();
  }

  /** Xới mà mọi người đều mất kết nối thì ẩn đi, có người quay lại sẽ hiện ra. */
  list() { return [...this.rooms.values()].filter(r => r.members.some(c => c.ws)).map(r => r.info()); }

  lobbyChanged() {
    const msg = { t: 'rooms', rooms: this.list() };
    for (const c of this.clients.values()) if (!c.room) c.send(msg);
  }

  connect(ws) {
    let client = null;
    ws.on('message', data => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (m.t === 'hello') client = this.hello(ws, m);
        else if (client?.ws === ws) this.handle(client, m);
      } catch (e) {
        if (!(e instanceof RuleError)) console.error(e);
        ws.send(JSON.stringify({ t: 'error', msg: e instanceof RuleError ? e.message : 'Máy chủ gặp lỗi, hãy thử lại.' }));
      }
    });
    ws.on('close', () => { if (client?.ws === ws) this.dropped(client); });
  }

  hello(ws, m) {
    if (typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 64) fail('Kết nối không hợp lệ.');
    let c = this.clients.get(m.token);
    if (!c) this.clients.set(m.token, (c = new Client(m.token)));
    if (c.ws && c.ws !== ws) c.ws.close(4000, 'replaced');
    clearTimeout(c.goneTimer);
    c.ws = ws;
    c.name = clean(m.name, 20, 'Khách');
    c.avatar = cleanAvatar(m.avatar);
    c.send({ t: 'welcome', id: c.id });
    if (c.room) {
      c.room.table?.setAway(c.id, false);
      c.room.sync();
      c.room.sendState(c);
      this.lobbyChanged();
    } else c.send({ t: 'rooms', rooms: this.list() });
    return c;
  }

  dropped(c) {
    c.ws = null;
    if (!c.room) return void this.clients.delete(c.token);
    c.room.table?.setAway(c.id, true);
    c.room.sync();
    this.lobbyChanged();
    c.goneTimer = setTimeout(() => {
      c.room?.leave(c);
      this.clients.delete(c.token);
    }, GONE_MS);
  }

  handle(c, m) {
    const room = c.room;
    const hostOnly = () => { if (!room || room.hostId !== c.id) fail('Chỉ chủ xới mới làm được việc này.'); };
    switch (m.t) {
      case 'name':
        c.name = clean(m.name, 20, 'Khách');
        return;
      case 'avatar':
        c.avatar = cleanAvatar(m.avatar);
        return room?.table?.setAvatar(c.id, c.avatar);
      case 'emote':
        return room?.table?.emote(c.id, m.emo, m.say);
      case 'create': {
        if (room) fail('Bạn đang ở trong một xới khác.');
        if (this.rooms.size >= MAX_ROOMS) fail('Máy chủ đã đầy xới, hãy thử lại sau.');
        const r = new Room(this, c, m);
        this.rooms.set(r.id, r);
        return r.join(c);
      }
      case 'join': {
        if (room) fail('Bạn đang ở trong một xới khác.');
        const r = this.rooms.get(m.id) || fail('Xới này không còn nữa.');
        r.join(c);
        return r.sendState(c);
      }
      case 'leave':
        room?.leave(c);
        return c.send({ t: 'rooms', rooms: this.list() });
      case 'setup':
        hostOnly();
        if (room.table) fail('Ván bài đang diễn ra.');
        if (m.gameId && m.gameId !== room.game.id) {
          const g = getGame(m.gameId) || fail('Trò chơi không tồn tại.');
          if (g.maxPlayers < room.members.length) fail(`${g.name} chỉ chơi được tối đa ${g.maxPlayers} người.`);
          room.game = g;
        }
        if (Number.isInteger(m.max) && m.max < room.members.length) fail('Xới đang có nhiều người hơn số này.');
        room.setup(m);
        room.max = Math.max(room.max, room.members.length);
        room.sync();
        return this.lobbyChanged();
      case 'start':
        hostOnly();
        if (room.table && !room.table.over) fail('Ván bài đang diễn ra.');
        return room.startRound();
      case 'stop':
        hostOnly();
        return room.stop();
      case 'act':
        if (!room?.table) fail('Ván bài chưa bắt đầu.');
        return room.table.act(c.id, m.action);
      case 'log':
        if (room?.table) c.send({ t: 'log', log: room.table.logOf(m.round, m.from) });
        return;
    }
  }
}
