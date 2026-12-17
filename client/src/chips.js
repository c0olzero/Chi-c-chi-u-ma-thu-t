// Phỉnh đặt cược nằm trên chiếu, cùng màu với các nút đặt (.chip trong style.css).
import * as THREE from 'three';

const COLORS = { 1: ['#59636e', '#fff'], 3: ['#0f7680', '#fff'], 5: ['#a8326f', '#fff'], 2: ['#1f5fae', '#fff'], 4: ['#b3160f', '#fff'], 6: ['#1c7a45', '#fff'], 8: ['#6b3a9c', '#fff'], 10: ['#1d1a1a', '#ffd364'] };
export const CHIP = { r: 0.6, h: 0.17 };
const SLIDE = 380;

export class Chips {
  constructor(stage) {
    this.stage = stage;
    this.group = new THREE.Group();
    this.geo = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.h, 48);
    this.mats = new Map();
    this.piles = new Map(); // id → { mesh, sig, from, to, t0 }
    stage.scene.add(this.group);
  }

  mat(n) {
    if (this.mats.has(n)) return this.mats.get(n);
    const [ink, text] = COLORS[n] ?? COLORS[4], cream = '#fff6e6', wedge = (Math.PI * 2) / 6;
    const draw = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g); const t = this.stage.texture(c); return { g, t }; };
    const top = draw(256, 256, () => {}), side = draw(384, 32, g => { g.fillStyle = ink; g.fillRect(0, 0, 384, 32); g.fillStyle = cream; for (let i = 0; i < 6; i++) g.fillRect(i * 64 + 20, 0, 24, 32); });
    const paint = () => {
      const { g } = top, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
      disc(128, ink);
      g.fillStyle = cream;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 128, i * wedge - 0.19, i * wedge + 0.19); g.fill(); }
      disc(98, cream); disc(91, ink);
      g.fillStyle = text; g.font = '800 112px "Be Vietnam Pro"'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n, 128, 136);
      top.t.needsUpdate = this.stage.dirty = true;
    };
    paint();
    document.fonts.load('800 112px "Be Vietnam Pro"', '0123456789').then(paint);
    top.t.center.set(0.5, 0.5); top.t.rotation = Math.PI / 2; // mặt trụ của three.js xoay chữ 90 độ
    const std = map => new THREE.MeshStandardMaterial({ map, roughness: 0.55 }), list = [std(side.t), std(top.t), std(top.t)];
    this.mats.set(n, list);
    return list;
  }

  /** list: [{ id, x, z, n: số đặt, k: số phỉnh chồng lên nhau, from: { x, z } chỗ phỉnh trượt ra }] */
  sync(list) {
    const live = new Set(list.map(c => c.id)), now = performance.now();
    for (const [id, p] of this.piles) if (!live.has(id)) { p.mesh.removeFromParent(); this.piles.delete(id); }
    for (const c of list) {
      let p = this.piles.get(c.id);
      const sig = c.n + '|' + c.k;
      if (!p) { p = { mesh: new THREE.Group(), from: c.from, t0: now }; this.piles.set(c.id, p); this.group.add(p.mesh); }
      p.to = c;
      if (p.sig !== sig) {
        p.sig = sig;
        p.mesh.clear();
        for (let i = 0; i < c.k; i++) {
          const m = new THREE.Mesh(this.geo, this.mat(c.n));
          m.position.set(i * 0.07, CHIP.h * (i + 0.5) + 0.01, -i * 0.04);
          m.castShadow = m.receiveShadow = true;
          p.mesh.add(m);
        }
      }
    }
    this.update(now);
    this.stage.dirty = true;
  }

  update(now) {
    let moving = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { mesh, from, to, t0 } of this.piles.values()) {
      const k = calm ? 1 : Math.min(1, (now - t0) / SLIDE), e = 1 - (1 - k) ** 3;
      mesh.position.set(from.x + (to.x - from.x) * e, 0, from.z + (to.z - from.z) * e);
      if (k < 1) moving = true;
    }
    return moving;
  }
}
