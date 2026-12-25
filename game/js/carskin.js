// The drawing that goes on a car body: shut lines, lamps, grilles, glass outlines, trim.
// Everything is drawn in metres on a side elevation (ring) and a half plan view (top).
import * as THREE from 'three';
import { clamp, lerp, TAU } from './core.js';

const BLK = { c: '#08090a', r: .14, p: 0 }, MAT = { c: '#17181a', r: .72, p: 0 }, RUB = { c: '#0c0c0d', r: .85, p: 0 }, CHR = { c: '#d9dcde', r: .14, p: 0 }, SAT = { c: '#8d9296', r: .34, p: 0 }, DARK = { c: '#050506', r: .6, p: 0 }, RED = { c: '#4d0509', r: .07, p: 0 }, RED2 = { c: '#9c1218', r: .08, p: 0 }, AMB = { c: '#b1560f', r: .08, p: 0 };
export const INK = { BLK, MAT, RUB, CHR, SAT, DARK, RED, RED2, AMB };
const hex = v => { const n = Math.round(clamp(v, 0, 1) * 255); return n; };

export class Atlas {
  constructor(H, size = 2048) {
    this.H = H; const W = this.W = size, h = this.h = size / 2, top = Math.max(...H.C.points.map(p => p.y)) + .06, bot = H.T.y0 - .06, wide = Math.max(H.len, H.roofS + Math.max(.1, H.T.wind.rb - H.zB)) + .02; this.k = Math.min((W - 8) / wide, (h - 24) / (top - bot + H.hw + .02)); this.base = bot; this.yb = 4 + (top - bot) * this.k; this.yt = this.yb + 10; this.top_ = top;
    this.L = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }); // colour | rough, paint, height | cut, door
    for (const [i, f] of ['#fff', 'rgb(110,255,128)', 'rgb(255,0,0)'].entries()) { this.L[i].fillStyle = f; this.L[i].fillRect(0, 0, W, h); }
    this.ring = (s, y) => [(4 + s * this.k) / W, (this.yb - (y - bot) * this.k) / h]; this.top = (s, x) => [(4 + s * this.k) / W, (this.yt + x * this.k) / h]; this.flat = [(W - 3) / W, (h - 3) / h]; this.view('ring');
  }
  view(v) { const k = this.k, W = this.W; for (const g of this.L) { if (this.v) g.restore(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); v === 'ring' ? g.rect(0, 0, W, this.yb + 4) : g.rect(0, this.yb + 6, W - 8, this.h); g.clip(); v === 'ring' ? g.setTransform(k, 0, 0, -k, 4, this.yb + this.base * k) : g.setTransform(k, 0, 0, k, 4, this.yt); } this.v = v; return this; }
  clip(fn) { for (const g of this.L) { g.save(); g.beginPath(); fn(g); g.clip(); } return this; }
  un() { for (const g of this.L) g.restore(); return this; }
  // fill or stroke one path on every layer that the ink touches
  ink(path, o, w) {
    const [a, b, x] = this.L, go = (g, st) => { g.beginPath(); path(g); if (w) { g.lineWidth = w; g.lineCap = o.cap || 'butt'; g.lineJoin = 'round'; g.strokeStyle = st; g.stroke(); } else { g.fillStyle = st; g.fill(o.rule || 'nonzero'); } };
    if (o.c) go(a, typeof o.c === 'function' ? o.c(a) : o.c); if (o.r !== undefined || o.p !== undefined) { b.globalCompositeOperation = 'source-over'; go(b, `rgb(${hex(o.r ?? .43)},${hex(o.p ?? 1)},${hex(o.h ?? .5)})`); } if (o.cut !== undefined) go(x, `rgb(${o.cut ? 0 : 255},0,0)`); if (o.door) { x.globalCompositeOperation = 'lighter'; go(x, 'rgb(0,255,0)'); x.globalCompositeOperation = 'source-over'; } return this;
  }
  // a panel gap: dark, thin, sunk
  gap(path, w = .0055) { this.ink(path, { c: 'rgba(0,0,0,.16)' }, w * 3.4); return this.ink(path, { c: '#030303', r: .8, p: 0, h: .12 }, w); }
  build(ao = true) {
    const { W, h } = this, D = this.L.map(g => g.getImageData(0, 0, W, h).data), n = W * h, A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), dr = new Uint8Array((W >> 1) * (h >> 1)), H = new Float32Array(n), t = new Float32Array(n);
    for (let i = 0; i < n; i++) H[i] = D[1][i * 4 + 2] / 255; for (let k = 0; k < 2; k++) { t.set(H); for (let y = 0; y < h; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; t[i] = (H[i - 1] + H[i] * 2 + H[i + 1]) / 4; } for (let y = 1; y < h - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x; H[i] = (t[i - W] + t[i] * 2 + t[i + W]) / 4; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const i = y * W + x, j = i * 4, dx = (H[y * W + Math.min(W - 1, x + 1)] - H[y * W + Math.max(0, x - 1)]) * 2.2, dy = (H[Math.min(h - 1, y + 1) * W + x] - H[Math.max(0, y - 1) * W + x]) * 2.2, l = 1 / Math.sqrt(dx * dx + dy * dy + 1); A[j] = D[0][j]; A[j + 1] = D[0][j + 1]; A[j + 2] = D[0][j + 2]; A[j + 3] = D[2][j]; B[j] = (-dx * l * .5 + .5) * 255; B[j + 1] = (-dy * l * .5 + .5) * 255; B[j + 2] = D[1][j]; B[j + 3] = D[1][j + 1]; }
    for (let y = 0; y < h >> 1; y++) for (let x = 0; x < W >> 1; x++) dr[y * (W >> 1) + x] = D[2][(y * 2 * W + x * 2) * 4 + 1]; void ao;
    const tex = (d, f, c, w = W, q = h) => { const T = new THREE.DataTexture(d, w, q, f); T.colorSpace = c ? THREE.SRGBColorSpace : THREE.NoColorSpace; T.generateMipmaps = true; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.anisotropy = 8; T.unpackAlignment = 1; T.needsUpdate = true; return T; }; this.L = null; return { a: tex(A, THREE.RGBAFormat, 1), b: tex(B, THREE.RGBAFormat, 0), d: tex(dr, THREE.RedFormat, 0, W >> 1, h >> 1) };
  }
}

