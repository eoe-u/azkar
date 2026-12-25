// Shared maths, random numbers and a small geometry builder.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const hyp = Math.hypot;

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const rand = (a, b) => a + (b - a) * Math.random();

// piecewise-linear table lookup, smoothed; table = [[x,v],...]
export function curve(tab, x) {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) {
    const [x0, a] = tab[i - 1], [x1, b] = tab[i];
    const m0 = i > 1 ? (b - tab[i - 2][1]) / (x1 - tab[i - 2][0]) : (b - a) / (x1 - x0);
    const m1 = i < tab.length - 1 ? (tab[i + 1][1] - a) / (tab[i + 1][0] - x0) : (b - a) / (x1 - x0);
    const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * m1;
  }
  return tab[tab.length - 1][1];
}

const _c = new THREE.Color();
const colCache = new Map();
export function col(hex) {
  if (typeof hex !== 'string') return hex;
  let c = colCache.get(hex);
  if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; colCache.set(hex, c); }
  return c;
}
export const shade = (c, k) => { c = col(c); return [c[0] * k, c[1] * k, c[2] * k]; };

// Accumulates coloured, textured triangles into one BufferGeometry.
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get empty() { return !this.p.length; }
  vert(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  quad(a, b, c, d, color, uv = [0, 0, 1, 1]) {
    color = col(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; let l = hyp(nx, ny, nz); if (l < 1e-12) { ny = l = 1; } nx /= l; ny /= l; nz /= l;
    const k = this.vert(...a, nx, ny, nz, uv[0], uv[1], color); this.vert(...b, nx, ny, nz, uv[2], uv[1], color);
    this.vert(...c, nx, ny, nz, uv[2], uv[3], color); this.vert(...d, nx, ny, nz, uv[0], uv[3], color);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    return this;
  }
  // flat, upward-facing rectangle with world-scaled uv
  flat(x0, z0, x1, z1, y, color, s = 4) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color, [x0 / s, -z1 / s, x1 / s, -z0 / s]); }
  // centre at cx,cz; base at y
  box(cx, y, cz, sx, sy, sz, color, ry = 0, topColor) {
    color = col(color); const top = topColor ? col(topColor) : color, c = Math.cos(ry), s = Math.sin(ry), X = sx / 2, Z = sz / 2;
    const P = (x, yy, z) => [cx + x * c + z * s, yy, cz - x * s + z * c], y1 = y + sy;
    this.quad(P(-X, y, Z), P(X, y, Z), P(X, y1, Z), P(-X, y1, Z), color); this.quad(P(X, y, Z), P(X, y, -Z), P(X, y1, -Z), P(X, y1, Z), color);
    this.quad(P(X, y, -Z), P(-X, y, -Z), P(-X, y1, -Z), P(X, y1, -Z), color); this.quad(P(-X, y, -Z), P(-X, y, Z), P(-X, y1, Z), P(-X, y1, -Z), color);
    this.quad(P(-X, y1, Z), P(X, y1, Z), P(X, y1, -Z), P(-X, y1, -Z), top);
    if (y > .5) this.quad(P(-X, y, -Z), P(X, y, -Z), P(X, y, Z), P(-X, y, Z), color);
    return this;
  }
  // rectangular beam between two points
  beam(a, b, w, h, color) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.BoxGeometry(w, h, l);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...b), new THREE.Vector3(...a), Math.abs(d.y) > .98 * l ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    return this.add(g, m, color);
  }
  cyl(x, y, z, r0, r1, h, n, color, cap = true) {
    color = col(color); const sl = (r0 - r1) / h, l = hyp(1, sl), base = this.p.length / 3;
    for (let k = 0; k <= n; k++) { const a = k / n * TAU, s = Math.sin(a), c = Math.cos(a); this.vert(x + s * r0, y, z + c * r0, s / l, sl / l, c / l, k / n, 0, color); this.vert(x + s * r1, y + h, z + c * r1, s / l, sl / l, c / l, k / n, 1, color); }
    for (let k = 0; k < n; k++) { const q = base + k * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    if (cap && r1 > .01) { const m = this.vert(x, y + h, z, 0, 1, 0, .5, .5, color); for (let k = 0; k <= n; k++) { const a = k / n * TAU; this.vert(x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1, 0, 1, 0, .5, .5, color); if (k) this.i.push(m, m + k, m + k + 1); } }
    return this;
  }
  dome(x, y, z, r, h, color, n = 14, m = 6) {
    color = col(color); const base = this.p.length / 3;
    for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const a = k / n * TAU, b = j / m * Math.PI / 2, s = Math.sin(a) * Math.cos(b), c = Math.cos(a) * Math.cos(b); this.vert(x + s * r, y + Math.sin(b) * h, z + c * r, s, Math.sin(b), c, k / n, j / m, color); }
    for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const q = base + j * (n + 1) + k; this.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); }
    return this;
  }
  add(g, m, color) {
    color = color ? col(color) : null; if (m) { g = g.clone(); g.applyMatrix4(m); }
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, base = this.p.length / 3;
    for (let k = 0; k < P.count; k++) this.vert(P.getX(k), P.getY(k), P.getZ(k), N.getX(k), N.getY(k), N.getZ(k), U ? U.getX(k) : 0, U ? U.getY(k) : 0, color || (C ? [C.getX(k), C.getY(k), C.getZ(k)] : [1, 1, 1]));
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export function canvasTex(w, h, draw, repeat = true, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
