// The leaf sheet: every sprig, frond, flower and tuft of the town is painted here, leaf by leaf.
import * as THREE from 'three';
import { rng, TAU, lerp } from './core.js';

const S = 2048, T = 512, R = rng(4711), q = 3;
// tile: left, base line, right, tip (texture v runs down the sheet)
const at = (x, y, w = T, h = T) => [(x + q) / S, (y + h - q) / S, (x + w - q) / S, (y + q) / S];
export const TILE = {
  orange: [at(0, 0), at(T, 0)], olive: [at(2 * T, 0), at(3 * T, 0)], clump: [at(0, T)], sage: [at(T, T)], cypress: [at(2 * T + 116, T, 284), at(3 * T + 116, T, 284)],
  palm: [at(0, 2 * T, T, 2 * T)], dry: [at(T, 2 * T, T, 2 * T)], shrub: [at(2 * T, 2 * T)], bloom: [at(3 * T, 2 * T)], grass: [at(2 * T, 3 * T, T, 256)], litter: [at(2 * T, 3 * T + 256, T, 256)],
  bark: [at(3 * T, 3 * T, 256, T)], scar: [at(3 * T + 256, 3 * T, 192, T)], flat: [at(S - 60, 3 * T, 60, 60)]
};
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// one leaf from its stalk to its tip: a dark and a light half, midrib and a soft shine
function leaf(g, x, y, a, L, W, bend, [h, s, l], shine = .3) {
  g.save(); g.translate(x, y); g.rotate(a); const tip = [L, bend], c = L * .42;
  const half = k => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(c * .5, W * k * 1.05, c * 1.7, W * k * .95 + bend * .5, ...tip); g.quadraticCurveTo(L * .5, bend * .25, 0, 0); g.fill(); };
  g.fillStyle = hsl(h, s, l * .74); half(.5); g.fillStyle = hsl(h - 4, s, l * 1.12); half(-.5);
  if (shine) { g.fillStyle = hsl(h - 10, s * .5, Math.min(86, l * 2), shine); g.beginPath(); g.ellipse(L * .48, bend * .3 - W * .2, L * .26, W * .09, bend / L, 0, TAU); g.fill(); }
  g.strokeStyle = hsl(h - 14, s * .8, l * 1.5, .75); g.lineWidth = Math.max(.8, W * .05); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .5, bend * .25, ...tip); g.stroke(); g.restore();
}
const twig = (g, p, w0, w1, c) => { for (let k = 1; k < p.length; k++) { g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = lerp(w0, w1, k / p.length); g.beginPath(); g.moveTo(...p[k - 1]); g.lineTo(...p[k]); g.stroke(); } };
const bow = (x, y, a, L, b, n = 8) => { const p = [[x, y]]; for (let k = 0; k < n; k++) { a += b / n; x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; p.push([x, y, a]); } p[0].push(p[1][2]); return p; };

