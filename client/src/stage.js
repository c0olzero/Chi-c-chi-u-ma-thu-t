// Sân khấu 3D: bàn, lá bài, camera nhìn từ trên xuống và thao tác chạm/kéo bài trên tay.
// Các trò chơi chỉ cần mô tả "lá nào nằm ở đâu" (setItems), sân khấu tự lo chuyển động.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { W as TW, H as TH, R as TR, paintBack, paintFace } from './art/cards.js';
import { getTable } from './art/tables.js';
import { Studio } from './avatar/model.js';
import { Chips } from './chips.js';
import { RaceBoard } from './board.js';

export const CW = 1, CH = TH / TW; // kích thước lá bài trong không gian 3D
export const RX = 9.4, RZ = 6.1; // nửa chiều rộng / sâu của mặt bàn
const THICK = 0.011;
const MAT_GROW = 1.46; // ngồi vào bàn thì trải chiếu rộng ra cho mọi người cùng ngồi trên chiếu
const LIGHT = { env: 0.14, envPov: 0.34 }; // ánh sáng hắt từ căn phòng
// Phòng sáng hơn thì giấy và cói phải sẫm bớt để không cháy trắng: [nhìn từ trên, ngồi vào bàn]
const PAPER = [0.93, 0.67], PAPER_DIM = [0.6, 0.44], STRAW = [0.94, 0.74];
const mix = ([a, b], k) => a + (b - a) * k;
const TOP = { handD: 9, fov: 36 }; // khoảng cách từ camera tới mặt phẳng bài trên tay, góc mở ống kính
// Góc nhìn người chơi: mắt ở sau chỗ ngồi, nhìn xuống giữa bàn; màn hình dọc thì mở rộng ống kính
const POV = { handD: 4, fov: 42, fovTall: 62, eye: [0, 18.2, 14.2], at: [0, 0, -1.2], turn: 0.95 };
const ease = t => 1 - (1 - t) ** 3.2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function cardGeometry() {
  const r = (TR / TW) * CW, w = CW / 2, h = CH / 2, pts = [];
  for (const [cx, cy, a0] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]]) {
    for (let i = 0; i <= 6; i++) { const a = ((a0 + i / 6) * Math.PI) / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  }
  const n = pts.length, pos = [], uv = [], nor = [], idx = [], g = new THREE.BufferGeometry();
  const t = THICK / 2;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    pos.push(0, 0, side * t); uv.push(0.5, 0.5); nor.push(0, 0, side);
    for (const [x, y] of pts) { pos.push(x, y, side * t); uv.push(0.5 + (side * x) / CW, 0.5 + y / CH); nor.push(0, 0, side); }
    for (let i = 0; i < n; i++) { const a = base + 1 + i, b = base + 1 + ((i + 1) % n); idx.push(base, ...(side > 0 ? [a, b] : [b, a])); }
  }
  const base = pos.length / 3;
  for (const [x, y] of pts) { const l = Math.hypot(x, y); for (const z of [t, -t]) { pos.push(x, y, z); uv.push(0, 0); nor.push(x / l, y / l, 0); } }
  for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.addGroup(0, n * 3, 0); g.addGroup(n * 3, n * 3, 1); g.addGroup(n * 6, n * 6, 2);
  return g;
}

function rrect(w, h, r, Type = THREE.Shape) {
  const s = new Type();
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2);
  s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** Khung màu quanh lá bài (cây ăn, phỏm đang gợi ý). */
