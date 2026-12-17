// Bàn cá ngựa 3D: bàn cờ, ngựa, cốc xúc xắc và hoạt cảnh đi từng ô. Hình vẽ và cách xếp ô ở art/boards.js.
// Trạng thái từ bàn chơi là kết quả cuối; các sự kiện cho biết đi đường nào, được xếp hàng để diễn lần lượt.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARMS, GATE, PACE } from '@shared/games/cangua.js';
import { getBoard, turn } from './art/boards.js';
import { sound } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const STEPS = new Set(['move', 'exit', 'climb', 'kick']);

// ───────── Ngựa ─────────
function curve(cmds, Type = THREE.Shape) {
  const s = new Type();
  for (const [k, ...a] of cmds) s[k === 'M' ? 'moveTo' : k === 'L' ? 'lineTo' : 'bezierCurveTo'](...a.map((v, i) => (i % 2 ? (100 - v) / 100 : (v - 48) / 100)));
  return s;
}
// Nhìn nghiêng, mõm quay trái; hình này cũng dùng cho biểu tượng trò chơi
const HEAD = [['M', 22, 100], ['C', 22, 82, 42, 72, 40, 57], ['C', 34, 57, 29, 63, 21, 65], ['L', 13, 68], ['C', 4, 68, 0, 60, 4, 53], ['L', 18, 33], ['C', 21, 22, 28, 13, 37, 9], ['L', 40, -4], ['L', 50, 8], ['C', 72, 13, 84, 38, 82, 100]];
const MANE = [['M', 44, 6], ['C', 70, 0, 96, 34, 91, 100], ['L', 78, 100], ['C', 80, 52, 72, 24, 48, 15]];

function horseParts() {
  const solid = (cmds, depth) => { const g = new THREE.ExtrudeGeometry(curve(cmds), { depth, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0.2, -depth / 2); g.rotateY(Math.PI / 2); return g; };
  const prof = [[0, 0], [0.4, 0], [0.42, 0.06], [0.36, 0.13], [0.31, 0.17], [0.33, 0.21], [0.3, 0.25], [0, 0.25]].map(p => new THREE.Vector2(...p));
  return { head: solid(HEAD, 0.2), mane: solid(MANE, 0.08), base: new THREE.LatheGeometry(prof, 32), eye: new THREE.SphereGeometry(0.045, 12, 10) };
}

// ───────── Xúc xắc ─────────
const FACES = [3, 4, 1, 6, 2, 5]; // +x −x +y −y +z −z, hai mặt đối nhau cộng lại bằng 7
const NORMAL = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
function pipFace(n) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 256;
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = n === 1 || n === 4 ? '#c4261d' : '#1c1a1e'; // mặt 1 và 4 chấm đỏ như xúc xắc ta
  for (const [x, y] of PIPS[n]) { g.beginPath(); g.arc(128 + x * 62, 128 + y * 62, n === 1 ? 40 : 25, 0, 7); g.fill(); }
  return c;
}
const UP = new THREE.Vector3(0, 1, 0);
const faceUp = (n, yaw) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMAL[n]), UP));
const DIE = 1.25, CUP = 2; // cạnh xúc xắc, chiều cao cốc
const POUR = new THREE.Vector3(1.7, 2.6, 1.3); // chỗ nghiêng cốc, trên giữa bàn

function cupGeometry() {
  const prof = [[0, 0], [0.72, 0], [0.76, 0.05], [0.8, 0.3], [0.84, 0.3], [0.86, 0.42], [0.82, 0.46], [0.98, CUP - 0.06], [1, CUP], [0.94, CUP], [0.9, CUP - 0.06], [0.72, 0.14], [0, 0.12]];
  return new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 48);
}

