// Qamar Bay: an original street grid with five districts, a seafront, a harbour and hills.
import * as THREE from 'three';
import { Geo, rng, clamp, lerp, smooth, hyp, mat4, TAU, shade } from './core.js';
import './lamps.js';
import { makeMaterials, SHOPS } from './textures.js';
import { Kit, sign } from './kit.js';
import { station, villa, armory, clinic } from './places.js';
import { Land, PLACES, gateAt, coastAt, X0, X1, Z0 } from './land.js';

export const P = 76, NX = 9, NZ = 7, ROAD = 8, LANE = 2.9, HALF = 30;
export const nodeX = i => (i - 4) * P, nodeZ = j => (j - 3) * P;
export const blockX = i => (i - 3.5) * P, blockZ = j => (j - 2.5) * P;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
export const okNode = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ;
export const POI = {
  home: { x: -118, z: 218.4, name: 'Home' }, arms: { x: -52.5, z: 217.6, name: 'Falcon Arms' }, garage: { x: 190, z: 57, door: 66, name: "Samir's Garage" }, clinic: { x: -38, z: -86, name: 'Clinic' }, station: { x: -114, z: -10, name: 'Police station' },
  tower: { x: -190, z: 38, name: 'Clock square' }, light: { x: 0, z: 338, name: 'Old lighthouse' }, park: { x: -38, z: 114, name: 'Orange Tree Park' }, yard: { x: 228, z: 190, name: 'Container yard' }, ...PLACES
};
export function district(i, j) {
  if (j <= 0 || (j === 1 && (i < 2 || i > 5))) return 'villas';
  if (i >= 6 && j >= 3) return 'harbor';
  if (i <= 2 && j >= 2 && j <= 4) return 'old';
  if (i >= 3 && i <= 5 && j >= 1 && j <= 2) return 'down';
  return 'new';
}
export const DNAME = { villas: 'Zaytoun Heights', harbor: 'Mina Harbour', old: 'Old Quarter', down: 'Silver Mile', new: 'New Qamar', sea: 'The Corniche' };
export function areaName(x, z, land) { if (land && Land.out(x, z) && !(z > 236 && Math.abs(x) < 340)) return land.name(x, z); if (z > 236) return DNAME.sea; const i = clamp(Math.floor(x / P + 4), 0, 7), j = clamp(Math.floor(z / P + 3), 0, 5); return DNAME[district(i, j)]; }

