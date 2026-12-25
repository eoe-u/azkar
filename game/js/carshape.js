// Car bodies. Every car is three smooth surfaces (lower ring, cabin, bonnet and boot skins) defined by
// its feature lines in metres. Fine detail is drawn to scale in carskin.js and cut into the same surfaces.
import * as THREE from 'three';
import { Geo, clamp, lerp, smooth, hyp, TAU } from './core.js';
import { grid, finish, coarse } from './carbody.js';

// smooth curve through [x, y] points; a third value of 1 marks a hard crease
export function prof(tab) {
  const n = tab.length, m0 = [], m1 = [], sl = i => (tab[i + 1][1] - tab[i][1]) / (tab[i + 1][0] - tab[i][0] || 1e-6);
  for (let i = 0; i < n; i++) { const a = i ? sl(i - 1) : sl(0), b = i < n - 1 ? sl(i) : sl(n - 2), c = !i || i === n - 1 || tab[i][2], s = c ? 0 : ((tab[i + 1][0] - tab[i][0]) * a + (tab[i][0] - tab[i - 1][0]) * b) / (tab[i + 1][0] - tab[i - 1][0]); m0.push(c ? b : s); m1.push(c ? a : s); }
  return x => { if (x <= tab[0][0]) return tab[0][1]; for (let i = 1; i < n; i++) if (x <= tab[i][0]) { const [x0, a] = tab[i - 1], [x1, b] = tab[i], h = x1 - x0 || 1e-6, t = (x - x0) / h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a + (w - 2 * u + t) * h * m0[i - 1] + (3 * u - 2 * w) * b + (w - u) * h * m1[i]; } return tab[n - 1][1]; };
}
const V = (a, b, c) => new THREE.Vector3(a, b, c), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// skin mesh: position, normal, atlas uv, and which panel it belongs to
class Skin {
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; }
  // P[i][j] points; uv(i,j) ; use(i,j) chooses cells
  sheet(P, uv, { use, part = 0, ref, N, off = 0 } = {}) {
    const n = P.length - 1, m = P[0].length - 1; N ||= normals(P, ref); const id = new Map(), at = (i, j) => { const k = i * (m + 1) + j; let v = id.get(k); if (v === undefined) { const q = P[i][j], w = N[i][j], t = uv(i, j); v = this.p.length / 3; this.p.push(q[0] + w[0] * off, q[1] + w[1] * off, q[2] + w[2] * off); this.n.push(...w); this.u.push(t[0], t[1]); this.k.push(typeof part === 'function' ? part(i, j) : part); id.set(k, v); } return v; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (use && !use(i, j)) continue; const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); N.flip ? this.i.push(a, c, b, a, d, c) : this.i.push(a, b, c, a, c, d); } return N;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
function normals(P, ref = [0, .5, 0]) {
  const n = P.length - 1, m = P[0].length - 1, N = []; let s = 0; for (let i = 0; i <= n; i++) { const r = []; for (let j = 0; j <= m; j++) { let q = null; for (let w = 1; w < 5 && !q; w++) { const c = crs(sub(P[Math.min(n, i + w)][j], P[Math.max(0, i - w)][j]), sub(P[i][Math.min(m, j + w)], P[i][Math.max(0, j - w)])), l = hyp(...c); if (l > 1e-8) q = c.map(v => v / l); } q ||= [0, 1, 0]; r.push(q); const p = P[i][j]; s += q[0] * (p[0] - ref[0]) + q[1] * (p[1] - ref[1]) + q[2] * (p[2] - ref[2]) * .3; } N.push(r); } if (s < 0) for (const r of N) for (const q of r) { q[0] = -q[0]; q[1] = -q[1]; q[2] = -q[2]; } N.flip = s < 0; return N;
}

