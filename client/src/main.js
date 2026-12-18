import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/latin-800.css';
import './style.css';
import { GAMES, getGame, cleanOptions } from '@shared/games/index.js';
import { Table, BOT_NAMES } from '@shared/table.js';
import { RuleError, parse } from '@shared/cards.js';
import { Stage } from './stage.js';
import { DEMO } from './board.js';
import { BOARDS } from './art/boards.js';
import { FACES, BACKS, paintFace, paintBack } from './art/cards.js';
import { TABLES, borderStrip } from './art/tables.js';
import { GAME_ICONS } from './art/icons.js';
import { GameView } from './game.js';
import { RULES, GENERAL } from './rules.js';
import { h, icon, toast, cardText } from './dom.js';
import { settings, set, onSettings } from './settings.js';
import { sound } from './sound.js';
import { net } from './net.js';
import { Avatar } from './avatar/model.js';
import { PARTS, EMOTIONS, randomAvatar } from '@shared/avatar.js';

const panel = document.getElementById('panel'), hud = document.getElementById('hud');
const stage = new Stage(document.getElementById('stage'));
document.documentElement.style.setProperty('--vien-chieu', `url(${borderStrip()})`);
// Mẫu bài đã lưu mà nay không còn thì về mẫu đầu tiên
for (const [k, list] of [['face', FACES], ['back', BACKS]]) if (!list.some(x => x.id === settings[k])) set({ [k]: list[0].id });
const dress = () => { stage.setTable(settings.table); stage.setBack(settings.back); stage.setFace(settings.face); };
dress();
onSettings(dress);

let game = null; // GameView đang mở
let table = null; // bàn chơi đơn
let screen = null; // { name, args }

// ───────── Nền 3D của menu ─────────
const CHAO = parse('A♠ K♥ Q♦ J♣ 10♥');
function showcase(g) {
  if (game) return;
  stage.setBoard(g?.board && { view: DEMO, key: 'demo', skin: settings.board, cell: 0.62, z: -0.4 });
  if (g?.board) return stage.setItems([]);
  const cards = g?.sample ?? CHAO;
  const n = cards.length, gap = n > 6 ? 1.05 : 1.45;
  stage.origin = { x: 0, z: -1 };
  stage.setItems([
    ...cards.map((card, i) => { const d = i - (n - 1) / 2; return { card, face: true, zone: 'show', x: d * gap, z: 0.2 + d * d * 0.1, yaw: -d * 0.085, y: i * 0.02, s: 2.15, delay: i * 45 }; }),
    ...Array.from({ length: 14 }, (_, i) => ({ card: null, face: false, zone: 'deck', x: -5.2 + i * 0.014, z: -3.1, y: i * 0.02, yaw: 0.35 + i * 0.012, s: 1.75 })),
    { card: null, face: false, zone: 'loose', x: 5.1, z: -2.9, yaw: -0.5, s: 1.75 }, { card: null, face: false, zone: 'loose', x: 6.2, z: -2.3, y: 0.03, yaw: -1.05, s: 1.75 },
  ]);
}
// Tuỳ chọn và hướng dẫn nằm ở bảng bên trái để thấy bàn thay đổi; các màn hình khác nằm giữa trên nền tối.
const SIDE = new Set(['options', 'avatar', 'help']);
const panelWidth = () => (SIDE.has(screen?.name) && innerWidth > 900 ? panel.offsetWidth : 0);
function pose(instant) {
  if (game) return game.applyPose();
  stage.setPose({ elev: 50, span: 11, tz: -0.5, fit: innerWidth > 900 ? 0.74 : 1, sway: 0.07 }, panelWidth(), instant === true);
}
addEventListener('resize', pose);

