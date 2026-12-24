// Qamar Bay: an original street grid with five districts, a seafront, a harbour and hills.
import * as THREE from 'three';
import { Geo, rng, clamp, lerp, smooth, hyp, mat4, TAU, shade } from './core.js';
import { makeMaterials, SHOPS } from './textures.js';

export const P = 76, NX = 9, NZ = 7, ROAD = 8, LANE = 2.9, HALF = 30;
export const nodeX = i => (i - 4) * P, nodeZ = j => (j - 3) * P;
export const blockX = i => (i - 3.5) * P, blockZ = j => (j - 2.5) * P;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
export const okNode = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ;
export const POI = {
  home: { x: -62, z: 218, name: 'Home' }, garage: { x: 190, z: 57, door: 66, name: "Samir's Garage" }, clinic: { x: -38, z: -86, name: 'Clinic' }, station: { x: -114, z: -10, name: 'Police station' },
  tower: { x: -190, z: 38, name: 'Clock square' }, light: { x: 0, z: 338, name: 'Old lighthouse' }, park: { x: -38, z: 114, name: 'Orange Tree Park' }, yard: { x: 228, z: 190, name: 'Container yard' }
};
export function district(i, j) {
  if (j <= 0 || (j === 1 && (i < 2 || i > 5))) return 'villas';
  if (i >= 6 && j >= 3) return 'harbor';
  if (i <= 2 && j >= 2 && j <= 4) return 'old';
  if (i >= 3 && i <= 5 && j >= 1 && j <= 2) return 'down';
  return 'new';
}
export const DNAME = { villas: 'Zaytoun Heights', harbor: 'Mina Harbour', old: 'Old Quarter', down: 'Silver Mile', new: 'New Qamar', sea: 'The Corniche' };
export function areaName(x, z) { if (z > 236) return DNAME.sea; const i = clamp(Math.floor(x / P + 4), 0, 7), j = clamp(Math.floor(z / P + 3), 0, 5); return DNAME[district(i, j)]; }

