// Depth for the flat facades: real sills, arches, frames, fins, cooling units, doors and shop surrounds,
// drawn as instances close to the camera only. Also the lit signs of the town.
import * as THREE from 'three';
import { Geo, canvasTex, col, hyp } from './core.js';
import { CELLS } from './textures.js';

const box = (g, x0, x1, y0, y1, d, c, z0 = -.02) => { // open at the back
  c = col(c); const P = (x, y, z) => [x, y, z]; g.quad(P(x0, y0, d), P(x1, y0, d), P(x1, y1, d), P(x0, y1, d), c); g.quad(P(x1, y0, d), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, d), c); g.quad(P(x0, y0, z0), P(x0, y0, d), P(x0, y1, d), P(x0, y1, z0), c); g.quad(P(x0, y1, d), P(x1, y1, d), P(x1, y1, z0), P(x0, y1, z0), c); g.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, d), P(x0, y0, d), c); return g;
};
const px = v => (v - 128) / 256 * 3.6, py = v => (256 - v) / 256 * 3.3;
const make = {
  stone() { const g = new Geo(), L = '#efe2c4', D = '#d3bf98', cy = py(106); box(g, -.92, .92, .57, .72, .17, L); for (const s of [-1, 1]) box(g, s < 0 ? -.87 : .675, s < 0 ? -.675 : .87, .72, cy, .07, D); const n = 9, a0 = [.675, .62], a1 = [.97, .9]; for (let k = 0; k < n; k++) { const a = Math.PI * (1 - k / n), b = Math.PI * (1 - (k + 1) / n), c = k % 2 ? '#b9765c' : L, z = k === 4 ? .15 : .1, p = (q, r, zz) => [Math.cos(q) * r[0], cy + Math.sin(q) * r[1], zz]; g.quad(p(a, a0, z), p(b, a0, z), p(b, a1, z), p(a, a1, z), c); g.quad(p(a, a1, z), p(b, a1, z), p(b, a1, -.02), p(a, a1, -.02), c); g.quad(p(a, a0, -.02), p(b, a0, -.02), p(b, a0, z), p(a, a0, z), c); } return g; },
  stucco() { const g = new Geo(), c = '#fffaf0', x0 = px(72), x1 = px(184); box(g, x0 - .06, x1 + .06, py(218), py(206), .19, '#efe6d4'); box(g, x0 - .1, x1 + .1, py(40), py(29), .2, c); box(g, x0, px(84), py(206), py(40), .09, c); box(g, px(172), x1, py(206), py(40), .09, c); box(g, px(84), px(172), py(52), py(40), .09, c); return g; },
  wide() { return modern(200, 142); }, slim() { return modern(128, 168); },
  office() { const g = new Geo(), c = '#f0e8da'; for (let k = 0; k < 4; k++) box(g, px(k * 64 - 7), px(k * 64 + 7), 0, 3.3, .2, c); box(g, -1.8, 1.8, py(56), py(47), .27, '#faf4e8'); box(g, -1.8, 1.8, py(205), py(196), .25, '#faf4e8'); return g; },
  glass() { const g = new Geo(), c = '#a9b4b8'; for (const x of [0, 128]) box(g, px(x - 2.5), px(x + 2.5), 0, 3.3, .13, c); box(g, -1.8, 1.8, -.04, .05, .09, '#8d999e'); return g; },
  ac() { const g = new Geo(), x0 = px(184), x1 = px(236), y0 = py(172), y1 = py(136); box(g, x0, x1, y0, y1, .42, '#dcddd8', .02); box(g, x0 + .06, x0 + .46, y0 + .05, y1 - .05, .43, '#6f7472', .4); for (let k = 0; k < 4; k++) box(g, x0 + .06, x0 + .46, y0 + .09 + k * .09, y0 + .12 + k * .09, .445, '#b8bbb6', .42); for (const x of [x0 + .08, x1 - .12]) box(g, x, x + .04, y0 - .12, y0, .4, '#5d605f', 0); return g; },
  // entrance of a house or a block of flats
  door() { const g = new Geo(), W = '#f3ece0'; box(g, -1.8, 1.8, 0, 3.2, .1, W); box(g, -1.02, -.84, 0, 2.62, .24, '#d8cdb9'); box(g, .84, 1.02, 0, 2.62, .24, '#d8cdb9'); box(g, -1.02, 1.02, 2.44, 2.62, .24, '#d8cdb9'); box(g, -.84, .84, .12, 2.44, .13, '#2b3338'); for (const s of [-1, 1]) { box(g, s < 0 ? -.8 : .03, s < 0 ? -.03 : .8, .14, 2.42, .16, '#6b4a30'); box(g, s < 0 ? -.68 : .14, s < 0 ? -.14 : .68, 1.05, 2.26, .175, '#1f2b31'); box(g, s < 0 ? -.68 : .14, s < 0 ? -.14 : .68, .32, .9, .175, '#5a3c26'); box(g, s < 0 ? -.13 : .07, s < 0 ? -.07 : .13, .98, 1.3, .24, '#d2b36a', .16); } box(g, -1.35, 1.35, 2.78, 2.92, 1.15, '#cfc4b0'); box(g, -1.5, 1.5, -.14, .06, 1.25, '#bdb4a4'); box(g, -1.25, 1.25, .06, .13, .9, '#cdc4b4'); for (const x of [-1.42, 1.24]) { box(g, x, x + .18, 1.78, 2.1, .28, '#3a3f40', .08); } box(g, 1.2, 1.44, 1.2, 1.52, .13, '#8f9490'); return g; },
  // piers, plinth and sign frame round a 7.5 m shop front
  shop() { const g = new Geo(), c = '#cbbfa8', x = 3.75; for (const s of [-1, 1]) { box(g, s < 0 ? -x : x - .27, s < 0 ? -x + .27 : x, 0, 3.98, .2, c); box(g, s < 0 ? -x : x - .33, s < 0 ? -x + .33 : x, 0, .42, .26, '#a99c86'); } box(g, -x + .27, x - .27, 2.78, 2.9, .3, '#2b2e30'); box(g, -x + .27, x - .27, 3.86, 3.98, .3, '#2b2e30'); box(g, -x + .27, x - 2.05, 0, .32, .12, '#8b8172'); return g; }
};
function modern(w, h) { const g = new Geo(), c = '#6a6d6c', x0 = px(22), x1 = px(34 + w), y1 = py(32), y0 = py(44 + h); box(g, x0, x0 + .1, y0, y1, .15, c); box(g, x1 - .1, x1, y0, y1, .15, c); box(g, x0, x1, y1 - .1, y1, .2, c); box(g, x0 - .06, x1 + .06, y0 - .1, y0 + .02, .24, '#ddd8cd'); return g; }