// ───────── Điều hướng ─────────
const SCREENS = {};
function show(name, args = {}) {
  const same = screen?.name === name;
  screen = { name, args };
  const focusAt = same ? [...panel.querySelectorAll('button, input')].indexOf(document.activeElement) : -1;
  const scroll = same ? panel.querySelector('.body')?.scrollTop : 0;
  panel.hidden = false;
  panel.className = `${SIDE.has(name) ? 'side' : 'center'} at-${name}`;
  document.body.classList.add('panel-open');
  panel.replaceChildren(...[SCREENS[name](args)].flat());
  const body = panel.querySelector('.body');
  if (body && scroll) body.scrollTop = scroll;
  if (focusAt >= 0) panel.querySelectorAll('button, input')[focusAt]?.focus({ preventScroll: true });
  if (!same) (panel.querySelector('[autofocus]') || panel.querySelector('h1, h2'))?.focus({ preventScroll: true });
  if (!game && !same) requestAnimationFrame(pose);
}
const rerender = () => { if (screen) show(screen.name, screen.args); };
function hidePanel() {
  screen = null;
  panel.hidden = true;
  panel.replaceChildren();
  document.body.classList.remove('panel-open');
}
const header = (title, back) => h('header', back && h('button.round', { 'aria-label': 'Quay lại', title: 'Quay lại', onclick: back }, icon('back')), h('h2', { tabIndex: -1 }, title));
addEventListener('keydown', e => { if (e.key === 'Escape' && game && screen) hidePanel(); });

// ───────── Thành phần ─────────
function segmented(label, value, choices, onpick) {
  return h('fieldset.seg', h('legend', label), h('div', choices.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => onpick(v) }, text))));
}
function toggle(label, value, onpick) {
  return h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(value), onclick: () => onpick(!value) }, h('span.track'), h('span', label));
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)]);

/** Một ô lớn có biểu tượng: dùng cho chọn trò và chọn xới. */
function tile({ gameId, title, sub, checked, disabled, onclick, ondblclick }) {
  return h('button.tile', { type: 'button', role: 'radio', 'aria-checked': String(!!checked), disabled, onclick, ondblclick },
    h('img', { src: GAME_ICONS[gameId] || '/icon.svg', alt: '', draggable: false }), h('b', title), sub);
}

/** Chọn trò, số người, luật: dùng cho cả chơi đơn và tạo xới. */
function gameForm(cfg, onchange, { minCount = 0, extra } = {}) {
  const g = getGame(cfg.gameId);
  const change = patch => { Object.assign(cfg, patch); sound('select'); onchange(cfg); };
  return [
    h('div.tiles', { role: 'radiogroup', 'aria-label': 'Trò chơi' }, GAMES.map(x => tile({
      gameId: x.id, title: x.name, checked: x === g, onclick: () => { if (x !== g) { change(loadConfig(x.id)); showcase(x); } },
    }))),
    h('p.blurb', g.blurb),
    h('div.rules-row',
      segmented('Số người chơi', cfg.max, range(Math.max(g.minPlayers, minCount), g.maxPlayers), v => change({ max: v })),
      g.options.map(o => (o.type === 'bool'
        ? toggle(o.label, cfg.options[o.id], v => change({ options: { ...cfg.options, [o.id]: v } }))
        : segmented(o.label, cfg.options[o.id], o.choices, v => change({ options: { ...cfg.options, [o.id]: v } })))),
      g.board && segmented('Mẫu bàn cờ', settings.board, BOARDS.map(b => [b.id, b.name]), v => { set({ board: v }); sound('select'); showcase(g); rerender(); }),
      extra),
  ];
}
function loadConfig(id) {
  const g = getGame(id) || GAMES[0];
  return { gameId: g.id, max: Math.min(g.maxPlayers, Math.max(g.minPlayers, settings.count[g.id] || g.defaultPlayers)), options: cleanOptions(g, settings.rules[g.id]) };
}
const saveConfig = c => set({ last: c.gameId, count: { ...settings.count, [c.gameId]: c.max }, rules: { ...settings.rules, [c.gameId]: c.options } });

