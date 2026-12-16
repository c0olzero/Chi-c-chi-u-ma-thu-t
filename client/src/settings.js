const KEY = 'chieu-bai:tuy-chon';
const DEFAULTS = { name: '', face: 'chuan', back: 'xedap-do', table: 'chieu', volume: 0.7, cover: false, last: 'tlmn', count: {}, rules: {} };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* trình duyệt chặn lưu trữ */ }
export const settings = { ...DEFAULTS, ...saved };
const subs = new Set();
export const onSettings = fn => { subs.add(fn); return () => subs.delete(fn); };
export function set(patch) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* bỏ qua */ }
  subs.forEach(fn => fn(patch));
}