// a leafy shoot: stem, side twigs, leaves on both sides; the far leaves are drawn first and darker
function sprig(g, o) {
  const main = bow(256, 508, -Math.PI / 2 + R.range(-.08, .08), o.h || 400, R.range(-.3, .3)), W = [main]; for (let k = 0; k < o.side; k++) { const t = lerp(.12, .86, k / o.side), p = main[Math.round(t * 8)], sd = k % 2 ? 1 : -1; W.push(bow(p[0], p[1], p[2] + sd * R.range(.55, 1.05), (1 - t * .55) * R.range(170, 235), -sd * R.range(.1, .6))); }
  const L = []; for (const w of W) { twig(g, w, w === main ? 6 : 3.4, 1.3, o.wood); const n = w === main ? o.n * 1.5 : o.n; for (let k = 0; k < n; k++) { const f = lerp(.16, 1, (k + R() * .5) / n), i = Math.min(8, Math.round(f * 8)), p = w[i]; for (const sd of o.pair ? [-1, 1] : [k % 2 ? 1 : -1]) L.push([p[0], p[1], p[2] + sd * R.range(.35, 1.15) * (1.15 - f * .5), R()]); } }
  L.sort((a, b) => a[3] - b[3]); for (const [x, y, a, z] of L) { const l = o.len * R.range(.72, 1.15), c = o.col(z); leaf(g, x, y, a, l, l * o.wide * R.range(.85, 1.15), R.range(-.16, .16) * l, c, o.shine * z); }
}
// a whole mass of leaves, for the heart of a crown and for trees far away
function clump(g, o) { const L = []; for (let k = 0; k < o.n; k++) { const a = R() * TAU, r = Math.sqrt(R()) * (180 + 34 * Math.sin(a * 5 + 1) + 22 * Math.sin(a * 9)), x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r * .95; L.push([x, y, R()]); } L.sort((a, b) => a[2] - b[2]); for (const [x, y, z] of L) { const l = o.len * R.range(.7, 1.15), c = o.col(z); c[2] *= lerp(1.12, .66, y / 512) * lerp(.6, 1.05, z); leaf(g, x, y, R() * TAU, l, l * o.wide, R.range(-.15, .15) * l, c, o.shine * z * .7); } }
function frond(g, W, H, dry) { // a feather of long folded leaflets on a pale rib
  const n = 74, cx = W / 2, rib = t => [cx + Math.sin(t * 2.2) * 9, H - 8 - t * (H - 178)]; const L = []; for (let k = 0; k < n; k++) for (const s of [-1, 1]) L.push([k / n, s, R()]); L.sort((a, b) => a[2] - b[2]);
  for (const [t, s, z] of L) { if (t < .05 || (dry && R() < .16)) continue; const p = rib(t), env = Math.pow(Math.sin(Math.min(1, t * 1.25 + .16) * Math.PI * .5), .8) * (1 - Math.pow(t, 4) * .5), len = W * .54 * env * R.range(.86, 1.06), a = -Math.PI / 2 + s * lerp(1.2, .3, t) + R.range(-.1, .1) * (dry ? 2.4 : 1), c = dry ? [R.range(30, 42), R.range(22, 38), R.range(28, 52)] : [R.range(74, 96), R.range(24, 38), lerp(20, 39, z)]; leaf(g, p[0], p[1], a, len, R.range(11, 15), s * len * R.range(.06, .2) * (dry ? 1.8 : 1), c, .22); if (!dry && R() < .35) { g.save(); g.translate(p[0], p[1]); g.rotate(a); g.fillStyle = hsl(46, 38, 46, .8); g.beginPath(); g.ellipse(len * .95, s * len * .1, len * .06, 1.8, 0, 0, TAU); g.fill(); g.restore(); } }
  for (let k = 0; k < 40; k++) { const a = rib(k / 40), b = rib((k + 1) / 40); g.strokeStyle = dry ? '#8d734a' : '#97a05c'; g.lineWidth = lerp(13, 2, k / 40); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.strokeStyle = 'rgba(255,250,200,.28)'; g.lineWidth = lerp(4, .7, k / 40); g.beginPath(); g.moveTo(a[0] - 2, a[1]); g.lineTo(b[0] - 2, b[1]); g.stroke(); }
}
function scales(g) { // cypress: feathery sprays of tiny scales
  const L = []; const main = bow(256, 508, -Math.PI / 2, 470, R.range(-.12, .12), 14); for (let k = 0; k < 42; k++) { const t = lerp(.02, .93, k / 42), p = main[Math.round(t * 14)], s = k % 2 ? 1 : -1; L.push([p[0], p[1], p[2] + s * R.range(.2, .62), (1 - t * .6) * R.range(120, 210), -s * R.range(.1, .45), R()]); }
  L.sort((a, b) => a[5] - b[5]); twig(g, main, 5, 2, '#4a3c2a'); for (const [x, y, a, l, b, z] of [...L, [256, 200, -Math.PI / 2, 170, .1, .9]]) { const w = bow(x, y, a, l, b, 12), li = lerp(13, 27, z); twig(g, w, 3, 1.4, hsl(80, 20, li * .8)); for (let k = 1; k < w.length; k++) for (const s of [-1, 1]) for (let m = 0; m < 2; m++) { const L2 = lerp(34, 14, k / w.length) * R.range(.7, 1.2), v = bow(w[k][0], w[k][1], w[k][2] + s * R.range(.3, .8), L2, -s * .3, 3); g.strokeStyle = hsl(R.range(88, 112), R.range(20, 32), li * R.range(.8, 1.25)); g.lineWidth = R.range(3.4, 5.4); g.lineCap = 'round'; g.beginPath(); g.moveTo(v[0][0], v[0][1]); for (const u of v) g.lineTo(u[0], u[1]); g.stroke(); } }
}
const GREEN = z => [R.range(84, 104), R.range(30, 44), lerp(15, 33, z)], SAGE = z => R() < .28 ? [R.range(78, 96), R.range(8, 15), lerp(40, 60, z)] : [R.range(72, 92), R.range(15, 24), lerp(21, 40, z)];

