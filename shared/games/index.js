// Danh sách trò chơi. Thêm trò mới: viết một module cùng giao diện (create/apply/view/bot/actors…),
// đăng ký ở đây, rồi thêm cách bày bàn ở client/src/games/ và luật ở client/src/rules.js.
import { tienLenBac, tienLenNam } from './tienlen.js';
import { taLa } from './tala.js';
import { tan } from './tan.js';
import { baCay } from './bacay.js';
import { xapXam } from './xapxam.js';
import { xiDach } from './xidach.js';
import { caNgua } from './cangua.js';

export const GAMES = [tienLenNam, tienLenBac, taLa, tan, baCay, xiDach, xapXam, caNgua];
export const getGame = id => GAMES.find(g => g.id === id);

export function cleanOptions(game, raw = {}) {
  const out = {};
  for (const o of game.options) {
    const v = raw?.[o.id];
    out[o.id] = o.type === 'bool' ? (typeof v === 'boolean' ? v : o.def) : o.choices.some(c => c[0] === v) ? v : o.def;
  }
  return out;
}