// ---------- path helpers (all in metres)
export const poly = (pts, close = true) => g => { pts.forEach((p, i) => p.length === 2 ? g[i ? 'lineTo' : 'moveTo'](...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p)); if (close) g.closePath(); };
export const rrect = (x0, y0, x1, y1, r) => g => { r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2); g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.quadraticCurveTo(x1, y0, x1, y0 + r); g.lineTo(x1, y1 - r); g.quadraticCurveTo(x1, y1, x1 - r, y1); g.lineTo(x0 + r, y1); g.quadraticCurveTo(x0, y1, x0, y1 - r); g.lineTo(x0, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.closePath(); };
export const circ = (x, y, r) => g => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); g.closePath(); };
// a band between two edge curves over s: lamps, grilles, intakes
export const band = (b, k = 0, a = 0, z = 1) => g => { const N = 28, S = u => lerp(b.a, b.b, u); for (let i = 0; i <= N; i++) { const u = lerp(a, z, i / N); g[i ? 'lineTo' : 'moveTo'](S(u) + (u === 0 ? -k : u === 1 ? k : 0), b.lo(u) - k); } for (let i = N; i >= 0; i--) { const u = lerp(a, z, i / N); g.lineTo(S(u) + (u === 0 ? -k : u === 1 ? k : 0), b.hi(u) + k); } g.closePath(); };