function nameField(big) {
  const save = e => { set({ name: e.target.value.trim().slice(0, 20) }); if (net.status === 'on') net.send('name', { name: settings.name }); };
  return h(`label.field${big ? '.name-big' : ''}`, h('span', 'Tên của bạn'), h('input', { value: settings.name, maxLength: 20, placeholder: 'Khách', autocomplete: 'off', spellcheck: false, onchange: save, oninput: save }));
}

// Bản thử nghiệm: gắn nhãn BETA lên logo và tên thẻ trình duyệt
fetch('/api/info').then(r => r.json()).then(i => { if (i.beta) { document.documentElement.classList.add('is-beta'); document.title = `[BETA] ${document.title}`; } }).catch(() => {});

// ───────── Các màn hình ─────────
SCREENS.home = () => [
  h('h1.brand', { tabIndex: -1 }, h('span.beta-tag', { ariaHidden: 'true' }, 'Beta'), h('img', { src: '/logo.webp', width: 1200, height: 925, alt: 'Chiếu bài Ma Thuật. Bốn người chơi, 3 người thua, 1 người hòa', draggable: false })),
  h('nav.menu',
    h('button', { onclick: () => show('single') }, 'Chơi đơn'),
    h('button', { onclick: () => { net.connect(); show('online'); } }, 'Chơi mạng'),
    h('button', { onclick: () => show('options') }, 'Tuỳ chọn'),
    h('button', { onclick: () => show('help') }, 'Hướng dẫn')),
  h('p.disclaimer', 'Sản phẩm chỉ sử dụng với mục đích giải trí, nghiêm cấm sử dụng cho mục đích cờ bạc dưới mọi hình thức'),
];

SCREENS.single = args => {
  const cfg = (args.cfg ||= loadConfig(settings.last));
  if (!args.shown) { args.shown = true; showcase(getGame(cfg.gameId)); }
  return [
    header('Chơi đơn', () => { showcase(); show('home'); }),
    h('div.body', gameForm(cfg, rerender)),
    h('footer', h('button.primary.big', { onclick: () => { saveConfig(cfg); playSingle(cfg); } }, 'Vào xới')),
  ];
};

SCREENS.online = () => {
  const off = net.status !== 'on';
  return [
    header('Chơi mạng', () => { net.disconnect(); showcase(); show('home'); }),
    h('div.body.lobby',
      h('button.hero', { 'aria-label': 'Sửa nhân vật', onclick: () => show('avatar', { back: 'online' }) }, heroCanvas(), h('small', icon('gear'), 'Bấm để sửa nhân vật')),
      nameField(true),
      h('div.gates',
        h('button.gate', { disabled: off, onclick: () => show('create') }, 'Tạo xới', h('small', 'Chọn trò rồi chờ bạn bè vào')),
        h('button.gate', { disabled: off, onclick: () => show('find') }, 'Tìm xới', h('small', 'Xem các xới đang mở'))),
      off && h('p.empty', { role: 'status' }, net.status === 'off' ? 'Mất kết nối. Đang thử lại…' : 'Đang kết nối…')),
  ];
};

SCREENS.find = args => {
  const rooms = net.rooms || [], off = net.status !== 'on', open = rooms.filter(r => !r.full);
  const pick = open.find(r => r.id === args.id) || open.find(r => !r.playing) || open[0];
  const join = id => net.send('join', { id });
  return [
    header('Tìm xới', () => show('online')),
    h('div.body', off ? h('p.empty', { role: 'status' }, 'Mất kết nối. Đang thử lại…')
      : !rooms.length ? h('p.empty', { role: 'status' }, 'Chưa có xới nào đang mở. Danh sách tự cập nhật, hoặc bạn mở một xới mới.')
        : h('div.tiles', { role: 'radiogroup', 'aria-label': 'Xới đang mở' }, rooms.map(r => tile({
          gameId: r.gameId, title: r.name, checked: r === pick, disabled: r.full,
          sub: [h('small', getGame(r.gameId).name), h('small.count', `${r.players}/${r.max} người, ${r.full ? 'đã đủ' : r.playing ? 'đang chơi' : 'đang chờ'}`)],
          onclick: () => { if (r !== pick) { args.id = r.id; sound('select'); rerender(); } }, ondblclick: () => join(r.id),
        })))),
    h('footer', rooms.length || off ? h('button.primary.big', { disabled: off || !pick, onclick: () => join(pick.id) }, 'Vào xới') : h('button.primary.big', { onclick: () => show('create') }, 'Tạo xới')),
  ];
};

