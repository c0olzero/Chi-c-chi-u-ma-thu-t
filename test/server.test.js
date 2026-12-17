import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer, WebSocket } from 'ws';
import { Hub } from '../server/rooms.js';
import { getGame } from '../shared/games/index.js';
import { cleanAvatar } from '../shared/avatar.js';

const wss = new WebSocketServer({ port: 0 });
const hub = new Hub();
wss.on('connection', ws => hub.connect(ws));
const url = `ws://localhost:${wss.address().port}`;

function client(name, token = name.padEnd(20, 'x')) {
  const ws = new WebSocket(url), c = { ws, name, token, last: {}, errors: [], waits: [] };
  c.send = m => ws.send(JSON.stringify(m));
  ws.on('open', () => c.send({ t: 'hello', token, name }));
  ws.on('message', d => {
    const m = JSON.parse(d);
    c.last[m.t] = m;
    if (m.t === 'error') c.errors.push(m.msg);
    c.waits = c.waits.filter(w => !w(m));
  });
  c.until = pred => new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('hết giờ chờ: ' + pred)), 8000);
    const check = () => { if (!pred(c.last)) return false; clearTimeout(t); ok(c.last); return true; };
    if (!check()) c.waits.push(check);
  });
  return c;
}

test('xới: tạo, liệt kê, vào, chơi, mất kết nối và quay lại', async () => {
  const a = client('An'), b = client('Bình'), x = client('Xem');
  await Promise.all([a, b, x].map(c => c.until(l => l.rooms)));
  a.send({ t: 'create', gameId: 'tlmn', name: ' Xới  vui ', max: 3, bots: false, options: { toiTrang: false } });
  await a.until(l => l.room);
  await x.until(l => l.rooms.rooms.length === 1);
  const r = x.last.rooms.rooms[0];
  assert.deepEqual({ name: r.name, gameId: r.gameId, players: r.players, max: r.max, playing: r.playing }, { name: 'Xới vui', gameId: 'tlmn', players: 1, max: 3, playing: false });
  b.send({ t: 'join', id: r.id });
  await b.until(l => l.room?.room.members.length === 2);
  b.send({ t: 'start' });
  await b.until(l => l.error);
  assert.match(b.errors[0], /chủ xới/);
  a.send({ t: 'start' });
  await Promise.all([a, b].map(c => c.until(l => l.state)));
  const va = a.last.state.view, vb = b.last.state.view;
  assert.equal(va.players.length, 2);
  assert.equal(va.g.hand.length, 13);
  assert.ok(!va.g.hand.some(c => vb.g.hand.includes(c)));
  assert.equal(va.g.hands, null);

  // Đánh sai lượt bị từ chối, đúng lượt được chấp nhận
  const [on, off] = va.g.turn === va.g.seat ? [a, b] : [b, a];
  off.errors.length = 0;
  off.send({ t: 'act', action: { type: 'play', cards: [off.last.state.view.g.hand[0]] } });
  off.send({ t: 'act', action: { type: 'play', cards: 'hack' } });
  off.send({ t: 'act', action: null });
  on.send({ t: 'act', action: getGame('tlmn').bot(on.last.state.view.g) });
  await on.until(l => l.state.view.g.hand.length < 13);
  assert.equal(off.errors.length, 3);

  // Người tới lượt mất kết nối: máy đánh thay; quay lại đúng chỗ cũ
  off.ws.close();
  await on.until(l => l.state.view.players.some(p => p.away));
  await on.until(l => l.state.view.g.turn === on.last.state.view.g.seat);
  const back = client(off.name, off.token);
  await back.until(l => l.state);
  assert.ok(back.last.state.view.g.seat >= 0);
  assert.ok(!back.last.state.view.players.some(p => p.away));

  // Cảm xúc tới được mọi người; giá trị lạ và bấm dồn dập bị bỏ qua
  back.send({ t: 'emote', emo: 'hack' });
  back.send({ t: 'emote', emo: 'laugh' });
  back.send({ t: 'emote', emo: 'angry' });
  await on.until(l => l.emote);
  assert.deepEqual(on.last.emote, { t: 'emote', id: back.last.welcome.id, emo: 'laugh' });

  // Đổi ngoại hình giữa ván: người khác thấy ngay, dữ liệu bậy bị thay bằng mặc định
  back.send({ t: 'avatar', avatar: { hair: 'bui', skin: 999, hat: '<b>', extra: 1 } });
  await on.until(l => l.state.view.players.some(p => p.avatar.hair === 'bui'));
  const worn = on.last.state.view.players.find(p => p.id === back.last.welcome.id).avatar;
  assert.deepEqual(worn, cleanAvatar({ hair: 'bui' }));

  // Người thứ ba vào giữa ván: xem, chờ ván sau, không thấy bài ai
  x.send({ t: 'join', id: r.id });
  await x.until(l => l.state);
  assert.equal(x.last.state.view.g.seat, -1);
  assert.deepEqual(x.last.state.view.g.hand, []);
  x.send({ t: 'log', round: 1, from: 0 });
  await x.until(l => l.log);
  assert.ok(x.last.log.log.items.length > 0);
  assert.equal(x.last.log.log.round, 1);

  for (const c of [on, back, x]) c.send({ t: 'leave' });
  await x.until(l => l.rooms.rooms.length === 0);
  assert.equal(hub.rooms.size, 0);
  for (const c of [on, back, x]) c.ws.close();
});

test('xới không còn ai kết nối thì ẩn khỏi danh sách, quay lại thì hiện', async () => {
  const a = client('Dung'), x = client('Em');
  await x.until(l => l.rooms);
  await a.until(l => l.welcome);
  a.send({ t: 'create', gameId: 'tan', max: 2, bots: true });
  await x.until(l => l.rooms.rooms.length === 1);
  a.ws.close();
  await x.until(l => l.rooms.rooms.length === 0);
  const back = client(a.name, a.token);
  await back.until(l => l.room);
  await x.until(l => l.rooms.rooms.length === 1);
  back.send({ t: 'leave' });
  await x.until(l => l.rooms.rooms.length === 0);
  back.ws.close(); x.ws.close();
});

test.after(() => { wss.close(); for (const c of wss.clients) c.terminate(); });