// ---------- drawing a whole car
export function drawCar(H, A) {
  const T = H.T, F = T.face, R = T.tail, z = v => H.sz(v), len = H.len, back = H.back, I = (p, o, w) => A.ink(p, o, w), wr = T.wind, own = q => q > back + .2; const [d0, d1] = T.door, belt = v => H.edge(z(v))[1];
  // base shading: darker towards the road, dust line above the sill
  { const g = A.L[0], y0 = T.y0, q = g.createLinearGradient(0, y0 - .02, 0, y0 + .5); q.addColorStop(0, '#8d8d8d'); q.addColorStop(.35, '#d2d2d2'); q.addColorStop(1, '#ffffff'); g.fillStyle = q; g.fillRect(-.1, y0 - .1, len + .2, .6); }
  // sills and bumpers in raw plastic
  const sill = T.sill ?? .075; I(g => { g.moveTo(-.1, 0); g.lineTo(len + .1, 0); g.lineTo(len + .1, T.y0 + (R.lip ?? .16)); for (const v of [back + .3]) g.lineTo(z(v), T.y0 + (R.lip ?? .16) - .02); if (own(T.zr)) g.lineTo(z(T.zr) + H.ra * .8, T.y0 + sill + .02); g.lineTo(z(T.zr) - H.ra * .8, T.y0 + sill); g.lineTo(z(T.zf) + H.ra * .8, T.y0 + sill); g.lineTo(z(T.zf) - H.ra * .8, T.y0 + (F.lip ?? .07)); g.lineTo(-.1, T.y0 + (F.lip ?? .07)); g.closePath(); }, MAT);
  if (T.clad) { // rough-road armour round the arches and along the doors
    for (const v of H.wells) I(g => { g.arc(z(v), T.R, H.ra + .075, 0, TAU); }, { ...MAT, h: .62 }); I(poly([[z(T.zf) + H.ra * .7, T.y0], [z(T.zr) - H.ra * .7, T.y0], [z(T.zr) - H.ra * .7, T.y0 + .17], [z(T.zf) + H.ra * .7, T.y0 + .17]]), { ...MAT, h: .6 }); }
  // wheel arches
  for (const v of H.wells) { I(g => { g.arc(z(v), T.R, H.ra + .012, 0, TAU); }, { c: 'rgba(0,0,0,.22)' }, .03); I(g => { g.arc(z(v), T.R, H.ra, 0, TAU); }, { cut: 1 }); I(poly([[z(v) - H.ra, T.R], [z(v) + H.ra, T.R], [z(v) + H.ra, -.1], [z(v) - H.ra, -.1]]), { cut: 1 }); }
  // ---- glass outline on the side
  const sill2 = v => belt(v) + .012, rail = v => { let a = 0; for (let i = 0; i <= 80; i++) { const s = H.sec(i / 80); if (Math.abs(s.ze - v) < .06) a = Math.max(a, s.yr); } return a; }, rl = []; for (let i = 0; i <= 120; i++) { const s = H.sec(i / 120); rl.push([s.ze, s.yr, s.h]); } const pw = wr.pillar ?? .075, ptsUp = rl.filter(p => p[2] > .1), off = (p, i, d) => { const a = ptsUp[Math.max(0, i - 1)], b = ptsUp[Math.min(ptsUp.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [p[0] + y / l * -d * Math.sign(-x || 1) * -1, p[1] - Math.abs(x) / l * d]; };
  const L = wr.dlo || {}, up = ptsUp.map((p, i) => off(p, i, pw)), zA = L.a ?? wr.cowl - wr.sweepF - .22, zC = L.c ?? wr.rb + (wr.sweepR ?? .1) + .3, sh = up.filter(p => p[0] <= zA + .5 && p[0] >= zC - .5);
  // daylight opening: along the belt, up the C pillar, under the roof rail, down the A pillar
  const dlo = k => g => { const y = v => sill2(v) + .014 - k, a = zA + k * 1.6, c = zC - k, kick = L.kick ?? .06; g.moveTo(z(a), y(a)); for (let i = 1; i <= 24; i++) { const v = lerp(a, c + .22, i / 24); g.lineTo(z(v), y(v) + (L.rise ?? 0) * (i / 24) ** 3); } const e = sh.filter(p => p[0] <= zA && p[0] > zC + .02), last = e[e.length - 1] || [zC, belt(zC) + .3]; const yc = y(c) + (L.rise ?? 0) + kick; g.quadraticCurveTo(z(c), y(c) + (L.rise ?? 0), z(c), yc); g.lineTo(z(Math.max(c, last[0] - .02)), Math.max(yc, last[1] - .04 + k)); for (let i = e.length - 1; i >= 0; i--) g.lineTo(z(e[i][0]), e[i][1] + k); for (const p of sh.filter(p => p[0] > zA).reverse()) if (p[0] < a + .4 && p[1] > y(a) + .0) void p; const A2 = sh.filter(p => p[0] > zA && p[1] - .0 > sill2(p[0]) + .03).reverse(); for (const p of A2) g.lineTo(z(p[0]), p[1] + k); g.closePath(); };
  if (T.wind.side !== 0) {
    const trimC = T.chrome === 0 ? BLK : T.chrome === 2 ? MAT : CHR; I(dlo(.021), trimC); I(dlo(.013), BLK); I(dlo(-.004), { cut: 1 });
    for (const [v, w, lean = 0] of wr.posts || []) I(poly([[z(v + w / 2), belt(v)], [z(v - w / 2), belt(v)], [z(v - w / 2 + lean), rail(v) + .02], [z(v + w / 2 + lean), rail(v) + .02]]), { ...BLK, cut: 0 });
    for (const [v, w, lean = 0] of wr.posts || []) A.gap(poly([[z(v), belt(v) - .01], [z(v + lean), rail(v)]], false), .004);
    for (const [a, b] of wr.blank || []) I(g => { g.rect(z(a), belt(a), z(b) - z(a), 1); }, { ...BLK, cut: 0 }); // blanked panels on the van
    if (T.chrome === undefined || T.chrome === 1) I(g => { for (let i = 0; i <= 20; i++) { const v = lerp(zA + .06, zC + .04, i / 20); g[i ? 'lineTo' : 'moveTo'](z(v), belt(v) + .004); } }, CHR, .011);
  }
  // ---- doors
  const seam = T.seams || {}, sy = T.y0 + sill + .02, rA = H.ra + .05, arcs = a => T.zf - a < rA && a < T.zf + rA, door = (a, b, top = 1) => g => { const c = .05; g.moveTo(z(a), belt(a) + .005); if (arcs(a)) { for (let i = 0; i <= 16; i++) { const v = lerp(a, T.zf - rA + .005, i / 16), d = v - T.zf; g.lineTo(z(v), Math.max(sy, T.R + Math.sqrt(Math.max(0, rA * rA - d * d)))); } g.lineTo(z(T.zf - rA), sy); } else { g.lineTo(z(a - .0), sy + .16); g.quadraticCurveTo(z(a), sy + .005, z(a - .1), sy); } g.lineTo(z(b + c), sy); g.quadraticCurveTo(z(b), sy, z(b), sy + c); g.lineTo(z(b), belt(b) + .005); void top; };
  // the driver's door, frame included, as a mask
  const lean = (wr.posts || []).find(p => Math.abs(p[0] - d1) < .12)?.[2] || 0, fr = ptsUp.map((p, i) => off(p, i, pw * .42)).filter(p => p[1] > belt(p[0]) + .012 && p[0] < d0 + .02).sort((a, b) => a[0] - b[0]), topAt = v => { let y = belt(v); for (let i = 1; i < fr.length; i++) if (v >= fr[i - 1][0] && v <= fr[i][0]) y = Math.max(y, lerp(fr[i - 1][1], fr[i][1], (v - fr[i - 1][0]) / Math.max(1e-4, fr[i][0] - fr[i - 1][0]))); return y; }, frame = g => { const b = d1 + lean; g.lineTo(z(b), topAt(b)); for (const p of fr) if (p[0] > b) g.lineTo(z(p[0]), p[1]); const e = fr[fr.length - 1]; if (e) g.lineTo(z(Math.min(d0, e[0] + .02)), belt(Math.min(d0, e[0] + .02)) + .005); g.lineTo(z(d0), belt(d0) + .005); };
  I(g => { door(d0, d1)(g); frame(g); g.closePath(); }, { door: 1 }); A.gap(g => { g.moveTo(z(d1), belt(d1)); frame(g); }, .004);
  const cutE = (v, ph) => { const d = Math.abs(v - T.zr); return d < H.ra + .045 && ph < T.R + Math.sqrt((H.ra + .045) ** 2 - d * d); }; A.gap(door(d0, d1)); if (T.four) { const b = seam.b ?? T.zr + H.ra * .35; A.gap(g => { g.moveTo(z(d1 + .0), sy); g.lineTo(z(T.zr + H.ra + .08), sy); for (let i = 0; i <= 14; i++) { const v = lerp(T.zr + H.ra + .05, b, i / 14), d = v - T.zr, y = d < H.ra + .05 ? T.R + Math.sqrt(Math.max(0, (H.ra + .05) ** 2 - d * d)) : T.R; if (i) g.lineTo(z(v), Math.max(y, sy)); else { g.quadraticCurveTo(z(T.zr + H.ra + .05), sy, z(T.zr + H.ra + .05), sy + .05); } } g.lineTo(z(b), belt(b) + .004); }); } void cutE;
  if (T.slide) { I(poly([[z(d1 - .05), H.line(d1) + .02], [z(back + .5), H.line(back + .5) + .02]], false), { ...BLK, h: .2 }, .028); A.gap(poly([[z(d1 - T.slide), sy], [z(d1 - T.slide), belt(d1 - T.slide)]], false)); }
  // handles sit in a shadowed cup
  H.handles = []; for (const [v, sd] of T.grips) { const y = H.line(v) + (T.gripY ?? .06); H.handles.push([v, y, sd]); I(g => { g.ellipse(z(v), y, .075, .026, 0, 0, TAU); }, { c: 'rgba(0,0,0,.28)' }); I(g => { g.ellipse(z(v), y - .003, .05, .017, 0, 0, TAU); }, { c: 'rgba(0,0,0,.4)', r: .5, p: 1, h: .3 }); }
  if (T.fuel) { const [v, y] = T.fuel; A.gap(rrect(z(v) - .075, y - .07, z(v) + .075, y + .07, .025), .004); }
  if (T.rub) I(poly([[z(T.zf - H.ra - .06), T.rub], [z(T.zr + H.ra + .06), T.rub]], false), { ...MAT, h: .75 }, .05);
  // ---- face
  const y0 = T.y0; if (F.seam !== 0) A.gap(poly([[F.lamp.a - .02, F.lamp.hi(0) + .012], [0, F.lamp.hi(0) + .012 + (F.nose ?? 0)]], false), .005); // bonnet edge above the grille
  { const v = T.zf + H.ra * .82, s = z(v), a = F.lamp; A.gap(g => { g.moveTo(a.b - .02, a.lo(1)); g.quadraticCurveTo(lerp(a.b, s, .4), a.lo(1) - .01, s, T.R + H.ra * .62); }, .005); }
  for (const q of F.vents || []) { const b = q.b; I(band(b, q.rim ?? .012), q.edge || BLK); I(band(b), { cut: 1, ...DARK }); if (q.bars) for (let i = 1; i <= q.bars; i++) { const u = i / (q.bars + 1); I(g => { for (let k = 0; k <= 20; k++) { const w = k / 20; g[k ? 'lineTo' : 'moveTo'](lerp(b.a, b.b, w), lerp(b.lo(w), b.hi(w), u)); } }, { ...(q.ink || SAT), cut: 0, h: .7 }, q.w || .012); }
    if (q.cols) for (let i = 1; i < q.cols; i++) { const s = lerp(b.a, b.b, i / q.cols), u = i / q.cols; I(poly([[s, b.lo(u)], [s, b.hi(u)]], false), { ...(q.ink || SAT), cut: 0, h: .7 }, q.wc || .01); }
    if (q.mesh) { const p = q.mesh; A.clip(band(b)); const w = p * 1.732; for (let j = -1, y = b.lo(0) - .3; y < b.hi(.5) + .3; y += p * 1.5, j++) for (let s = b.a - w + (j & 1) * w / 2; s < b.b + w; s += w) I(g => { for (let k = 0; k < 4; k++) { const t = (k * 60 + 30) * Math.PI / 180; g[k ? 'lineTo' : 'moveTo'](s + Math.cos(t) * p, y + Math.sin(t) * p); } }, { ...(q.ink || BLK), cut: 0, h: .7 }, p * .3); A.un(); }
    if (q.rimC) I(band(b, .006), { ...CHR, h: .75 }, .012); }
  // lamp apertures are real holes; the housings sit behind them
  const lamp = F.lamp; I(band(lamp, .008), { c: '#000', r: .6, p: 0, h: .25 }); I(band(lamp, .002), BLK); I(band(lamp, -.004), { cut: 1 });
  // ---- tail
  if (R.lamp) { const b = R.lamp, S = u => lerp(b.a, b.b, u); I(band(b, .007), { c: '#000', r: .6, p: 0, h: .25 }); I(band(b), { ...RED, h: .55 }); A.clip(band(b, -.006));  I(band(b, -.012), { c: g => { const q = g.createLinearGradient(0, b.lo(.5), 0, b.hi(.5)); q.addColorStop(0, 'rgba(18,0,1,.8)'); q.addColorStop(.55, 'rgba(110,6,12,.55)'); q.addColorStop(1, 'rgba(26,0,2,.75)'); return q; } }); for (let s = b.a; s < b.b; s += .014) I(poly([[s, b.lo(.5) - .2], [s, b.hi(.5) + .2]], false), { c: 'rgba(0,0,0,.28)', r: .07, p: 0, h: .6 }, .005); for (const [p, a, bq, lo, hi] of R.cells || []) I(g => { const N = 20; for (let i = 0; i <= N; i++) { const u = lerp(a, bq, i / N); g[i ? 'lineTo' : 'moveTo'](S(u), lerp(b.lo(u), b.hi(u), lo)); } for (let i = N; i >= 0; i--) { const u = lerp(a, bq, i / N); g.lineTo(S(u), lerp(b.lo(u), b.hi(u), hi)); } g.closePath(); }, { w: { c: '#aeb3b4', r: .1, p: 0, h: .5 }, a: AMB, r: RED2, k: { c: '#120203', r: .08, p: 0 } }[p]); A.un(); if (R.bar) { I(band(R.bar, .006), BLK); I(band(R.bar), RED); } }
  if (R.lid) A.gap(poly(R.lid(len), false)); if (R.cutY) A.gap(poly([[len, R.cutY], [z(back + .25), R.cutY], [z(T.zr - H.ra * .9), R.cutY - .02]], false)); if (R.plate) { const p = R.plate; I(rrect(len - .3, p - .075, len + .3, p + .075, .02), { c: '#8a8a8a', r: .43, p: 1, h: .32 }); }
  if (R.refl) I(rrect(len - R.refl[1], R.refl[2], len - R.refl[0], R.refl[2] + .03, .012), RED2); if (R.black) { const [a, b, c] = R.black; I(rrect(len - a, b, len + .3, c, .03), BLK); } for (const q of R.ribs || []) I(poly([[len - q, T.y0 - .02], [len - q, T.y0 + (R.lip ?? .16) - .03]], false), { c: '#25272a', r: .6, p: 0, h: .8 }, .014);
  if (T.mark) I(rrect(z(T.zf - H.ra - .11) - .03, H.line(T.zf) - .055, z(T.zf - H.ra - .11) + .03, H.line(T.zf) - .035, .006), AMB);
  if (T.livery) T.livery(I, A, H, z);
  // ---- bonnet, screens, roof, boot
  A.view('top'); const cs = H.cowlS, rs = H.roofS, C = rs - cs, gu = wr.glass || {}, uf = gu.f ?? .36, ur = gu.r ?? .74, xr = u => H.sec(clamp(u, 0, 1)).xr, wx = (u, k) => Math.max(.02, xr(u) - k);
  if (T.roofc) I(g => { g.moveTo(cs, 0); g.lineTo(rs, 0); g.lineTo(rs, 1.2); g.lineTo(cs, 1.2); g.closePath(); }, { c: T.roofc, r: .16, p: 0 });
  I(poly([[cs - .085, 0], [cs - .085, .3], [cs - .085, 2], [cs + .02, 2], [cs + .02, 0]]), MAT); for (let i = 0; i < 40; i++) I(poly([[cs - .07, i * .02], [cs - .02, i * .02]], false), { c: '#050505', r: .9, p: 0, h: .2 }, .008);
  if (T.hoodX !== 0) { const hx = T.hoodX ?? .72, fs = (F.hoodF ?? .0); A.gap(g => { g.moveTo(fs, hx * .55); g.quadraticCurveTo(fs + .1, hx * .93, fs + .34, hx * .97); g.lineTo(cs - .1, hx); }); } for (const q of T.scoops || []) I(rrect(...q, .02), { ...BLK, h: .2 });
  if (T.crease) for (const [x0, x1] of T.crease) I(poly([[.1, x0], [cs - .1, x1]], false), { c: 'rgba(255,255,255,1)', r: .43, p: 1, h: .58 }, .02);
  // windscreen: black ceramic border with fading dots, then clear glass
  const scr = (a, b, k) => g => { const N = 30; g.moveTo(a, -.01); for (let i = 0; i <= N; i++) { const s = lerp(a, b, i / N); g.lineTo(s, wx((s - cs) / C, k)); } g.lineTo(b, -.01); g.closePath(); }, pp = wr.pillarX ?? .05;
  const S0 = cs + .012, S1 = cs + C * uf, S2 = cs + C * ur, S3 = rs - .02; const pane = (a, b, l, h2) => { I(scr(a, b, pp), RUB); I(scr(a + .008, b - .008, pp + .008), BLK); I(scr(a + l, b - h2, pp + .035), { cut: 1 });  };
  pane(S0, S1, .06, .04); if (wr.rear !== 0) { pane(S2, S3, .04, .05); if (T.rackless !== 1) for (let i = 1; i < 9; i++) { const s = lerp(S2 + .06, S3 - .06, i / 9); I(poly([[s, 0], [s, wx((s - cs) / C, pp + .06)]], false), { c: '#2a1a12', r: .5, p: 0, cut: 0 }, .0022); } }
  // roof: drip channels or a glass panel
  if (T.pano) { I(scr(S1 + .06, S1 + T.pano, .12), BLK); } else if (!T.roofc) A.gap(g => { for (let i = 0; i <= 30; i++) { const s = lerp(S1 + .02, S2 - .02, i / 30); g[i ? 'lineTo' : 'moveTo'](s, wx((s - cs) / C, .045)); } }, .007); if (T.ribs) for (const x of T.ribs) I(poly([[S1 + .1, x], [S2 - .1, x]], false), { r: .43, p: 1, h: .66 }, .03);
  if (T.lidX) A.gap(g => { g.moveTo(rs + .03, T.lidX); g.lineTo(rs + Math.max(.1, wr.rb - H.zB) - .02, T.lidX * .98); }); A.view('ring');
}
