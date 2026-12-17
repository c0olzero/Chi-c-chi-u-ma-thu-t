import { SUIT_CHARS, rankChar, rank, suit, isRed, parse } from '@shared/cards.js';

/** h('button.primary', { onclick }, 'Chữ', con…) */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k in el && k !== 'list' && k !== 'role') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(x => x != null && x !== false));
  return el;
}

const P = {
  gear: '<path d="M10.13 5.25L10.38 2.54L13.62 2.54L13.87 5.25L15.45 5.91L17.54 4.16L19.84 6.46L18.09 8.55L18.75 10.13L21.46 10.38L21.46 13.62L18.75 13.87L18.09 15.45L19.84 17.54L17.54 19.84L15.45 18.09L13.87 18.75L13.62 21.46L10.38 21.46L10.13 18.75L8.55 18.09L6.46 19.84L4.16 17.54L5.91 15.45L5.25 13.87L2.54 13.62L2.54 10.38L5.25 10.13L5.91 8.55L4.16 6.46L6.46 4.16L8.55 5.91Z"/><circle cx="12" cy="12" r="3"/>',
  book: '<path d="M12 6.2C10 4.6 7 4.2 3.5 4.5v14c3.5-.3 6.5.1 8.5 1.7 2-1.6 5-2 8.5-1.700v-14C17 4.2 14 4.6 12 6.200zM12 6.200v14"/>',
  log: '<path d="M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3.500"/>',
  door: '<path d="M14 4H5.500v16H14M10 12h10.500M17 8.200l3.8 3.8-3.8 3.8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M9.5 5.800A9.8 9.8 0 0 1 12 5.500c6 0 9.5 6.5 9.5 6.500a17 17 0 0 1-3 3.700M6.3 7.500A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.500c1.7 0 3.2-.5 4.5-1.200M4 4l16 16"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  seat: '<circle cx="12" cy="7.5" r="4"/><path d="M3.5 20.5c.6-4.6 4-7 8.5-7s7.9 2.4 8.5 7"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
  back: '<path d="M14.5 5 7.5 12l7 7"/>',
  sort: '<path d="M4 7h10M4 12h7M4 17h4M17.5 6v12M14.5 15l3 3 3-3"/>',
  turn: '<path d="M19.500 12a7.500 7.500 0 0 1-13.300 4.800M4.500 12a7.500 7.500 0 0 1 13.300-4.800M18.500 3.500v4h-4M5.500 20.500v-4h4"/>',
  bulb: '<path d="M9 17.500h6M10 20.500h4M8.5 14.500C6.8 13.3 6 11.7 6 9.700a6 6 0 0 1 12 0c0 2-.8 3.6-2.5 4.800v3h-7z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.800 1.800M9.500 2.800h5M12 2.800v2.700"/>',
  crown: '<path d="m4 8 4 4 4-7 4 7 4-4-1.5 10h-13z"/>',
};
export const icon = name => h('span.icon', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[name]}</svg>` });

export const miniCard = c => h(`span.mini${isRed(c) ? '.red' : ''}`, rankChar(rank(c)), h('i', SUIT_CHARS[suit(c)]));
export const miniCards = cs => h('span.minis', cs.map(miniCard));
/** Đổi [[5♦ 6♦]] trong văn bản luật thành lá bài nhỏ. */
export const cardText = html => html.replace(/\[\[(.+?)\]\]/g, (_, t) => miniCards(parse(t)).outerHTML);

const box = document.getElementById('toasts');
export function toast(msg, kind = '') {
  if ([...box.children].some(x => x.textContent === msg)) return;
  const t = h(`div.toast${kind ? '.' + kind : ''}`, msg);
  box.append(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), 3200);
}

/** Điểm thắng thua có dấu: +3, −1,5. */
export const fmt = d => (d > 0 ? '+' : d < 0 ? '−' : '') + String(Math.abs(d)).replace('.', ',');
