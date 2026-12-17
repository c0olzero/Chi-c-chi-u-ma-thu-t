// Những người ngồi quanh bàn trong góc nhìn người chơi: chỗ ngồi, bài cầm trên tay, cảm xúc, và căn phòng phía sau.
import * as THREE from 'three';
import { impatient, react } from '@shared/reactions.js';
import { DEFAULT_AVATAR } from '@shared/avatar.js';
import { Avatar } from './model.js';

const RX = 9.4, RZ = 6.1;

export class Crowd {
  constructor(stage) {
    this.stage = stage;
    this.group = new THREE.Group();
    const fill = new THREE.DirectionalLight('#fff4e6', 0.7); // ánh sáng dịu từ phía người chơi cho rõ mặt
    fill.position.set(2, 7, 16);
    this.group.add(fill, new THREE.HemisphereLight('#fff8ec', '#e0bd92', 0.4)); // phòng sáng sủa, bóng tối bớt gắt
    this.seats = new Map();
    this.timers = new Set();
    this.me = new Avatar(DEFAULT_AVATAR); // chỉ hiện trong nút cảm xúc
    this.on = false;
  }

  setOn(on) {
    if (this.on === on) return;
    this.on = on;
    if (on) this.stage.scene.add(this.group);
    else { this.group.removeFromParent(); this.hush(); this.drop(); }
  }
  hush() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  drop() { for (const a of this.seats.values()) a.dispose(); this.seats.clear(); }
  dispose() {
    this.setOn(false);
    this.hush(); this.drop(); this.me.dispose(); this.clearRoom();
  }

  /** Chỗ ngồi theo góc quanh bàn, luôn nằm ngoài mép bàn chữ nhật. */
  spot(i) {
    const { rel, n } = this, a = (rel(i) * 2 * Math.PI) / n, s = Math.sin(a), c = Math.cos(a), k = (s ** 4 + c ** 4) ** -0.25, pad = this.stage.flat ? 1.9 : 2.75;
    const z = c * k * (RZ + pad) - (Math.abs(s) > 0.95 ? 1.6 : 0);
    return { x: s * k * (RX + pad), z: c > 0.2 ? z * 0.82 : z, near: c > 0.2 };
  }

  /** Cập nhật người ngồi theo trạng thái bàn. rel(ghế) = vị trí tính từ người đang xem. */
  sync(view, rel, myLook) {
    const { g: v, players } = view, flat = !!this.stage.flat;
    Object.assign(this, { rel, n: v.n, v, seat: v.seat });
    if (!this.on) return;
    if (this.roomFor !== this.stage.tableId) this.buildRoom();
    this.me.setLook(myLook);
    for (const [i, a] of this.seats) if (i >= v.n || rel(i) === 0) { a.dispose(); this.seats.delete(i); }
    for (let i = 0; i < v.n; i++) {
      if (rel(i) === 0) continue;
      const y = flat ? 0 : -0.85, kind = flat ? 'floor' : 'chair', floor = flat ? 0.09 : 5 + y, look = players[i].avatar || DEFAULT_AVATAR;
      let a = this.seats.get(i);
      if (!a) { a = new Avatar(look, { seat: kind, floor }); this.seats.set(i, a); this.group.add(a.root); } else { a.setLook(look); a.setSeat(kind, floor); }
      const p = this.spot(i);
      a.root.position.set(p.x, y, p.z);
      a.root.rotation.y = Math.atan2(-p.x, p.near ? 3.5 : -p.z - 0.6); // người ngồi sát mình xoay lại cho thấy mặt
      a.root.updateMatrixWorld();
      a.holding = false;
      // Ký hiệu cảm xúc nằm cạnh đầu, phía giữa màn hình, để không che mặt
      const side = p.x > 1 ? -1.9 : 1.9, r = a.root.rotation.y;
      a.markAt = { x: side * Math.cos(r), z: side * Math.sin(r) };
    }
    this.watch();
  }

  /** Mọi người nhìn về người tới lượt; người tới lượt nhìn bài của mình. */
  watch() {
    const { v } = this;
    for (const [i, a] of this.seats) {
      if (v.turn === i) { a.lookAt(0, 0.16); continue; }
      const to = v.turn >= 0 ? this.spot(v.turn) : { x: 0, z: 2 }, p = a.root.position;
      const d = Math.atan2(to.x - p.x, to.z - p.z) - a.root.rotation.y;
      a.lookAt(Math.atan2(Math.sin(d), Math.cos(d)) * 0.75, -0.06);
    }
  }