let lan = [];
function copy(text) {
  const ok = () => toast('Đã sao chép địa chỉ');
  if (navigator.clipboard) return navigator.clipboard.writeText(text).then(ok, () => toast(text));
  const t = h('textarea', { value: text }); // http trong mạng LAN không có clipboard API
  document.body.append(t); t.select();
  document.execCommand('copy') ? ok() : toast(text);
  t.remove();
}

SCREENS.create = args => {
  if (!args.asked) { args.asked = true; fetch('/api/info').then(r => r.json()).then(d => { lan = d.lan; if (screen?.name === 'create') rerender(); }).catch(() => {}); }
  const cfg = (args.cfg ||= { ...loadConfig(settings.last), name: '', bots: true });
  if (!args.shown) { args.shown = true; showcase(getGame(cfg.gameId)); }
  return [
    header('Tạo xới', () => show('online')),
    h('div.body', gameForm(cfg, rerender, { extra: toggle('Cho máy ngồi vào chỗ trống', cfg.bots, v => { cfg.bots = v; rerender(); }) }),
      // Dưới phần luật: tên xới bên trái, cách mời người cùng mạng bên phải
      h('div.setup',
        h('label.field.room-name', h('span', 'Tên xới'), h('input', { value: cfg.name, maxLength: 32, placeholder: `Xới của ${settings.name || 'Khách'}`, autocomplete: 'off', oninput: e => { cfg.name = e.target.value; } })),
        lan.length > 0 && h('div.share', h('h3', 'Mời người cùng mạng'), h('p', 'Trên máy khác, mở trình duyệt và vào:'), h('div', lan.map(u => h('button.copy', { title: 'Sao chép', onclick: () => copy(u) }, u)))))),
    h('footer', h('button.primary.big', { disabled: net.status !== 'on', onclick: () => { saveConfig(cfg); net.send('create', cfg); } }, 'Tạo xới')),
  ];
};

SCREENS.room = () => {
  const r = net.room;
  if (!r) return [];
  const host = r.hostId === net.id, g = getGame(r.gameId), enough = r.bots || r.members.length >= g.minPlayers;
  const cfg = { gameId: r.gameId, max: r.max, options: r.options };
  return [
    header(r.name, () => net.send('leave')),
    h('div.body',
      h('ul.members', { 'aria-label': `Người chơi ${r.members.length}/${r.max}` }, r.members.map(m => h('li', h('b', m.name), h('small', [m.id === net.id && 'bạn', m.id === r.hostId && 'chủ xới', !m.online && 'mất kết nối'].filter(Boolean).join(', ') || 'đã vào'))),
        Array.from({ length: r.max - r.members.length }, (_, i) => h('li.free', h('b', r.bots ? BOT_NAMES[i] : 'Chỗ trống'), h('small', r.bots ? 'máy' : 'đang chờ')))),
      host ? gameForm(cfg, c => net.send('setup', { ...c, bots: r.bots }), { minCount: r.members.length, extra: toggle('Cho máy ngồi vào chỗ trống', r.bots, v => net.send('setup', { ...cfg, bots: v })) })
        : h('div.chosen', h('img', { src: GAME_ICONS[g.id] || '/icon.svg', alt: '' }), h('div', h('b', g.name), h('p', g.blurb), h('ul.facts', g.options.map(o => h('li', `${o.label}: ${o.type === 'bool' ? (r.options[o.id] ? 'có' : 'không') : o.choices.find(c => c[0] === r.options[o.id])[1]}`)))))),
    h('footer', host ? h('button.primary.big', { disabled: !enough, onclick: () => net.send('start') }, enough ? 'Bắt đầu' : 'Cần thêm người') : h('p', { role: 'status' }, 'Chờ chủ xới bắt đầu…')),
  ];
};