export class City {
  constructor(scene) {
    this.scene = scene; this.M = makeMaterials(); this.chunks = new Map(); this.grid = new Map(); this.props = []; this.kinds = {}; this.ramps = []; this.park = []; this.vendors = []; this.time = 0; this.boxes = []; this.lods = []; this.kit = new Kit(this); this.rooms = [];
    const R = this.R = rng(2024);
    this.ground(); this.roads(); this.wearRoads(rng(99));
    for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NZ - 1; j++) this.block(i, j, R);
    this.land = new Land(this); this.edges(R); this.coast(R); this.signals(); this.finish(R);
  }
  // ---- builders
  B(mat, x, z) { const k = mat + '|' + Math.floor((x + 380) / 152) + '|' + Math.floor((z + 304) / 152); let g = this.chunks.get(k); if (!g) this.chunks.set(k, g = new Geo()); return g; }
  solid(x0, x1, z0, z1, h = 99, y0 = 0) { h += this.yo || 0; const o = { x0, x1, z0, z1, h, y0 }; this.boxes.push(o); this.put(o, x0, x1, z0, z1); return o; }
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
    for (let s = 0; s <= n; s++) { const px = x + dx * max * s / n, pz = z + dz * max * s / n; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.grid.get((Math.floor(px / 16) + a) * 1000 + Math.floor(pz / 16) + b); if (l) for (const o of l) { if (o.q === id || o.c || o.off || o.h < (this.fine ? .3 : 2)) continue; o.q = id;
      let t0 = 0, t1 = best; const ax = (v, d, lo, hi) => { if (Math.abs(d) < 1e-6) return v > lo && v < hi; let p = (lo - v) / d, q = (hi - v) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); return t0 <= t1; };
      if (ax(x, dx, o.x0, o.x1) && ax(y, dy, o.y0, o.h) && ax(z, dz, o.z0, o.z1) && t0 > 0) best = Math.min(best, t0); } } }
    return best;
  }
  clear(x0, z0, x1, z1) { const d = hyp(x1 - x0, z1 - z0); return d < .1 || this.ray(x0, 1.5, z0, (x1 - x0) / d, 0, (z1 - z0) / d, d) >= d - .5; }
  groundAt(x, z, y = 0) {
    let g = 0; const ax = Math.abs(x); this.sf = 0;
    if (z > 236 && ax < 360) { if (ax < 4.2 && z > 249) g = .45; else if (z < 250) g = ax > 312 ? .12 : .15; else { g = lerp(.15, -1.1, clamp((z - 250) / 45, 0, 1)); if (z > 251) this.sf = 1; } if (z > 249 && z < 251 && ax < 4.2) g = .3; }
    else if (ax <= 312 && z >= -236 && z <= 236) { const u = Math.abs(((x + 4.5 * P) % P + P) % P - P / 2), v = Math.abs(((z + 3.5 * P) % P + P) % P - P / 2); if (u > ROAD && v > ROAD) g = .15; }
    else if (ax < 330 && z > -262) { if (!this.land.gap(x, z)) g = .15; }
    else { g = this.land.at(x, z); this.sf = this.land.s; }
    for (const r of this.ramps) { const dx = x - r.x, dz = z - r.z, f = dx * r.s + dz * r.c, s = dx * r.c - dz * r.s; if (Math.abs(s) < r.w / 2 && f > -r.l / 2 && f < r.l / 2) { const h = (f / r.l + .5) * r.h; if (h < y + .7) g = Math.max(g, h); } }
    return g;
  }
  stand(x, z, y) { let g = this.groundAt(x, z, y); this.near(x, z, .2, o => { if (!o.off && o.h < 2.6 && y >= o.h - .34 && (o.c ? hyp(x - o.x, z - o.z) < o.r + .1 : x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1)) g = Math.max(g, o.h); }); return g; }
  surface(x, z) { this.groundAt(x, z); return this.sf; }
  bound(q, hit) { const pier = Math.abs(q.x) < 4.6, zm = pier ? 344 : 283 + coastAt(q.x); if (q.z > zm) { q.z = zm; hit && hit(0, -1); } if (q.z < Z0 + 60) { q.z = Z0 + 60; hit && hit(0, 1); } if (q.x < X0 + 50) { q.x = X0 + 50; hit && hit(1, 0); } else if (q.x > X1 - 50) { q.x = X1 - 50; hit && hit(-1, 0); } }
  isRoad(x, z) { return this.groundAt(x, z) === 0; }
  // ---- traffic signals: 0 green 1 amber 2 red, axis 0 = north/south
  signal(i, j, axis) { const t = (this.time + (i * 5 + j * 7)) % 24, a = t < 9 ? 0 : t < 11 ? 1 : 2, b = t < 12 ? 2 : t < 21 ? 0 : t < 23 ? 1 : 2; return axis ? b : a; }

  // ---- world pieces
  ground() {
    for (let x = -320; x < 320; x += 40) for (let z = -244; z < 236; z += 40) this.B('road', x + 20, z + 20).flat(x, z, x + 40, Math.min(z + 40, 236), 0, '#b4b1ae', 5);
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
  decal(k, x, z, w, h, a = 0, c = '#ffffff') { const u = (k % 4) / 4, v = 1 - (k >> 2) / 2, s = Math.sin(a), q = Math.cos(a), P = (dx, dz) => [x + dx * q + dz * s, .018, z - dx * s + dz * q]; this.B('decal', x, z).quad(P(-w / 2, h / 2), P(w / 2, h / 2), P(w / 2, -h / 2), P(-w / 2, -h / 2), c, [u + .004, v - .496, u + .246, v - .004]); }
  wearRoads(R) {
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) for (const ax of [0, 1]) { if (ax ? i > NX - 2 : j > NZ - 2) continue; const X = nodeX(i), Z = nodeZ(j), at = (l, o) => ax ? [X + l, Z + o] : [X + o, Z + l], turn = ax ? Math.PI / 2 : 0; for (let k = R.int(1, 3); k--;) { const t = R.pick([2, 7, 7, 3, 6, 6, 3]), [x, z] = at(R.range(16, 60), R.pick([-1, 1]) * R.range(1.2, 6)); this.decal(t, x, z, t === 6 ? R.range(1.8, 3) : 2.6, t === 6 ? R.range(2, 5) : 2.8, turn + R.range(-.1, .1), t === 6 ? '#ffffff' : '#ffffff'); } if (R() < .75) { const [x, z] = at(R.range(20, 56), R.pick([-1, 1]) * R.range(1.8, 3.4)); this.decal(0, x, z, .86, .86, R()); } for (const s of [-1, 1]) if (R() < .7) { const [x, z] = at(R.range(18, 58), s * 7.55); this.decal(1, x, z, .95, .95, turn + Math.PI / 2); } if (j > 0 && j < NZ - 1) { const [a, b] = at(P - 19, ax ? 2.7 : -2.7), [c, d] = at(19, ax ? -2.7 : 2.7); this.decal(4, a, b, 1.3, 3, turn + (ax ? 0 : 0) + (ax ? Math.PI : Math.PI)); this.decal(4, c, d, 1.3, 3, turn); } }
  }
  slab(x0, z0, x1, z1, tint = '#efe9df', mat = 'pave') {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, C = '#b9b3a6', g = this.B('prop', cx, cz), k = .3, pg = this.B(mat, cx, cz); pg.flat(x0 + k, z0 + k, x1 - k, z1 - k, .15, tint, 3.2);
    { const T = '#cdc7ba', b = .045, O = (e, y) => [[x0 + e, y, z1 - e], [x1 - e, y, z1 - e], [x1 - e, y, z0 + e], [x0 + e, y, z0 + e]], A = O(0, .11), Bq = O(b, .152), I = O(k, .152); for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; g.quad(A[q], A[n], Bq[n], Bq[q], T); g.quad(Bq[q], Bq[n], I[n], I[q], T); const L = hyp(A[n][0] - A[q][0], A[n][2] - A[q][2]), N = Math.min(80, Math.floor(L / 1.5)), al = Math.abs(A[n][0] - A[q][0]) > 1; for (let j = 1; j < N; j++) { const t = j / N, X = lerp(A[q][0], A[n][0], t), Z = lerp(A[q][2], A[n][2], t), sx = al ? .02 : k, sz = al ? k : .02, ox = al ? 0 : (q === 1 ? -k / 2 : k / 2), oz = al ? (q === 0 ? -k / 2 : k / 2) : 0; this.B('mark', X, Z).flat(X + ox - sx / 2, Z + oz - sz / 2, X + ox + sx / 2, Z + oz + sz / 2, .1535, '#8f897c'); } } }
    g.quad([x0, 0, z1], [x1, 0, z1], [x1, .11, z1], [x0, .11, z1], C); g.quad([x1, 0, z1], [x1, 0, z0], [x1, .11, z0], [x1, .11, z1], C); g.quad([x1, 0, z0], [x0, 0, z0], [x0, .11, z0], [x1, .11, z0], C); g.quad([x0, 0, z0], [x0, 0, z1], [x0, .11, z1], [x0, .11, z0], C);
  }
  // A building: textured walls, shopfront strip, roof, parapet, clutter, balconies.
  building(x0, z0, x1, z1, floors, kind, tint, o = {}) {
    const R = this.R, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, FH = kind === 'tin' ? 4 : 3.3, y0 = o.y0 ?? .15, gh = o.shop ? 4 : 0, H = y0 + gh + floors * FH, W = this.B(kind, cx, cz), G = this.B('prop', cx, cz), ou = R.int(0, 3) / 4, ov = R.int(0, 3) / 4;
    const sides = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]];
    sides.forEach(([ax, az, bx, bz], si) => {
      const len = Math.abs(bx - ax) + Math.abs(bz - az), bays = Math.max(1, Math.round(len / 3.6)), nx = Math.sign(-(bz - az)), nz = Math.sign(bx - ax), dx = (bx - ax) / len, dz = (bz - az) / len, sx = (ax + bx) / 2, sz = (az + bz) / 2, front = o.door !== undefined ? o.door === si : !gh && !o.y0 && [5, 8, 12].some(d => this.road(sx + nx * d, sz + nz * d)); this.kit.side(kind, ax, az, dx, dz, len, bays, floors, y0 + gh, ou, ov, tint, front && !gh);
      W.quad([ax, y0 + gh, az], [bx, y0 + gh, bz], [bx, H, bz], [ax, H, az], tint, [ou, ov, ou + bays / 4, ov + floors / 4]);
      if (gh) {
        const n = Math.max(1, Math.round(len / 7.5)); for (let k = 0; k < n; k++) {
          const s = R() < .16 ? 7 : R.int(0, 6), u = (s % 2) / 2, v = 1 - (s >> 1) / 4, a = len * k / n, b = len * (k + 1) / n; this.kit.put('shop', ax + dx * (a + b) / 2, y0, az + dz * (a + b) / 2, dx, dz, (b - a) / 7.5, 1, shade(tint, 1.06)); if (this.road(ax + dx * (a + b) / 2 + nx * 9, az + dz * (a + b) / 2 + nz * 9) && s < 7) this.kit.shops.push([ax + dx * (a + b) / 2 + nx * 2.2, y0 + (this.yo || 0), az + dz * (a + b) / 2 + nz * 2.2, Math.atan2(nx, nz), b - a, s]); this.B('shop', cx, cz).quad([ax + dx * a, y0, az + dz * a], [ax + dx * b, y0, az + dz * b], [ax + dx * b, y0 + gh, az + dz * b], [ax + dx * a, y0 + gh, az + dz * a], '#ffffff', [u + .002, v - .248, u + .498, v - .002]);
          if (s < 7 && R() < .6) { const c = SHOPS[s][2], w = (b - a) * .92, mx = ax + dx * (a + b) / 2, mz = az + dz * (a + b) / 2, st = 7; for (let q = 0; q < st; q++) { const p = -w / 2 + w * q / st, r = p + w / st, f = q % 2 ? '#f6eedd' : c, A = [mx + dx * p + nx * .05, y0 + 2.95, mz + dz * p + nz * .05], Bq = [mx + dx * r + nx * .05, y0 + 2.95, mz + dz * r + nz * .05]; const oA = [A[0] + nx * 1.3, y0 + 2.45, A[2] + nz * 1.3], oB = [Bq[0] + nx * 1.3, y0 + 2.45, Bq[2] + nz * 1.3]; const L = this.B('leaf', cx, cz); L.quad(oA, oB, Bq, A, f, [0, 0, 0, 0]); L.quad([oA[0], oA[1] - .22, oA[2]], [oB[0], oB[1] - .22, oB[2]], oB, oA, f, [0, 0, 0, 0]); } }
        }
        G.box(cx, y0 + gh - .1, cz, x1 - x0 + .5, .22, z1 - z0 + .5, shade(tint, .92));
      }
      if (o.balcony) for (let k = 0; k < bays; k++) if (R() < o.balcony) { const f0 = R.int(0, 1); for (let f = f0; f < floors; f++) { const a = len * (k + .5) / bays, y = y0 + gh + f * FH + .02, w = len / bays * .86, px = ax + dx * a + nx * .55, pz = az + dz * a + nz * .55, sx = Math.abs(dx) * w + Math.abs(nx) * 1.1, sz = Math.abs(dz) * w + Math.abs(nz) * 1.1; G.box(px, y, pz, sx, .12, sz, '#e9e2d4'); G.box(px + nx * .52, y + .12, pz + nz * .52, Math.abs(dx) * w + Math.abs(nx) * .06, .85, Math.abs(dz) * w + Math.abs(nz) * .06, o.rail || '#5d6a68'); if (R() < .22) { const c = R.pick(['#d6455f', '#e8c04f', '#f4f0e6', '#2f8f9a']); G.box(px + nx * .57, y + .3, pz + nz * .57, Math.abs(dx) * .9 + .03, .7, Math.abs(dz) * .9 + .03, c); } } }
      if (o.bay && R() < o.bay) { const a = len * R.range(.25, .75), px = ax + dx * a + nx * .5, pz = az + dz * a + nz * .5, y = y0 + gh + FH * (floors > 2 ? 1 : .1), sx = Math.abs(dx) * 2.4 + Math.abs(nx), sz = Math.abs(dz) * 2.4 + Math.abs(nz); G.box(px, y, pz, sx, 2.7, sz, '#6d4527'); G.box(px, y + 2.7, pz, sx + .3, .18, sz + .3, '#4d2f1a'); G.box(px, y - .25, pz, sx * .8, .25, sz * .8, '#4d2f1a'); for (let q = 0; q < 3; q++) G.box(px + nx * .02, y + .5 + q * .7, pz + nz * .02, sx + .03, .1, sz + .03, '#8d6038'); }
    });
    G.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], o.roof || '#b8ab97');
    { const tr = shade(tint, 1.04), dk = shade(tint, .82), wx = x1 - x0, wz = z1 - z0, band = (y, h, out, c) => G.box(cx, y, cz, wx + out * 2, h, wz + out * 2, c); if (kind === 'stone' || kind === 'stucco' || kind === 'modern') { band(y0 + gh + .02, .16, .1, dk); if (!gh) { band(y0, .55, .07, shade(tint, .74)); } for (let f = 1; f < floors; f++) if (kind !== 'modern' || f % 2) band(y0 + gh + f * FH - .06, .12, .07, tr); band(H - .62, .14, .1, dk); band(H - .48, .16, .2, tr); band(H - .32, .2, .32, tr); }
      if (kind === 'stone') for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) for (let y = y0 + gh + .2, q = 0; y < H - .9; y += .52, q++) { const l = q % 2 ? .62 : .4; G.box(a + (a === x0 ? l / 2 - .05 : -l / 2 + .05), y, b + (b === z0 ? .3 : -.3) * 0 + (b === z0 ? -.02 : .02), l, .49, .1, dk); G.box(a + (a === x0 ? -.02 : .02), y, b + (b === z0 ? l / 2 - .05 : -l / 2 + .05), .1, .49, l, dk); }
      if (kind === 'glass') for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) G.box(a, y0, b, .34, H - y0, .34, '#9fabaf'); if (!o.bare && kind !== 'tin') { const sx = R.pick([x0 + 3, x1 - 3]); G.box(sx, H, cz, 3.2, 2.5, 3.6, shade(tint, .9)); G.box(sx, H + 2.5, cz, 3.5, .16, 3.9, dk); G.box(sx, H, cz + 1.82, .9, 2.05, .06, '#5b4632'); } }
    if (!o.noPar) { const t = .25, h = o.par ?? .7, c = shade(tint, .97); G.box(cx, H - .15, z1, x1 - x0 + .5, h, t + .25, c); G.box(cx, H - .15, z0, x1 - x0 + .5, h, t + .25, c); G.box(x0, H - .15, cz, t + .25, h, z1 - z0 + .5, c); G.box(x1, H - .15, cz, t + .25, h, z1 - z0 + .5, c); }
    if (!o.bare) for (let k = R.int(1, 3); k--;) { const px = R.range(x0 + 2, x1 - 2), pz = R.range(z0 + 2, z1 - 2), q = R(); if (q < .4) { G.cyl(px, H + .5, pz, .8, .8, 1.5, 10, R.pick(['#e6e2d8', '#4a7fa5', '#e6e2d8'])); G.box(px, H, pz, 1.2, .5, 1.2, '#7d7568'); } else if (q < .7) G.box(px, H, pz, 1.8, 1, 1.2, '#c9c7c0'); else { G.cyl(px, H, pz, .05, .05, 1.1, 5, '#888'); G.dome(px, H + 1, pz, .6, -.25, '#d9d9d4', 10, 2); } }
    this.solid(x0, x1, z0, z1, H, o.over ? y0 : 0); return H;
  }
  // leaf cards from the texture sheet; normals point away from the crown so light wraps softly
  card(g, p, dir, up, w, h, tile, tint, cen) { const [u0, v0, u1, v1] = tile, B = [[-w / 2, 0, u0, v0], [w / 2, 0, u1, v0], [w / 2, h, u1, v1], [-w / 2, h, u0, v1]], k = g.p.length / 3; for (const [a, b, u, v] of B) { const q = [p[0] + dir[0] * a + up[0] * b, p[1] + dir[1] * a + up[1] * b, p[2] + dir[2] * a + up[2] * b]; let nx = q[0] - cen[0], ny = q[1] - cen[1] + .35, nz = q[2] - cen[2]; const l = hyp(nx, ny, nz) || 1; g.vert(...q, nx / l, ny / l, nz / l, u, v, tint); } g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tree(x, z, type, s = 1, solid = true) {
    const R = this.R, y = this.groundAt(x, z), g = this.B('tree', x, z), T = this.B('bark', x, z), P0 = this.B('prop', x, z), TI = { palm: [.004, .01, .246, .99], dry: [.254, .01, .496, .99], bush: [.504, .505, .746, .995], olive: [.754, .505, .996, .995], leaf: [.504, .005, .746, .495], cyp: [.754, .005, .996, .495] }; const tint = k => { const q = R.range(.82, 1.12) * k; return [q, q * R.range(.95, 1.04), q * .95]; };
    const limb = (a, b, r0, r1, n = 7, c = '#c8b49a') => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.CylinderGeometry(r1, r0, l, n, 1, true), U = q.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 2, U.getY(i) * l * .9); T.add(q, new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), c); };
    if (type === 'palm') {
      const h = R.range(6.8, 9.4) * s, lx = R.range(-.7, .7), lz = R.range(-.7, .7); let q = [x, y - .1, z]; for (let k = 1; k <= 7; k++) { const t = k / 7, n = [x + lx * t * t, y + h * t, z + lz * t * t]; limb(q, n, .25 - (t - 1 / 7) * .09 + (k === 1 ? .1 : 0), .25 - t * .09, 9, '#d9c6ab'); q = n; }
      const c = [q[0], q[1] - .4, q[2]]; for (let k = 0; k < 24; k++) { const ring = k < 7 ? 0 : k < 16 ? 1 : k < 21 ? 2 : 3, a = k * 2.399 + R() * .3, L = R.range(2.7, 3.4) * s * (ring === 3 ? .8 : 1), s1 = Math.sin(a), c1 = Math.cos(a), el = [1.05, .5, .02, -.85][ring], sag = [.9, 1.5, 1.7, .7][ring] * s, tc = tint(ring === 3 ? .95 : 1.05 - ring * .1), tl = ring === 3 ? TI.dry : TI.palm; const pt = t => [q[0] + s1 * L * t * Math.cos(el * (1 - t * .3)), q[1] + Math.sin(el) * L * t - sag * t * t, q[2] + c1 * L * t * Math.cos(el * (1 - t * .3))], W = .62 * s, N = 5; for (const sd of [-1, 1]) { const b = g.p.length / 3, um = (tl[0] + tl[2]) / 2, ue = sd < 0 ? tl[0] : tl[2]; for (let m = 0; m <= N; m++) { const t = m / N, p = pt(t), v = lerp(tl[1], tl[3], t), dr = .34 * W; for (const e of [0, 1]) { const Q = e ? [p[0] + c1 * W * sd, p[1] - dr, p[2] - s1 * W * sd] : p; const nx = c1 * sd * .45 * e + s1 * .15, ny = .9, nz = -s1 * sd * .45 * e + c1 * .15, l = hyp(nx, ny, nz); g.vert(...Q, nx / l, ny / l, nz / l, e ? ue : um, v, tc); } } for (let m = 0; m < N; m++) { const i = b + m * 2; g.i.push(i, i + 1, i + 3, i, i + 3, i + 2); } } }
      P0.dome(q[0], q[1] - .35, q[2], .3, .5, '#6b4a2a', 8, 3); if (R() < .5) for (let k = 0; k < 7; k++) { const a = R() * TAU; P0.dome(q[0] + Math.sin(a) * .3, q[1] - .55 - R() * .3, q[2] + Math.cos(a) * .3, .1, .14, '#a8641f', 6, 3); } void c;
    } else if (type === 'cypress') { limb([x, y - .1, z], [x, y + 1.4, z], .16, .12); const H = R.range(5.4, 7.4) * s; for (let k = 0; k < 26; k++) { const t = k / 26, r = .72 * s * Math.sin(Math.min(1, t * 3.2 + .25) * 1.57) * (1 - t * .86), a = k * 2.399, d = [Math.cos(a), 0, -Math.sin(a)], o = [Math.sin(a) * r * .4, 0, Math.cos(a) * r * .4]; this.card(g, [x + o[0], y + .5 + t * H, z + o[2]], d, [Math.sin(a) * .1, 1, Math.cos(a) * .1], r * 2.3, 1.7 * s * (1 - t * .3), TI.cyp, tint(.62), [x, y + .5 + t * H, z]); } }
    else {
      const h = R.range(1.9, 2.6) * s, or = type === 'orange', top = [x + R.range(-.15, .15), y + h, z + R.range(-.15, .15)], cy = y + h + 1.0 * s, cen = [x, cy - .3, z]; limb([x, y - .1, z], top, .2 * s, .14 * s, 8, or ? '#b9a488' : '#cfc3b0'); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + R(), e = [top[0] + Math.sin(a) * .85 * s, top[1] + R.range(.6, 1.1) * s, top[2] + Math.cos(a) * .85 * s]; limb([top[0], top[1] - .12, top[2]], e, .085 * s, .035 * s, 5, '#b9a488'); }
      const N = or ? 46 : 38; for (let k = 0; k < N; k++) { const f = (k + .5) / N, ph = Math.acos(1 - 1.72 * f), a = k * 2.399, r = R.range(.55, 1.05), sx = Math.sin(ph) * Math.sin(a), sy = Math.cos(ph), sz = Math.sin(ph) * Math.cos(a), W = R.range(1.15, 1.55) * s, p = [x + sx * 1.25 * s * r, cy + sy * .95 * s * r - W * .42, z + sz * 1.25 * s * r], b = a + 1.57 + R.range(-.7, .7), tl = R.range(-.35, .35); this.card(g, p, [Math.sin(b), tl * .4, Math.cos(b)], [sx * .45 + tl * .3, .9, sz * .45], W, W, or ? (k % 5 ? TI.leaf : TI.bush) : TI.olive, tint(or ? .92 : 1), cen); }
      if (or) for (let k = 0; k < 15; k++) { const a = R() * TAU, b = R.range(-.75, .6), rr = Math.sqrt(1 - b * b * .7); P0.add(new THREE.IcosahedronGeometry(.085, 1), mat4(x + Math.sin(a) * 1.22 * s * rr, cy + b * .95 * s, z + Math.cos(a) * 1.22 * s * rr), k % 4 ? '#e8821c' : '#f0a63a'); }
    }
    if (solid) this.post(x, z, .28, 5);
  }
  shrub(x, y, z, s = 1) { const g = this.B('tree', x, z), T = [.504, .505, .746, .995]; for (let k = 0; k < 8; k++) { const a = k * 2.399, r = .16 * Math.sqrt(k) * s; this.card(g, [x + Math.sin(a) * r * .5, y - .05, z + Math.cos(a) * r * .5], [Math.cos(a + .4), 0, -Math.sin(a + .4)], [Math.sin(a) * .35, .9, Math.cos(a) * .35], .85 * s, .8 * s, T, [.95, 1, .8], [x, y + .1, z]); } }
  // glass doors that slide apart when somebody walks up
  slider(x, z, w, h) { const L = []; for (const s of [-1, 1]) { const g = new Geo(), W = w / 2; g.box(0, .04, 0, W, .07, .05, '#2c3134'); g.box(0, h - .16, 0, W, .07, .05, '#2c3134'); for (const q of [-1, 1]) g.box(q * (W / 2 - .03), .04, 0, .06, h - .14, .05, '#2c3134'); g.box(-s * (W / 2 - .14), .95, .05, .04, .6, .05, '#c9cfd2'); const f = new THREE.Mesh(g.build(), this.M.prop), p = new THREE.Mesh(new THREE.PlaneGeometry(W, h - .2), this.M.pane); const c = new Float32Array(12).fill(.8); p.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); p.position.y = h / 2; const G = new THREE.Group(); G.add(f, p); G.position.set(x + s * W / 2, .15, z); this.scene.add(G); L.push([G, s]); } (this.autos ||= []).push({ x, z, w, L, k: 0, o: this.solid(x - w / 2, x + w / 2, z - .06, z + .06, h) }); }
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
    if (i === 2 && j === 5) this.park = this.park.filter(p => !(p.x > -110 && p.x < -88 && p.z > 218 && p.z < 224));
    if (i === 2 && j === 2) this.park = this.park.filter(p => !(p.x > -106 && p.x < -90 && p.z > -10 && p.z < -4));
  }
  wallRow(x0, z0, x1, z1, h, c) { this.B('prop', (x0 + x1) / 2, (z0 + z1) / 2).box((x0 + x1) / 2, .15, (z0 + z1) / 2, x1 - x0, h, z1 - z0, c); this.solid(x0, x1, z0, z1, h + .15); }
  block(i, j, R) {
    const cx = blockX(i), cz = blockZ(j), d = district(i, j), S = 26, G = this.B('prop', cx, cz), key = i + ',' + j; this.slab(cx - HALF, cz - HALF, cx + HALF, cz + HALF, d === 'old' ? '#e6dbc6' : d === 'harbor' ? '#b5b1a9' : '#d9d4cb', d === 'old' ? 'cobble' : 'pave');
    this.street(i, j, R, key === '2,2' || key === '2,5' || key === '3,1' ? null : { old: 'olive', down: 'palm', villas: 'mix', new: 'orange', harbor: null }[d]);
    if (key === '3,4') return this.parkBlock(cx, cz, R); if (key === '1,3') return this.square(cx, cz, R); if (key === '5,4' || key === '1,1') return this.fuel(cx, cz, R); if (key === '6,3') return this.garage(cx, cz, R); if (key === '6,5' || key === '7,5') return this.yard(cx, cz, R);
    if (key === '3,1') return clinic(this, cx, cz, R); if (key === '2,2') return station(this, cx, cz, R); if (key === '2,5') return villa(this, cx, cz, R);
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
      for (const [a, b, c, e] of lots) { if (key === '3,5' && a < -20 && e > 20) { armory(this, cx + a, cz + b, cx + c, cz + e); continue; } if (R() < .1) { this.B('grass', cx, cz).flat(cx + a, cz + b, cx + c, cz + e, .17, '#fff', 5); for (let k = 0; k < 4; k++) this.tree(cx + R.range(a + 3, c - 3), cz + R.range(b + 3, e - 3), 'mix' && R.pick(['palm', 'orange']), 1); continue; } this.building(cx + a, cz + b, cx + c, cz + e, R.int(2, 6), R.pick(['modern', 'modern', 'stucco', 'office']), R.pick(['#fff2df', '#f5d9c2', '#e2ecea', '#f0e2b8', '#eec9b4', '#dfe4d4']), { shop: R() < .8, balcony: .42, rail: R.pick(['#5d6a68', '#f4efe4', '#7b3f34']) }); }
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
  fuel(cx, cz, R) { const G = this.B('prop', cx, cz); this.building(cx - 24, cz - 24, cx + 8, cz - 10, 1, 'modern', '#fff2df', { shop: true, bare: true }); G.box(cx, 5.2, cz + 8, 30, .9, 16, '#f5efe2'); G.box(cx, 5.35, cz + 8, 30.2, .5, 16.2, '#d6455f'); for (const a of [-10, 10]) for (const b of [3, 13]) { G.box(cx + a, .15, cz + b, .6, 5.1, .6, '#f5efe2'); this.solid(cx + a - .3, cx + a + .3, cz + b - .3, cz + b + .3, 5); } for (const a of [-5, 5]) { G.box(cx + a, .15, cz + 8, 1.4, .2, 5, '#d8d2c4'); for (const b of [-1.3, 1.3]) { G.box(cx + a, .35, cz + 8 + b, .8, 1.7, .6, '#d6455f'); G.box(cx + a, 1.3, cz + 8 + b, .84, .5, .64, '#20303a'); } this.solid(cx + a - .6, cx + a + .6, cz + 5.8, cz + 10.2, 2); } this.car(cx + 2, cz + 19, R); sign(this, 'fuel', cx, 5.18, cz + 16.02, 7.4, 0, 1, null); sign(this, 'fuel', cx, 5.18, cz - .02, 7.4, 0, -1, null); this.rooms.push({ x: cx, y: 4.9, z: cz + 8, c: '#f4f3ea', i: 60, r: 26 }); }
  garage(cx, cz, R) {
    const G = this.B('prop', cx, cz), x0 = cx - 8, x1 = cx + 8, z0 = cz + 8, z1 = cz + 26, H = 5.6, c = '#d9803a'; const w = (a, b, d, e) => { G.box((a + b) / 2, .15, (d + e) / 2, b - a, H, e - d, c); this.solid(a, b, d, e, H); };
    w(x0, x0 + .6, z0, z1); w(x1 - .6, x1, z0, z1); w(x0, x1, z0 - .6, z0); w(x0 + .6, x0 + 4, z1 - .6, z1); w(x1 - 4, x1 - .6, z1 - .6, z1); G.box(cx, H + .15, cz + 17, 17, .5, 19, '#8d4a24'); G.box(cx, H - .9, cz + 26.2, 16, 1.6, .6, '#2b2d33'); sign(this, 'garage', cx, H - .8, cz + 26.42, 10.4, 0, 1);
    for (const [wx, ch] of [[-5.5, 0], [5.5, 1]]) { G.box(cx + wx, .15, cz + 9, 3, 1.1, 1, '#7c8a8c'); G.box(cx + wx, 1.25, cz + 8.6, 3, 1.4, .15, ch ? '#2d6f86' : '#c04a34'); } for (let k = 0; k < 4; k++) G.cyl(cx - 6.6, .15 + k * .26, cz + 13, .42, .42, .25, 12, '#26262a'); G.quad([cx - 3, .17, cz + 22], [cx + 3, .17, cz + 22], [cx + 3, .17, cz + 12], [cx - 3, .17, cz + 12], '#e0b04c'); G.quad([cx - 2.7, .175, cz + 21.7], [cx + 2.7, .175, cz + 21.7], [cx + 2.7, .175, cz + 12.3], [cx - 2.7, .175, cz + 12.3], '#a9a49a');
    this.shed(cx - 26, cz - 26, cx + 26, cz - 8, R); this.stack(cx - 18, cz + 6, R, 1); this.stack(cx + 18, cz + 14, R, 2); this.car(cx - 17, cz + 19, R);
  }
  edges(R) {
    // a row of buildings on the far side of each outer road, so streets never end in a void
    const tn = ['#fff2df', '#f5d9c2', '#e2ecea', '#f0e2b8'];
    const gz = { '-1': [0], 1: [-152, 152] }; for (const s of [-1, 1]) { const x0 = s > 0 ? 312 : -330, x1 = x0 + 18; let z = -262; for (const g of [...gz[s], 1e3]) { this.slab(x0, z, x1, Math.min(236, g - 8)); if (g < 1e3) this.B('road', s * 321, g).flat(s > 0 ? 312 : -330, g - 8, s > 0 ? 330 : -312, g + 8, .004, '#b4b1ae', 5); z = g + 8; } for (let z = -232; z < 228; z += 23) { if (gz[s].some(g => z < g + 10 && z + 21 > g - 10)) continue; const bx = s > 0 ? 316 : -330; this.building(bx, z, bx + 14, z + 21, R.int(2, 5), z > 0 && s > 0 ? 'tin' : R.pick(['modern', 'stucco', 'stone']), R.pick(tn), { shop: z < 0 || s < 0, balcony: .2 }); } for (let z = -210; z < 230; z += 38) if (!gz[s].some(g => Math.abs(z - g) < 9)) this.prop('lamp', s * 312.8, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
    this.slab(-312, -262, -8, -236); this.slab(8, -262, 312, -236); this.B('road', 0, -249).flat(-8, -262, 8, -236, .004, '#b4b1ae', 5); for (let x = -310; x < 300; x += 25) { if (x < 11 && x + 23 > -11) continue; this.building(x, -255, x + 23, -240, R.int(2, 4), R.pick(['modern', 'stucco', 'stone']), R.pick(tn), { shop: true, balcony: .2 }); } for (let x = -290; x < 300; x += 38) if (Math.abs(x) > 9) this.prop('lamp', x, -236.8, 0);
  }
  coast(R) {
    this.slab(-312, 236, 312, 250, '#f6ead8', 'cobble'); const G = this.B.bind(this, 'prop');
    for (let x = -300; x <= 300; x += 12) { if (Math.abs(x) < 9) continue; const g = G(x, 249); g.box(x, .15, 249.4, 11.6, .45, .5, '#e9dcc0'); this.solid(x - 5.8, x + 5.8, 249.15, 249.65, .6); }
    for (let x = -290; x < 300; x += 15) if (Math.abs(x) > 12) this.tree(x, 246.5, 'palm', 1); for (let x = -283; x < 300; x += 30) { this.prop('lamp', x, 237, 0 + Math.PI); if (Math.abs(x) > 14) this.prop('bench', x + 6, 247.6, 0, .5); }
    for (const [x, t] of [[-90, 'food'], [-30, 'juice'], [60, 'food'], [150, 'juice']]) this.kiosk(x, 243, t);
    for (const s of [-1, 1]) this.B('sand', s * 336, 243).flat(s > 0 ? 312 : -360, 235, s > 0 ? 360 : -312, 250.1, .125, '#ffffff', 9); for (let x = -360; x < 360; x += 40) { const a = [[250, .15], [262, -.18], [280, -.69], [330, -4]]; for (let k = 0; k < 3; k++) { const [z0, y0] = a[k], [z1, y1] = a[k + 1]; this.B('sand', x + 20, z0).quad([x, y1, z1], [x + 40, y1, z1], [x + 40, y0, z0], [x, y0, z0], '#ffffff', [x / 9, -z1 / 9, (x + 40) / 9, -z0 / 9]); } }
    for (let k = 0; k < 34; k++) { const x = R.range(-290, 180), z = R.range(254, 264), c = R.pick(['#d6455f', '#2f8f9a', '#e8c04f', '#f08a24']), g = this.B('prop', x, z), y = this.groundAt(x, z); if (Math.abs(x) < 9) continue; g.cyl(x, y, z, .04, .04, 2.3, 5, '#f4efe4'); for (let q = 0; q < 8; q++) { const a = q / 8 * TAU, b = (q + 1) / 8 * TAU; this.B('leaf', x, z).quad([x + Math.sin(a) * 1.6, y + 2, z + Math.cos(a) * 1.6], [x + Math.sin(b) * 1.6, y + 2, z + Math.cos(b) * 1.6], [x, y + 2.55, z], [x, y + 2.55, z], q % 2 ? c : '#fbf4e4', [.1, 0, .1, 0]); } g.box(x + 1.4, y, z, .7, .28, 1.9, c); }
    // pier and lighthouse
    const p = G(0, 300); for (let z = 250; z < 346; z += 2) p.box(0, .28, z + 1, 8.4, .17, 1.9, z % 4 ? '#a5835c' : '#94744f'); for (let z = 252; z < 346; z += 8) for (const s of [-1, 1]) { p.cyl(s * 3.9, -4, z, .22, .22, 5.4, 7, '#6d5237'); p.box(s * 4.1, 1.25, z + 4, .1, .1, 8, '#f4efe4'); p.box(s * 4.1, .85, z + 4, .06, .06, 8, '#f4efe4'); }
    for (const s of [-1, 1]) this.solid(s * 4.2 - .15, s * 4.2 + .15, 251, 346, 1.35); this.solid(-4.4, 4.4, 344, 346, 40); p.cyl(0, -4, 350, 9, 8, 4.6, 16, '#8f8878'); p.cyl(0, .5, 350, 3.6, 3.2, 5, 16, '#fbf6ea'); p.cyl(0, 5.5, 350, 3.2, 2.8, 5, 16, '#d6455f'); p.cyl(0, 10.5, 350, 2.8, 2.4, 5, 16, '#fbf6ea'); p.cyl(0, 15.5, 350, 3.2, 3.2, .4, 16, '#3a4a52'); p.cyl(0, 15.9, 350, 1.7, 1.7, 2.4, 12, '#ffe9a8'); p.dome(0, 18.3, 350, 2.1, 1.6, '#d6455f');
    // moored ship and fishing boats
    const s = G(230, 330); s.box(225, -2, 335, 100, 8, 18, '#2d4a5c'); s.box(225, 5, 335, 101, .8, 19, '#c04a34'); s.box(265, 6, 335, 14, 14, 15, '#f1ece0'); s.box(265, 20, 335, 5, 5, 5, '#d6455f'); for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < R.int(1, 3); c++) s.box(186 + a * 12, 6 + c * 2.6, 329 + b * 6, 11, 2.5, 5, R.pick(['#c04a34', '#2d6f86', '#d99a3a', '#4a7d55']));
    for (let k = 0; k < 12; k++) { const x = R.range(-280, 150), z = R.range(305, 380), g = G(x, z), c = R.pick(['#2f8f9a', '#f4efe4', '#d6455f', '#35618a']); if (Math.abs(x) < 16) continue; g.box(x, -.7, z, 6, 1.1, 2, c); g.box(x + 3.6, -.4, z, 1.6, .8, 1.2, c); g.box(x - .8, .4, z, 1.8, 1.4, 1.5, '#fbf6ea'); }
  }
  road(x, z) { if (Math.abs(x) > 312 || Math.abs(z) > 236) return false; const u = Math.abs(((x + 4.5 * P) % P + P) % P - P / 2), v = Math.abs(((z + 3.5 * P) % P + P) % P - P / 2); return u < ROAD || v < ROAD; }
  signals() {
    const bulb = new THREE.SphereGeometry(.13, 8, 6), n = NX * NZ * 4 * 3; this.bulbs = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ toneMapped: false }), n); this.bulbs.frustumCulled = false; const m = new THREE.Matrix4(); this.sig = []; let k = 0;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) for (let d = 0; d < 4; d++) { // d: direction of travel that obeys this head
      const [dx, dz] = DIRS[d], rx = -dz, rz = dx, X = nodeX(i) - dx * 9 + rx * 8.7, Z = nodeZ(j) - dz * 9 + rz * 8.7, G = gateAt(i, j), ok = okNode(i - dx, j - dz) || (G && (G.d + 2) % 4 === d); if (ok) { const g = this.B('prop', X, Z), y = 0; g.cyl(X, y, Z, .1, .07, 5.6, 7, '#3f4a4c'); g.beam([X, 5.4, Z], [X - rx * 4.6, 5.4, Z - rz * 4.6], .1, .1, '#3f4a4c'); const hx = X - rx * 4.6, hz = Z - rz * 4.6; g.box(hx, 4.6, hz, .42, 1.2, .42, '#23292b'); g.box(X - dx * .1, 2.2, Z - dz * .1, .36, 1, .36, '#23292b'); this.post(X, Z, .14, 5); this.sig.push({ i, j, a: d % 2, k }); for (let b = 0; b < 3; b++) { m.makeTranslation(hx - dx * .2, 5.56 - b * .36, hz - dz * .2); this.bulbs.setMatrixAt(k + b, m); } } else for (let b = 0; b < 3; b++) { m.makeScale(0, 0, 0); this.bulbs.setMatrixAt(k + b, m); } k += 3;
    }
    this.cOn = [new THREE.Color(.1, 1.6, .5), new THREE.Color(1.8, .9, .1), new THREE.Color(2, .1, .08)]; this.cOff = new THREE.Color(.03, .04, .04); for (let q = 0; q < n; q++) this.bulbs.setColorAt(q, this.cOff); this.scene.add(this.bulbs);
  }
  finish(R) {
    this.kit.finish(); void R; for (const [k, g] of this.chunks) { const mat = k.split('|')[0], m = new THREE.Mesh(g.build(), this.M[mat]); m.receiveShadow = true; m.castShadow = !['road', 'mark', 'pave', 'cobble', 'grass', 'sand', 'decal', 'pane', 'sign', 'glow', 'water', 'ceil'].includes(mat); m.renderOrder = mat === 'decal' ? 1 : 0; m.receiveShadow = mat !== 'decal'; m.matrixAutoUpdate = false; this.scene.add(m); const b = m.geometry.boundingSphere; this.lods.push([m, b.center.x, b.center.z, b.radius, { mark: 520, decal: 200, pane: 260, glow: 420, wood: 200, ceil: 200, water: 400, sign: 600, prop: 700, bark: 420, leaf: 520, tree: 620 }[mat] || 1150]); } this.chunks.clear();
    // knock-over street furniture, instanced
    const lc = '#24393b', lamp = new Geo().cyl(0, 0, 0, .19, .17, .12, 12, lc).cyl(0, .12, 0, .14, .1, .55, 12, lc).cyl(0, .67, 0, .115, .115, .06, 12, '#3c5557').cyl(0, .73, 0, .075, .048, 5.1, 10, lc).cyl(0, 3.4, 0, .075, .075, .05, 10, '#3c5557').dome(0, 5.83, 0, .07, .09, lc, 8, 3); { let q = [0, 5.6, 0]; for (let k = 1; k <= 6; k++) { const a = k / 6 * 1.45, n = [0, 5.6 + Math.sin(a) * .42, (1 - Math.cos(a)) * 1.5]; lamp.beam(q, n, .055, .055, lc); q = n; } lamp.box(0, 5.9, 1.62, .3, .07, .78, lc).box(0, 5.97, 1.55, .2, .06, .5, '#3c5557'); }
    const bing = new Geo().cyl(0, .04, 0, .25, .28, .78, 16, '#22312f').cyl(0, .82, 0, .32, .32, .05, 16, '#8e9294').dome(0, .87, 0, .3, .16, '#2a3d3a', 16, 4).cyl(0, 0, 0, .2, .2, .05, 12, '#15181a'); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; bing.box(Math.sin(a) * .285, .1, Math.cos(a) * .285, .06, .68, .025, '#8a5f38', a); } const bin = bing.build(); const hyd = new Geo().cyl(0, 0, 0, .16, .14, .55, 8, '#d6455f').dome(0, .55, 0, .16, .15, '#d6455f', 8, 3).cyl(0, 0, 0, .21, .21, .05, 12, '#a02a3d').cyl(0, .5, 0, .19, .19, .05, 12, '#a02a3d').cyl(0, .68, 0, .05, .05, .07, 6, '#e8c04f').box(0, .32, 0, .44, .12, .12, '#e8c04f').box(0, .3, .16, .15, .16, .1, '#e8c04f').build(); const bg = new Geo(); for (let k = 0; k < 5; k++) bg.box(0, .43, -.18 + k * .1, 1.75, .04, .08, k % 2 ? '#8a5c34' : '#96683c'); for (let k = 0; k < 4; k++) bg.beam([-.875, .56 + k * .105, -.24 - k * .035], [.875, .56 + k * .105, -.24 - k * .035], .035, .085, k % 2 ? '#8a5c34' : '#96683c'); for (const x of [-.7, .7]) { bg.beam([x, 0, .22], [x, .43, .2], .05, .05, '#1c2322'); bg.beam([x, 0, -.24], [x, .43, -.2], .05, .05, '#1c2322'); bg.beam([x, .4, -.2], [x, .95, -.38], .05, .05, '#1c2322'); bg.beam([x, .41, -.22], [x, .41, .24], .05, .04, '#1c2322'); bg.beam([x, .66, -.26], [x, .66, .2], .06, .035, '#1c2322'); bg.beam([x, .43, .2], [x, .66, .2], .045, .045, '#1c2322'); } const bench = bg.build(); const G = { lamp: lamp.build(), bin, hydrant: hyd, bench }; this.inst = {}; for (const k in this.kinds) { const L = this.kinds[k], m = new THREE.InstancedMesh(G[k], this.M.prop, L.length); m.frustumCulled = false; m.castShadow = k !== 'lamp'; L.forEach((o, q) => { o.k = q; m.setMatrixAt(q, mat4(o.x, o.y, o.z, 0, o.ry, 0)); this.put(Object.assign(o, { c: 1, h: k === 'bench' ? .6 : k === 'lamp' ? 5 : 1, y0: 0 }), o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r); }); this.inst[k] = m; this.scene.add(m); }
    // night-time lamp glow: a pool on the ground and a bright head
    const glow = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; })()); this.glow = glow;
    const pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-Math.PI / 2); this.poolMat = new THREE.MeshBasicMaterial({ map: glow, color: '#ffb866', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const L = this.kinds.lamp; this.pools = new THREE.InstancedMesh(pg, this.poolMat, L.length); this.pools.frustumCulled = false; this.headMat = new THREE.MeshBasicMaterial({ color: '#3a3a36', toneMapped: false }); this.heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .05, .6), this.headMat, L.length); this.heads.frustumCulled = false;
    L.forEach((o, q) => { const s = Math.sin(o.ry), c = Math.cos(o.ry); this.pools.setMatrixAt(q, mat4(o.x + s * 2, o.y + .03, o.z + c * 2)); this.heads.setMatrixAt(q, mat4(o.x + s * 1.7, o.y + 5.86, o.z + c * 1.7, 0, o.ry, 0)); }); this.scene.add(this.pools, this.heads); this.fly = [];
    // light falling out of the shop windows
    const S = this.kit.shops, sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sc = new THREE.Color(), hue = ['#ffb070', '#ffb870', '#ffc46e', '#c8ffe4', '#b9ccff', '#ffc0a8', '#ffe0a0']; this.spillMat = this.poolMat.clone(); this.spill = new THREE.InstancedMesh(sg, this.spillMat, S.length); this.spill.frustumCulled = false; S.forEach((o, q) => { this.spill.setMatrixAt(q, mat4(o[0], o[1] + .02, o[2], 0, o[3], 0, o[4] * 1.15, 1, 5.6)); this.spill.setColorAt(q, sc.set(hue[o[5]])); }); this.spillMat.color.set('#ffffff'); this.scene.add(this.spill);
  }
  // send a prop flying when a car hits it
  knock(o, vx, vz) {
    if (!o.alive) return; o.alive = false; o.off = true; this.fly.push({ o, x: o.x, y: o.y + .1, z: o.z, vx: vx * (o.kind === 'lamp' ? .25 : .8), vz: vz * (o.kind === 'lamp' ? .25 : .8), vy: o.kind === 'lamp' ? 0 : 2 + hyp(vx, vz) * .16, tilt: 0, ax: Math.atan2(vx, vz), t: 0 });
    if (o.kind === 'lamp') { const z = mat4(0, -50, 0, 0, 0, 0, 0); this.pools.setMatrixAt(o.k, z); this.heads.setMatrixAt(o.k, z); this.pools.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true; }
  }
  update(dt, night, wet) {
    for (const a of this.autos || []) { const P = this.who?.() || [], n = P.some(p => hyp(p.x - a.x, p.z - a.z) < 2.6) ? 1 : 0; if (n !== a.n) { a.n = n; if (this.onDoor && a.n !== undefined) this.onDoor(a, n); } a.k = clamp(a.k + (n ? 1 : -1) * dt * 1.7, 0, 1); const e = a.k * a.k * (3 - 2 * a.k); a.o.off = a.k > .35; for (const [g, s] of a.L) g.position.x = a.x + s * (a.w / 4 + e * a.w * .47); }
    if (this.M.water.normalMap) { this.M.water.normalMap.offset.x = this.time * .02; this.M.water.normalMap.offset.y = this.time * .013; } this.M.glow.color.setScalar(.5 + night * 1.5);
    this.time += dt; this.M.wind.value += dt; this.land.update(dt, night, this.eye); if (this.eye && (this.lt = (this.lt || 0) - dt) < 0) { this.lt = .3; const e = this.eye; for (const l of this.lods) l[0].visible = hyp(l[1] - e.x, l[2] - e.z) - l[3] < l[4]; } this.M.gust.value = 1 + wet * 1.8;
    const s = Math.floor(this.time * 4); if (s !== this.lastSig) { this.lastSig = s; for (const h of this.sig) { const st = this.signal(h.i, h.j, h.a); this.bulbs.setColorAt(h.k, st === 2 ? this.cOn[2] : this.cOff); this.bulbs.setColorAt(h.k + 1, st === 1 ? this.cOn[1] : this.cOff); this.bulbs.setColorAt(h.k + 2, st === 0 ? this.cOn[0] : this.cOff); } this.bulbs.instanceColor.needsUpdate = true; }
    for (const k of ['stone', 'stucco', 'modern', 'glass', 'office']) this.M[k].emissiveIntensity = night * .95; this.M.shop.emissiveIntensity = night * 1.1; this.M.board.emissiveIntensity = night * .7; this.poolMat.opacity = night * .22; this.spillMat.opacity = night * .34; this.M.sign.emissiveIntensity = .12 + night * .95; this.headMat.color.setRGB(.2 + night * 2.2, .2 + night * 1.7, .18 + night); this.M.wet.value = wet;
    for (let q = this.fly.length; q--;) { const f = this.fly[q]; f.t += dt; const lamp = f.o.kind === 'lamp', g = this.groundAt(f.x, f.z); f.vy -= 14 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; if (f.y < g + (lamp ? 0 : .15)) { f.y = g + (lamp ? 0 : .15); f.vy *= -.3; f.vx *= .86; f.vz *= .86; } f.tilt = lamp ? Math.min(1.5, f.t * f.t * 3.2) : f.tilt + hyp(f.vx, f.vz) * dt * 1.4; const e = new THREE.Matrix4().makeTranslation(f.x, f.y, f.z).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(f.ax), 0, -Math.sin(f.ax)), f.tilt)).multiply(new THREE.Matrix4().makeRotationY(f.o.ry)); this.inst[f.o.kind].setMatrixAt(f.o.k, e); this.inst[f.o.kind].instanceMatrix.needsUpdate = true; if (f.t > 6) this.fly.splice(q, 1); }
  }
}