  /** Bài úp của người khác: thay vì nằm trên bàn thì xòe trên tay họ. */
  hold(items) {
    const fans = new Map(), out = [];
    for (const it of items) {
      const i = it.card == null && !it.face && it.zone?.startsWith('hand:') ? +it.zone.slice(5) : -1, a = this.seats.get(i);
      if (!a || this.v.ready?.[i]) { out.push(it); continue; } // Binh xập xám: xếp xong thì đặt bài xuống
      if (!fans.has(i)) fans.set(i, []);
      fans.get(i).push(it);
    }
    for (const [i, list] of fans) {
      const a = this.seats.get(i), n = list.length, step = Math.min(0.13, 1.35 / n), R = 2.1;
      a.holding = true;
      list.forEach((it, k) => {
        const th = (k - (n - 1) / 2) * step;
        const p = new THREE.Vector3(-Math.sin(th) * R, a.fan.y + 0.42 + (Math.cos(th) - 1) * R, a.fan.z + 0.1 - k * 0.014).applyMatrix4(a.root.matrixWorld);
        const q = a.root.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, Math.PI, -th, 'YXZ')));
        out.push({ ...it, x: p.x, y: p.y, z: p.z, q, s: 0.92 });
      });
    }
    return out;
  }

  /** Chỗ đáy cốc xúc xắc khi người ở ghế i cầm bằng hai tay; null nếu không có nhân vật ngồi đó. */
  grasp(i) {
    const a = this.on && this.seats.get(i);
    return a ? new THREE.Vector3(0, this.stage.flat ? 0.8 : 0.95, 1.75).applyMatrix4(a.root.matrixWorld) : null;
  }
  /** Tay người ở ghế i giữ lấy cốc đang ở điểm at (nếu còn trong tầm tay); những người khác buông ra. */
  grip(i, at) {
    for (const [k, a] of this.seats) {
      const p = k === i ? a.root.worldToLocal(at.clone()) : null;
      a.cup = p && Math.hypot(p.x, p.z) < 3.6 ? p : null;
    }
  }

  avatar(seat) { return seat === this.seat && seat >= 0 ? this.me : this.seats.get(seat); }
  emote(seat, emo, opts) { if (this.on) this.avatar(seat)?.play(emo, opts); }
  later(list) {
    for (const x of list) {
      const t = setTimeout(() => { this.timers.delete(t); this.emote(x.seat, x.emo, x); }, x.delay);
      this.timers.add(t);
    }
  }
  /** Sự kiện mới trên bàn → cử động và cảm xúc. */
  events(gameId, list, v) {
    if (!this.on) return;
    for (const e of list) {
      if (e.type === 'deal') { this.hush(); for (const a of [this.me, ...this.seats.values()]) a.calmDown(); }
      if (['play', 'chop', 'draw', 'eat', 'ha', 'open', 'bet', 'ready', 'dice'].includes(e.type) && e.seat != null) this.avatar(e.seat)?.reach();
      this.later(react(gameId, e, v));
    }
  }
  hurry(seat) { if (this.on) this.later(impatient(seat, this.n)); }

  /** Điểm trên đỉnh đầu, để đặt bảng tên. */
  anchor(i) {
    const p = this.spot(i);
    return { x: p.x, y: this.stage.flat ? 5.75 : 4.95, z: p.z };
  }

  update(dt) {
    if (!this.on) return false;
    this.me.update(dt);
    for (const a of this.seats.values()) a.update(dt);
    return true;
  }

  clearRoom() {
    this.room?.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    this.room?.removeFromParent();
    this.room = null;
  }
  /** Ba bức tường với chân tường gỗ, chỉ thấy khi nhìn ngang. */
  buildRoom() {
    this.clearRoom();
    this.roomFor = this.stage.tableId;
    const g = (this.room = new THREE.Group()), c = document.createElement('canvas'), x = c.getContext('2d'), H = 18, base = this.stage.floorY;
    c.width = 256; c.height = 1024;
    const Y = h => 1024 - (h / H) * 1024; // h: độ cao tính từ sàn
    x.fillStyle = '#d9c49a'; x.fillRect(0, 0, 256, 1024);
    x.fillStyle = '#6b3a21'; x.fillRect(0, Y(6), 256, 1024);
    x.fillStyle = '#4d2715';
    for (const [a, b] of [[6.4, 5.9], [0.9, 0]]) x.fillRect(0, Y(a), 256, Y(b) - Y(a));
    x.fillStyle = '#7d4729'; x.fillRect(26, Y(5.2), 204, Y(1.6) - Y(5.2));
    x.strokeStyle = '#4d2715'; x.lineWidth = 7; x.strokeRect(26, Y(5.2), 204, Y(1.6) - Y(5.2));
    for (const [w, px, pz, ry] of [[60, 0, -24, 0], [60, -27, 4, Math.PI / 2], [60, 27, 4, -Math.PI / 2]]) {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 8;
      t.repeat.set(w / 5, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
      m.position.set(px, base + H / 2, pz);
      m.rotation.y = ry;
      g.add(m);
    }
    this.group.add(g);
  }
}