// ---------- the measured shape of one car
export class Shape {
  constructor(T) {
    this.T = T; const { L, W } = T, hw = W / 2, h2 = L / 2, back = T.back ?? -h2; Object.assign(this, { hw, h2, back, ra: T.ra || T.R * 1.085 });
    const [cF, nF, cR, nR] = T.cap, [tf, tr] = T.tap, ta = z => 1 - tf * clamp((z - .3) / (h2 - .3), 0, 1) ** 2 - tr * clamp((-.3 - z) / (-.3 - back), 0, 1) ** 2, pts = [];
    // plan outline, half: front centre round to rear centre
    const cap = (a, c, n) => { const s = Math.sin(a), k = Math.cos(a), r = ((s / hw) ** n + (k / c) ** n) ** (-1 / n); return [r * s, r * k]; };
    for (let i = 0; i <= 120; i++) { const [x, d] = cap(i / 120 * Math.PI / 2, cF, nF), z = h2 - cF + d; pts.push([x * ta(z), z]); } for (let i = 1; i < 200; i++) { const z = lerp(h2 - cF, back + cR, i / 200); pts.push([hw * ta(z), z]); } for (let i = 120; i >= 0; i--) { const [x, d] = cap(i / 120 * Math.PI / 2, cR, nR), z = back + cR - d; pts.push([x * ta(z), z]); }
    const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.pts = pts; this.S = S; this.len = S[S.length - 1];
    this.top = prof(T.top); this.line = prof(T.line); this.bot = prof(T.bot || [[back, T.y0 + .05], [back + .5, T.y0], [h2 - .5, T.y0], [h2, T.y0 + .02]]); this.side = prof(T.side); this.front = prof(T.front); this.rear = prof(T.rear); this.wells = [T.zf, T.zr].filter(z => z > back + .2); this.rf = T.fil || .045;
    const Q = T.tail, B = (r, k = this.len) => ({ a: k - r[0], b: k - r[1], lo: typeof r[2] === 'function' ? u => r[2](Math.max(0, u)) : () => r[2], hi: typeof r[3] === 'function' ? u => r[3](Math.max(0, u)) : () => r[3], ...r[4] }); if (Q.lampR) T.tail = { ...Q, lamp: B(Q.lampR), bar: Q.barR ? { a: this.len - Q.barR[0], b: this.len, lo: () => Q.barR[1], hi: () => Q.barR[2] } : null };
  }
  idx(s) { const S = this.S; let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? a = m : b = m; } return [a, clamp((s - S[a]) / (S[b] - S[a] || 1), 0, 1)]; }
  plan(s) { const [a, t] = this.idx(clamp(s, 0, this.len)), P = this.pts, p = P[a], q = P[a + 1], n = i => { const u = P[Math.max(0, i - 1)], v = P[Math.min(P.length - 1, i + 1)]; let x = -(v[1] - u[1]), z = v[0] - u[0]; if (!i) { x = 0; z = 1; } if (i === P.length - 1) { x = 0; z = -1; } const l = hyp(x, z) || 1; return [x / l, z / l]; }, A = n(a), B = n(a + 1); return { x: lerp(p[0], q[0], t), z: lerp(p[1], q[1], t), nx: lerp(A[0], B[0], t), nz: lerp(A[1], B[1], t) }; }
  sz(z) { const P = this.pts, S = this.S; for (let i = 1; i < P.length; i++) if (P[i][1] <= z) { const t = clamp((P[i - 1][1] - z) / (P[i - 1][1] - P[i][1] || 1), 0, 1); return lerp(S[i - 1], S[i], t); } return this.len; }
  // lower body. e: 0 sill, .5 feature line, 1 shoulder, 1..2 rolls onto the top. o pushes outwards
  at(s, e, sd = 1, o = 0) {
    const T = this.T, c = this.plan(s), b = this.bot(c.z), l = this.line(c.z), t = this.top(c.z), q = Math.min(e, 1); let y = q < .5 ? lerp(b, l, q * 2) : lerp(l, t, q * 2 - 1); const fr = c.nz > 0 ? smooth(0, 1, c.nz) : 0, re = c.nz < 0 ? smooth(0, 1, -c.nz) : 0, si = 1 - fr - re;
    let d = si * this.side(q) + (fr ? fr * this.front(y) : 0) + (re ? re * this.rear(y) : 0); if (si > 0) { for (const z of this.wells) { const k = hyp(c.z - z, y - T.R); d -= (T.flare ?? .022) * si * smooth(T.R - .2, T.R + .06, y) * Math.exp(-(((Math.max(k, this.ra) - this.ra) / .075) ** 2)); } if (T.haunch) d -= T.haunch * si * Math.exp(-(((c.z - T.zr) / .62) ** 2)) * smooth(.45, .95, q); }
    if (e > 1) { const a = (e - 1) * Math.PI / 2, r = this.rf; d += r * (1 - Math.cos(a)); y += r * Math.sin(a) + o * Math.sin(a); d -= o * Math.cos(a); } else d -= o; return [sd * (c.x - c.nx * d), y, c.z - c.nz * d];
  }
  eta(s, y) { const z = this.plan(s).z, b = this.bot(z), l = this.line(z), t = this.top(z); return y < l ? .5 * (y - b) / (l - b) : .5 + .5 * (y - l) / (t - l); }
  on(s, y, sd = 1, o = 0) { return this.at(s, clamp(this.eta(s, y), 0, 1), sd, o); }
  edge(s) { return this.at(s, 2); }
}