const PAINT = [
  [0, 0, '#26351a', g => sprig(g, { side: 7, n: 7, len: 84, wide: .42, col: GREEN, shine: .42, wood: '#5b5a34' })], [1, 0, '#26351a', g => sprig(g, { side: 9, n: 6, len: 76, wide: .44, h: 380, col: GREEN, shine: .42, wood: '#5b5a34' })],
  [2, 0, '#4a5138', g => sprig(g, { side: 7, n: 9, len: 74, wide: .19, pair: 1, col: SAGE, shine: .12, wood: '#7d7663' })], [3, 0, '#4a5138', g => sprig(g, { side: 9, n: 8, len: 70, wide: .2, h: 380, pair: 1, col: SAGE, shine: .12, wood: '#7d7663' })],
  [0, 1, '#1f2c15', g => clump(g, { n: 620, len: 62, wide: .43, col: GREEN, shine: .4 })], [1, 1, '#434a32', g => clump(g, { n: 900, len: 58, wide: .2, col: SAGE, shine: .1 })],
  [2, 1, '#1c2616', scales], [3, 1, '#1c2616', scales],
  [0, 2, '#3b4722', g => frond(g, T, 2 * T, 0)], [1, 2, '#6b5a38', g => frond(g, T, 2 * T, 1)],
  [2, 2, '#2b3a1c', g => { for (const x of [-120, 120, -50, 60, 0]) { g.save(); g.translate(x, 0); g.translate(256, 508); g.rotate(x * .0032); g.scale(.72, R.range(.8, .98)); g.translate(-256, -508); sprig(g, { side: 6, n: 7, len: 74, wide: .34, col: z => [R.range(80, 100), R.range(26, 38), lerp(17, 37, z)], shine: .25, wood: '#5b5238' }); g.restore(); } }],
  [3, 2, '#5a3a4a', g => { sprig(g, { side: 8, n: 6, len: 66, wide: .5, col: z => [R.range(84, 100), 34, lerp(17, 30, z)], shine: .2, wood: '#5b5238' }); for (let k = 0; k < 96; k++) { const a = R() * TAU, r = Math.sqrt(R()) * 205, x = 256 + Math.cos(a) * r, y = 235 + Math.sin(a) * r, h = R.range(318, 332), l = R.range(38, 60); for (let p = 0; p < 3; p++) leaf(g, x, y, p * 2.1 + a, R.range(17, 26), 19, 0, [h, 62, l], .2); g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); } }],
  [2, 3, '#4d5426', g => { for (let k = 0; k < 120; k++) { const z = k / 120, x = R.range(120, 392), a = -Math.PI / 2 + (x - 256) * .0021 + R.range(-.24, .24), l = R.range(110, 240) * lerp(1, .7, z), p = bow(x, 254, a, l, R.range(-.7, .7), 7), c = hsl(R.range(58, 88), R.range(24, 42), lerp(22, 46, z)); g.fillStyle = c; g.beginPath(); p.forEach((u, i) => { const w = lerp(3.6, .3, i / 7); g.lineTo(u[0] - w, u[1]); }); [...p].reverse().forEach((u, i) => { const w = lerp(.3, 3.6, i / 7); g.lineTo(u[0] + w, u[1]); }); g.fill(); } }, 256],
  [2, 3.5, '#6a5a38', g => { for (let k = 0; k < 190; k++) { const a = R() * TAU, r = Math.sqrt(R()); leaf(g, 256 + Math.cos(a) * r * 226, 128 + Math.sin(a) * r * 108, R() * TAU, R.range(16, 26), R.range(7, 11), R.range(-3, 3), R.pick([[38, 45, 38], [30, 40, 30], [52, 40, 42], [80, 26, 30], [26, 35, 24]]), .1); } }, 256]
];