const thumbs = new Map();
/** Hình xem trước; vẽ một lần rồi giữ lại. */
function thumb(key, make, ratio) {
  const box = h('span.thumb', { style: { 'aspect-ratio': ratio } });
  if (!thumbs.has(key)) thumbs.set(key, Promise.resolve(make()).then(src => { const c = document.createElement('canvas'); c.width = 200; c.height = (200 * src.height) / src.width; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c.toDataURL(); }));
  thumbs.get(key).then(u => { box.style.backgroundImage = `url(${u})`; });
  return box;
}
const swatches = (label, key, list, make, ratio) => h(`fieldset.swatches.${key}`, h('legend', label), h('div', list.map(x => h('button', {
  type: 'button', 'aria-pressed': String(settings[key] === x.id), onclick: () => { set({ [key]: x.id }); sound('select'); rerender(); },
}, thumb(`${key}:${x.id}`, () => make(x), ratio), h('span', x.name)))));

/** Chân dung vẽ một lần bằng phòng chụp của sân khấu. */
const snap = (look, w, height, opts) => { const c = h('canvas', { width: w, height, 'aria-hidden': 'true' }); stage.studio.still(c, look, opts); return c; };

// Gương: nhân vật sống động trong phần sửa, giữ nguyên khi vẽ lại bảng
let mirror = null;
function mirrorCanvas() {
  if (!mirror) {
    const canvas = h('canvas', { width: 800, height: 520, title: 'Kéo để xoay' });
    mirror = { canvas, avatar: new Avatar(settings.avatar), opts: { view: 'full', yaw: 0.3, zoom: 1.22 } };
    let from = null;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); from = { x: e.clientX, yaw: mirror.opts.yaw }; });
    canvas.addEventListener('pointermove', e => { if (from) mirror.opts.yaw = from.yaw - (e.clientX - from.x) * 0.012; });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { from = null; });
    stage.studio.live.add(mirror);
    let last = performance.now();
    const tick = now => { requestAnimationFrame(tick); if (canvas.isConnected) mirror.avatar.update(Math.min(0.05, (now - last) / 1000)); last = now; };
    requestAnimationFrame(tick);
  }
  mirror.avatar.setLook(settings.avatar);
  return mirror.canvas;
}
// Nhân vật lớn ở màn Chơi mạng: cũng sống động, thỉnh thoảng làm một điệu bộ
let hero = null;
function heroCanvas() {
  if (!hero) {
    const canvas = h('canvas', { width: 640, height: 640, 'aria-hidden': 'true' });
    hero = { canvas, avatar: new Avatar(settings.avatar), opts: { view: 'full', yaw: 0.2, zoom: 1.3 } };
    stage.studio.live.add(hero);
    let last = performance.now(), next = last + 1500;
    const tick = now => {
      requestAnimationFrame(tick);
      if (canvas.isConnected) {
        hero.avatar.update(Math.min(0.05, (now - last) / 1000));
        if (now > next) { next = now + 5000 + Math.random() * 4000; hero.avatar.play(['laugh', 'smirk', 'mock', 'surprise'][Math.floor(Math.random() * 4)], { weight: 9 }); }
      }
      last = now;
    };
    requestAnimationFrame(tick);
  }
  hero.avatar.setLook(settings.avatar);
  return hero.canvas;
}