// ---------- mesh of the painted body at a chosen density
const uniq = (a, d = .004) => a.sort((x, y) => x - y).filter((v, i, A) => !i || v - A[i - 1] > d);
export function bodyMesh(H, K, fine) { // K: atlas (uv lookups)
  const T = H.T, { hw, h2, back, ra } = H, body = new Skin(), door = new Skin(), gls = new Skin(), dgl = new Skin(), W = T.wind, bed = T.bed, [d0, d1] = T.door, ref = [0, .55, 0];
  const st = fine ? .085 : .3, ss = []; for (let s = 0; s < H.len; s += st) ss.push(s); ss.push(H.len); if (fine) for (const c of [H.sz(h2 - T.cap[0] * .6), H.sz(back + T.cap[2] * .6)]) for (let k = -5; k <= 5; k++) ss.push(clamp(c + k * .04, 0, H.len)); const Q = uniq(ss, st * .3); if (Q[Q.length - 1] < H.len) Q[Q.length - 1] = H.len; const rows = fine ? [0, .03, .07, .105, .125, .135, .16, .22, .3, .4, .46, .488, .4975, .5025, .512, .54, .6, .7, .82, .92, 1, 1.25, 1.5, 1.75, 2] : [0, .12, .3, .5, .52, .75, 1, 1.5, 2];
  const lowY = (T.sillY || T.y0 + .1);
  // side doors swing with everything inside this window; the drawn door mask decides the exact edge
  const zi = z => z < d0 + .12 && z > d1 - .12, hinge = [H.at(H.sz(d0), .7)[0] - .02, 0, d0], rel = (S, P, uv, o) => { const q = P.map(r => r.map(p => [p[0] - hinge[0], p[1], p[2] - d0])); S.sheet(q, uv, o); };
  for (const sd of [1, -1]) { const P = Q.map(s => rows.map(e => H.at(s, e, sd))), uv = (i, j) => K.ring(Q[i], P[i][j][1]), N = normals(P, ref); body.sheet(P, uv, { N, part: sd > 0 ? 1 : 3 }); if (sd > 0) { const z = Q.map(s => H.plan(s).z); rel(door, P, uv, { N, part: 2, use: i => zi((z[i] + z[i + 1]) / 2) }); } }
  // bonnet and boot: ribs from edge to edge, bowed to meet the screens
  const FX = fine ? [-1, -.97, -.9, -.8, -.7, -.64, -.58, -.45, -.3, -.15, 0, .15, .3, .45, .58, .64, .7, .8, .9, .97, 1] : [-1, -.7, 0, .7, 1], sc = H.sz(W.cowl - W.sweepF), sb = H.sz(W.rb + (W.sweepR ?? .1)); H.sc = sc; H.sb = sb;
  const zF = H.edge(0)[2], zB = H.edge(H.len)[2]; H.zF = zF; H.zB = zB;
  const hood = (s, f) => { const e = H.edge(s), w = Math.abs(e[0]) / hw, k = smooth(.1, .8, w), t = clamp((s - 0) / sc, 0, 1), b = W.sweepF * smooth(.35, 1, t); return [e[0] * f, e[1] + (T.crown ?? .045) * k * (1 - Math.abs(f) ** 2.2) + (T.bulge ?? .014) * smooth(.72, .6, Math.abs(f)) * smooth(0, .4, t) * k, e[2] + b * (1 - Math.abs(f) ** 2.4)]; };
  const boot = (s, f) => { const e = H.edge(s), w = Math.abs(e[0]) / hw, k = smooth(.1, .8, w), t = clamp((H.len - s) / (H.len - sb), 0, 1), b = (W.sweepR ?? .1) * smooth(.35, 1, t); return [e[0] * f, e[1] + (T.crownR ?? .022) * k * (1 - Math.abs(f) ** 2.2), e[2] - b * (1 - Math.abs(f) ** 2.4)]; };
  H.hood = hood; H.boot = boot; const sig = z => zF - z; H.cowlS = sig(W.cowl);
  { const q = uniq([...Q.filter(s => s < sc), sc], .02); if (sc - q[q.length - 1] > 0) q[q.length - 1] = sc; const P = q.map(s => FX.map(f => hood(s, f))); body.sheet(P, (i, j) => K.top(sig(P[i][(FX.length - 1) / 2][2]), Math.abs(P[i][j][0])), { ref }); }
  // cabin
  const y0 = hood(sc, 0)[1], y1 = boot(sb, 0)[1], C = new THREE.CatmullRomCurve3([V(0, y0, W.cowl), ...W.line.map(([z, y]) => V(0, y, z)), V(0, y1, W.rb)], false, 'centripetal'), ns = fine ? 46 : 12, cl = C.getLength(), rT = W.tum ?? .34, rr = W.roll ?? .07, cw = W.crown ?? .055; H.C = C; H.roofS = H.cowlS + cl;
  const eY = z => { const p = H.edge(H.sz(z)); return [p[0], p[1]]; }, sec = u => { // cross-section at station u of the centre line
    const c = C.getPointAt(u), g = C.getTangentAt(u), fr = Math.max(0, g.y), re = Math.max(0, -g.y), k0 = u < .5 ? smooth(0, .22, u) : smooth(1, .85, u), sw = (u < .5 ? W.sweepF * (u < .02 ? 1 : lerp(1, clamp(fr * 1.9, 0, 1), smooth(0, .12, u))) : -(W.sweepR ?? .1) * (u > .98 ? 1 : lerp(1, clamp(re * 1.6, 0, 1), smooth(1, .88, u)))), ze = c.z - sw, [bx, by] = eY(ze), base = u < .5 ? y0 - by : y1 - by, yr = Math.max(by, c.y - lerp(base, cw, k0)), h = yr - by, xr = bx - (rT * h + (W.cur ?? .10) * h * h); return { c, ze, bx, by, yr, h, xr };
  }; H.sec = sec;
  const wl = fine ? [0, .06, .16, .3, .45, .6, .75, .88, 1] : [0, .5, 1], ro = fine ? [.2, .4, .5, .6, .8, 1] : [.5, 1], tp = fine ? [.9, .76, .6, .42, .22, 0] : [.5, 0], nw = wl.length + (fine ? 2 : 0); // wall, rolled rail, top
  const half = (u, sd) => { const a = sec(u), r = Math.min(rr, a.h * .45 + .004), k = Math.max(1e-4, 1 - r / Math.max(a.h, 1e-4)), wall = v => { const h = a.h * v; return [a.bx - (rT * h + (W.cur ?? .10) * h * h) + (W.barrel ?? .012) * Math.sin(v * Math.PI), a.by + h, a.ze]; }, top = f => [a.xr * f, a.yr + (a.c.y - a.yr) * (1 - f ** 2.3), a.ze + (a.c.z - a.ze) * (1 - f ** 2.4)], fk = 1 - r * 1.25 / Math.max(a.xr, .1), A = wall(k), B = wall(1), D = top(fk), o = []; for (const v of wl) o.push(wall(v * k)); for (const t of ro) o.push([0, 1, 2].map(i => (1 - t) ** 2 * A[i] + 2 * t * (1 - t) * B[i] + t * t * D[i])); for (const f of tp) o.push(top(f * fk)); return o.map(p => [p[0] * sd, p[1], p[2]]); };
  H.half = half; const U = []; for (let i = 0; i <= ns; i++) U.push(i / ns); if (fine) U.push(.012, .988); U.sort((a, b) => a - b); const M = half(0, 1).length - 1, gu = W.glass || {}, uF = [0, gu.f ?? .36], uR = [gu.r ?? .74, 1], nR = nw + 0;
  for (const sd of [1, -1]) {
    const P = U.map(u => half(u, sd)), N = normals(P, [0, .9, (W.cowl + W.rb) / 2]), side = (i, j) => K.ring(H.sz(P[i][j][2]), P[i][j][1]), tops = (i, j) => K.top(H.cowlS + U[i] * cl, Math.abs(P[i][j][0]));
    body.sheet(P, side, { N, part: sd > 0 ? 1 : 3, use: (i, j) => j < nR }); body.sheet(P, tops, { N, use: (i, j) => j >= nR }); const zm = i => (P[i][0][2] + P[i + 1][0][2]) / 2; if (sd > 0) rel(door, P, side, { N, part: 2, use: (i, j) => j < nR && zi(zm(i)) });
    const G = { N, off: -.007 }, z0 = [0, 0], dr = i => zm(i) < d0 + .02 && zm(i) > d1; gls.sheet(P, () => z0, { ...G, use: (i, j) => j < wl.length - 1 && !(sd > 0 && dr(i)) || j >= nR && (U[i + 1] <= uF[1] + .03 || U[i] >= uR[0] - .03) }); if (sd > 0) rel(dgl, P, () => z0, { ...G, use: (i, j) => j < wl.length - 1 && dr(i) });
  }
  if (!bed && !T.box) { const q = uniq([sb, ...Q.filter(s => s > sb)], .02), P = q.map(s => FX.map(f => boot(s, f))); body.sheet(P, (i, j) => K.top(H.roofS + Math.max(0, W.rb - P[i][(FX.length - 1) / 2][2]), Math.abs(P[i][j][0])), { ref }); }
  return { body, door, gls, dgl, hinge };
}
export { Skin, normals };
void Geo; void finish; void coarse; void grid; void TAU;