// colour is painted over a leafy ground tone, so no dark rims appear where the sheet is transparent
export function leafSheet(low) {
  const k = low ? .5 : 1, W = S * k, mk = () => { const c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(k, k); return g; }, A = mk(), C = mk();
  for (const [x, y, bg, f, h] of PAINT) { const w = T, H = h || (x < 2 && y === 2 ? 2 * T : T); A.save(); A.beginPath(); A.rect(x * T, y * T, w, H); A.clip(); A.translate(x * T, y * T); f(A); A.restore(); C.fillStyle = bg; C.fillRect(x * T, y * T, w, H); }
  // bark: furrowed bark, ring scars for palms and a white patch for fruit
  const X = 3 * T, B = g => { g.save(); g.beginPath(); g.rect(X, X, T, T); g.clip(); g.fillStyle = '#8a7a64'; g.fillRect(X, X, 256, T); for (let k = 0; k < 1500; k++) { const x = X + R() * 256, y = X + R() * T, l = R.range(20, 110), w = R.range(1.5, 6), v = R.range(14, 62); g.strokeStyle = hsl(R.range(26, 40), R.range(8, 20), v, R.range(.25, .7)); g.lineWidth = w; g.lineCap = 'round'; for (const m of [0, T, -T]) { g.beginPath(); g.moveTo(x, y + m); g.bezierCurveTo(x + R.range(-7, 7), y + m + l * .3, x + R.range(-9, 9), y + m + l * .7, x + R.range(-5, 5), y + m + l); g.stroke(); } } for (let k = 0; k < 150; k++) { const x = X + R() * 256, y = X + R() * T, l = R.range(30, 120); g.strokeStyle = hsl(24, 20, 9, .7); g.lineWidth = R.range(1.4, 4); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + R.range(-9, 9), y + l * .3, x + R.range(-12, 12), y + l * .7, x + R.range(-6, 6), y + l); g.stroke(); } g.fillStyle = '#75624a'; g.fillRect(X + 256, X, 192, T); g.save(); g.beginPath(); g.rect(X + 256, X, 192, T); g.clip(); for (let r = 17; r >= -1; r--) for (let c = -1; c < 7; c++) { const cx = X + 256 + c * 32 + (r % 2) * 16, cy = X + r * 32, l = R.range(24, 40), G = g.createLinearGradient(0, cy - 8, 0, cy + 44); G.addColorStop(0, hsl(33, 24, l * 1.35)); G.addColorStop(.55, hsl(30, 26, l)); G.addColorStop(1, hsl(26, 26, l * .42)); g.fillStyle = G; g.beginPath(); g.moveTo(cx - 17, cy); g.lineTo(cx - 5, cy + 36); g.lineTo(cx + 6, cy + 36); g.lineTo(cx + 17, cy); g.quadraticCurveTo(cx, cy - 9, cx - 17, cy); g.fill(); g.strokeStyle = hsl(32, 18, 12, .55); g.lineWidth = 1.6; g.stroke(); for (let m = 0; m < 5; m++) { g.strokeStyle = hsl(34, 20, 12 + R() * 46, .4); g.lineWidth = 1; g.beginPath(); g.moveTo(cx + R.range(-12, 12), cy); g.lineTo(cx + R.range(-4, 4), cy + 34); g.stroke(); } } g.restore(); g.fillStyle = '#fff'; g.fillRect(S - 64, X, 64, T); g.restore(); }; B(A);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.drawImage(A.canvas, 0, 0); C.restore(); const a = A.getImageData(0, 0, W, W).data, c = C.getImageData(0, 0, W, W).data, o = new Uint8Array(W * W * 4); for (let i = 0; i < o.length; i += 4) { o[i] = c[i]; o[i + 1] = c[i + 1]; o[i + 2] = c[i + 2]; o[i + 3] = a[i + 3]; }
  const t = new THREE.DataTexture(o, W, W); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = low ? 2 : 8; t.needsUpdate = true; return t;
}