export class Kit {
  constructor(city) { this.c = city; this.L = new Map(); this.shops = []; }
  put(k, x, y, z, dx, dz, w, h, tint) { const c = Math.floor(x / 76) + '|' + Math.floor(z / 76), q = k + '|' + c; let l = this.L.get(q); if (!l) this.L.set(q, l = []); l.push([x, y + (this.c.yo || 0), z, dx, dz, w, h, tint]); }
  // one side of a building: the same bays the facade texture was laid out in
  side(kind, ax, az, dx, dz, len, bays, floors, y, ou, ov, tint, door) {
    const T = CELLS[kind]; if (!T) return; const w = len / bays; for (let b = 0; b < bays; b++) for (let f = 0; f < floors; f++) { const x = ax + dx * (b + .5) * w, z = az + dz * (b + .5) * w, Y = y + f * 3.3, k = T[((Math.round(ou * 4) + b) & 3) * 4 + 3 - ((Math.round(ov * 4) + f) & 3)]; if (door && !f && b === bays >> 1) { this.put('door', x, Y, z, dx, dz, w / 3.6, 1, tint); continue; } this.put(k.k, x, Y, z, dx, dz, w / 3.6, 1, tint); if (k.ac) this.put('ac', x, Y, z, dx, dz, w / 3.6, 1, '#ffffff'); }
  }
  finish() {
    const m = new THREE.Matrix4(), G = {}, C = new THREE.Color(), c = this.c; for (const [q, l] of this.L) { const k = q.split('|')[0], g = G[k] ||= make[k]().build(), im = new THREE.InstancedMesh(g, c.M.prop, l.length); l.forEach((o, i) => { const [x, y, z, dx, dz, w, h, t] = o; m.set(dx * w, 0, -dz, x, 0, h, 0, y, dz * w, 0, dx, z, 0, 0, 0, 1); im.setMatrixAt(i, m); const q = col(t); im.setColorAt(i, C.setRGB(q[0], q[1], q[2])); }); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; im.matrixAutoUpdate = false; im.visible = false; c.scene.add(im); const b = im.boundingSphere; c.lods.push([im, b.center.x, b.center.z, b.radius, k === 'glass' || k === 'office' ? 110 : 80]); } this.L.clear(); void hyp;
  }
}