SCREENS.avatar = args => {
  const look = settings.avatar, group = PARTS.find(g => g.group === args.tab) || PARTS[0];
  const pick = patch => { set({ avatar: { ...look, ...patch } }); sound('select'); rerender(); };
  const shot = { top: { view: 'full', yaw: 0.25, zoom: 1.35 }, hair: { yaw: 0.5 } };
  return [
    header('Nhân vật', () => show(args.back || 'options')),
    h('div.mirror', mirrorCanvas(),
      h('button.primary', { onclick: () => { set({ avatar: randomAvatar() }); sound('draw'); rerender(); } }, icon('dice'), 'Ngẫu nhiên'),
      h('div.tries', { role: 'group', 'aria-label': 'Xem thử cảm xúc' }, EMOTIONS.map(e => h('button', { onclick: () => mirror.avatar.play(e.id, { weight: 9 }) }, e.name)))),
    h('div.tabs', { role: 'tablist' }, PARTS.map(g => h('button', { role: 'tab', 'aria-selected': String(g === group), onclick: () => show('avatar', { tab: g.group, back: args.back }) }, g.group))),
    h('div.body', group.parts.map(p => (p.type === 'color'
      ? h('fieldset.inks', h('legend', p.label), h('div', p.list.map((c, i) => h('button', { type: 'button', 'aria-label': `${p.label} ${i + 1}`, 'aria-pressed': String(look[p.id] === i), style: { '--c': c }, onclick: () => pick({ [p.id]: i }) }))))
      : h('fieldset.looks', h('legend', p.label), h('div', p.list.map(x => h('button', { type: 'button', 'aria-pressed': String(look[p.id] === x.id), onclick: () => pick({ [p.id]: x.id }) },
        snap({ ...look, [p.id]: x.id }, 180, 180, shot[p.id]), h('span', x.name)))))))),
  ];
};

SCREENS.options = () => [
  header('Tuỳ chọn', () => (game ? hidePanel() : show('home'))),
  h('div.body',
    nameField(),
    h('button.me-card', { onclick: () => show('avatar') }, snap(settings.avatar, 168, 168), h('span', h('b', 'Nhân vật'), h('small', 'Đổi tóc, mặt, phụ kiện, áo'))),
    segmented('Góc nhìn', settings.view, [['top', 'Từ trên xuống'], ['pov', 'Ngồi vào bàn']], v => { set({ view: v }); sound('select'); rerender(); }),
    swatches('Mặt bài', 'face', FACES, x => paintFace(x.id, parse('Q♥')[0]), '5/7'),
    swatches('Lưng bài', 'back', BACKS, x => paintBack(x.id), '5/7'),
    swatches('Mặt bàn', 'table', TABLES, x => x.paint(), '3/2'),
    swatches('Bàn cá ngựa', 'board', BOARDS, x => document.fonts.load('800 60px "Be Vietnam Pro"', '123456').then(() => x.paint()), '1'),
    h('label.field.volume', h('span', 'Âm lượng ', h('output', `${Math.round(settings.volume * 100)}%`)),
      h('input', { type: 'range', min: 0, max: 100, value: settings.volume * 100, style: { '--v': `${settings.volume * 100}%` }, oninput: e => { set({ volume: e.target.value / 100 }); e.target.style.setProperty('--v', `${e.target.value}%`); e.target.parentNode.querySelector('output').textContent = `${e.target.value}%`; }, onchange: () => sound('play') })),
    toggle('Che bài trên tay', settings.cover, v => { set({ cover: v }); rerender(); }),
    h('p.note', 'Bài trên tay sẽ úp. Giữ phím cách hoặc nút “Giữ để xem” để lật lên.')),
];

SCREENS.help = args => {
  const id = args.game, g = getGame(id);
  return [
    header('Hướng dẫn', () => (game ? hidePanel() : (showcase(), show('home')))),
    h('div.tabs', { role: 'tablist' }, [['', 'Cách dùng'], ...GAMES.map(x => [x.id, x.name])].map(([v, t]) => h('button', { role: 'tab', 'aria-selected': String((id || '') === v), onclick: () => { if (v) showcase(getGame(v)); show('help', { game: v }); panel.querySelector('.body').scrollTop = 0; } }, t))),
    h('article.body.rules', g && h('h1', g.name), h('div', { html: cardText(g ? RULES[id].html : GENERAL) }),
      g && RULES[id].wiki && h('p.note', 'Soạn theo ', h('a', { href: RULES[id].wiki, target: '_blank', rel: 'noopener' }, 'Wikipedia tiếng Việt'), ' (CC BY-SA). Mỗi vùng có thể chơi hơi khác.')),
  ];
};

