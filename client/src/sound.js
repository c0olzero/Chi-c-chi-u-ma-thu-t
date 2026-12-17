// Âm thanh tổng hợp bằng WebAudio, không cần tệp.
import { settings } from './settings.js';

let ctx, out, noise;
function boot() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
for (const e of ['pointerdown', 'keydown']) addEventListener(e, boot, { passive: true });

function swish(t, { f = 2600, q = 0.8, dur = 0.07, g = 0.5 }) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = noise;
  b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * 0.5, t + dur); b.Q.value = q;
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(b).connect(v).connect(out);
  s.start(t, Math.random() * 0.5, dur + 0.02);
}
function thump(t, f = 130, g = 0.6, dur = 0.14) {
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + dur);
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v).connect(out); o.start(t); o.stop(t + dur);
}
/** Tiếng gảy dây kiểu đàn tranh. */
function pluck(t, f, g = 0.3, dur = 1.1) {
  for (const [m, a] of [[1, 1], [2, 0.45], [3, 0.22], [4.02, 0.1]]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * m * 1.012, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.05);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * a, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0008, t + dur / m ** 0.5);
    o.connect(v).connect(out); o.start(t); o.stop(t + dur);
  }
}
const NOTES = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784];

const SOUNDS = {
  deal: t => { for (let i = 0; i < 9; i++) swish(t + i * 0.075, { f: 3000 + Math.random() * 700, g: 0.28 }); },
  play: t => { swish(t, { g: 0.55 }); thump(t + 0.03, 150, 0.35, 0.08); },
  draw: t => swish(t, { f: 3600, dur: 0.1, g: 0.35 }),
  pass: t => thump(t, 210, 0.16, 0.07),
  dice: t => { for (const d of [0, 0.09, 0.2, 0.28, 0.42, 0.6, 0.78]) { thump(t + d, 320 + Math.random() * 160, 0.4 * (1 - d * 0.6), 0.05); swish(t + d, { f: 2200, dur: 0.03, g: 0.22 }); } }, // lộc cộc trên bàn gỗ
  shake: t => { for (let i = 0; i < 6; i++) { thump(t + i * 0.07, 520 + Math.random() * 200, 0.22, 0.03); swish(t + i * 0.07, { f: 1800, dur: 0.03, g: 0.16 }); } }, // lắc trong cốc
  hop: t => thump(t, 420, 0.3, 0.06),
  select: t => swish(t, { f: 4200, dur: 0.03, g: 0.16 }),
  chop: t => { swish(t, { f: 1500, dur: 0.16, g: 0.9 }); thump(t + 0.02, 95, 1, 0.3); pluck(t + 0.1, NOTES[5], 0.22); pluck(t + 0.18, NOTES[7], 0.22); },
  eat: t => { swish(t, { g: 0.5 }); pluck(t + 0.04, NOTES[3], 0.2, 0.6); pluck(t + 0.12, NOTES[5], 0.2, 0.7); },
  turn: t => { pluck(t, NOTES[4], 0.16, 0.5); },
  bad: t => { pluck(t, NOTES[1] / 2, 0.25, 0.7); pluck(t + 0.14, NOTES[0] / 2, 0.25, 0.9); },
  warn: t => { for (const d of [0, 0.16, 0.32]) pluck(t + d, NOTES[6], 0.24, 0.35); },
  nudge: t => { for (const d of [0, 0.11, 0.3, 0.41]) thump(t + d, 260, 0.5, 0.06); }, // gõ bàn giục
  win: t => [0, 2, 3, 4, 5, 7].forEach((n, i) => pluck(t + i * 0.1, NOTES[n], 0.26, 1.4)),
  lose: t => [4, 3, 1, 0].forEach((n, i) => pluck(t + i * 0.15, NOTES[n] / 2, 0.24, 1.2)),
};
const ALIAS = { ha: 'eat', take: 'bad', open: 'play', check: 'play', split: 'play', reveal: 'play', double: 'draw', bet: 'select', ready: 'pass', out: 'eat', info: 'draw' };

export function sound(name) {
  const fn = SOUNDS[ALIAS[name] || name];
  if (!fn || !ctx || !settings.volume) return;
  out.gain.value = settings.volume ** 1.5;
  fn(ctx.currentTime + 0.01);
}