function frameGeometry() {
  const o = 0.035, i = 0.03, r = (TR / TW) * CW, s = rrect(CW / 2 + o, CH / 2 + o, r + o);
  s.holes.push(rrect(CW / 2 - i, CH / 2 - i, r - i / 2, THREE.Path));
  return new THREE.ExtrudeGeometry(s, { depth: THICK + 0.004, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2 - 0.002);
}
const MARKS = { an: '#ffc21a', sanh: '#1fb6d1', bo: '#4cc25a' };

export class Stage {
  constructor(el) {
    this.el = el;
    const rd = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }));
    rd.shadowMap.enabled = true;
    rd.shadowMap.type = THREE.PCFShadowMap;
    el.append(rd.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1c100c');
    this.camera = new THREE.PerspectiveCamera(TOP.fov, 1, 1, 120);
    const room = new RoomEnvironment(), pm = new THREE.PMREMGenerator(rd);
    this.scene.environment = pm.fromScene(room, 0.04).texture;
    room.dispose();
    pm.dispose();
    this.scene.add(new THREE.HemisphereLight('#fffaf2', '#b89f84', 1.35));
    const sun = new THREE.DirectionalLight('#fff3df', 1.75);
    sun.position.set(-8, 19, 5); // chiếu từ phía người chơi để ánh phản chiếu không hắt vào camera
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 2, far: 44 });
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    this.scene.add(sun);
    this.lamp = new THREE.PointLight('#ffd9a0', 60, 40, 1.6); // ánh đèn phản chiếu trên gỗ và sơn mài
    this.lamp.position.set(5, 9, -6);
    this.scene.add(this.lamp);

    this.geo = cardGeometry();
    this.frameGeo = frameGeometry();
    this.frameMats = Object.fromEntries(Object.entries(MARKS).map(([k, color]) => [k, new THREE.MeshBasicMaterial({ color })]));
    this.ray = new THREE.Raycaster();
    this.sideMat = new THREE.MeshStandardMaterial({ color: '#e8dfcd', roughness: 0.9 });
    this.backMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    this.faceTex = new Map();
    this.faceId = null;
    this.cards = []; // { mesh, card, zone, face, item, tween }
    this.items = [];
    this.homes = []; // vị trí gốc của bài trên tay, theo hệ tọa độ màn hình
    this.handlers = {};
    this.shift = { x: 0, to: 0 };
    this.look = { x: 0, to: 0 }; // góc ngoảnh sang trái/phải trong góc nhìn người chơi
    Object.assign(this, TOP);
    this.actors = null; // Crowd: nhân vật quanh bàn
    this.studio = new Studio(rd);
    this.pose = { elev: 64, span: 13.6, tz: 0.9 };
    this.poseTo = { ...this.pose };
    this.dirty = true;
    this.pointer();
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    const loop = now => { requestAnimationFrame(loop); this.frame(now); };
    requestAnimationFrame(loop);
  }

  // ───────── Trang trí ─────────
  texture(canvas, repeat) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    return t;
  }

  setTable(id) {
    if (this.tableId === id) return;
    this.tableId = id;
    const def = getTable(id);
    if (this.table) {
      this.scene.remove(this.table);
      this.table.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    }
    const g = (this.table = new THREE.Group()), bed = (this.bed = new THREE.Group());
    g.add(bed);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: this.texture(def.floor(), def.floorRepeat * 2.4), roughness: def.floorRough, color: def.flat ? '#c4bab0' : '#b3a89c' }));
    floor.rotation.x = -Math.PI / 2;
    this.flat = !!def.flat;
    this.floorY = floor.position.y = def.flat ? -0.09 : -5;
    floor.receiveShadow = true;
    g.add(floor);
    const pad = def.flat ? 0.5 : 0, w = RX + pad, h = RZ + pad, r = def.flat ? 0.12 : 2.6;
    const top = new THREE.ShapeGeometry(rrect(w, h, r), 24), uv = top.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * w) + 0.5, uv.getY(i) / (2 * h) + 0.5);
    const face = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: this.texture(def.paint()), roughness: def.rough }));
    face.rotation.x = -Math.PI / 2;
    face.receiveShadow = true;
    bed.add(face);
    const side = new THREE.Shape(rrect(w + (def.flat ? 0.02 : 0.62), h + (def.flat ? 0.02 : 0.62), def.flat ? 0.14 : 3.1).getPoints(20));
    if (!def.flat) side.holes.push(rrect(w, h, r, THREE.Path));
    const rim = new THREE.Mesh(
      new THREE.ExtrudeGeometry(side, def.flat ? { depth: 0.07, bevelEnabled: false, curveSegments: 20 } : { depth: 0.7, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 5, curveSegments: 24 }),
      new THREE.MeshStandardMaterial({ color: def.flat ? '#a98c55' : def.rim, roughness: def.flat ? 1 : 0.32 }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = def.flat ? -0.075 : -0.62;
    rim.castShadow = rim.receiveShadow = true;
    bed.add(rim);
    this.lamp.intensity = def.rough < 0.5 ? 26 : 10;
    this.scene.add(g);
    this.updateCamera();
  }

  async setBack(id) {
    if (this.backId === id) return;
    this.backId = id;
    const c = await paintBack(id);
    if (this.backId !== id) return;
    this.backMat.map?.dispose();
    this.backMat.map = this.texture(c);
    this.backMat.needsUpdate = true;
    this.dirty = true;
  }

  async setFace(id) {
    if (this.faceId === id) return;
    this.faceId = id;
    for (const t of this.faceTex.values()) t.then(x => x.dispose());
    this.faceTex.clear();
    for (const c of this.cards) if (c.card != null) this.applyFace(c, true);
    // Vẽ sẵn cả bộ khi rảnh để chia bài không bị khựng
    for (let i = 0; i < 52; i++) { await new Promise(r => setTimeout(r, 12)); if (this.faceId !== id) return; this.face(i); }
  }

  face(card) {
    if (!this.faceTex.has(card)) {
      this.faceTex.set(card, document.fonts.load('700 40px "Be Vietnam Pro"', '0123456789AJQKBỒIĐẦMGIÀ').then(() => paintFace(this.faceId, card)).then(c => this.texture(c)));
    }
    return this.faceTex.get(card);
  }

  applyFace(c, force) {
    if (c.shown === c.card && !force) return;
    c.shown = c.card;
    const m = c.mesh.material[0], want = c.card, id = this.faceId;
    if (want == null) return;
    this.face(want).then(t => {
      if (c.card !== want || this.faceId !== id) return;
      m.map = t;
      m.needsUpdate = true;
      this.dirty = true;
    });
  }

  // ───────── Camera ─────────
  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    Object.assign(this, { w, h });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.updateCamera();
    this.layout(true);
    this.handlers.onResize?.();
  }

  setPose(pose, shift = 0, instant = false) {
    this.poseTo = { ...pose };
    this.shift.to = shift;
    if (instant || calm.matches) { this.pose = { ...pose }; this.shift.x = shift; }
    this.updateCamera();
    this.layout(true);
  }

  updateCamera() {
    const { w, h, pose: p, shift } = this, c = this.camera, free = Math.max(200, w - Math.abs(shift.x));
    c.aspect = w / h;
    const tan = Math.tan((TOP.fov * Math.PI) / 360), needW = (RX + 1.9) * 2;
    const dist = Math.max(p.span / 2 / tan, needW / 2 / (tan * (free / h)) * (p.fit ?? 1));
    const e = (p.elev * Math.PI) / 180, sway = p.sway ? Math.sin(performance.now() / 5200) * p.sway : 0;
    c.position.set(Math.sin(sway) * dist * Math.cos(e), dist * Math.sin(e), p.tz + Math.cos(sway) * dist * Math.cos(e));
    c.lookAt(0, 0, p.tz);
    const m = p.pov || 0, k = m * m * (3 - 2 * m), wide = THREE.MathUtils.clamp((c.aspect - 0.6) / 0.7, 0, 1);
    if (k) {
      const p0 = c.position.clone(), q0 = c.quaternion.clone(), [ex, ey, ez] = POV.eye, [, ay, az] = POV.at, d = ez - az;
      c.position.set(ex, ey, ez);
      c.lookAt(ex + Math.sin(this.look.x) * d, ay, ez - Math.cos(this.look.x) * d);
      c.position.lerp(p0, 1 - k);
      c.quaternion.slerp(q0, 1 - k);
    }
    this.bed?.scale.set(this.flat ? 1 + (MAT_GROW - 1) * k : 1, 1, this.flat ? 1 + (MAT_GROW - 1) * k : 1);
    this.tone(k);
    this.scene.environmentIntensity = LIGHT.env + (LIGHT.envPov - LIGHT.env) * k;
    this.handD = TOP.handD + (POV.handD - TOP.handD) * k;
    // Bảng bên cạnh che bớt thì mở rộng ống kính để vẫn thấy đủ người
    const lens = (Math.atan(Math.tan(((POV.fovTall + (POV.fov - POV.fovTall) * wide) * Math.PI) / 360) * Math.min(1.5, w / free)) * 360) / Math.PI;
    c.fov = this.fov = TOP.fov + (lens - TOP.fov) * k;
    if (shift.x) c.setViewOffset(w, h, -shift.x / 2, 0, w, h); else c.clearViewOffset();
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.dirty = true;
  }

  /** Chỉnh độ sáng của bài và chiếu theo ánh sáng của góc nhìn (k: 0 từ trên, 1 ngồi vào bàn). */
  tone(k = this.toned ?? 0) {
    this.toned = k;
    this.board?.tone(k);
    for (const c of this.cards) c.mesh.material[0].color.setScalar(mix(c.item?.dim ? PAPER_DIM : PAPER, k));
    this.backMat.color.setScalar(mix(PAPER, k));
    if (this.flat) this.bed?.children[0]?.material.color.setScalar(mix(STRAW, k));
  }

  /** Vị trí trên màn hình (px) của một điểm trên bàn. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z), side = v.clone().applyMatrix4(this.camera.matrixWorldInverse);
    if (side.z > -0.5) return { x: side.x < 0 ? -1e4 : 1e4, y: this.h * 0.4 }; // sau lưng: chỉ biết bên nào
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  }

  /** Tấm bảng NHÀ CÁI dựng trên bàn: đế gỗ, thân sơn son, viền và chữ vàng nổi. at: { x, z, s } hoặc không có thì cất đi. */
  setPlaque(at) {
    if (!at && !this.plaque) return;
    this.plaque ??= this.buildPlaque();
    this.plaque.visible = !!at;
    if (at) {
      this.plaque.position.set(at.x, 0, at.z);
      this.plaque.rotation.y = -at.x * 0.02; // hơi quay về giữa bàn để thấy cạnh bên
      this.plaque.scale.setScalar(at.s);
    }
    this.dirty = true;
  }

  /** Phỉnh đặt cược trên chiếu, xem Chips.sync. */
  setChips(list = []) {
    if (!list.length && !this.chips) return;
    (this.chips ??= new Chips(this)).sync(list);
  }

  buildPlaque() {
    const W = 1.5, H = 0.5, group = new THREE.Group(), board = new THREE.Group();
    const solid = (shape, depth, bevel, color, opts) => {
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }), new THREE.MeshStandardMaterial({ color, ...opts }));
      m.castShadow = m.receiveShadow = true;
      return m;
    };
    const gold = { roughness: 0.34, metalness: 0.45 }, ring = new THREE.Shape(rrect(W - 0.04, H - 0.04, 0.12).getPoints(10));
    ring.holes.push(rrect(W - 0.12, H - 0.12, 0.07, THREE.Path));
    const body = solid(rrect(W, H, 0.14), 0.26, 0.05, '#7d0d0a', { roughness: 0.85 }), frame = solid(ring, 0.05, 0.02, '#e0a531', gold);
    frame.position.z = 0.31;
    board.add(body, frame);
    const c = document.createElement('canvas'), g = c.getContext('2d'), tex = this.texture(c);
    c.width = 1024; c.height = 320;
    document.fonts.load('800 100px "Be Vietnam Pro"', 'NHÀ CÁI').then(() => {
      g.fillStyle = '#fff'; g.font = '800 182px "Be Vietnam Pro"'; g.textAlign = 'center';
      g.fillText('NHÀ CÁI', 512, 232);
      tex.needsUpdate = this.dirty = true;
    });
    // Chữ nổi: xếp chồng nhiều lớp mỏng, lớp dưới sẫm làm cạnh, lớp trên cùng sáng làm mặt
    const sheet = new THREE.PlaneGeometry(2.72, 0.85), LAYERS = 12;
    const side = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, color: '#8a5511', roughness: 0.5 }), top = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, color: '#ffd364', roughness: 0.4 });
    for (let i = 0; i < LAYERS; i++) {
      const m = new THREE.Mesh(sheet, i === LAYERS - 1 ? top : side);
      m.position.z = 0.315 + i * 0.011;
      m.castShadow = i === LAYERS - 1;
      board.add(m);
    }
    board.rotation.x = -0.5;
    board.position.set(0, 0.72, 0);
    const base = solid(rrect(W + 0.12, 0.34, 0.1), 0.12, 0.04, '#5b2c14', { roughness: 0.5 });
    base.rotation.x = -Math.PI / 2;
    base.position.set(0, 0.04, 0.3);
    group.add(board, base);
    this.scene.add(group);
    return group;
  }

  /** Bàn cá ngựa; opts: xem RaceBoard.sync, không có thì cất đi. */
  setBoard(opts) {
    if (!opts) { this.board?.dispose(); this.board = null; this.dirty = true; return; }
    if (this.board && this.board.skin.id !== opts.skin) { this.board.dispose(); this.board = null; }
    this.board ??= new RaceBoard(this, opts.skin);
    this.board.sync(opts);
    this.board.tone(this.toned ?? 0);
  }

  // ───────── Bài ─────────
  /**
   * items: [{ card, face, zone, from, delay, dim, x, z, y, yaw, s, grab, tap }  hoặc  { card, face, hand: {row, i, n, rows}, sel, mark }]
   * mark: khung màu quanh lá (xem MARKS); grab: lá trên bàn kéo được về tay; tap: tên vùng bấm được.
   * Lá có `card` giữ nguyên thực thể giữa các lần gọi; lá úp của người khác ghép theo `zone`.
   */
  setItems(items, instant = false) {
    const pool = new Set(this.cards), pairs = [], later = [];
    const grab = pred => { for (const c of pool) if (pred(c)) { pool.delete(c); return c; } return null; };
    for (const it of items) {
      const c = it.card != null ? grab(x => x.card === it.card) : null;
      if (c) pairs.push([c, it]); else later.push(it);
    }
    const rest = [];
    for (const it of later) {
      const c = it.card == null ? grab(x => x.card == null && x.zone === it.zone) : null;
      if (c) pairs.push([c, it]); else rest.push(it);
    }
    for (const it of rest) {
      const c = (it.from && grab(x => x.zone === it.from && x.card == null)) || (it.card == null && grab(x => x.card != null)) || this.spawn(it);
      pairs.push([c, it]);
    }
    for (const c of pool) this.retire(c, instant);
    for (const [c, it] of pairs) {
      c.card = it.card ?? null;
      c.zone = it.zone;
      c.item = it;
      this.applyFace(c);
      c.mesh.castShadow = !it.hand;
      if (it.mark && !c.frame) c.mesh.add((c.frame = new THREE.Mesh(this.frameGeo)));
      if (c.frame) { c.frame.visible = !!it.mark; if (it.mark) c.frame.material = this.frameMats[it.mark]; }
    }
    this.items = pairs;
    this.tone();
    this.layout(instant);
  }

  spawn(it) {
    const mesh = new THREE.Mesh(this.geo, [new THREE.MeshStandardMaterial({ roughness: 0.9 }), this.backMat, this.sideMat]);
    mesh.castShadow = mesh.receiveShadow = true;
    const o = it.origin || this.origin || { x: 0, z: 0 };
    mesh.position.set(o.x, 0.3, o.z);
    mesh.quaternion.copy(flatQuat(0, false));
    mesh.scale.setScalar(1.2);
    this.scene.add(mesh);
    const c = { mesh, card: null, fresh: true };
    this.cards.push(c);
    return c;
  }

  retire(c, instant) {
    this.cards = this.cards.filter(x => x !== c);
    const done = () => { this.scene.remove(c.mesh); c.mesh.material[0].dispose(); };
    if (instant || calm.matches) return done();
    const p = c.mesh.position, e = this.exit || { x: -RX - 3, z: -RZ - 3 };
    c.item = null;
    this.gone = this.gone || [];
    this.gone.push(c);
    c.tween = { t0: performance.now(), dur: 460, p0: p.clone(), q0: c.mesh.quaternion.clone(), s0: c.mesh.scale.x, p1: new THREE.Vector3(e.x, 0.2, e.z), q1: flatQuat(0.6, false), s1: 0.9, arc: 0.8, done };
    this.dirty = true;
  }

  /** Tính lại vị trí đích của mọi lá. instant = 'hand': chỉ bài trên tay bám theo camera, lá đang bay vẫn bay tiếp. */
  layout(instant = false) {
    if (!this.items) return;
    this.homes = [];
    const hand = this.handMetrics(), now = performance.now();
    for (const [c, it] of this.items) {
      const to = it.hand ? this.handTarget(it, hand) : { p: new THREE.Vector3(it.x, (it.y || 0) + 0.02, it.z), q: it.q || flatQuat(it.yaw || 0, it.face), s: it.s || 1.25 };
      if (this.dragging?.group.some(x => x.c === c)) continue;
      if (instant === 'hand' && !it.hand) continue;
      const m = c.mesh, jump = instant && !c.fresh;
      c.fresh = false;
      if (jump || calm.matches) { m.position.copy(to.p); m.quaternion.copy(to.q); m.scale.setScalar(to.s); c.tween = null; continue; }
      const t = c.tween;
      const goal = t ? t.p1 : m.position, gq = t ? t.q1 : m.quaternion;
      if (goal.distanceTo(to.p) < 1e-3 && gq.angleTo(to.q) < 1e-3 && Math.abs((t ? t.s1 : m.scale.x) - to.s) < 1e-3) continue;
      const dist = m.position.distanceTo(to.p), flip = m.quaternion.angleTo(to.q) > 2;
      c.tween = {
        t0: now + (it.delay || 0), dur: it.hand && dist < 1.2 && !flip ? 170 : Math.min(620, 300 + dist * 24), p0: m.position.clone(), q0: m.quaternion.clone(), s0: m.scale.x,
        p1: to.p, q1: to.q, s1: to.s, arc: it.hand ? 0 : Math.min(2.2, dist * 0.12 + (flip ? 0.9 : 0)),
      };
    }
    this.dirty = true;
  }

  handMetrics() {
    const tan = Math.tan((this.fov * Math.PI) / 360), H = 2 * this.handD * tan, W = (H * this.w) / this.h, wide = this.w / this.h > 1.15;
    const free = (W * (this.w - Math.abs(this.shift.x))) / this.w;
    return { H, W, wide, avail: free * (wide ? (this.poseTo.pov ? 0.6 : 0.66) : 0.95) };
  }

  handTarget(it, m) {
    const { row, i, n, rows = 1 } = it.hand, multi = rows > 1;
    const ch = m.H * (multi ? (m.wide ? (this.poseTo.pov ? 0.15 : 0.185) : 0.14) : m.wide ? 0.235 : 0.19), cw = ch / CH;
    const avail = multi && !m.wide ? m.avail * 0.78 : m.avail, left = multi && !m.wide ? m.W * 0.1 : 0; // màn dọc: chừa chỗ ghi tên chi
    const maxGap = multi ? 1.06 : n <= 5 ? 0.9 : 0.6;
    const gap = Math.min(cw * maxGap, (avail - cw) / Math.max(1, (multi ? 5 : n) - 1));
    const bottom = -m.H / 2 + (m.wide ? 0.035 : 0.1) * m.H + ch / 2;
    const mid = (n - 1) / 2, u = (i - mid) * gap - left;
    const fan = multi ? 0 : Math.min(0.016, 0.16 / n);
    const base = bottom + row * ch * 1.06 - (multi ? 0 : (i - mid) ** 2 * gap * fan * 0.5), v = base + (it.sel ? ch * (multi ? 0.09 : 0.17) : 0);
    this.homes.push({ card: it.card, u, v, base, gap, w: cw, h: ch, row, i });
    const p = new THREE.Vector3(u, v, -this.handD + (i * 0.016 - row * 0.1) * (this.handD / TOP.handD)).applyMatrix4(this.camera.matrixWorld);
    const q = this.camera.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, -(i - mid) * fan));
    if (!it.face) q.multiply(FLIP);
    return { p, q, s: ch / CH };
  }

  // ───────── Chạm và kéo bài trên tay ─────────
  toHandPlane(e) {
    const r = this.el.getBoundingClientRect(), tan = Math.tan((this.fov * Math.PI) / 360), H = 2 * this.handD * tan;
    // setViewOffset dịch khung nhìn nên phải cộng bù lại
    const px = e.clientX - r.left - this.shift.x / 2, py = e.clientY - r.top;
    return { u: ((px - this.w / 2) / this.h) * H, v: (0.5 - py / this.h) * H };
  }
  hit(e) {
    const { u, v } = this.toHandPlane(e);
    for (let k = this.homes.length - 1; k >= 0; k--) {
      const h = this.homes[k];
      if (Math.abs(u - h.u) <= h.w / 2 && v <= h.v + h.h / 2 && v >= h.v - h.h / 2 - h.h * 0.17) return h;
    }
    return null;
  }

  /** Ngắm tia theo con trỏ. */
  aim(e) {
    const r = this.el.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / this.w) * 2 - 1, 1 - ((e.clientY - r.top) / this.h) * 2), this.camera);
    return this.ray;
  }
  /** Lá trên bàn có thể kéo về tay hoặc bấm vào. */
  hitTable(e) {
    const cs = this.items.filter(([c, it]) => (it.grab && !c.tween) || it.tap);
    if (!cs.length && !this.board) return null;
    this.aim(e);
    const spot = this.board?.hit(this.ray);
    if (spot) return [null, { tap: spot, pull: spot === 'xucxac' }];
    const hit = this.ray.intersectObjects(cs.map(([c]) => c.mesh), false)[0];
    return hit ? cs.find(([c]) => c.mesh === hit.object) : null;
  }
  /** Con trỏ đang ở phía trên bài trên tay, tức là trên mặt bàn. */
  overTable(e) {
    const { v } = this.toHandPlane(e);
    return this.homes.length > 0 && v > Math.max(...this.homes.map(h => h.base + h.h * 0.78));
  }

  /*
   * handlers: onTap(lá), onEmpty(), onHover(lá | null)
   *   group(lá) → các lá đi cùng khi kéo;  onDrag({ card, take, over } | null) khi đang kéo
   *   onDrop(các lá, lá đích, sau?, gần?) thả lại trên tay;  onPlay(lá, các lá) thả ra bàn, trả về true nếu đã xử lý
   *   onTable(tên) bấm vào vùng có `tap` trên bàn
   *   onTake(lá) kéo một lá trên bàn về tay
   */
  pointer() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    const hover = card => { if (card !== this.hovered) { this.hovered = card; this.handlers.onHover?.(card); } };
    el.addEventListener('pointerdown', e => {
      if (e.button || this.down) return;
      const h = this.hit(e), table = h ? null : this.hitTable(e);
      if (!h && !table) {
        if (!this.poseTo.pov) return this.handlers.onEmpty?.();
        el.setPointerCapture(e.pointerId);
        this.down = { id: e.pointerId, turn: true, x: e.clientX, moved: false };
        return;
      }
      el.setPointerCapture(e.pointerId);
      this.down = { id: e.pointerId, h, table, x: e.clientX, y: e.clientY, at: this.toHandPlane(e) };
    });
    el.addEventListener('pointerleave', () => { if (!this.down) hover(null); });
    el.addEventListener('pointermove', e => {
      const d = this.down;
      if (!d) {
        const h = this.hit(e);
        const on = h ? null : this.hitTable(e);
        el.style.cursor = on?.[1].pull ? 'grab' : h || on?.[1].tap ? 'pointer' : on ? 'grab' : '';
        if (e.pointerType === 'mouse') hover(h ? h.card : null);
        return;
      }
      if (e.pointerId !== d.id) return;
      if (d.turn) {
        // Kéo màn hình để ngoảnh sang hai bên; càng xa càng nặng tay
        const dx = e.clientX - d.x, across = 2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * this.camera.aspect);
        if (Math.abs(dx) > 6) d.moved = true;
        if (d.moved) { this.look.to = -POV.turn * Math.tanh(((dx / this.w) * across * 1.5) / POV.turn); el.style.cursor = 'grabbing'; }
        return;
      }
      if (d.table?.[1].pull) { // cốc xúc xắc: đi theo con trỏ
        if (d.pulled || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) { d.pulled = true; el.style.cursor = 'grabbing'; this.board?.drag(this.aim(e)); }
        return;
      }
      if (d.table && !d.table[1].grab && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) {
        // Kéo từ chỗ chỉ bấm được (nọc, bài bỏ) thì không tính là bấm; đang ngồi vào bàn thì thành ngoảnh nhìn
        if (this.poseTo.pov) d.turn = true;
        d.moved = true;
        return;
      }
      if (!this.dragging && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 && this.handlers.onDrop) {
        const cards = d.h ? this.handlers.group?.(d.h.card) || [d.h.card] : [];
        const group = d.table ? (d.table[1].grab ? [{ c: d.table[0] }] : []) : this.items.filter(([, it]) => it.hand && cards.includes(it.card)).map(([c, it]) => ({ c, home: this.homes.find(h => h.card === it.card) }));
        if (group.length) {
          this.dragging = { cards, group };
          for (const g of group) g.c.tween = null;
          hover(null);
          el.style.cursor = 'grabbing';
        }
      }
      if (!this.dragging) return;
      const { u, v } = this.toHandPlane(e);
      this.dragging.group.forEach(({ c, home }, k) => {
        const m = c.mesh, size = this.homes[0];
        // Lá trên tay đi theo tay từ chỗ cũ; lá trên bàn được nhấc lên ngay dưới con trỏ
        m.position.set(home ? home.u + u - d.at.u : u, home ? home.v + v - d.at.v : v, -this.handD + (0.45 + k * 0.016) * (this.handD / TOP.handD)).applyMatrix4(this.camera.matrixWorld);
        if (!home) { m.quaternion.copy(this.camera.quaternion); if (size) m.scale.setScalar(size.h / CH); }
      });
      this.handlers.onDrag?.({ card: d.h ? d.h.card : d.table[1].card, take: !d.h, over: this.overTable(e) });
      this.dirty = true;
    });
    const up = e => {
      const d = this.down, g = this.dragging;
      if (!d || e.pointerId !== d.id) return;
      this.down = this.dragging = null;
      el.style.cursor = '';
      if (d.turn) { this.look.to = 0; if (!d.moved && e.type === 'pointerup') this.handlers.onEmpty?.(); return; }
      const done = e.type === 'pointerup', on = this.handlers;
      if (d.pulled) { if (this.board?.drop() && done) on.onTable?.(d.table[1].tap); this.dirty = true; return; }
      if (g) {
        on.onDrag?.(null);
        const { u, v } = this.toHandPlane(e), over = this.overTable(e);
        if (done && d.table) { if (!over) on.onTake?.(d.table[1].card); } else if (done && !(over && on.onPlay?.(d.h.card, g.cards))) {
          const far = h => Math.hypot(h.u - u, (h.v - v) * 1.4), target = this.homes.filter(h => !g.cards.includes(h.card)).sort((a, b) => far(a) - far(b))[0];
          if (target) on.onDrop?.(g.cards, target.card, u > target.u ? 1 : 0, Math.hypot(target.u - u, target.v - v) < target.h * 1.1);
        }
        this.layout();
      } else if (done) { if (d.h) on.onTap?.(d.h.card); else if (d.moved) return; else if (d.table[1].tap) on.onTable?.(d.table[1].tap); else on.onEmpty?.(); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  // ───────── Vòng lặp ─────────
  frame(now) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    const p = this.pose, q = this.poseTo;
    let cam = !!p.sway && !calm.matches;
    for (const k of ['elev', 'span', 'tz', 'fit', 'sway', 'pov']) {
      const to = q[k] ?? (k === 'fit' ? 1 : 0), from = p[k] ?? (k === 'fit' ? 1 : 0);
      if (from !== to) { p[k] = Math.abs(to - from) < 0.002 ? to : from + (to - from) * 0.09; cam = true; }
    }
    if (this.shift.x !== this.shift.to) {
      const d = this.shift.to - this.shift.x;
      this.shift.x = Math.abs(d) < 0.6 ? this.shift.to : this.shift.x + d * 0.14;
      cam = true;
    }
    if (this.look.x !== this.look.to) {
      const d = this.look.to - this.look.x;
      this.look.x = Math.abs(d) < 0.001 || calm.matches ? this.look.to : this.look.x + d * (1 - Math.exp(-dt * (this.down?.turn ? 22 : 9)));
      cam = true;
    }
    if (cam) {
      this.updateCamera();
      if (this.homes.length) this.layout('hand');
      this.handlers.onResize?.();
    }
    if (this.actors?.update(dt)) this.dirty = true;
    if (this.board?.update(now)) this.dirty = true;
    if (this.chips?.update(now)) this.dirty = true;
    const step = c => {
      const t = c.tween;
      if (!t) return false;
      const k = Math.min(1, Math.max(0, (now - t.t0) / t.dur)), e = ease(k), m = c.mesh;
      m.position.lerpVectors(t.p0, t.p1, e);
      m.position.y += Math.sin(Math.PI * e) * t.arc;
      m.quaternion.slerpQuaternions(t.q0, t.q1, e);
      m.scale.setScalar(t.s0 + (t.s1 - t.s0) * e);
      if (k >= 1) { c.tween = null; t.done?.(); }
      return true;
    };
    for (const c of this.cards) if (step(c)) this.dirty = true;
    if (this.gone?.length) { for (const c of this.gone) if (step(c)) this.dirty = true; this.gone = this.gone.filter(c => c.tween); }
    if (this.studio.work(now)) this.dirty = true; // chụp chân dung bằng chính khung vẽ này nên phải vẽ lại cảnh
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }
}

const Z = new THREE.Vector3(0, 0, 1);
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
/** Lá nằm trên bàn; yaw = 0 nghĩa là chữ đọc xuôi với người ngồi dưới. */
function flatQuat(yaw, faceUp) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(FLAT);
  return faceUp ? q : q.multiply(FLIP);
}