export class RaceBoard {
  constructor(stage, skin) {
    this.stage = stage;
    const art = (this.skin = getBoard(skin));
    const g = (this.group = new THREE.Group()), std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
    const wood = new THREE.Mesh(new RoundedBoxGeometry(15.8, 0.4, 15.8, 4, 0.18), std(art.frame, { roughness: 0.6 }));
    wood.position.y = 0.2;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), std('#fff', { roughness: 0.9 }));
    this.face.rotation.x = -Math.PI / 2;
    this.face.position.y = 0.405;
    wood.castShadow = wood.receiveShadow = this.face.receiveShadow = true;
    g.add(wood, this.face);
    document.fonts.load('800 60px "Be Vietnam Pro"', '123456').then(() => {
      if (this.gone) return;
      this.face.material.map = stage.texture(art.paint());
      this.face.material.needsUpdate = stage.dirty = true;
    });
    this.parts = horseParts();
    this.mats = art.colors.map(c => ({ body: std(c, { roughness: 0.36 }), mane: std(new THREE.Color(c).multiplyScalar(0.42), { roughness: 0.5 }) }));
    this.cream = std('#fff1d2');
    this.ink = std('#17110f', { roughness: 0.2 });
    this.ringGeo = new THREE.RingGeometry(0.44, 0.58, 36).rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#16a34a', transparent: true, opacity: 0.95 });
    this.kickMat = new THREE.MeshBasicMaterial({ color: '#e11d1d', transparent: true, opacity: 0.95 });
    this.rings = new THREE.Group();
    g.add(this.rings);
    // Cốc và xúc xắc không xoay theo bàn: cốc luôn ở bên tay phải người xem
    this.own = new THREE.Group();
    const dieGeo = new RoundedBoxGeometry(DIE, DIE, DIE, 5, 0.2), dieMats = FACES.map(n => std('#fff', { map: stage.texture(pipFace(n)), roughness: 0.4 }));
    this.dice = [6, 3].map(n => { const d = new THREE.Mesh(dieGeo, dieMats); d.castShadow = true; d.quaternion.copy(faceUp(n, 0.3)); this.own.add(d); return d; });
    this.cup = new THREE.Group();
    const cupBody = new THREE.Mesh(cupGeometry(), std(art.cup[0], { roughness: 0.45, side: THREE.DoubleSide }));
    const ring = y => { const m = new THREE.Mesh(new THREE.TorusGeometry(y > 1 ? 0.97 : 0.85, 0.05, 10, 48).rotateX(Math.PI / 2), std(art.cup[1], { roughness: 0.35 })); m.position.y = y; return m; };
    this.cup.add(cupBody, ring(0.38), ring(CUP));
    this.cup.traverse(o => { o.castShadow = o.receiveShadow = o.isMesh; });
    this.own.add(this.cup);
    this.rest = new THREE.Vector3();
    this.horses = []; // [ghế][con] = { mesh, p }
    this.queue = [];
    this.stage.scene.add(g, this.own);
  }

  dispose() {
    this.gone = true;
    for (const root of [this.group, this.own]) {
      root.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } });
      root.removeFromParent();
    }
  }
  tone(k) { this.face.material.color.setScalar(0.95 - 0.2 * k); }
  get busy() { return !!this.now || this.queue.length > 0; }

  makeHorse(arm) {
    const g = new THREE.Group(), { body, mane } = this.mats[arm], P = this.parts;
    const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(P.eye, this.ink); e.position.set(s * 0.165, 0.87, 0.2); return e; });
    const band = new THREE.Mesh(P.base, this.cream);
    g.add(new THREE.Mesh(P.head, body), new THREE.Mesh(P.mane, mane), band, ...eyes);
    g.traverse(o => { o.castShadow = o.isMesh; });
    g.scale.setScalar(this.skin.size);
    this.group.add(g);
    return g;
  }

  /**
   * view: trạng thái ván;  key: đổi là ván mới, bày lại ngay;  seat: người đang xem;  cell, z: cỡ một ô và chỗ đặt bàn;  cup: chỗ để cốc
   * pick: cho đổ xúc xắc hoặc chọn ngựa;  sel: con ngựa đã chọn;  onSay(ghế, chữ), onIdle(): báo lại khi diễn tới nơi
   */
  sync({ view: v, key, seat = 0, cell, z = 0, cup = [9.7, 4.6], pick = false, sel = null, onSay, onIdle }) {
    Object.assign(this, { v, onSay, onIdle, sel });
    this.arms = ARMS[v.n];
    this.pickable = pick;
    for (const g of [this.group, this.own]) { g.scale.setScalar(cell); g.position.set(0, 0, z); }
    this.cell = cell;
    this.group.rotation.y = (-this.arms[Math.max(0, seat)] * Math.PI) / 2; // cạnh của mình luôn ở gần mình
    this.rest.set(cup[0], 0, cup[1]);
    if (!pick || v.phase !== 'roll') this.grip = null;
    const last = v.events.at(-1)?.n ?? 0;
    if (key !== this.key) {
      this.key = key;
      this.queue = []; this.now = null; this.seen = last;
      for (const h of this.horses.flat()) h.mesh.removeFromParent();
      this.horses = v.horses.map((hs, s) => hs.map(() => ({ mesh: this.makeHorse(this.arms[s]), p: -1 })));
      const two = v.opts?.xucxac !== '1';
      this.dice[1].visible = two;
      for (const d of this.dice) d.scale.setScalar(two ? 0.8 : 1);
      this.cup.position.copy(this.rest);
      this.landed = null;
      this.skip();
    } else {
      for (const e of v.events) if (e.n > this.seen && (e.type === 'dice' || e.type === 'stuck' || STEPS.has(e.type))) this.queue.push(e);
      this.seen = last;
      if (document.hidden || this.queue.length > 10) this.skip(); // tab bị ẩn hoặc mạng chậm làm dồn nhiều lượt: bỏ qua hoạt cảnh cũ
    }
    this.mark();
    this.stage.dirty = true;
  }
  /** Bỏ hoạt cảnh đang chờ, bày đúng trạng thái cuối. */
  skip() {
    this.queue = []; this.now = null;
    this.settle();
    const { v } = this;
    this.cup.quaternion.identity();
    this.inCup = !v.dice;
    if (!v.dice) return this.load();
    this.landed = { seat: v.dieBy, values: v.dice };
    v.dice.forEach((n, i) => { this.dice[i].quaternion.copy(faceUp(n, 0.3 - i * 0.5)); this.dice[i].position.copy(this.dieHome(v.dieBy, i, v.dice.length)); });
  }

  spot(seat, p, i) { const [x, z] = this.skin.place(this.arms[seat], p, i); return new THREE.Vector3(x, 0.4, z); }
  /** Chỗ xúc xắc thứ i dừng lại, theo hệ của cốc. */
  dieHome(seat, i, n) {
    const p = new THREE.Vector3();
    if (this.skin.dice) { const [x, z] = turn(this.skin.dice, this.arms[seat]); p.set(x, 0, z).applyAxisAngle(UP, this.group.rotation.y); }
    if (n > 1) { p.x += i ? 0.62 : -0.62; p.z += i ? 0.22 : -0.22; }
    p.y = 0.4 + (DIE / 2) * this.dice[i].scale.x;
    return p;
  }
  /** Xúc xắc nằm trong cốc, đi theo cốc. */
  load() {
    this.dice.forEach((d, i) => d.position.set(i ? 0.3 : this.dice[1].visible ? -0.3 : 0, i ? 1.15 : 0.95, i ? -0.2 : 0.15).applyQuaternion(this.cup.quaternion).add(this.cup.position));
  }
  /** Hướng quay mặt, xoay bớt sang ngang so với người xem: nhìn thẳng từ trước hay sau thì con ngựa chỉ còn một vệt mỏng. */
  heading(dx, dz) {
    const r = this.group.rotation.y, w = Math.atan2(dx, dz) + r, c = Math.cos(w);
    return (Math.abs(c) < 0.5 ? w : Math.atan2(c < 0 ? 0.9 : -0.9, c < 0 ? -0.45 : 0.45)) - r;
  }
  /** Hướng ngựa quay mặt khi đứng ở p. */
  yaw(seat, p, i) {
    const a = this.spot(seat, p, i), b = p < 0 ? this.spot(seat, 0) : p >= GATE + 6 ? null : this.spot(seat, p + 1);
    if (!b) return this.yaw(seat, GATE + 5, i);
    return this.heading(b.x - a.x, b.z - a.z);
  }
  settle() {
    this.v.horses.forEach((hs, s) => hs.forEach((p, i) => {
      const h = this.horses[s][i];
      h.p = p;
      h.mesh.position.copy(this.spot(s, p, i));
      h.mesh.rotation.set(0, this.yaw(s, p, i), 0);
    }));
  }

  /** Vòng xanh dưới ngựa đi được; chọn một con rồi thì thêm vòng ở các ô nó tới được (đỏ là đá). */
  mark() {
    this.rings.clear();
    this.spots = []; // chỗ bấm được: { name, at }
    const { v, sel } = this;
    if (!this.pickable || this.busy || v.phase !== 'move') return;
    this.settle();
    const ring = (p, mat, name) => {
      const r = new THREE.Mesh(this.ringGeo, mat);
      r.position.copy(p).setY(0.43);
      this.rings.add(r);
      this.spots.push({ name, at: p.clone().setY(name[0] === 'n' ? 0.9 : 0.45) });
    };
    for (const i of new Set(v.moves.map(m => m.horse))) ring(this.spot(v.turn, v.horses[v.turn][i], i), this.ringMat, 'ngua:' + i);
    if (sel != null) v.moves.forEach((m, k) => { if (m.horse === sel) ring(this.target(m), m.kick ? this.kickMat : this.ringMat, 'dich:' + k); });
  }
  /** Ô đích của một nước đi; đá hậu thì là chỗ con bị đá. */
  target(m) { return m.kind === 'hau' ? this.spot(m.kick.seat, this.v.horses[m.kick.seat][m.kick.horse], m.kick.horse) : this.spot(this.v.turn, m.to, m.horse); }
  /** Chỗ bấm được gần con trỏ nhất: 'xucxac', 'ngua:i' hoặc 'dich:k' (số thứ tự nước đi). */
  hit(ray) {
    if (!this.pickable || this.busy) return null;
    const far = (g, p) => ray.ray.distanceToPoint(g.localToWorld(p.clone())) / this.cell;
    if (this.v.phase === 'roll') return far(this.own, this.cup.position.clone().setY(1)) < 1.6 ? 'xucxac' : null;
    let best = null, d = 1.15;
    for (const s of this.spots) { const k = far(this.group, s.at); if (k < d) { d = k; best = s.name; } }
    return best;
  }
  /** Điểm trên đầu một con ngựa, và điểm trên ô đích, theo hệ tọa độ của bàn chơi. */
  top(seat, i) { return this.group.localToWorld(this.horses[seat][i].mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0))); }
  topOf(m) { return this.group.localToWorld(this.target(m).add(new THREE.Vector3(0, m.kick ? 1.5 : 0.2, 0))); }

  // ───────── Kéo cốc ─────────
  drag(ray) {
    const y = 1.2, p = ray.ray.intersectPlane(new THREE.Plane(UP, -y * this.cell), new THREE.Vector3());
    if (!p || this.busy) return;
    if (!this.grip) sound('shake');
    this.inCup = true;
    this.grip = this.own.worldToLocal(p).clamp(new THREE.Vector3(-13, y, -11), new THREE.Vector3(13, y, 13));
    this.stage.dirty = true;
  }
  /** Thả cốc: true nếu đang ở trên bàn cờ. */
  drop() {
    const p = this.grip, ok = !!p && !this.busy && Math.hypot(p.x, p.z) < 6;
    if (!ok) this.grip = null;
    return ok;
  }

  // ───────── Diễn từng việc ─────────
  begin(e, now) {
    const job = { e, t0: now };
    if (e.type === 'dice') {
      const rnd = () => new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5).normalize(), to = e.values.map((_, i) => this.dieHome(e.seat, i, e.values.length));
      const dir = to[0].clone().sub(POUR).setY(0).normalize();
      Object.assign(job, { dur: calm.matches ? 200 : PACE.dice - 100, c0: this.cup.position.clone(), to, q: e.values.map((n, i) => faceUp(n, Math.random() * 0.7 - 0.35 + i)), axis: [rnd(), rnd()], tip: UP.clone().cross(dir) });
      if (!this.grip) sound('shake');
      this.grip = null;
    } else if (e.type === 'stuck') { job.dur = PACE.pause; this.onSay?.(e.seat, 'Không đi được'); } else {
      const path = [];
      if (e.kind === 'go') for (let p = e.from; p <= e.to; p++) path.push(p); else path.push(e.from, e.to);
      Object.assign(job, { path, k: 0, dur: e.dur });
      if (e.kind === 'bay') { sound('draw'); this.onSay?.(e.seat, 'Nhọt bay!'); }
    }
    return job;
  }
  /** Cốc ra giữa bàn, lắc, nghiêng cho xúc xắc lăn ra rồi về chỗ. */
  roll(job, k) {
    const { e, to, c0 } = job, still = calm.matches, part = (a, b) => THREE.MathUtils.smoothstep(k, a, b), q = Math.max(0, (k - 0.4) / 0.6), left = (1 - q) ** 2;
    this.cup.position.lerpVectors(c0, POUR, part(0, 0.28));
    if (k < 0.34 && !still) this.cup.position.add(new THREE.Vector3(Math.sin(k * 130) * 0.16, Math.sin(k * 90) * 0.12, 0));
    if (k > 0.6) this.cup.position.lerpVectors(POUR, this.rest, part(0.6, 1)).add(new THREE.Vector3(0, Math.sin(part(0.6, 1) * Math.PI) * 1.5, 0));
    this.cup.quaternion.setFromAxisAngle(job.tip, still ? 0 : 2.1 * (part(0.3, 0.42) - part(0.6, 0.85)));
    if (k < 0.4) return this.load();
    if (!job.out) { job.out = true; sound('dice'); job.p0 = this.dice.map(d => d.position.clone()); }
    e.values.forEach((_, i) => {
      const d = this.dice[i];
      d.position.lerpVectors(job.p0[i], to[i], 1 - left);
      d.position.y = to[i].y + (job.p0[i].y - to[i].y) * Math.max(0, 1 - q * 4) + (still ? 0 : Math.abs(Math.sin(q * Math.PI * 3)) * (1 - q) * 1.6);
      d.quaternion.setFromAxisAngle(job.axis[i], still ? 0 : left * 13).multiply(job.q[i]);
    });
  }
  run(job, now) {
    const { e } = job, k = Math.min(1, (now - job.t0) / job.dur);
    if (e.type === 'dice') {
      this.inCup = false;
      this.roll(job, k);
      if (k >= 1) { this.cup.quaternion.identity(); this.landed = { seat: e.seat, values: e.values }; return true; }
    } else if (job.path) {
      const { path } = job, n = path.length - 1, at = Math.min(n - 1e-6, k * n), i = Math.floor(at), f = at - i, h = this.horses[e.seat][e.horse], hau = e.kind === 'hau';
      const a = this.spot(e.seat, path[i], e.horse), b = this.spot(e.seat, path[i + 1], e.horse);
      h.mesh.position.lerpVectors(a, b, f);
      if (!calm.matches) h.mesh.position.y += Math.sin(f * Math.PI) * (e.kind === 'bay' ? 3.4 : n > 1 ? 0.5 : 1.1);
      if (!hau) h.mesh.rotation.y = this.heading(b.x - a.x, b.z - a.z);
      else if (!calm.matches) h.mesh.rotation.y = this.yaw(e.seat, e.to, e.horse) + Math.sin(f * Math.PI) * 2.6; // quay mông lại đá
      if (i > job.k) { job.k = i; sound('hop'); }
      if (k >= 1) {
        h.p = e.to;
        h.mesh.position.copy(b);
        h.mesh.rotation.y = this.yaw(e.seat, e.to, e.horse);
        sound(e.kick ? 'chop' : e.type === 'climb' || e.type === 'exit' ? 'eat' : 'hop');
        if (e.kick) {
          this.onSay?.(e.seat, hau ? 'Đá hậu!' : 'Đá!', 'chop');
          const t = this.horses[e.kick.seat][e.kick.horse];
          t.p = -1;
          this.now = { fly: t.mesh, e: e.kick, t0: now, dur: PACE.kick, p0: t.mesh.position.clone(), p1: this.spot(e.kick.seat, -1, e.kick.horse) };
          return false;
        }
        if (e.type === 'exit') this.onSay?.(e.seat, 'Ra quân!');
        if (e.type === 'climb') this.onSay?.(e.seat, `Lên bậc ${e.to - GATE}`);
        return true;
      }
    } else if (job.fly) {
      job.fly.position.lerpVectors(job.p0, job.p1, k);
      job.fly.position.y += Math.sin(k * Math.PI) * 3;
      job.fly.rotation.x = calm.matches ? 0 : k * Math.PI * 4;
      if (k >= 1) { job.fly.rotation.set(0, this.yaw(e.seat, -1, e.horse), 0); return true; }
    } else if (k >= 1) return true;
    return false;
  }

  update(now) {
    if (!this.v) return false;
    if (!this.now && this.queue.length) this.now = this.begin(this.queue.shift(), now);
    if (this.now) {
      const dice = this.now.e.type === 'dice';
      if (this.run(this.now, now)) {
        this.now = null;
        if (!this.queue.length) { this.settle(); this.mark(); }
        if (dice || !this.queue.length) this.onIdle?.();
      }
      return true;
    }
    // Rảnh: xúc xắc về cốc chờ lượt đổ sau; tới lượt mình thì cốc hoặc ngựa nhún mời bấm
    const { v, grip } = this, c = this.cup, wait = v.phase === 'roll' && v.turn >= 0, beat = this.pickable && !calm.matches;
    const to = grip ? grip.clone() : this.rest.clone(), wave = Math.abs(Math.sin(now / 280));
    if (wait && beat && !grip) to.y += wave * 0.4;
    const far = c.position.distanceTo(to), moving = far > 0.004;
    if (moving) c.position.lerp(to, grip ? 0.55 : far > 1 ? 0.16 : 0.4);
    c.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), grip && !calm.matches ? THREE.MathUtils.clamp((c.position.x - to.x) * 0.3, -0.5, 0.5) + Math.sin(now / 45) * 0.1 : 0);
    if (wait && !this.inCup) {
      const from = this.dice.map(d => d.position.clone());
      this.load();
      const gap = this.dice[0].position.distanceTo(from[0]);
      if (gap > 0.15) this.dice.forEach((d, i) => { d.position.lerpVectors(from[i], d.position.clone(), 0.2); d.position.y += Math.min(0.12, gap * 0.05); });
      else this.inCup = true;
      return true;
    }
    if (this.inCup) this.load();
    if (beat && v.phase === 'move') for (const i of this.sel != null ? [this.sel] : new Set(v.moves.map(m => m.horse))) this.horses[v.turn][i].mesh.position.y = 0.4 + wave * 0.22;
    return beat || moving || !!grip;
  }
}

/** Ván mẫu bày sau màn hình chọn trò. */
export const DEMO = { n: 4, horses: [[-1, 9, 60, 31], [-1, -1, 21, 62], [-1, 34, 4, -1], [-1, 48, 13, 0]], events: [], turn: -1, phase: 'show', moves: [], dice: [6, 3], dieBy: 0 };
