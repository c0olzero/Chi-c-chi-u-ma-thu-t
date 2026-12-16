import { cleanAvatar, randomAvatar } from '@shared/avatar.js';

const KEY = 'chieu-bai:tuy-chon';
const DEFAULTS = { name: '', face: 'chuan', back: 'xedap-do', table: 'chieu', volume: 0.7, cover: false, view: 'top', avatar: null, last: 'tlmn', count: {}, rules: {} };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* trình duyệt chặn lưu trữ */ }
export const settings = { ...DEFAULTS, ...saved };
settings.avatar = cleanAvatar(settings.avatar || randomAvatar()); // lần đầu mở: ngoại hình ngẫu nhiên
if (settings.view !== 'pov') settings.view = 'top';
const subs = new Set();
export const onSettings = fn => { subs.add(fn); return () => subs.delete(fn); };
export function set(patch) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* bỏ qua */ }
  subs.forEach(fn => fn(patch));
}
if (!saved.avatar) set({}); // nhớ lại ngoại hình vừa tạo
