// Nhân vật: các phần chọn được, cách tạo ngẫu nhiên và danh sách cảm xúc.
// Dùng chung cho trình duyệt và máy chủ; phần vẽ 3D nằm ở client/src/avatar/.

export const SKINS = ['#ffe0c7', '#fbcfae', '#eab58c', '#d0956a', '#a56b45', '#70442b'];
export const HAIRS = ['#1d1a1f', '#3b2419', '#6d4029', '#a5673a', '#e0b060', '#c4472c', '#8f949c', '#f1efe9', '#e58bb0', '#4d7fc4'];
export const CLOTHES = ['#e9dfc8', '#d8443a', '#f08a3c', '#f2c14b', '#4fa66b', '#2fa39a', '#3f7cc0', '#7a5cb5', '#e88aa8', '#3a3f4b', '#7a4a32', '#f7f7f4'];
export const EYES = ['#3a2418', '#6b3f22', '#2d6a9f', '#3c7d4c', '#6a6f78'];

const s = (id, label, list) => ({ id, label, type: 'style', list: list.map(([v, name]) => ({ id: v, name })) });
const c = (id, label, list) => ({ id, label, type: 'color', list });

/** Từng phần chỉnh được. group: thẻ trong phần sửa nhân vật. */
export const PARTS = [
  { group: 'Tóc', parts: [
    s('hair', 'Kiểu tóc', [['roi', 'Rối'], ['ngan', 'Ngắn'], ['vuot', 'Vuốt ngược'], ['mai', 'Mái bằng'], ['xoan', 'Xoăn'], ['bob', 'Ngang vai'], ['dai', 'Dài'], ['bui', 'Búi cao'], ['duoi', 'Đuôi ngựa'], ['haiben', 'Hai bên'], ['hoi', 'Hói'], ['troc', 'Trọc']]),
    c('hairColor', 'Màu tóc', HAIRS),
  ] },
  { group: 'Mặt', parts: [
    c('skin', 'Màu da', SKINS),
    s('eyes', 'Mắt', [['tron', 'Tròn'], ['hat', 'Hạt đậu'], ['mi', 'Mi cong'], ['hip', 'Một mí']]),
    c('eyeColor', 'Màu mắt', EYES),
    s('beard', 'Râu', [['khong', 'Không'], ['ria', 'Ria mép'], ['cam', 'Râu cằm'], ['dai', 'Râu dài']]),
  ] },
  { group: 'Phụ kiện', parts: [
    s('glasses', 'Kính', [['khong', 'Không'], ['tron', 'Tròn'], ['vuong', 'Vuông'], ['ram', 'Râm']]),
    s('hat', 'Mũ', [['khong', 'Không'], ['nonla', 'Nón lá'], ['luoitrai', 'Lưỡi trai'], ['khandong', 'Khăn đóng'], ['taimeo', 'Tai mèo']]),
  ] },
  { group: 'Áo', parts: [
    s('top', 'Kiểu áo', [['len', 'Áo len'], ['thun', 'Áo thun'], ['somi', 'Sơ mi'], ['baba', 'Bà ba'], ['mu', 'Áo có mũ']]),
    c('topColor', 'Màu áo', CLOTHES),
    c('pants', 'Màu quần', CLOTHES),
  ] },
];
const ALL = PARTS.flatMap(g => g.parts);

/** Giống nhân vật mẫu: tóc rối nâu, kính tròn, áo len kem. */
export const DEFAULT_AVATAR = { hair: 'roi', hairColor: 2, skin: 1, eyes: 'tron', eyeColor: 1, beard: 'khong', glasses: 'tron', hat: 'khong', top: 'len', topColor: 0, pants: 6 };

/** Chỉ giữ giá trị hợp lệ: dữ liệu này đến từ máy người khác. */
export function cleanAvatar(raw) {
  const out = {};
  for (const p of ALL) {
    const v = raw && typeof raw === 'object' ? raw[p.id] : undefined;
    const ok = p.type === 'color' ? Number.isInteger(v) && v >= 0 && v < p.list.length : p.list.some(x => x.id === v);
    out[p.id] = ok ? v : DEFAULT_AVATAR[p.id];
  }
  return out;
}

