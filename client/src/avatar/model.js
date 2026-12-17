// Nhân vật 3D kiểu đồ chơi: đầu to, tay tròn không ngón. Gốc tọa độ ở chỗ ngồi, mặt nhìn về +z.
import * as THREE from 'three';
import { CLOTHES, HAIRS, SKINS } from '@shared/avatar.js';
import { EYE_X, EYE_Y, SPAN, faceCanvas, paintFace } from './face.js';
import { R, beardGeometry, hairGeometry, skull } from './hair.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const HEAD_Y = 3.62, NECK_Y = 2.42;
const SHOULDER = V(0.74, 1.98, 0.02), ARM = 0.98;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const mat = (color, roughness = 0.55, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
const tube = (pts, r, m, seg = 20) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, 12), m);
const ball = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const b = mesh(new THREE.SphereGeometry(r, 28, 20), m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); return b; };

/** Hình cầu nắn theo hình đầu. */
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 48, 36), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = skull(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
function faceGeometry() {
  const g = new THREE.PlaneGeometry(2, 2, 24, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * SPAN, y = p.getY(i) * SPAN - 0.04, v = skull(x, y, Math.sqrt(Math.max(0.0001, 1 - x * x - y * y)), 1.006);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const facePoint = (x, y, k = 1) => skull(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)), k);

// ───────── Ký hiệu cảm xúc bay trên đầu ─────────
const marks = new Map();
function markTexture(emo) {
  if (marks.has(emo)) return marks.get(emo);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 192;
  g.lineCap = g.lineJoin = 'round';
  const text = (t, color, size, y = 100, rot = -0.1) => { g.save(); g.translate(96, y); g.rotate(rot); g.font = `800 ${size}px "Be Vietnam Pro", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * 0.26; g.strokeStyle = '#fff'; g.strokeText(t, 0, 0); g.fillStyle = color; g.fillText(t, 0, 0); g.restore(); };
  if (emo === 'angry') {
    for (const [w, col] of [[34, '#fff'], [18, '#d8281e']]) { g.lineWidth = w; g.strokeStyle = col; for (let i = 0; i < 4; i++) { g.save(); g.translate(96, 96); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(18, 66); g.quadraticCurveTo(20, 20, 66, 18); g.stroke(); g.restore(); } }
  } else if (emo === 'laugh') { text('HA', '#e8762c', 70, 62, -0.2); text('HA', '#e8762c', 56, 134, 0.14); } else if (emo === 'mock') text('lêu', '#2f8f6b', 70);
  else if (emo === 'surprise') text('!', '#e2a21b', 140); else if (emo === 'shock') text('?!', '#3f63b8', 116);
  else { g.fillStyle = '#f2c14b'; g.strokeStyle = '#fff'; g.lineWidth = 18; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 22 : 74; g.lineTo(96 + Math.sin(a) * r, 96 - Math.cos(a) * r); } g.closePath(); g.stroke(); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  marks.set(emo, t);
  return t;
}

/** Chuyển động theo cảm xúc; t: giây từ lúc bắt đầu, k: độ mạnh 0–1. Trả về độ lệch so với tư thế ngồi. */
const MOVES = {
  laugh: (t, k) => ({ nod: -0.24 * k, lean: -0.1 * k, hop: Math.abs(Math.sin(t * 11)) * 0.11 * k, roll: Math.sin(t * 5.5) * 0.07 * k, right: [0.5, 1.0 + Math.sin(t * 22) * 0.04, 1.0] }),
  smirk: (t, k) => ({ nod: 0.07 * k, roll: -0.14 * k, yaw: 0.16 * k, right: [0.55, 2.02 + Math.sin(t * 3) * 0.02, 1.42] }),
  mock: (t, k) => ({ roll: Math.sin(t * 7) * 0.2 * k, hop: Math.abs(Math.sin(t * 7)) * 0.06 * k, right: [1.5, 2.75 + Math.sin(t * 14) * 0.16, 0.75], left: [-1.5, 2.75 + Math.cos(t * 14) * 0.16, 0.75] }),
  surprise: (t, k) => ({ nod: -0.1 * k, hop: Math.max(0, Math.sin(Math.min(t, 0.4) * 7.8)) * 0.42, right: [1.35, 2.3, 0.9], left: [-1.35, 2.3, 0.9] }),
  shock: (t, k) => ({ lean: -0.13 * k, roll: Math.sin(t * 46) * 0.018 * k, hop: t < 0.3 ? Math.sin(t * 10.4) * 0.3 : 0, right: [1.42, 3.02, 0.82], left: [-1.42, 3.02, 0.82] }),
  angry: (t, k) => ({ nod: 0.05 * k, lean: 0.1 * k, yaw: Math.sin(t * 17) * 0.05 * k, right: [0.95, 0.95 + Math.max(0, Math.sin(t * 8.5)) * 0.75, 1.35] }),
};

export class Avatar {
  constructor(look, { seat = 'floor', floor = 5 } = {}) {
    this.root = new THREE.Group();
    this.phase = Math.random() * 9;
    this.seatKind = seat;
    this.floor = floor;
    this.emo = null;
    this.holding = false;
    this.pose = { nod: 0, yaw: 0, roll: 0, lean: 0, hop: 0, right: V(0.6, 1.2, 1.5), left: V(-0.5, 1.2, 1.5) };
    this.gaze = { yaw: 0, pitch: 0 };
    this.blinkAt = 2 + Math.random() * 3;
    this.time = 0;
    this.setLook(look);
  }

  setLook(look) {
    const key = JSON.stringify(look);
    if (key === this.key) return false;
    this.key = key;
    this.look = look;
    this.clear();
    this.build();
    this.shown = null;
    this.paint();
    this.applyPose();
    return true;
  }
  /** Chỗ cầm bài trước ngực; ngồi ghế thì giơ cao hơn cho khỏi khuất mép bàn. */
  get fan() { return { y: this.seatKind === 'floor' ? 1.22 : 1.6, z: 1.62 }; }
  setSeat(kind, floor) {
    if (kind === this.seatKind && floor === this.floor) return;
    Object.assign(this, { seatKind: kind, floor });
    this.root.remove(this.legs);
    release(this.legs);
    this.buildLegs();
  }

  clear() { release(this.root); this.root.clear(); }
  dispose() { this.clear(); this.root.removeFromParent(); }

  build() {
    const a = this.look, skin = (this.skin = mat(SKINS[a.skin], 0.6)), shirt = mat(CLOTHES[a.topColor], 0.75), hair = mat(HAIRS[a.hairColor], 0.45);
    this.body = new THREE.Group();
    this.head = new THREE.Group();
    this.head.position.y = NECK_Y;
    this.root.add(this.body);
    this.body.add(this.head);
    this.buildBody(a, skin, shirt);

    // Đầu
    const h = new THREE.Group();
    h.position.y = HEAD_Y - NECK_Y;
    this.head.add(h);
    h.add(mesh(headGeometry(), skin));
    for (const s of [-1, 1]) { const e = ball(0.3, skin, s * 1.5, -0.12, -0.05, 0.55, 1.1, 0.85); e.rotation.y = s * 0.25; h.add(e); }
    const n = facePoint(0, -0.17);
    h.add(ball(0.13, skin, n.x, n.y, n.z + 0.03, 1, 0.9, 1));
    this.canvas = faceCanvas();
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const face = new THREE.Mesh(faceGeometry(), new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, depthWrite: false, roughness: 0.6 }));
    face.receiveShadow = true;
    h.add(face);
    const hg = hairGeometry(a.hair, a.hat), bg = beardGeometry(a.beard);
    if (hg) h.add(mesh(hg, hair));
    if (bg) h.add(mesh(bg, hair));
    this.buildGlasses(a.glasses, h);
    this.buildHat(a, h, shirt);

    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.mark.visible = false;
    this.root.add(this.mark);
    this.buildLegs();
  }

  buildBody(a, skin, shirt) {
    const b = this.body, prof = [[0, 0], [0.98, 0], [1.07, 0.08], [1.08, 0.25], [1.0, 0.9], [0.9, 1.55], [0.78, 1.95], [0.55, 2.22], [0.36, 2.3]];
    const curve = new THREE.SplineCurve(prof.slice(1).map(p => new THREE.Vector2(...p))).getPoints(30);
    const torso = mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...curve], 40), shirt);
    torso.scale.z = 0.76;
    b.add(torso);
    const neck = mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.6, 20), skin);
    neck.position.y = 2.4;
    b.add(neck);
    const trim = shirt.clone();
    trim.color.multiplyScalar(0.86);
    const ring = (r, y, t, m = trim) => { const x = mesh(new THREE.TorusGeometry(r, t, 12, 36), m); x.rotation.x = Math.PI / 2; x.position.y = y; return x; };
    /** Điểm trên mặt trước của thân áo. */
    const front = y => { const i = prof.findIndex(p => p[1] >= y && p[0] > 0.3 && p !== prof[1]), [r1, y1] = prof[i], [r0, y0] = prof[i - 1]; return (r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1)) * 0.76 + 0.01; };
    const white = mat('#fbf7ec', 0.5);
    if (a.top === 'len' || a.top === 'thun') { const x = ring(0.39, 2.27, a.top === 'len' ? 0.09 : 0.05); x.scale.y = 0.86; b.add(x); }
    if (a.top === 'somi') {
      for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.46, 0.22, 0.07), white); w.position.set(s * 0.24, 2.2, 0.42); w.rotation.set(-0.5, s * 0.35, s * -0.5); b.add(w); }
      for (const y of [1.75, 1.35, 0.95, 0.55]) b.add(ball(0.055, white, 0, y, front(y) + 0.01, 1, 1, 0.5));
    }
    if (a.top === 'baba') {
      b.add(tube([0.2, 0.6, 1.0, 1.4, 1.8, 2.05, 2.2].map(y => [0, y, front(y) - 0.015]), 0.035, trim));
      for (const y of [1.85, 1.45, 1.05, 0.65]) b.add(ball(0.06, white, 0, y, front(y) + 0.03, 1, 1, 0.6));
      for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.5, 0.4, 0.05), trim); p.position.set(s * 0.5, 0.55, 0.63); p.rotation.set(-0.08, s * 0.5, 0); b.add(p); }
    }
    if (a.top === 'mu') {
      const hood = mesh(new THREE.TorusGeometry(0.56, 0.25, 16, 32), trim); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, 2.2, -0.14); hood.scale.y = 0.95; b.add(hood);
      for (const s of [-1, 1]) b.add(tube([[s * 0.2, 2.1, 0.55], [s * 0.22, 1.85, 0.68], [s * 0.2, 1.55, 0.74]], 0.035, white));
    }
    // Tay: hai khúc, khuỷu tính bằng hình học trong applyPose
    const short = a.top === 'thun';
    this.arms = [-1, 1].map(s => {
      const up = mesh(new THREE.CapsuleGeometry(short ? 0.25 : 0.3, ARM, 8, 18), short ? skin : shirt), low = mesh(new THREE.CapsuleGeometry(short ? 0.23 : 0.27, ARM - 0.12, 8, 18), short ? skin : shirt), hand = new THREE.Group();
      hand.add(ball(0.33, skin, 0, 0.12, 0, 1, 1.1, 0.88), ball(0.13, skin, -s * 0.27, 0.16, 0.06, 1, 1.5, 1));
      if (short) { const sl = mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.62, 20, 1), shirt); sl.position.y = -ARM / 2 + 0.2; sl.rotation.x = Math.PI; up.add(sl); const cap = ball(0.33, shirt, 0, -ARM / 2 - 0.02); up.add(cap); }
      b.add(up, low, hand);
      return { s, up, low, hand };
    });
  }

  /** Ngồi chiếu: xếp bằng. Ngồi bàn: ngồi ghế tựa, chân buông. */
  buildLegs() {
    const g = (this.legs = new THREE.Group()), pants = mat(CLOTHES[this.look.pants], 0.8), shoe = mat('#f4f4f0', 0.5), accent = mat('#3fa79d', 0.5);
    if (this.seatKind === 'floor') {
      for (const s of [-1, 1]) {
        g.add(tube([[s * 0.5, 0.36, 0], [s * 1.2, 0.46, 0.45], [s * 1.42, 0.42, 0.95], [s * 0.85, 0.34, 1.3], [s * -0.15, 0.3 + (s > 0 ? 0.1 : 0), 1.38 + s * 0.16]], 0.36, pants, 36));
        const f = new THREE.Group();
        f.add(ball(0.3, skinOf(this), 0, 0, 0, 1.45, 0.82, 0.9));
        f.position.set(s * -0.55, 0.26 + (s > 0 ? 0.12 : 0), 1.38 + s * 0.18);
        f.rotation.y = s * 0.25;
        g.add(f);
      }
      g.add(ball(1.02, pants, 0, 0.3, 0, 1.08, 0.42, 0.9));
    } else {
      const wood = mat('#7d4526', 0.5), dark = mat('#5f321a', 0.5), F = -this.floor;
      const box = (w, h, d, x, y, z, m = wood) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
      box(2.7, 0.22, 2.3, 0, -0.12, 0.05);
      for (const s of [-1, 1]) {
        box(0.24, -F, 0.24, s * 1.15, F / 2 - 0.1, 1.0, dark);
        box(0.24, 2.75 - F, 0.24, s * 1.15, (2.75 + F) / 2, -1.06, dark);
        g.add(tube([[s * 0.48, 0.3, 0], [s * 0.52, 0.36, 0.8], [s * 0.54, 0.2, 1.42], [s * 0.54, -0.6, 1.56], [s * 0.54, Math.max(-2.3, F + 0.5), 1.5]], 0.38, pants, 28));
        const y = Math.max(-2.5, F + 0.28);
        g.add(ball(0.42, shoe, s * 0.54, y, 1.72, 0.9, 0.62, 1.4), ball(0.36, accent, s * 0.54, y + 0.08, 1.45, 1, 0.75, 0.9));
      }
      box(2.5, 0.42, 0.18, 0, 2.5, -1.06);
      for (const x of [-0.6, 0, 0.6]) box(0.26, 2.2, 0.12, x, 1.2, -1.06);
    }
    this.root.add(g);
  }

  buildGlasses(kind, h) {
    if (kind === 'khong') return;
    const dark = mat(kind === 'ram' ? '#17171b' : '#3a3d42', 0.35), g = new THREE.Group(), z = facePoint(EYE_X, EYE_Y).z + 0.13, r = 0.385, y = EYE_Y * R - 0.02;
    for (const s of [-1, 1]) {
      const x = s * (EYE_X * R * 1.06 + 0.02), rim = new THREE.Group();
      if (kind === 'tron') rim.add(mesh(new THREE.TorusGeometry(r, 0.04, 10, 40), dark));
      else {
        const w = r * 1.04, hh = r * (kind === 'ram' ? 0.74 : 0.78), c = 0.15, p = new THREE.Shape();
        p.moveTo(-w + c, -hh); p.lineTo(w - c, -hh); p.quadraticCurveTo(w, -hh, w, -hh + c); p.lineTo(w, hh - c); p.quadraticCurveTo(w, hh, w - c, hh); p.lineTo(-w + c, hh); p.quadraticCurveTo(-w, hh, -w, hh - c); p.lineTo(-w, -hh + c); p.quadraticCurveTo(-w, -hh, -w + c, -hh);
        rim.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.getPoints(8).slice(0, -1).map(q => V(q.x, q.y, 0)), true), 60, 0.045, 8, true), dark));
        if (kind === 'ram') { const lens = new THREE.Mesh(new THREE.ShapeGeometry(p, 8), new THREE.MeshStandardMaterial({ color: '#15151c', roughness: 0.15, transparent: true, opacity: 0.8 })); rim.add(lens); }
      }
      rim.position.set(x, y, z);
      rim.rotation.y = s * 0.2;
      g.add(rim, tube([[x + s * r * 0.98, y + 0.05, z - 0.07], [s * 1.36, y + 0.06, z - 0.5], [s * 1.5, y + 0.02, 0]], 0.034, dark));
    }
    g.add(tube([[-0.14, y + 0.04, z + 0.06], [0, y + 0.1, z + 0.1], [0.14, y + 0.04, z + 0.06]], 0.036, dark));
    h.add(g);
  }

  buildHat(a, h, shirt) {
    if (a.hat === 'nonla') {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = 512; c.height = 256;
      g.fillStyle = '#ecd9a6'; g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 512; i += 4) { g.fillStyle = `rgba(140,100,40,${0.05 + 0.1 * Math.abs(Math.sin(i * 1.7))})`; g.fillRect(i, 0, 2, 256); }
      g.strokeStyle = 'rgba(150,108,48,.6)'; g.lineWidth = 2; for (let y = 10; y < 256; y += 19) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const cone = mesh(new THREE.ConeGeometry(2.15, 1.35, 56, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }));
      cone.position.y = 1.42;
      const rim = mesh(new THREE.TorusGeometry(2.15, 0.045, 8, 60), mat('#c9a45c', 0.8)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.745;
      const g2 = new THREE.Group(); g2.add(cone, rim); g2.rotation.x = -0.1; h.add(g2);
      const strap = mat('#c2577a', 0.7);
      h.add(tube([[-1.45, 0.7, 0.1], [-1.5, -0.35, 0.2], [-0.92, -1.1, 0.45], [0, -1.38, 0.55], [0.92, -1.1, 0.45], [1.5, -0.35, 0.2], [1.45, 0.7, 0.1]], 0.04, strap, 40));
    } else if (a.hat === 'luoitrai') {
      const m = mat(CLOTHES[(a.topColor + 5) % CLOTHES.length], 0.7), d = mesh(new THREE.SphereGeometry(R * 1.1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.44), m);
      d.scale.set(1.07, 0.98, 1.0); d.position.y = 0.12; h.add(d, ball(0.1, m, 0, 1.7, 0));
      const s = new THREE.Shape(); s.absellipse(0, 0, 1.12, 1.15, 0, Math.PI); s.lineTo(-1.12, 0);
      const v = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, curveSegments: 28 }), m);
      v.rotation.x = Math.PI / 2 + 0.16; v.position.set(0, 0.56, 1.12); h.add(v);
    } else if (a.hat === 'khandong') {
      const m = mat('#20315e', 0.6);
      for (let i = 0; i < 5; i++) { const t = mesh(new THREE.TorusGeometry(1.4 - i * 0.02 + (i === 2 ? 0.05 : 0), 0.17, 12, 48), m); t.rotation.x = Math.PI / 2; t.scale.y = 0.94; t.position.set(0, 0.72 + i * 0.17, 0); const g = new THREE.Group(); g.add(t); g.rotation.x = -0.06; h.add(g); }
      const top = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.1, 40), m); top.position.y = 1.36; h.add(top);
    } else if (a.hat === 'taimeo') {
      const m = mat('#2b2730', 0.6), pink = mat('#f29bb2', 0.6), band = mesh(new THREE.TorusGeometry(R * 1.14, 0.07, 10, 48, Math.PI), m);
      band.scale.x = 1.05; h.add(band);
      for (const s of [-1, 1]) { const e = new THREE.Group(), o = mesh(new THREE.ConeGeometry(0.42, 0.75, 24), m), i = mesh(new THREE.ConeGeometry(0.26, 0.52, 24), pink); o.scale.z = 0.5; i.scale.z = 0.4; i.position.set(0, -0.04, 0.12); e.add(o, i); e.scale.setScalar(1.25); e.position.set(s * 0.98, 1.78, 0.05); e.rotation.z = -s * 0.42; h.add(e); }
    }
  }

  paint(blink = false) {
    const emo = this.emo?.id || 'neutral', key = emo + blink;
    if (this.shown === key) return;
    this.shown = key;
    paintFace(this.canvas, this.look, emo, blink);
    this.tex.needsUpdate = true;
  }

  /** Tỏ cảm xúc. Việc nhỏ không che việc lớn đang diễn ra. */
  play(id, { dur = 2600, weight = 1 } = {}) {
    const on = this.emo;
    if (on && weight < on.weight && on.t < on.dur - 0.3) return false;
    this.emo = { id, t: 0, dur: dur / 1000, weight };
    this.paint();
    this.mark.material.map = markTexture(id);
    this.mark.material.needsUpdate = true;
    return true;
  }
  calmDown() { this.emo = null; this.paint(); this.mark.visible = false; }
  /** Vươn tay phải ra bàn (đánh, bốc bài). */
  reach() { this.reaching = 0; }
  lookAt(yaw, pitch = 0) { this.gaze = { yaw: THREE.MathUtils.clamp(yaw, -0.75, 0.75), pitch }; }

  update(dt) {
    this.time += dt;
    const p = this.pose, t = this.time + this.phase, still = calm.matches, e = this.emo;
    let k = 0, m = {};
    if (e) {
      e.t += dt;
      if (e.t >= e.dur) { this.emo = null; this.paint(); this.mark.visible = false; } else {
        k = Math.min(1, e.t * 6, (e.dur - e.t) * 4);
        m = MOVES[e.id](still ? 1 : e.t, still ? 0 : k);
        this.mark.visible = true;
        const pop = still ? 1 : Math.min(1, k) * (1 + 0.25 * Math.max(0, 1 - e.t * 4));
        this.mark.scale.setScalar(Math.max(0.001, 1.35 * pop));
        const at = this.markAt || { x: 1.45, z: 0.6 };
        this.mark.position.set(at.x, 5.0 + (still ? 0 : Math.sin(e.t * 4) * 0.08), at.z);
      }
    } else if (!still && this.time > this.blinkAt) {
      this.paint(true);
      if (this.time > this.blinkAt + 0.13) { this.paint(false); this.blinkAt = this.time + 2 + Math.random() * 3.5; }
    }
    const go = 1 - Math.exp(-dt * (still ? 60 : 11)), mix = (key, to) => { p[key] += (to - p[key]) * go; };
    const idle = still ? 0 : 1;
    mix('nod', (m.nod || 0) + this.gaze.pitch + Math.sin(t * 1.3) * 0.015 * idle);
    mix('yaw', (m.yaw || 0) + this.gaze.yaw);
    mix('roll', (m.roll || 0) + Math.sin(t * 0.8) * 0.025 * idle);
    mix('lean', (m.lean || 0));
    mix('hop', (m.hop || 0));
    this.breath = Math.sin(t * 1.9) * 0.012 * idle;
    const free = !this.holding;
    let right = m.right || (free ? [0.62, 0.72, 1.35] : [0.5, this.fan.y + 0.02, this.fan.z + 0.06]);
    let left = this.holding ? [-0.28, this.fan.y - 0.16, this.fan.z + 0.1] : m.left || [-0.62, 0.72, 1.35];
    if (this.reaching != null) {
      this.reaching += dt;
      if (this.reaching > 0.5) this.reaching = null; else right = [0.35, 1.25, 2.3];
    }
    if (this.cup) [right, left] = [1, -1].map(s => [this.cup.x + s * 1.12, this.cup.y + 0.6, this.cup.z]); // hai tay ôm cốc xúc xắc
    p.right.lerp(V(...right), go);
    p.left.lerp(V(...left), go);
    this.applyPose();
  }

  applyPose() {
    const p = this.pose, b = 1 + (this.breath || 0);
    this.body.position.y = p.hop;
    this.body.rotation.x = p.lean;
    this.body.scale.set(1 / Math.sqrt(b), b, 1);
    this.head.rotation.set(p.nod, p.yaw, p.roll, 'YXZ');
    const dir = new THREE.Vector3(), hint = new THREE.Vector3();
    for (const { s, up, low, hand } of this.arms) {
      const S = V(s * SHOULDER.x, SHOULDER.y, SHOULDER.z), T = (s > 0 ? p.right : p.left).clone(), L = ARM;
      dir.subVectors(T, S);
      const d = THREE.MathUtils.clamp(dir.length(), 0.4, 2 * L - 0.02);
      dir.normalize();
      T.copy(S).addScaledVector(dir, d);
      hint.set(s * 0.75, T.y > 2 ? -0.25 : -1, -0.35).addScaledVector(dir, -hint.dot(dir)).normalize();
      const E = S.clone().addScaledVector(dir, d / 2).addScaledVector(hint, Math.sqrt(Math.max(0, L * L - (d * d) / 4)));
      limb(up, S, E);
      limb(low, E, T);
      hand.position.copy(T);
      hand.quaternion.setFromUnitVectors(UP, T.clone().sub(E).normalize());
    }
  }
}
const skinOf = a => a.skin;
function limb(m, a, b) { m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); }
function release(g) {
  g?.traverse(o => {
    if (o.isSprite) return o.material.dispose(); // ảnh ký hiệu dùng chung
    o.geometry?.dispose();
    if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
  });
}

// ───────── Chụp chân dung ─────────
/** Phòng chụp nhỏ: dùng cho nút cảm xúc, vòng cảm xúc và phần sửa nhân vật. */
export class Studio {
  constructor(renderer) {
    this.renderer = renderer;
    this.queue = [];
    this.live = new Set(); // { canvas, avatar, opts } vẽ liên tục khi đang hiện
    this.cache = new Map();
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9c4cc', 2.1));
    const key = new THREE.DirectionalLight('#fff6ea', 2.0);
    key.position.set(-3, 5, 7);
    this.scene.add(key);
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
  }
  /** Vẽ một lần (có nhớ lại) chân dung của một ngoại hình với một cảm xúc. */
  still(canvas, look, { emo, ...opts } = {}) {
    const key = JSON.stringify([look, emo, opts, canvas.width, canvas.height]);
    canvas.want = key;
    this.queue.push({ canvas, look, emo, opts, key });
  }
  /** Mỗi khung hình vẽ tối đa một tấm mới; trả về true nếu có vẽ. */
  work(now) {
    let drew = false;
    for (const x of this.live) {
      if (!x.canvas.isConnected || !x.canvas.offsetParent || now - (x.at || 0) < 40) continue;
      x.at = now;
      this.shoot(x.avatar, x.canvas, x.opts);
      drew = true;
    }
    while (this.queue.length) {
      const q = this.queue.shift();
      if (q.canvas.want !== q.key) continue;
      let c = this.cache.get(q.key);
      const hit = !!c;
      if (!c) {
        const a = new Avatar(q.look);
        if (q.emo) a.play(q.emo, { dur: 9000 });
        for (let i = 0; i < 40; i++) a.update(0.016);
        a.mark.visible = false;
        c = Object.assign(document.createElement('canvas'), { width: q.canvas.width, height: q.canvas.height });
        this.shoot(a, c, q.opts);
        a.dispose();
        if (this.cache.size > 160) this.cache.delete(this.cache.keys().next().value);
        this.cache.set(q.key, c);
        drew = true;
      }
      q.canvas.getContext('2d').drawImage(c, 0, 0);
      if (!hit) break;
    }
    return drew;
  }
  /** Phải gọi ngay trước khi vẽ cảnh chính, trong cùng một khung hình. bg = null: nền trong suốt. */
  shoot(avatar, canvas, { view = 'face', bg = '#cfe3ea', yaw = 0.16, zoom = 1 } = {}) {
    const rd = this.renderer, el = rd.domElement, pr = rd.getPixelRatio(), fit = Math.min(1, el.width / canvas.width, el.height / canvas.height), w = Math.floor(canvas.width * fit), h = Math.floor(canvas.height * fit);
    const full = view === 'full', y = full ? 2.75 : 3.72, dist = (full ? 16.5 : 10.4) / zoom / Math.min(1, w / h), c = this.camera;
    c.aspect = w / h;
    c.position.set(Math.sin(yaw) * dist, y + (full ? 1.5 : 0.5), Math.cos(yaw) * dist);
    c.lookAt(0, y, 0);
    c.updateProjectionMatrix();
    this.scene.background = bg ? new THREE.Color(bg) : null;
    this.scene.add(avatar.root);
    rd.setScissorTest(true);
    rd.setScissor(0, 0, w / pr, h / pr);
    rd.setViewport(0, 0, w / pr, h / pr);
    rd.render(this.scene, c);
    this.scene.remove(avatar.root);
    rd.setScissorTest(false);
    rd.setViewport(0, 0, el.width / pr, el.height / pr);
    const g = canvas.getContext('2d');
    if (!bg) g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(el, 0, el.height - h, w, h, 0, 0, canvas.width, canvas.height);
  }
}