export class City {
  constructor(scene) {
    this.scene = scene; this.M = makeMaterials(); this.chunks = new Map(); this.grid = new Map(); this.props = []; this.kinds = {}; this.ramps = []; this.park = []; this.vendors = []; this.time = 0; this.boxes = [];
    const R = this.R = rng(2024);
    this.ground(); this.roads();
    for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NZ - 1; j++) this.block(i, j, R);
    this.edges(R); this.coast(R); this.hills(R); this.signals(); this.finish(R);
  }
  // ---- builders
  B(mat, x, z) { const k = mat + '|' + Math.floor((x + 380) / 152) + '|' + Math.floor((z + 304) / 152); let g = this.chunks.get(k); if (!g) this.chunks.set(k, g = new Geo()); return g; }
  solid(x0, x1, z0, z1, h = 99, y0 = 0) { const o = { x0, x1, z0, z1, h, y0 }; this.boxes.push(o); this.put(o, x0, x1, z0, z1); return o; }
  post(x, z, r, h = 3) { const o = { c: 1, x, z, r, h, y0: 0 }; this.put(o, x - r, x + r, z - r, z + r); return o; }
  put(o, x0, x1, z0, z1) { for (let a = Math.floor(x0 / 16); a <= Math.floor(x1 / 16); a++) for (let b = Math.floor(z0 / 16); b <= Math.floor(z1 / 16); b++) { const k = a * 1000 + b; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(o); } }
  near(x, z, r, fn) {
    const id = this.qid = (this.qid || 0) + 1;
    for (let a = Math.floor((x - r) / 16); a <= Math.floor((x + r) / 16); a++) for (let b = Math.floor((z - r) / 16); b <= Math.floor((z + r) / 16); b++) { const l = this.grid.get(a * 1000 + b); if (l) for (const o of l) if (o.q !== id) { o.q = id; fn(o); } }
  }
  // Pushes a circle out of everything solid. Calls hit(nx,nz,depth,obj).
  collide(p, r, y, hit) {
    let any = false;
    this.near(p.x, p.z, r + .1, o => {
      if (o.off || y > o.h - .32 || y + 1.2 < o.y0) return; let nx, nz, d;
      if (o.c) { const dx = p.x - o.x, dz = p.z - o.z, l = hyp(dx, dz) || .001; d = r + o.r - l; if (d <= 0) return; nx = dx / l; nz = dz / l; }
      else {
        const qx = clamp(p.x, o.x0, o.x1), qz = clamp(p.z, o.z0, o.z1), dx = p.x - qx, dz = p.z - qz, l = hyp(dx, dz);
        if (l > r) return;
        if (l > 1e-5) { nx = dx / l; nz = dz / l; d = r - l; }
        else { const a = p.x - o.x0, b = o.x1 - p.x, c = p.z - o.z0, e = o.z1 - p.z, m = Math.min(a, b, c, e); nx = nz = 0; if (m === a) nx = -1; else if (m === b) nx = 1; else if (m === c) nz = -1; else nz = 1; d = m + r; }
      }
      if (hit && hit(nx, nz, d, o) === false) return;
      p.x += nx * d; p.z += nz * d; any = true;
    });
    return any;
  }
  // distance along a ray before a tall building blocks it (for camera and line of sight)
  ray(x, y, z, dx, dy, dz, max) {
    let best = max; const n = Math.ceil(max / 12), id = this.qid = (this.qid || 0) + 1;
    for (let s = 0; s <= n; s++) { const px = x + dx * max * s / n, pz = z + dz * max * s / n; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.grid.get((Math.floor(px / 16) + a) * 1000 + Math.floor(pz / 16) + b); if (l) for (const o of l) { if (o.q === id || o.c || o.off || o.h < 2) continue; o.q = id;
      let t0 = 0, t1 = best; const ax = (v, d, lo, hi) => { if (Math.abs(d) < 1e-6) return v > lo && v < hi; let p = (lo - v) / d, q = (hi - v) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); return t0 <= t1; };
      if (ax(x, dx, o.x0, o.x1) && ax(y, dy, o.y0, o.h) && ax(z, dz, o.z0, o.z1) && t0 > 0) best = Math.min(best, t0); } } }
    return best;
  }
  clear(x0, z0, x1, z1) { const d = hyp(x1 - x0, z1 - z0); return d < .1 || this.ray(x0, 1.5, z0, (x1 - x0) / d, 0, (z1 - z0) / d, d) >= d - .5; }
  groundAt(x, z, y = 0) {
    let g = 0;
    if (z > 236) { if (Math.abs(x) < 4.2 && z > 249) g = .45; else if (z < 250) g = .15; else g = lerp(.15, -1.1, clamp((z - 250) / 45, 0, 1)); if (z > 249 && z < 251 && Math.abs(x) < 4.2) g = .3; }
    else if (x < -312 || x > 312 || z < -236) g = .15;
    else { const u = Math.abs(((x + 4.5 * P) % P + P) % P - P / 2), v = Math.abs(((z + 3.5 * P) % P + P) % P - P / 2); if (u > ROAD && v > ROAD) g = .15; }
    for (const r of this.ramps) { const dx = x - r.x, dz = z - r.z, f = dx * r.s + dz * r.c, s = dx * r.c - dz * r.s; if (Math.abs(s) < r.w / 2 && f > -r.l / 2 && f < r.l / 2) { const h = (f / r.l + .5) * r.h; if (h < y + .7) g = Math.max(g, h); } }
    return g;
  }
  stand(x, z, y) { let g = this.groundAt(x, z, y); this.near(x, z, .2, o => { if (!o.off && o.h < 2.6 && y >= o.h - .34 && (o.c ? hyp(x - o.x, z - o.z) < o.r + .1 : x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1)) g = Math.max(g, o.h); }); return g; }
  isRoad(x, z) { return this.groundAt(x, z) === 0; }
  // ---- traffic signals: 0 green 1 amber 2 red, axis 0 = north/south
  signal(i, j, axis) { const t = (this.time + (i * 5 + j * 7)) % 24, a = t < 9 ? 0 : t < 11 ? 1 : 2, b = t < 12 ? 2 : t < 21 ? 0 : t < 23 ? 1 : 2; return axis ? b : a; }

  // ---- world pieces
  ground() {
    for (let x = -320; x < 320; x += 40) for (let z = -244; z < 236; z += 40) this.B('road', x + 20, z + 20).flat(x, z, x + 40, Math.min(z + 40, 236), 0, '#8d8a88', 9);
  }
  roads() {
    const W = '#e9e4d6', Y = '#e0b04c', y = .012, m = (x0, z0, x1, z1, c) => this.B('mark', (x0 + x1) / 2, (z0 + z1) / 2).flat(x0, z0, x1, z1, y, c);
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const X = nodeX(i), Z = nodeZ(j);
      if (j < NZ - 1) { for (let z = Z + 15; z < Z + P - 14; z += 6) m(X - .09, z, X + .09, z + 3, Y); for (const s of [-1, 1]) m(X + s * 5.3 - .05, Z + 14, X + s * 5.3 + .05, Z + P - 14, W); m(X - 5.2, Z + 13, X, Z + 13.4, W); m(X, Z + P - 13.4, X + 5.2, Z + P - 13, W); }
      if (i < NX - 1) { for (let x = X + 15; x < X + P - 14; x += 6) m(x, Z - .09, x + 3, Z + .09, Y); for (const s of [-1, 1]) m(X + 14, Z + s * 5.3 - .05, X + P - 14, Z + s * 5.3 + .05, W); m(X + 13, Z, X + 13.4, Z + 5.2, W); m(X + P - 13.4, Z - 5.2, X + P - 13, Z, W); }
      for (const s of [-1, 1]) for (let k = -7; k < 7.5; k += 1.4) { if (okNode(i, j + s)) m(X + k - .35, Z + s * 10.5 - 1.3, X + k + .35, Z + s * 10.5 + 1.3, W); if (okNode(i + s, j)) m(X + s * 10.5 - 1.3, Z + k - .35, X + s * 10.5 + 1.3, Z + k + .35, W); }
    }
  }
  slab(x0, z0, x1, z1, tint = '#efe9df') {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, C = '#cfc8ba', g = this.B('prop', cx, cz); this.B('pave', cx, cz).flat(x0, z0, x1, z1, .15, tint, 4);
    g.quad([x0, 0, z1], [x1, 0, z1], [x1, .15, z1], [x0, .15, z1], C); g.quad([x1, 0, z1], [x1, 0, z0], [x1, .15, z0], [x1, .15, z1], C); g.quad([x1, 0, z0], [x0, 0, z0], [x0, .15, z0], [x1, .15, z0], C); g.quad([x0, 0, z0], [x0, 0, z1], [x0, .15, z1], [x0, .15, z0], C);
  }
  // A building: textured walls, shopfront strip, roof, parapet, clutter, balconies.
  building(x0, z0, x1, z1, floors, kind, tint, o = {}) {
    const R = this.R, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, FH = kind === 'tin' ? 4 : 3.3, y0 = o.y0 ?? .15, gh = o.shop ? 4 : 0, H = y0 + gh + floors * FH, W = this.B(kind, cx, cz), G = this.B('prop', cx, cz), ou = R.int(0, 3) / 4, ov = R.int(0, 3) / 4;
    const sides = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]];
    sides.forEach(([ax, az, bx, bz], si) => {
      const len = Math.abs(bx - ax) + Math.abs(bz - az), bays = Math.max(1, Math.round(len / 3.6)), nx = Math.sign(-(bz - az)), nz = Math.sign(bx - ax), dx = (bx - ax) / len, dz = (bz - az) / len;
      W.quad([ax, y0 + gh, az], [bx, y0 + gh, bz], [bx, H, bz], [ax, H, az], tint, [ou, ov, ou + bays / 4, ov + floors / 4]);
      if (gh) {
        const n = Math.max(1, Math.round(len / 7.5)); for (let k = 0; k < n; k++) {
          const s = R() < .16 ? 7 : R.int(0, 6), u = (s % 2) / 2, v = 1 - (s >> 1) / 4, a = len * k / n, b = len * (k + 1) / n; this.B('shop', cx, cz).quad([ax + dx * a, y0, az + dz * a], [ax + dx * b, y0, az + dz * b], [ax + dx * b, y0 + gh, az + dz * b], [ax + dx * a, y0 + gh, az + dz * a], '#ffffff', [u + .002, v - .248, u + .498, v - .002]);
          if (s < 7 && R() < .6) { const c = SHOPS[s][2], w = (b - a) * .92, mx = ax + dx * (a + b) / 2, mz = az + dz * (a + b) / 2, st = 7; for (let q = 0; q < st; q++) { const p = -w / 2 + w * q / st, r = p + w / st, f = q % 2 ? '#f6eedd' : c, A = [mx + dx * p + nx * .05, y0 + 2.95, mz + dz * p + nz * .05], Bq = [mx + dx * r + nx * .05, y0 + 2.95, mz + dz * r + nz * .05]; const oA = [A[0] + nx * 1.3, y0 + 2.45, A[2] + nz * 1.3], oB = [Bq[0] + nx * 1.3, y0 + 2.45, Bq[2] + nz * 1.3]; const L = this.B('leaf', cx, cz); L.quad(oA, oB, Bq, A, f, [0, 0, 0, 0]); L.quad([oA[0], oA[1] - .22, oA[2]], [oB[0], oB[1] - .22, oB[2]], oB, oA, f, [0, 0, 0, 0]); } }
        }
        G.box(cx, y0 + gh - .1, cz, x1 - x0 + .5, .22, z1 - z0 + .5, shade(tint, .92));
      }
      if (o.balcony) for (let k = 0; k < bays; k++) if (R() < o.balcony) { const f0 = R.int(0, 1); for (let f = f0; f < floors; f++) { const a = len * (k + .5) / bays, y = y0 + gh + f * FH + .02, w = len / bays * .86, px = ax + dx * a + nx * .55, pz = az + dz * a + nz * .55, sx = Math.abs(dx) * w + Math.abs(nx) * 1.1, sz = Math.abs(dz) * w + Math.abs(nz) * 1.1; G.box(px, y, pz, sx, .12, sz, '#e9e2d4'); G.box(px + nx * .52, y + .12, pz + nz * .52, Math.abs(dx) * w + Math.abs(nx) * .06, .85, Math.abs(dz) * w + Math.abs(nz) * .06, o.rail || '#5d6a68'); if (R() < .22) { const c = R.pick(['#d6455f', '#e8c04f', '#f4f0e6', '#2f8f9a']); G.box(px + nx * .57, y + .3, pz + nz * .57, Math.abs(dx) * .9 + .03, .7, Math.abs(dz) * .9 + .03, c); } } }
      if (o.bay && R() < o.bay) { const a = len * R.range(.25, .75), px = ax + dx * a + nx * .5, pz = az + dz * a + nz * .5, y = y0 + gh + FH * (floors > 2 ? 1 : .1), sx = Math.abs(dx) * 2.4 + Math.abs(nx), sz = Math.abs(dz) * 2.4 + Math.abs(nz); G.box(px, y, pz, sx, 2.7, sz, '#6d4527'); G.box(px, y + 2.7, pz, sx + .3, .18, sz + .3, '#4d2f1a'); G.box(px, y - .25, pz, sx * .8, .25, sz * .8, '#4d2f1a'); for (let q = 0; q < 3; q++) G.box(px + nx * .02, y + .5 + q * .7, pz + nz * .02, sx + .03, .1, sz + .03, '#8d6038'); }
    });
    G.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], o.roof || '#b8ab97');
    if (!o.noPar) { const t = .25, h = o.par ?? .7, c = shade(tint, .97); G.box(cx, H - .15, z1, x1 - x0 + .5, h, t + .25, c); G.box(cx, H - .15, z0, x1 - x0 + .5, h, t + .25, c); G.box(x0, H - .15, cz, t + .25, h, z1 - z0 + .5, c); G.box(x1, H - .15, cz, t + .25, h, z1 - z0 + .5, c); }
    if (!o.bare) for (let k = R.int(1, 3); k--;) { const px = R.range(x0 + 2, x1 - 2), pz = R.range(z0 + 2, z1 - 2), q = R(); if (q < .4) { G.cyl(px, H + .5, pz, .8, .8, 1.5, 10, R.pick(['#e6e2d8', '#4a7fa5', '#e6e2d8'])); G.box(px, H, pz, 1.2, .5, 1.2, '#7d7568'); } else if (q < .7) G.box(px, H, pz, 1.8, 1, 1.2, '#c9c7c0'); else { G.cyl(px, H, pz, .05, .05, 1.1, 5, '#888'); G.dome(px, H + 1, pz, .6, -.25, '#d9d9d4', 10, 2); } }
    this.solid(x0, x1, z0, z1, H); return H;
  }
  tree(x, z, type, s = 1, solid = true) {
    const R = this.R, y = this.groundAt(x, z), g = this.B('leaf', x, z), T = this.B('prop', x, z);
    if (type === 'palm') {
      const h = R.range(6.5, 9) * s, lx = R.range(-.6, .6), lz = R.range(-.6, .6); let q = [x, y, z]; for (let k = 1; k <= 5; k++) { const t = k / 5, n = [x + lx * t * t, y + h * t, z + lz * t * t]; T.cyl(q[0], q[1], q[2], .24 - t * .07, .27 - t * .07, h / 5, 7, k % 2 ? '#8f7250' : '#7f6445', false); q = n; }
      for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + R() * .3, dr = k % 2 ? .75 : 1.05, L = R.range(2.5, 3.2) * s, c = R.pick(['#5f7d35', '#6f8f3c', '#4f6e30']), s1 = Math.sin(a), c1 = Math.cos(a); let pr = [q[0], q[1], q[2]], pw = .1; for (let m = 1; m <= 4; m++) { const t = m / 4, r = L * t, yy = q[1] + .9 * t - t * t * 2.1 * dr, w = [.42, .5, .36, .03][m - 1], n = [q[0] + s1 * r, yy, q[2] + c1 * r]; for (const sd of [-1, 1]) { const e = (p, w) => [p[0] + c1 * w * sd, p[1] - w * .45, p[2] - s1 * w * sd]; const u = t; g.quad(pr, n, e(n, w), e(pr, pw), shade(c, sd > 0 ? 1 : .8), [u - .25, 0, u, 0]); } pr = n; pw = w; } }
      T.dome(q[0], q[1] - .3, q[2], .35, .4, '#8a5c2a', 6, 2);
    } else if (type === 'cypress') { T.cyl(x, y, z, .14, .12, 1, 6, '#6b5138'); g.cyl(x, y + .7, z, .85 * s, .7 * s, 2.4 * s, 8, '#3d5a34', false); g.cyl(x, y + .7 + 2.4 * s, z, .7 * s, .05, 4 * s, 8, '#44643a', false); }
    else {
      const h = R.range(1.8, 2.6) * s; T.cyl(x, y, z, .2, .13, h + .6, 7, '#7a5c40'); const cs = type === 'orange' ? ['#4c7a34', '#5a8a3c', '#437030'] : ['#7d8f58', '#6c804b', '#8a9b66'];
      for (let k = 0; k < 5; k++) { const r = R.range(.95, 1.4) * s, ico = new THREE.IcosahedronGeometry(r, 1), a = ico.attributes.position; for (let v = 0; v < a.count; v++) { const f = 1 + .16 * Math.sin(a.getX(v) * 7 + a.getY(v) * 5 + k * 3) * Math.cos(a.getZ(v) * 6); a.setXYZ(v, a.getX(v) * f, a.getY(v) * f * .8, a.getZ(v) * f); } const ua = ico.attributes.uv; for (let v = 0; v < ua.count; v++) ua.setXY(v, .35, 0); g.add(ico, mat4(x + (k ? R.range(-.9, .9) : 0) * s, y + h + R.range(.3, 1.5) * s, z + (k ? R.range(-.9, .9) : 0) * s), cs[k % 3]); }
      if (type === 'orange') for (let k = 0; k < 9; k++) { const a = R() * TAU, b = R.range(-.3, .7); T.add(new THREE.IcosahedronGeometry(.13, 0), mat4(x + Math.sin(a) * 1.42 * s, y + h + .8 * s + b * .6, z + Math.cos(a) * 1.42 * s), '#f08a24'); }
    }
    if (solid) this.post(x, z, .28, 5);
  }
  prop(kind, x, z, ry = 0, r = .25) { (this.kinds[kind] ||= []).push({ kind, x, z, ry, r, y: this.groundAt(x, z), alive: true }); }
  street(i, j, R, type) {
    const cx = blockX(i), cz = blockZ(j);
    for (let s = 0; s < 4; s++) {
      const [nx, nz] = DIRS[s], tx = -nz, tz = nx, at = (o, d) => [cx + nx * d + tx * o, cz + nz * d + tz * o];
      for (const o of [-14, 14]) { const [x, z] = at(o, 29.2); this.prop('lamp', x, z, Math.atan2(nx, nz)); }
      for (const o of [-21, 0, 21]) if (type && R() < .75) { const [x, z] = at(o + R.range(-1, 1), 28.7); this.tree(x, z, type === 'mix' ? R.pick(['olive', 'orange', 'palm']) : type, .85); }
      if (R() < .5) { const [x, z] = at(-7, 29.2); this.prop('hydrant', x, z, 0, .2); } if (R() < .8) { const [x, z] = at(8, 29); this.prop('bin', x, z, Math.atan2(nx, nz), .3); } if (R() < .6) { const [x, z] = at(-4 + R() * 2, 28.6); this.prop('bench', x, z, Math.atan2(-nx, -nz), .5); }
      for (const o of [-15.5, -8, 6, 14]) if (R() < .42) { const [x, z] = at(o, 31.4); this.park.push({ x, z, yaw: Math.atan2(tx, tz) + (Math.PI), d: district(i, j) }); }
    }
  }
  wallRow(x0, z0, x1, z1, h, c) { this.B('prop', (x0 + x1) / 2, (z0 + z1) / 2).box((x0 + x1) / 2, .15, (z0 + z1) / 2, x1 - x0, h, z1 - z0, c); this.solid(x0, x1, z0, z1, h + .15); }
  block(i, j, R) {
    const cx = blockX(i), cz = blockZ(j), d = district(i, j), S = 26, G = this.B('prop', cx, cz), key = i + ',' + j; this.slab(cx - HALF, cz - HALF, cx + HALF, cz + HALF, d === 'old' ? '#e8d9bd' : d === 'harbor' ? '#c9c5bd' : '#efeae2');
    this.street(i, j, R, { old: 'olive', down: 'palm', villas: 'mix', new: 'orange', harbor: null }[d]);
    if (key === '3,4') return this.parkBlock(cx, cz, R); if (key === '1,3') return this.square(cx, cz, R); if (key === '5,4' || key === '1,1') return this.fuel(cx, cz, R); if (key === '6,3') return this.garage(cx, cz, R); if (key === '6,5' || key === '7,5') return this.yard(cx, cz, R);
    if (key === '3,1') { this.building(cx - S, cz - 8, cx + S, cz + 18, 4, 'office', '#f4f6f4', { par: 1 }); G.box(cx, .15, cz + 20.5, 12, 3.4, 5, '#e9eeee'); this.solid(cx - 6, cx + 6, cz + 18, cz + 23, 3.5); for (const [w, h] of [[2.6, .8], [.8, 2.6]]) G.box(cx, 11.5 - h / 2, cz + 18.1, w, h, .3, '#d6455f'); this.car(cx, cz - 17, R); return; }
    if (key === '2,2') { this.building(cx - S, cz - 22, cx + S, cz + 14, 3, 'stone', '#dfe3e6', { par: 1.4 }); G.box(cx, .15, cz + 16.5, 14, 4.2, 5, '#c7ced4'); this.solid(cx - 7, cx + 7, cz + 14, cz + 19, 4.4); G.box(cx, 4.35, cz + 19.2, 9, 1.1, .3, '#24476b'); for (const s of [-1, 1]) G.cyl(cx + s * 5.6, .15, cz + 19.6, .4, .35, 4.2, 10, '#eef0f0'); return; }
    if (d === 'old') {
      const cuts = [-S, R.range(-10, -4), R.range(8, 13), S], tn = ['#f0dfba', '#e6cfa2', '#f3e6cb', '#ddc496', '#ead2b4'], al = 1.6;
      for (let a = 0; a < 3; a++) { const zc = R.range(-5, 5); for (const [z0, z1] of [[-S, zc - al], [zc + al, S]]) { const x0 = cx + cuts[a] + (a ? al : 0), x1 = cx + cuts[a + 1] - (a < 2 ? al : 0), f = R.int(1, 3), H = this.building(x0, cz + z0, x1, cz + z1, f, 'stone', R.pick(tn), { shop: R() < .75, bay: .6, par: .9 }); if (R() < .28) { const r = Math.min(x1 - x0, z1 - z0) * .3; G.cyl((x0 + x1) / 2, H, cz + (z0 + z1) / 2, r, r, 1, 14, '#e9d9b8', false); G.dome((x0 + x1) / 2, H + 1, cz + (z0 + z1) / 2, r, r * .95, R.pick(['#2c8c8f', '#e3cfa4', '#c0643f'])); } } }
      for (const a of [1, 2]) for (const zz of [-S + 3, S - 3]) { G.box(cx + cuts[a], 4, cz + zz, al * 2, .9, 1.6, '#d8c193'); }
    } else if (d === 'down') {
      const n = R.int(0, 2); const lots = n === 0 ? [[-S, -S, S, S]] : n === 1 ? [[-S, -S, -2, S], [2, -S, S, S]] : [[-S, -S, S, -2], [-S, 2, S, S]];
      for (const [x0, z0, x1, z1] of lots) { const k = R.pick(['glass', 'glass', 'office', 'modern']), t = R.pick(['#ffffff', '#f2e6d4', '#dfeef0', '#ffe9da']), f = R.int(2, 4); let H = this.building(cx + x0, cz + z0, cx + x1, cz + z1, f, 'office', t, { shop: true, bare: true }); const m = R.range(3, 6), f2 = R.int(7, 17); H = this.building(cx + x0 + m, cz + z0 + m, cx + x1 - m, cz + z1 - m, f2, k, t, { y0: H, par: 1.2 }); const mx = cx + (x0 + x1) / 2, mz = cz + (z0 + z1) / 2; if (R() < .6) { G.box(mx, H, mz, (x1 - x0) * .4, 4, (z1 - z0) * .4, shade(t, .85)); G.cyl(mx, H + 4, mz, .3, .06, 12, 6, '#c33'); } }
    } else if (d === 'villas') {
      this.B('grass', cx, cz).flat(cx - S, cz - S, cx + S, cz + S, .165, '#ffffff', 5);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const x = cx + sx * 13, z = cz + sz * 12, w = R.range(6, 7.5), dd = R.range(5, 6.5), f = R.int(1, 2), t = R.pick(['#fff6e8', '#f7dcc4', '#e9efe6', '#f3e3b8', '#f6cfc0']), H = this.building(x - w, z - dd, x + w, z + dd, f, 'stucco', t, { bare: true, noPar: true, balcony: f > 1 ? .3 : 0, rail: '#f4efe4' });
        if (R() < .65) { const rc = '#b5553a', e = .7, r = 2.3, A = [x - w - e, H, z + dd + e], B = [x + w + e, H, z + dd + e], C = [x + w + e, H, z - dd - e], D = [x - w - e, H, z - dd - e], E = [x - w * .45, H + r, z], F = [x + w * .45, H + r, z]; G.quad(A, B, F, E, rc); G.quad(C, D, E, F, shade(rc, .85)); G.quad(B, C, F, F, shade(rc, .95)); G.quad(D, A, E, E, shade(rc, .9)); } else { G.box(x, H, z, w * 2 + .4, .4, dd * 2 + .4, t); for (let q = 0; q < 5; q++) G.box(x - 2 + q, H + 2.6, z, .12, .12, 6, '#8d6038'); for (const [a, b] of [[-2, -3], [2, -3], [-2, 3], [2, 3]]) G.box(x + a, H, z + b, .14, 2.6, .14, '#8d6038'); }
        G.box(x, .15, z + sz * (dd + .2), 2.6, 2.7, .5, '#fffaf0'); G.box(x, .15, z + sz * (dd + .42), 1.2, 2.2, .14, R.pick(['#2f6f6b', '#7b3f34', '#35618a']));
        this.B('pave', cx, cz).flat(x - 1, Math.min(z + sz * dd, cz + sz * S), x + 1, Math.max(z + sz * dd, cz + sz * S), .18, '#f3e5cf', 4);
        for (let k = 0; k < 2; k++) this.tree(x + R.pick([-1, 1]) * (w + 2), z + R.range(-4, 4), R.pick(['olive', 'orange', 'cypress']), .8);
        if (R() < .3) { this.B('prop', cx, cz).box(cx, .15, z, 7, .12, 4.6, '#efe6d2', 0, '#4cc3cf'); }
      }
      for (const s of [-1, 1]) { for (const q of [-1, 1]) { this.wallRow(cx + (q < 0 ? -S : 3), cz + s * S - .15, cx + (q < 0 ? -15.5 : 11), cz + s * S + .15, .9, '#e9dcc4'); this.wallRow(cx + s * S - .15, cz + (q < 0 ? -S : 4), cx + s * S + .15, cz + (q < 0 ? -4 : S), .9, '#e9dcc4'); } }
    } else if (d === 'harbor') {
      if (R() < .5) { this.shed(cx - S, cz - S, cx + S, cz - 3, R); this.shed(cx - S, cz + 5, cx + S, cz + S, R); } else { this.shed(cx - S, cz - S, cx - 2, cz + S, R); for (let k = 0; k < 6; k++) this.stack(cx + 8 + (k % 2) * 12, cz - 20 + (k >> 1) * 18, R); }
    } else {
      const v = R() < .5, lots = v ? [[-S, -S, -3, -3], [3, -S, S, -3], [-S, 3, -3, S], [3, 3, S, S]] : [[-S, -S, S, -4], [-S, 4, -3, S], [3, 4, S, S]];
      for (const [a, b, c, e] of lots) { if (R() < .1) { this.B('grass', cx, cz).flat(cx + a, cz + b, cx + c, cz + e, .17, '#fff', 5); for (let k = 0; k < 4; k++) this.tree(cx + R.range(a + 3, c - 3), cz + R.range(b + 3, e - 3), 'mix' && R.pick(['palm', 'orange']), 1); continue; } this.building(cx + a, cz + b, cx + c, cz + e, R.int(2, 6), R.pick(['modern', 'modern', 'stucco', 'office']), R.pick(['#fff2df', '#f5d9c2', '#e2ecea', '#f0e2b8', '#eec9b4', '#dfe4d4']), { shop: R() < .8, balcony: .42, rail: R.pick(['#5d6a68', '#f4efe4', '#7b3f34']) }); }
    }
  }
  car(x, z, R) { for (let k = -2; k <= 2; k++) if (R() < .5) this.park.push({ x: x + k * 5, z, yaw: 0, d: 'new' }); }
  shed(x0, z0, x1, z1, R) { const H = this.building(x0, z0, x1, z1, 2, 'tin', R.pick(['#c8d6d4', '#d9b18e', '#a9bccb', '#e2d5b5']), { bare: true, noPar: true }), G = this.B('prop', (x0 + x1) / 2, (z0 + z1) / 2), zm = (z0 + z1) / 2, r = 2.6, c = '#9aa3a3'; G.quad([x0 - .4, H, z1 + .4], [x1 + .4, H, z1 + .4], [x1 + .4, H + r, zm], [x0 - .4, H + r, zm], c); G.quad([x1 + .4, H, z0 - .4], [x0 - .4, H, z0 - .4], [x0 - .4, H + r, zm], [x1 + .4, H + r, zm], shade(c, .85)); G.quad([x1, H, z1], [x1, H, z0], [x1, H + r, zm], [x1, H + r, zm], c); G.quad([x0, H, z0], [x0, H, z1], [x0, H + r, zm], [x0, H + r, zm], c); for (let x = x0 + 6; x < x1 - 4; x += 10) for (const [z, s] of [[z1, 1], [z0, -1]]) { G.box(x, .15, z + s * .06, 5, 4.6, .2, '#4d6f7a'); for (let q = 0; q < 5; q++) G.box(x, .6 + q * .8, z + s * .1, 5, .06, .2, '#38535c'); } }
  stack(x, z, R, n = R.int(1, 3)) { const G = this.B('prop', x, z); for (let k = 0; k < n; k++) { const c = R.pick(['#c04a34', '#2d6f86', '#d99a3a', '#4a7d55', '#8b8d8c', '#7c2f56']); G.box(x, .15 + k * 2.6, z, 6, 2.55, 2.5, c); for (let q = 0; q < 9; q++) G.box(x - 2.8 + q * .7, .2 + k * 2.6, z, .16, 2.4, 2.58, shade(c, .82)); } this.solid(x - 3, x + 3, z - 1.25, z + 1.25, .15 + n * 2.6); }
  yard(cx, cz, R) { for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) if (!(a === 0 && Math.abs(b) < 2) && R() < .82) this.stack(cx + a * 17 + R.range(-1, 1), cz + b * 10, R); for (const s of [-1, 1]) this.crane(cx + s * 20, cz + 24, R); this.ramp(cx, cz + 4, 0, 9, 4, 1.9); }
  crane(x, z) { const G = this.B('prop', x, z), c = '#e08a2c'; for (const a of [-2.5, 2.5]) for (const b of [-1.5, 1.5]) { G.box(x + a, .15, z + b, .5, 20, .5, c); this.post(x + a, z + b, .4, 20); } G.box(x, 19, z, 6, 1.2, 4, c); G.box(x, 20.2, z + 4, 1.4, 1.4, 30, c); G.box(x, 20, z - 7, 3, 3, 3, '#69706f'); G.beam([x, 27, z], [x, 21, z + 17], .15, .15, '#444'); G.beam([x, 27, z], [x, 21, z - 9], .15, .15, '#444'); G.box(x, 20, z, .8, 7, .8, c); }
  ramp(x, z, yaw, l, w, h) { const s = Math.sin(yaw), c = Math.cos(yaw); this.ramps.push({ x, z, s, c, l, w, h }); const p = (f, sd, y) => [x + s * f + c * sd, y, z + c * f - s * sd], G = this.B('prop', x, z), L = l / 2, W = w / 2, k = '#d9803a', y0 = .02; for (let q = 0; q < 6; q++) { const a = -L + l * q / 6, b = a + l / 6; G.quad(p(a, -W, y0 + h * q / 6), p(a, W, y0 + h * q / 6), p(b, W, y0 + h * (q + 1) / 6), p(b, -W, y0 + h * (q + 1) / 6), q % 2 ? k : '#f2e6d0'); G.quad(p(a, W, y0 + h * q / 6), p(a, -W, y0 + h * q / 6), p(b, -W, y0 + h * (q + 1) / 6), p(b, W, y0 + h * (q + 1) / 6), q % 2 ? k : '#f2e6d0'); } for (const sd of [-W, W]) { G.quad(p(-L, sd, 0), p(L, sd, 0), p(L, sd, h), p(-L, sd, .02), '#7b4a28'); G.quad(p(L, sd, 0), p(-L, sd, 0), p(-L, sd, .02), p(L, sd, h), '#7b4a28'); } G.quad(p(L, W, 0), p(L, -W, 0), p(L, -W, h), p(L, W, h), '#5d3820'); G.quad(p(L, -W, 0), p(L, W, 0), p(L, W, h), p(L, -W, h), '#5d3820'); }
  parkBlock(cx, cz, R) {
    const G = this.B('prop', cx, cz); this.B('grass', cx, cz).flat(cx - 26, cz - 26, cx + 26, cz + 26, .165, '#fff', 5); for (const v of [0, 1]) this.B('pave', cx, cz).flat(v ? cx - 26 : cx - 2, v ? cz - 2 : cz - 26, v ? cx + 26 : cx + 2, v ? cz + 2 : cz + 26, .18, '#f3e2c4', 4);
    this.fountain(cx, cz, 5); for (let k = 0; k < 26; k++) { const x = R.range(-24, 24), z = R.range(-24, 24); if (Math.abs(x) > 4 && Math.abs(z) > 4 && hyp(x, z) > 9) this.tree(cx + x, cz + z, R.pick(['orange', 'orange', 'palm', 'olive', 'cypress']), R.range(.8, 1.1)); }
    for (const [x, z, a] of [[7, 3, 0], [-7, 3, 0], [7, -3, Math.PI], [-7, -3, Math.PI]]) this.prop('bench', cx + x, cz + z, a, .5); this.kiosk(cx + 14, cz - 6, 'food'); void G;
  }
  fountain(x, z, r) { const G = this.B('prop', x, z), c = '#eadbb9'; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; G.box(x + Math.sin(a) * r, .15, z + Math.cos(a) * r, .5, .6, r * .42, c, a + Math.PI / 2); } G.cyl(x, .16, z, r - .1, r - .1, .4, 20, '#46b9c4'); G.cyl(x, .15, z, .6, .4, 1.8, 10, c); G.cyl(x, 1.9, z, .5, 1.7, .4, 14, c); G.cyl(x, 2.2, z, 1.5, 1.5, .12, 14, '#7fd8de'); G.cyl(x, 2.2, z, .25, .15, 1, 8, c); this.post(x, z, r + .2, .75); this.fount = { x, z }; }
  square(cx, cz, R) {
    const G = this.B('prop', cx, cz); this.building(cx - 26, cz - 26, cx + 26, cz - 14, 2, 'stone', '#f0dfba', { shop: true, bay: .9, par: .9 }); this.building(cx - 26, cz + 14, cx - 4, cz + 26, 2, 'stone', '#e6cfa2', { shop: true, bay: .9 }); this.building(cx + 4, cz + 14, cx + 26, cz + 26, 3, 'stone', '#f3e6cb', { shop: true, bay: .9 });
    // clock tower
    G.box(cx, .15, cz, 6.4, 1.2, 6.4, '#d8c193'); G.box(cx, 1.3, cz, 4.4, 15, 4.4, '#efdfba'); for (let k = 0; k < 7; k++) G.box(cx, 2.5 + k * 2, cz, 4.48, .55, 4.48, '#b46a48'); G.box(cx, 16.3, cz, 5.2, .5, 5.2, '#d8c193'); G.box(cx, 16.8, cz, 4.2, 4, 4.2, '#f3e6cb'); G.box(cx, 20.8, cz, 5, .4, 5, '#d8c193'); G.dome(cx, 21.2, cz, 2.2, 3, '#2c8c8f'); G.cyl(cx, 24.1, cz, .1, .04, 1.6, 6, '#e8c04f');
    for (const [nx, nz] of DIRS) { const a = Math.atan2(nx, nz), q = (o, y, w, h, c, d) => { const tx = nz, tz = -nx; G.box(cx + nx * d + tx * o, y, cz + nz * d + tz * o, w, h, .06, c, a); }; q(0, 17.3, 2.8, 2.8, '#3a2a1c', 2.12); q(0, 17.45, 2.5, 2.5, '#fff8e6', 2.16); q(0, 18.7, .14, .95, '#2a2018', 2.2); q(.35, 18.62, .75, .14, '#2a2018', 2.2); } this.solid(cx - 3.2, cx + 3.2, cz - 3.2, cz + 3.2, 24);
    for (const [x, z, t] of [[-15, 2, 'food'], [15, 2, 'vest'], [-15, -8, 'juice'], [15, -8, 'food']]) this.kiosk(cx + x, cz + z, t); for (const [x, z] of [[-8, 8], [8, 8], [-8, -9], [8, -9]]) this.tree(cx + x, cz + z, 'orange', .9);
  }
  kiosk(x, z, type) {
    const G = this.B('prop', x, z), L = this.B('leaf', x, z), c = { food: '#c8342f', juice: '#f08a24', vest: '#24476b' }[type]; G.box(x, .15, z, 3, 1.05, 1.6, '#e8dcc4'); G.box(x, 1.2, z, 3.2, .1, 1.9, '#8d6038'); for (const a of [-1.5, 1.5]) for (const b of [-.85, .85]) G.box(x + a, .15, z + b, .1, 2.6, .1, '#6d4527');
    for (let k = 0; k < 6; k++) { const a = x - 1.8 + k * .6, f = k % 2 ? '#f6eedd' : c; L.quad([a, 2.55, z + 1.3], [a + .6, 2.55, z + 1.3], [a + .6, 3.05, z], [a, 3.05, z], f, [0, 0, 0, 0]); L.quad([a, 3.05, z], [a + .6, 3.05, z], [a + .6, 2.55, z - 1.3], [a, 2.55, z - 1.3], f, [0, 0, 0, 0]); }
    if (type === 'food') { G.cyl(x - .8, 1.3, z, .12, .26, .8, 8, '#a5562e'); G.cyl(x + .5, 1.3, z, .3, .3, .2, 8, '#e8c04f'); } else if (type === 'juice') for (let k = 0; k < 8; k++) G.dome(x - 1 + k * .28, 1.3, z + (k % 2 ? .2 : -.2), .15, .18, k % 3 ? '#f08a24' : '#e8d24f', 7, 3); else for (let k = 0; k < 3; k++) G.box(x - .9 + k * .9, 1.3, z, .5, .6, .22, '#2b3d52');
    this.solid(x - 1.55, x + 1.55, z - .85, z + .85, 1.3); this.vendors.push({ x, z, type });
  }
  fuel(cx, cz, R) { const G = this.B('prop', cx, cz); this.building(cx - 24, cz - 24, cx + 8, cz - 10, 1, 'modern', '#fff2df', { shop: true, bare: true }); G.box(cx, 5.2, cz + 8, 30, .9, 16, '#f5efe2'); G.box(cx, 5.35, cz + 8, 30.2, .5, 16.2, '#d6455f'); for (const a of [-10, 10]) for (const b of [3, 13]) { G.box(cx + a, .15, cz + b, .6, 5.1, .6, '#f5efe2'); this.solid(cx + a - .3, cx + a + .3, cz + b - .3, cz + b + .3, 5); } for (const a of [-5, 5]) { G.box(cx + a, .15, cz + 8, 1.4, .2, 5, '#d8d2c4'); for (const b of [-1.3, 1.3]) { G.box(cx + a, .35, cz + 8 + b, .8, 1.7, .6, '#d6455f'); G.box(cx + a, 1.3, cz + 8 + b, .84, .5, .64, '#20303a'); } this.solid(cx + a - .6, cx + a + .6, cz + 5.8, cz + 10.2, 2); } this.car(cx + 2, cz + 19, R); }
  garage(cx, cz, R) {
    const G = this.B('prop', cx, cz), x0 = cx - 8, x1 = cx + 8, z0 = cz + 8, z1 = cz + 26, H = 5.6, c = '#d9803a'; const w = (a, b, d, e) => { G.box((a + b) / 2, .15, (d + e) / 2, b - a, H, e - d, c); this.solid(a, b, d, e, H); };
    w(x0, x0 + .6, z0, z1); w(x1 - .6, x1, z0, z1); w(x0, x1, z0 - .6, z0); w(x0 + .6, x0 + 4, z1 - .6, z1); w(x1 - 4, x1 - .6, z1 - .6, z1); G.box(cx, H + .15, cz + 17, 17, .5, 19, '#8d4a24'); G.box(cx, H - .9, cz + 26.2, 16, 1.6, .6, '#2b2d33'); this.B('board', cx, cz).quad([cx - 3.6, H - .85, cz + 26.55], [cx + 3.6, H - .85, cz + 26.55], [cx + 3.6, H + .6, cz + 26.55], [cx - 3.6, H + .6, cz + 26.55], '#f0b45a', [.82, .56, .98, .6]);
    for (const [wx, ch] of [[-5.5, 0], [5.5, 1]]) { G.box(cx + wx, .15, cz + 9, 3, 1.1, 1, '#7c8a8c'); G.box(cx + wx, 1.25, cz + 8.6, 3, 1.4, .15, ch ? '#2d6f86' : '#c04a34'); } for (let k = 0; k < 4; k++) G.cyl(cx - 6.6, .15 + k * .26, cz + 13, .42, .42, .25, 12, '#26262a'); G.quad([cx - 3, .17, cz + 22], [cx + 3, .17, cz + 22], [cx + 3, .17, cz + 12], [cx - 3, .17, cz + 12], '#e0b04c'); G.quad([cx - 2.7, .175, cz + 21.7], [cx + 2.7, .175, cz + 21.7], [cx + 2.7, .175, cz + 12.3], [cx - 2.7, .175, cz + 12.3], '#a9a49a');
    this.shed(cx - 26, cz - 26, cx + 26, cz - 8, R); this.stack(cx - 18, cz + 6, R, 1); this.stack(cx + 18, cz + 14, R, 2); this.car(cx - 17, cz + 19, R);
  }
  edges(R) {
    // a row of buildings on the far side of each outer road, so streets never end in a void
    const tn = ['#fff2df', '#f5d9c2', '#e2ecea', '#f0e2b8'];
    for (const s of [-1, 1]) { this.slab(s > 0 ? 312 : -330, -262, s > 0 ? 330 : -312, 236); for (let z = -232; z < 228; z += 23) { const x0 = s > 0 ? 316 : -330; this.building(x0, z, x0 + 14, z + 21, R.int(2, 5), z > 0 && s > 0 ? 'tin' : R.pick(['modern', 'stucco', 'stone']), R.pick(tn), { shop: z < 0 || s < 0, balcony: .2 }); } this.solid(s > 0 ? 316 : -340, s > 0 ? 340 : -316, -270, 340, 60); for (let z = -210; z < 230; z += 38) this.prop('lamp', s * 312.8, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
    this.slab(-312, -256, 312, -236); for (let x = -310; x < 300; x += 25) this.building(x, -255, x + 23, -240, R.int(2, 4), R.pick(['modern', 'stucco', 'stone']), R.pick(tn), { shop: true, balcony: .2 }); this.solid(-340, 340, -280, -240, 60); for (let x = -290; x < 300; x += 38) this.prop('lamp', x, -236.8, 0);
  }
  coast(R) {
    this.slab(-312, 236, 312, 250, '#f6e6cc'); const G = this.B.bind(this, 'prop');
    for (let x = -300; x <= 300; x += 12) { if (Math.abs(x) < 9) continue; const g = G(x, 249); g.box(x, .15, 249.4, 11.6, .45, .5, '#e9dcc0'); this.solid(x - 5.8, x + 5.8, 249.15, 249.65, .6); }
    for (let x = -290; x < 300; x += 15) if (Math.abs(x) > 12) this.tree(x, 246.5, 'palm', 1); for (let x = -283; x < 300; x += 30) { this.prop('lamp', x, 237, 0 + Math.PI); if (Math.abs(x) > 14) this.prop('bench', x + 6, 247.6, 0, .5); }
    for (const [x, t] of [[-90, 'food'], [-30, 'juice'], [60, 'food'], [150, 'juice']]) this.kiosk(x, 243, t);
    for (let x = -340; x < 340; x += 40) { const a = [[250, .15], [262, -.18], [280, -.69], [330, -4]]; for (let k = 0; k < 3; k++) { const [z0, y0] = a[k], [z1, y1] = a[k + 1]; this.B('sand', x + 20, z0).quad([x, y1, z1], [x + 40, y1, z1], [x + 40, y0, z0], [x, y0, z0], '#ffffff', [x / 9, -z1 / 9, (x + 40) / 9, -z0 / 9]); } }
    for (let k = 0; k < 34; k++) { const x = R.range(-290, 180), z = R.range(254, 264), c = R.pick(['#d6455f', '#2f8f9a', '#e8c04f', '#f08a24']), g = this.B('prop', x, z), y = this.groundAt(x, z); if (Math.abs(x) < 9) continue; g.cyl(x, y, z, .04, .04, 2.3, 5, '#f4efe4'); for (let q = 0; q < 8; q++) { const a = q / 8 * TAU, b = (q + 1) / 8 * TAU; this.B('leaf', x, z).quad([x + Math.sin(a) * 1.6, y + 2, z + Math.cos(a) * 1.6], [x + Math.sin(b) * 1.6, y + 2, z + Math.cos(b) * 1.6], [x, y + 2.55, z], [x, y + 2.55, z], q % 2 ? c : '#fbf4e4', [.1, 0, .1, 0]); } g.box(x + 1.4, y, z, .7, .28, 1.9, c); }
    // pier and lighthouse
    const p = G(0, 300); for (let z = 250; z < 346; z += 2) p.box(0, .28, z + 1, 8.4, .17, 1.9, z % 4 ? '#a5835c' : '#94744f'); for (let z = 252; z < 346; z += 8) for (const s of [-1, 1]) { p.cyl(s * 3.9, -4, z, .22, .22, 5.4, 7, '#6d5237'); p.box(s * 4.1, 1.25, z + 4, .1, .1, 8, '#f4efe4'); p.box(s * 4.1, .85, z + 4, .06, .06, 8, '#f4efe4'); }
    for (const s of [-1, 1]) this.solid(s * 4.2 - .15, s * 4.2 + .15, 251, 346, 1.35); this.solid(-4.4, 4.4, 344, 346, 40); p.cyl(0, -4, 350, 9, 8, 4.6, 16, '#8f8878'); p.cyl(0, .5, 350, 3.6, 3.2, 5, 16, '#fbf6ea'); p.cyl(0, 5.5, 350, 3.2, 2.8, 5, 16, '#d6455f'); p.cyl(0, 10.5, 350, 2.8, 2.4, 5, 16, '#fbf6ea'); p.cyl(0, 15.5, 350, 3.2, 3.2, .4, 16, '#3a4a52'); p.cyl(0, 15.9, 350, 1.7, 1.7, 2.4, 12, '#ffe9a8'); p.dome(0, 18.3, 350, 2.1, 1.6, '#d6455f');
    // moored ship and fishing boats
    const s = G(230, 330); s.box(225, -2, 335, 100, 8, 18, '#2d4a5c'); s.box(225, 5, 335, 101, .8, 19, '#c04a34'); s.box(265, 6, 335, 14, 14, 15, '#f1ece0'); s.box(265, 20, 335, 5, 5, 5, '#d6455f'); for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < R.int(1, 3); c++) s.box(186 + a * 12, 6 + c * 2.6, 329 + b * 6, 11, 2.5, 5, R.pick(['#c04a34', '#2d6f86', '#d99a3a', '#4a7d55']));
    for (let k = 0; k < 12; k++) { const x = R.range(-280, 150), z = R.range(305, 380), g = G(x, z), c = R.pick(['#2f8f9a', '#f4efe4', '#d6455f', '#35618a']); if (Math.abs(x) < 16) continue; g.box(x, -.7, z, 6, 1.1, 2, c); g.box(x + 3.6, -.4, z, 1.6, .8, 1.2, c); g.box(x - .8, .4, z, 1.8, 1.4, 1.5, '#fbf6ea'); }
  }
  hills(R) {
    const N = 70, g = new THREE.PlaneGeometry(2600, 2200, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3), hf = (x, z) => { const d = Math.max(Math.abs(x) - 335, -z - 262, 0), sea = smooth(230, 330, z); if (d <= 0 && z < 250) return -1.5; const n = Math.sin(x * .013) * Math.cos(z * .011) * 14 + Math.sin(x * .031 + z * .027) * 8 + Math.sin(x * .006 - z * .009) * 24; return lerp(-1.5 + smooth(0, 420, d) * (95 + n * 2) + smooth(0, 90, d) * n * .3, -9, sea); }; this.hf = hf;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), h = hf(x, z); p.setY(k, h); const t = clamp(h / 120 + Math.sin(x * .05) * .1, 0, 1), a = shade(t < .3 ? '#a3985f' : t < .6 ? '#b59a68' : '#c2a27c', .92 + Math.sin(x * .9 + z * 1.7) * .08); c.set(a, k * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); this.scene.add(m);
    const h = new Geo(); for (let k = 0; k < 420; k++) { const s = R(), x = s < .36 ? R.range(-560, -350) : s < .72 ? R.range(350, 560) : R.range(-420, 420), z = s < .72 ? R.range(-420, 170) : R.range(-520, -285), y = hf(x, z), w = R.range(6, 12); if (y > 80) continue; h.box(x, y - 4, z, w, R.range(8, 14), R.range(6, 12), R.pick(['#f3e2c4', '#ead0b0', '#f4efe4', '#dcb99a']), R() * .6); if (R() < .3) h.box(x, y, z, .2, 0.1, .2, '#000'); } this.scene.add(new THREE.Mesh(h.build(), this.M.prop));
  }
  signals() {
    const bulb = new THREE.SphereGeometry(.13, 8, 6), n = NX * NZ * 4 * 3; this.bulbs = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ toneMapped: false }), n); this.bulbs.frustumCulled = false; const m = new THREE.Matrix4(); this.sig = []; let k = 0;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) for (let d = 0; d < 4; d++) { // d: direction of travel that obeys this head
      const [dx, dz] = DIRS[d], rx = -dz, rz = dx, X = nodeX(i) - dx * 9 + rx * 8.7, Z = nodeZ(j) - dz * 9 + rz * 8.7, ok = okNode(i - dx, j - dz); if (ok) { const g = this.B('prop', X, Z), y = 0; g.cyl(X, y, Z, .1, .07, 5.6, 7, '#3f4a4c'); g.beam([X, 5.4, Z], [X - rx * 4.6, 5.4, Z - rz * 4.6], .1, .1, '#3f4a4c'); const hx = X - rx * 4.6, hz = Z - rz * 4.6; g.box(hx, 4.6, hz, .42, 1.2, .42, '#23292b'); g.box(X - dx * .1, 2.2, Z - dz * .1, .36, 1, .36, '#23292b'); this.post(X, Z, .14, 5); this.sig.push({ i, j, a: d % 2, k }); for (let b = 0; b < 3; b++) { m.makeTranslation(hx - dx * .2, 5.56 - b * .36, hz - dz * .2); this.bulbs.setMatrixAt(k + b, m); } } else for (let b = 0; b < 3; b++) { m.makeScale(0, 0, 0); this.bulbs.setMatrixAt(k + b, m); } k += 3;
    }
    this.cOn = [new THREE.Color(.1, 1.6, .5), new THREE.Color(1.8, .9, .1), new THREE.Color(2, .1, .08)]; this.cOff = new THREE.Color(.03, .04, .04); for (let q = 0; q < n; q++) this.bulbs.setColorAt(q, this.cOff); this.scene.add(this.bulbs);
  }
  finish(R) {
    void R; for (const [k, g] of this.chunks) { const mat = k.split('|')[0], m = new THREE.Mesh(g.build(), this.M[mat]); m.receiveShadow = true; m.castShadow = !['road', 'mark', 'pave', 'grass', 'sand'].includes(mat); m.matrixAutoUpdate = false; this.scene.add(m); } this.chunks.clear();
    // knock-over street furniture, instanced
    const lamp = new Geo().cyl(0, 0, 0, .13, .1, .5, 8, '#2e4a4c').cyl(0, .5, 0, .07, .05, 5.3, 7, '#2e4a4c').beam([0, 5.7, 0], [0, 6, 1.5], .07, .07, '#2e4a4c').box(0, 5.88, 1.7, .3, .12, .7, '#2e4a4c').build();
    const bin = new Geo().cyl(0, 0, 0, .24, .3, .8, 10, '#2f7a76').cyl(0, .8, 0, .33, .28, .12, 10, '#255e5b').build(); const hyd = new Geo().cyl(0, 0, 0, .16, .14, .55, 8, '#d6455f').dome(0, .55, 0, .16, .15, '#d6455f', 8, 3).box(0, .32, 0, .44, .12, .12, '#e8c04f').build(); const bench = new Geo().box(0, .4, 0, 1.7, .07, .45, '#9a6a3e').box(0, .55, -.22, 1.7, .4, .06, '#9a6a3e').box(-.7, 0, 0, .08, .42, .42, '#30393a').box(.7, 0, 0, .08, .42, .42, '#30393a').build();
    const G = { lamp, bin, hydrant: hyd, bench }; this.inst = {}; for (const k in this.kinds) { const L = this.kinds[k], m = new THREE.InstancedMesh(G[k], this.M.prop, L.length); m.frustumCulled = false; m.castShadow = k !== 'lamp'; L.forEach((o, q) => { o.k = q; m.setMatrixAt(q, mat4(o.x, o.y, o.z, 0, o.ry, 0)); this.put(Object.assign(o, { c: 1, h: k === 'bench' ? .6 : k === 'lamp' ? 5 : 1, y0: 0 }), o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r); }); this.inst[k] = m; this.scene.add(m); }
    // night-time lamp glow: a pool on the ground and a bright head
    const glow = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; })()); this.glow = glow;
    const pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-Math.PI / 2); this.poolMat = new THREE.MeshBasicMaterial({ map: glow, color: '#ffb866', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const L = this.kinds.lamp; this.pools = new THREE.InstancedMesh(pg, this.poolMat, L.length); this.pools.frustumCulled = false; this.headMat = new THREE.MeshBasicMaterial({ color: '#3a3a36', toneMapped: false }); this.heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .05, .6), this.headMat, L.length); this.heads.frustumCulled = false;
    L.forEach((o, q) => { const s = Math.sin(o.ry), c = Math.cos(o.ry); this.pools.setMatrixAt(q, mat4(o.x + s * 2, .17, o.z + c * 2)); this.heads.setMatrixAt(q, mat4(o.x + s * 1.7, o.y + 5.86, o.z + c * 1.7, 0, o.ry, 0)); }); this.scene.add(this.pools, this.heads); this.fly = [];
  }
  // send a prop flying when a car hits it
  knock(o, vx, vz) {
    if (!o.alive) return; o.alive = false; o.off = true; this.fly.push({ o, x: o.x, y: o.y + .1, z: o.z, vx: vx * (o.kind === 'lamp' ? .25 : .8), vz: vz * (o.kind === 'lamp' ? .25 : .8), vy: o.kind === 'lamp' ? 0 : 2 + hyp(vx, vz) * .16, tilt: 0, ax: Math.atan2(vx, vz), t: 0 });
    if (o.kind === 'lamp') { const z = mat4(0, -50, 0, 0, 0, 0, 0); this.pools.setMatrixAt(o.k, z); this.heads.setMatrixAt(o.k, z); this.pools.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true; }
  }
  update(dt, night, wet) {
    this.time += dt; this.M.wind.value += dt; this.M.gust.value = 1 + wet * 1.8;
    const s = Math.floor(this.time * 4); if (s !== this.lastSig) { this.lastSig = s; for (const h of this.sig) { const st = this.signal(h.i, h.j, h.a); this.bulbs.setColorAt(h.k, st === 2 ? this.cOn[2] : this.cOff); this.bulbs.setColorAt(h.k + 1, st === 1 ? this.cOn[1] : this.cOff); this.bulbs.setColorAt(h.k + 2, st === 0 ? this.cOn[0] : this.cOff); } this.bulbs.instanceColor.needsUpdate = true; }
    for (const k of ['stone', 'stucco', 'modern', 'glass', 'office']) this.M[k].emissiveIntensity = night * .95; this.M.shop.emissiveIntensity = night * 1.1; this.M.board.emissiveIntensity = night * .7; this.poolMat.opacity = night * .8; this.headMat.color.setRGB(.2 + night * 2.2, .2 + night * 1.7, .18 + night); this.M.road.roughness = lerp(.95, .28, wet); this.M.road.color.setScalar(lerp(1, .55, wet)); this.M.pave.color.setScalar(lerp(1, .72, wet));
    for (let q = this.fly.length; q--;) { const f = this.fly[q]; f.t += dt; const lamp = f.o.kind === 'lamp', g = this.groundAt(f.x, f.z); f.vy -= 14 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; if (f.y < g + (lamp ? 0 : .15)) { f.y = g + (lamp ? 0 : .15); f.vy *= -.3; f.vx *= .86; f.vz *= .86; } f.tilt = lamp ? Math.min(1.5, f.t * f.t * 3.2) : f.tilt + hyp(f.vx, f.vz) * dt * 1.4; const e = new THREE.Matrix4().makeTranslation(f.x, f.y, f.z).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(f.ax), 0, -Math.sin(f.ax)), f.tilt)).multiply(new THREE.Matrix4().makeRotationY(f.o.ry)); this.inst[f.o.kind].setMatrixAt(f.o.k, e); this.inst[f.o.kind].instanceMatrix.needsUpdate = true; if (f.t > 6) this.fly.splice(q, 1); }
  }
}