// ───────── Vào xới ─────────
function openGame(link) {
  hidePanel();
  game?.destroy();
  stage.setItems([]);
  game = new GameView(stage, hud, {
    ...link,
    help: () => show('help', { game: game.view.gameId }),
    options: () => show('options'),
  });
  return game;
}
function closeGame() {
  game?.destroy();
  game = null;
  table?.stop();
  table = null;
}

function playSingle(cfg) {
  const players = [{ id: 'me', name: settings.name || 'Khách', avatar: settings.avatar }, ...BOT_NAMES.slice(0, cfg.max - 1).map((name, i) => ({ id: 'bot' + i, name, bot: true }))];
  const t = (table = new Table({ gameId: cfg.gameId, options: cfg.options, players, onChange: () => { if (t === table) game.update(t.viewFor('me')); }, onEmote: (id, emo, say) => { if (t === table && id !== 'me') game.emote(id, emo, say); } }));
  openGame({
    act: a => { try { t.act('me', a); } catch (e) { if (!(e instanceof RuleError)) throw e; toast(e.message, 'bad'); } },
    emote: (emo, say) => t.emote('me', emo, say),
    log: (round, from) => game?.log.got(structuredClone(t.logOf(round, from))),
    next: () => t.start(),
    canNext: () => true,
    leave: () => { closeGame(); show('single'); },
    stop: () => { closeGame(); show('single'); },
  });
  t.start();
}

net.on('state', view => {
  if (!net.room) return;
  if (!game) openGame({
    act: action => net.send('act', { action }),
    emote: (emo, say) => net.send('emote', { emo, say }),
    log: (round, from) => net.send('log', { round, from }),
    next: () => net.send('start'),
    canNext: () => net.room?.hostId === net.id,
    leave: () => net.send('leave'),
    stop: () => net.send('stop'),
    isNet: true,
  });
  game.update(view);
});
net.on('log', d => game?.log.got(d));
net.on('emote', ({ id, emo, say }) => { if (id !== net.id) game?.emote(id, emo, say); }); // của mình đã hiện ngay khi bấm
let sending;
onSettings(p => {
  if (!('avatar' in p)) return;
  table?.setAvatar('me', settings.avatar);
  clearTimeout(sending); // đổi liên tục thì chỉ gửi lần cuối
  sending = setTimeout(() => { if (net.status === 'on') net.send('avatar', { avatar: settings.avatar }); }, 300);
});
net.on('room', ({ room }) => {
  if (!room.playing) {
    if (game) closeGame();
    if (!game) { if (screen?.name !== 'room' || screen.shownGame !== room.gameId) showcase(getGame(room.gameId)); show('room'); screen.shownGame = room.gameId; }
  } else if (game?.resultOpen) game.openResult(); // chủ xới có thể vừa đổi
});
net.on('rooms', () => {
  if (game && !table) closeGame();
  if (!screen || screen.name === 'room') { showcase(); show('online'); } else if (screen.name === 'find') rerender();
});
net.on('status', s => {
  if (['online', 'find', 'create'].includes(screen?.name)) rerender();
  if (game && !table && s === 'off') toast('Mất kết nối, đang thử lại…', 'bad');
  if (game && !table && s === 'on') toast('Đã kết nối lại');
});
net.on('error', msg => toast(msg, 'bad'));

// Tải lại trang giữa ván: tự quay về bàn
show('home');
showcase();
pose(true);
if (sessionStorage.getItem('chieu-bai:ma') && sessionStorage.getItem('chieu-bai:phong')) { net.connect(); show('online'); }
net.on('room', () => sessionStorage.setItem('chieu-bai:phong', '1'));
net.on('left', () => sessionStorage.removeItem('chieu-bai:phong'));
if (import.meta.env.DEV) Object.assign(window, { __app: { stage, settings, net, get game() { return game; }, get table() { return table; } } });