// ---- signs: one strip each, eight times as wide as high
export const SIGNS = { police: ['POLICE', 'شرطة', '#173a66', '#ffffff'], garage: ["SAMIR'S GARAGE", 'كراج سمير', '#26282d', '#ffb548'], clinic: ['QAMAR CLINIC', 'عيادة قمر', '#f4f8f7', '#c62f45'], arms: ['FALCON ARMS', 'أسلحة الصقر', '#1d2a22', '#f0dca6'], fuel: ['ROUTE FUEL', 'محطة وقود', '#c93a4e', '#ffffff'], home: ['DAR AL-QAMAR', 'دار القمر', '#e9ddc6', '#6b4a28'], cells: ['CUSTODY', 'التوقيف', '#2a3440', '#dfe7ee'], desk: ['INFORMATION', 'الاستعلامات', '#173a66', '#ffffff'] };
export function signMat() {
  const K = Object.values(SIGNS), map = canvasTex(1024, 1024, c => K.forEach(([en, ar, bg, fg], k) => { const y = k * 128; c.fillStyle = bg; c.fillRect(0, y, 1024, 128); c.strokeStyle = fg; c.globalAlpha = .5; c.lineWidth = 3; c.strokeRect(9, y + 9, 1006, 110); c.globalAlpha = 1; c.fillStyle = fg; c.textBaseline = 'middle'; c.font = '78px Lalezar, sans-serif'; c.textAlign = 'left'; c.direction = 'ltr'; c.fillText(en, 38, y + 70, 560); c.textAlign = 'right'; c.direction = 'rtl'; c.font = '84px Lalezar, sans-serif'; c.fillText(ar, 986, y + 66, 370); }), false);
  return new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true });
}
// centre x,z on the wall, outward direction n
export function sign(city, k, x, y, z, w, nx, nz, case_ = '#22262a') { const i = Object.keys(SIGNS).indexOf(k), h = w / 8, dx = nz, dz = -nx, P = (a, yy, d) => [x + dx * a + nx * d, yy, z + dz * a + nz * d], g = city.B('sign', x, z), b = city.B('prop', x, z), W = w / 2; g.quad(P(-W, y, .16), P(W, y, .16), P(W, y + h, .16), P(-W, y + h, .16), '#ffffff', [0, 1 - (i + 1) / 8, 1, 1 - i / 8]); if (case_) b.box(x + nx * .06, y - .06, z + nz * .06, Math.abs(dx) * (w + .12) + Math.abs(nx) * .16, h + .12, Math.abs(dz) * (w + .12) + Math.abs(nz) * .16, case_); }