const NU = ['mai', 'xoan', 'bob', 'dai', 'bui', 'duoi', 'haiben'], NAM = ['roi', 'ngan', 'vuot', 'mai', 'xoan', 'hoi', 'troc'];
/** Ngoại hình ngẫu nhiên. Có tên thì hợp với cách xưng hô: Cô Tám không để râu, Ông Chín tóc bạc. */
export function randomAvatar(rng = Math.random, name = '') {
  const pick = a => a[Math.floor(rng() * a.length)], chance = p => rng() < p;
  const she = /^(Cô|Chị|Dì|Bà)\s/.test(name), he = /^(Bác|Anh|Chú|Ông|Cậu)\s/.test(name), old = /^(Ông|Bà)\s/.test(name), mid = /^(Bác|Chú)\s/.test(name), young = /^(Anh|Cậu)\s/.test(name);
  const any = !she && !he, hairs = she ? NU : he ? (young ? NAM.slice(0, 5) : NAM) : [...new Set([...NAM, ...NU])];
  const hair = pick(hairs), femme = she || (any && NU.includes(hair) && !NAM.includes(hair));
  return {
    hair, hairColor: old ? pick([6, 7]) : chance(0.12) ? pick([4, 5, 8, 9]) : pick([0, 0, 1, 1, 2, 3]),
    skin: pick([0, 1, 1, 2, 2, 3, 4, 5]),
    eyes: femme ? pick(['mi', 'mi', 'tron', 'hat']) : pick(['tron', 'hat', 'hip']), eyeColor: pick([0, 0, 1, 1, 2, 3, 4]),
    beard: femme || young ? 'khong' : old ? pick(['dai', 'dai', 'ria']) : mid ? pick(['khong', 'ria', 'cam']) : chance(0.2) ? pick(['ria', 'cam']) : 'khong',
    glasses: chance(0.35) ? pick(['tron', 'vuong', 'ram']) : 'khong',
    hat: chance(0.3) ? pick(['nonla', 'nonla', he && !young ? 'khandong' : 'luoitrai', femme ? 'taimeo' : 'luoitrai']) : 'khong',
    top: she || old || mid ? pick(['baba', 'baba', 'somi', 'len', 'thun']) : pick(['len', 'thun', 'somi', 'mu']),
    topColor: Math.floor(rng() * CLOTHES.length), pants: pick([0, 6, 9, 9, 10]),
  };
}

/** Thứ tự này cũng là thứ tự trên vòng cảm xúc. */
export const EMOTIONS = [
  { id: 'laugh', name: 'Cười to' },
  { id: 'smirk', name: 'Cười khẩy' },
  { id: 'mock', name: 'Trêu' },
  { id: 'surprise', name: 'Ngạc nhiên' },
  { id: 'shock', name: 'Sốc' },
  { id: 'angry', name: 'Giận' },
];
/** Giục người nghĩ lâu: mặt sốt ruột kèm một câu ngẫu nhiên. Chỉ có ở trò đặt `nudge`. */
export const NUDGE = { id: 'nudge', name: 'Giục', face: 'angry', lines: ['Nhanh lên!!!', 'Nghĩ gì lâu thế', 'Đánh đê!', 'Chờ Ù hay gì mà lâu thế!!!'] };
export const isEmotion = id => EMOTIONS.some(e => e.id === id);

/** Máy đáp lại khi có người tỏ cảm xúc. */
const REPLY = { laugh: ['laugh', 'smirk', 'angry'], smirk: ['smirk', 'surprise'], mock: ['angry', 'angry', 'mock', 'laugh'], surprise: ['smirk', 'laugh'], shock: ['laugh', 'mock'], angry: ['mock', 'laugh', 'surprise'], nudge: ['laugh', 'mock', 'smirk'] };
export const replyTo = (emo, rng = Math.random) => REPLY[emo][Math.floor(rng() * REPLY[emo].length)];
