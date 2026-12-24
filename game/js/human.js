// Skinned people. One body builder, one skeleton, fully procedural animation:
// gait comes from foot targets solved with two-bone IK, so feet plant instead of sliding.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, col, shade, rng, TAU, hyp, curve } from './core.js';
import { crowdHead, heroHead } from './head.js';

const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thL: 11, shL: 12, ftL: 13, thR: 14, shR: 15, ftR: 16 };
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const BIND = [[0, .96, 0], [0, 1.08, 0], [0, 1.26, 0], [0, 1.5, -.008], [0, 1.58, 0], [.19, 1.425, -.005], [.205, 1.145, -.01], [.212, .89, 0], [-.19, 1.425, -.005], [-.205, 1.145, -.01], [-.212, .89, 0], [.092, .93, 0], [.095, .505, .004], [.098, .088, -.012], [-.092, .93, 0], [-.095, .505, .004], [-.098, .088, -.012]];
const L1 = .425, L2 = .417, A1 = .281, A2 = .255, NB = 17;
export { B };

class SG { // skinned geometry accumulator
  constructor() { this.p = []; this.c = []; this.s = []; this.w = []; this.i = []; }
  v(x, y, z, c, w) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); const s = [0, 0, 0, 0], q = [0, 0, 0, 0]; w.forEach(([b, k], n) => { s[n] = b; q[n] = k; }); this.s.push(...s); this.w.push(...q); return this.p.length / 3 - 1; }
  // rings: [cx,cy,cz, ra, rb, weights, colour?]; axis y or z; caps on request
  tube(R, n, color, axis = 'y', cap0, cap1) {
    let base = -1; const ids = []; for (const r of R) { const c = col(r[6] || color), row = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, s = Math.sin(a), q = Math.cos(a), e = r[7] || 1, S = Math.sign(s) * Math.pow(Math.abs(s), e), Q = Math.sign(q) * Math.pow(Math.abs(q), e); row.push(axis === 'y' ? this.v(r[0] + S * r[3], r[1], r[2] + Q * r[4], c, r[5]) : this.v(r[0] + Q * r[3], r[1] + S * r[4], r[2], c, r[5])); } ids.push(row); }
    const dn = axis === 'y' ? R[R.length - 1][1] < R[0][1] : R[R.length - 1][2] < R[0][2], T = (a, b, c) => dn ? this.i.push(a, c, b) : this.i.push(a, b, c);
    for (let j = 1; j < ids.length; j++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, a = ids[j - 1][k], b = ids[j - 1][m], c = ids[j][m], d = ids[j][k]; T(a, b, c); T(a, c, d); }
    const cap = (row, r, f) => { const m = this.v(r[0], r[1], r[2], col(r[6] || color), r[5]); for (let k = 0; k < n; k++) f ? T(m, row[(k + 1) % n], row[k]) : T(m, row[k], row[(k + 1) % n]); }; if (cap0) cap(ids[0], R[0], true); if (cap1) cap(ids[ids.length - 1], R[R.length - 1], false); void base;
  }
  mesh(P, C, I, bone, off, s = 1) { const b = this.p.length / 3; P.forEach((p, k) => this.v(p[0] * s + off[0], p[1] * s + off[1], p[2] * s + off[2], C[k], [[bone, 1]])); for (const k of I) this.i.push(b + k); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.s, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.w, 4)); g.setIndex(this.i); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2); return g; }
}

export function bodyGeo(o) {
  const g = new SG(), f = o.fem ? 1 : 0, bulk = o.bulk || 1, N = o.hero ? 18 : 12, M = o.hero ? 12 : 8, sk = o.skin, top = o.top, bot = o.bottom, H = [[0, 1]], S = [[1, 1]], C = [[2, 1]], mix = (a, b, t) => [[a, 1 - t], [b, t]];
  const sh = lerp(.2, .172, f) * bulk, wa = lerp(.162, .128, f) * bulk, hp = lerp(.168, .178, f) * bulk, d = .118 * bulk;
  if (o.dress) { const L = o.dress; g.tube([[0, L, 0, .25, .22, [[11, .3], [14, .3], [0, .4]]], [0, .5, 0, .235, .2, [[11, .3], [14, .3], [0, .4]]], [0, .75, 0, .21, .165, [[0, .7], [11, .15], [14, .15]]], [0, .95, 0, hp, d * 1.06, H], [0, 1.08, 0, wa, d * .95, S]], N, top, 'y'); }
  else g.tube([[0, .82, 0, hp * .8, d * .86, H], [0, .87, 0, hp * .93, d * .95, H], [0, .94, 0, hp * .86, d * .86, H]], N, bot, 'y', true);
  // shirt
  g.tube([[0, .87, 0, hp * 1.13, d * 1.24, H], [0, .97, 0, hp * 1.06, d * 1.13, mix(0, 1, .3)], [0, 1.08, .002, wa * 1.04, d * (1 + .1 * (bulk - 1)), S], [0, 1.18, .004, lerp(wa, sh, .4), d * 1.02, mix(1, 2, .5)], [0, 1.29, .006, sh * .94, d * (1.06 + f * .22), C, 0, .85], [0, 1.375, .002, sh * .985, d * 1.0, C, 0, .8], [0, 1.44, -.004, sh * .86, d * .82, C, 0, .85], [0, 1.485, -.008, sh * .5, d * .66, C], [0, 1.5, -.008, .066, .066, C]], N, top, 'y');
  g.tube([[0, 1.46, -.01, .058, .06, C], [0, 1.52, -.004, .053, .056, [[3, 1]]], [0, 1.6, .004, .054, .058, [[4, 1]]]], M, o.veil || sk, 'y');
  if (o.collar) { const c = o.collar === true ? shade(top, .88) : o.collar; g.tube([[0, 1.468, .0, .098, .094, C], [0, 1.497, -.004, .083, .082, C], [0, 1.522, -.012, .068, .068, C], [0, 1.505, -.008, .06, .062, C]], N, c, 'y'); if (o.hero) { const P = [], Q = [], I = []; for (let k = 0; k < 5; k++) { const y = 1.47 - k * .032, z = .083 + k * .0125; P.push([-.014, y, z], [.014, y, z]); Q.push(col(shade(top, .8)), col(shade(top, .8))); if (k) { const b = k * 2; I.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); } } g.mesh(P, Q, I, 2, [0, 0, .002]); for (const y of [1.445, 1.395]) { const z = .083 + (1.47 - y) / .032 * .0125 + .006; g.mesh([[-.006, y - .006, z], [.006, y - .006, z], [.006, y + .006, z], [-.006, y + .006, z]], [col('#d9d5c4'), col('#d9d5c4'), col('#d9d5c4'), col('#d9d5c4')], [0, 1, 2, 0, 2, 3], 2, [0, 0, 0]); } } }
  if (o.vest) g.tube([[0, 1.0, 0, wa * 1.17, d * 1.2, S], [0, 1.18, 0, sh * .97, d * 1.2, mix(1, 2, .5)], [0, 1.33, 0, sh * .97, d * 1.22, C, 0, .85], [0, 1.44, 0, sh * .74, d * 1.0, C]], N, o.vest, 'y');
  for (const s of [1, -1]) {
    const a = s > 0 ? 5 : 8, fo = a + 1, ha = a + 2, th = s > 0 ? 11 : 14, si = th + 1, ft = th + 2, X = s * sh * .965, ar = lerp(.056, .044, f) * Math.sqrt(bulk), long = o.sleeve === 'long';
    const sl = long ? [[s * .218, .9, 0, .04, .042, [[fo, 1]]], [s * .215, 1.05, -.008, ar * 1.08, ar * 1.1, [[fo, 1]]]] : [];
    g.tube([...sl, [long ? s * .213 : X * 1.075, long ? 1.15 : 1.225, -.01, long ? ar * 1.16 : ar * 1.24, long ? ar * 1.16 : ar * 1.24, long ? mix(a, fo, .5) : [[a, 1]]], [X * 1.05, 1.29, -.008, ar * 1.17, ar * 1.2, [[a, 1]]], [X * 1.0, 1.375, -.006, ar * 1.2, ar * 1.25, [[a, .85], [2, .15]]], [X * .93, 1.432, -.006, ar * 1.02, ar * 1.12, [[a, .5], [2, .5]]], [X * .82, 1.468, -.008, ar * .5, ar * .7, [[a, .3], [2, .7]]]], M, top, 'y', false, true);
    g.tube([[s * .21, 1.27, -.008, ar * .95, ar * .95, [[a, 1]]], [s * .212, 1.18, -.01, ar * .86, ar * .88, [[a, .8], [fo, .2]]], [s * .213, 1.13, -.01, ar * .8, ar * .82, [[a, .35], [fo, .65]]], [s * .215, 1.06, -.006, ar * .82, ar * .85, [[fo, 1]]], [s * .217, .95, -.002, ar * .62, ar * .66, [[fo, 1]]], [s * .218, .89, 0, .024, .029, [[fo, .5], [ha, .5]]], [s * .219, .855, .003, .02, .04, [[ha, 1]]], [s * .218, .81, .006, .019, .042, [[ha, 1]]], [s * .212, .77, .008, .017, .037, [[ha, 1]]], [s * .203, .735, .008, .013, .027, [[ha, 1]]]], M, sk, 'y', false, true);
    g.tube([[s * .214, .865, .03, .012, .014, [[ha, 1]]], [s * .208, .83, .055, .011, .012, [[ha, 1]]], [s * .204, .8, .062, .008, .009, [[ha, 1]]]], 6, sk, 'y', false, true);
    if (o.watch && s > 0) g.tube([[s * .218, .905, 0, .031, .035, [[fo, 1]]], [s * .218, .93, 0, .032, .036, [[fo, 1]]]], 10, '#22252b', 'y');
    const lx = s * .092, k = lerp(1, 1.02, f) * Math.sqrt(bulk), bare = o.shorts, end = bare ? .56 : .075, leg = [[lx * .95, .93, -.004, .078 * k, .092 * k, [[0, .55], [th, .45]]], [lx * 1.0, .83, -.002, .088 * k, .1 * k, [[th, 1]]], [lx * 1.03, .68, .002, .078 * k, .085 * k, [[th, 1]]], [lx * 1.03, .56, .005, .066 * k, .07 * k, [[th, .85], [si, .15]]]];
    if (!bare) leg.push([lx * 1.03, .5, .006, .062 * k, .066 * k, mix(th, si, .5)], [lx * 1.03, .43, 0, .06 * k, .066 * k, [[th, .12], [si, .88]]], [lx * 1.04, .3, -.01, .058 * k, .064 * k, [[si, 1]]], [lx * 1.05, .16, -.012, .053 * k, .06 * k, [[si, 1]]], [lx * 1.05, end, -.01, .056 * k, .068 * k, [[si, .8], [ft, .2]]]); if (!o.dress) g.tube(leg, M, bot, 'y');
    if (bare || o.dress) g.tube([[lx * 1.03, .6, .003, .058 * k, .06 * k, [[th, 1]]], [lx * 1.03, .5, .006, .05 * k, .054 * k, mix(th, si, .5)], [lx * 1.03, .36, -.008, .05 * k, .056 * k, [[si, 1]]], [lx * 1.04, .2, -.012, .038, .042, [[si, 1]]], [lx * 1.05, .08, -.012, .034, .04, [[si, .5], [ft, .5]]]], M, sk, 'y');
    const sc = o.shoe, F = [[ft, 1]], x = lx * 1.07; g.tube([[x, .05, -.075, .024, .03, F], [x, .058, -.066, .036, .045, F], [x, .06, -.02, .04, .05, F], [x * 1.02, .05, .05, .044, .038, F], [x * 1.04, .042, .11, .047, .03, F], [x * 1.04, .036, .155, .038, .023, F], [x * 1.03, .032, .178, .018, .013, F]], M, sc, 'z', true, true); g.tube([[x, .012, -.08, .034, .014, F], [x * 1.02, .012, .05, .049, .014, F], [x * 1.04, .012, .11, .051, .014, F], [x * 1.04, .012, .16, .041, .013, F], [x * 1.03, .014, .186, .018, .011, F]], M, o.sole || '#efeadf', 'z', true, true);
  }
  if (!o.hero) crowdHead((P, Q, I) => g.mesh(P, Q, I, 4, BIND[4], 1.04), o); return g.build();
}

const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true }), inv = BIND.map(b => new THREE.Matrix4().makeTranslation(-b[0], -b[1], -b[2]));
const SK = ['#e3ab84', '#d79a72', '#c58860', '#a96f4b', '#edbd98', '#8a5638'], HA = ['#1d1510', '#2b1d14', '#3a2718', '#0f0c0b', '#5a3a22', '#8e8a86'];
let crowd = null, cop = null;
export function crowdGeos() {
  if (crowd) return crowd; const R = rng(31), T = ['#e8dcc4', '#c8523f', '#2f8f9a', '#e2a63c', '#6b7f4a', '#f4efe4', '#7c2f56', '#35618a', '#d98a6a', '#3a4a52', '#9fb8c4', '#e8c0b0'], P = ['#3a4354', '#5b4b3c', '#2a2c33', '#8a7c62', '#4a5a4a', '#6f7480']; crowd = [];
  for (let k = 0; k < 18; k++) { const fem = k % 5 < 2, o = { fem, w: R.range(.94, 1.05), nose: R.range(.75, 1.2), bulk: fem ? R.range(.94, 1.1) : R.range(.94, 1.24), skin: R.pick(SK), hair: R.pick(HA), top: T[k % T.length], bottom: R.pick(P), shoe: R.pick(['#2a2422', '#f1ece0', '#7a4a2a', '#c04a34']), sleeve: R() < .45 ? 'long' : 'short', collar: R() < .4, beard: !fem && R() < .5, style: fem ? 'long' : R() < .14 ? 'bald' : 'short', vol: R.range(.4, .95), lip: fem ? '#b84a50' : 0 }; if (fem && k % 10 < 5 && k % 5 === 1) { o.veil = R.pick(['#e8dcc4', '#35618a', '#7c2f56', '#2f6f6b']); o.sleeve = 'long'; o.dress = .16; } else if (fem && R() < .5) o.dress = .48; if (!fem && k === 7) { o.dress = .12; o.top = '#f4efe4'; o.sleeve = 'long'; } if (!fem && R() < .25) o.shorts = true; if (!fem && k % 6 === 4) o.cap = R.pick(T); crowd.push({ geo: bodyGeo(o), fem, h: fem ? R.range(.92, .97) : R.range(.97, 1.05) }); } return crowd;
}
export const copGeo = () => cop ||= bodyGeo({ skin: '#c58860', hair: '#1d1510', top: '#5f86a8', bottom: '#1f2a3a', shoe: '#15161a', sole: '#15161a', vest: '#1b2736', cap: '#1b2736', collar: true, bulk: 1.12, beard: false });
export const thugGeo = (() => { let g; return () => g ||= bodyGeo({ skin: '#a96f4b', hair: '#0f0c0b', top: '#2a2c33', bottom: '#5b4b3c', shoe: '#c04a34', beard: true, bulk: 1.28, style: 'bald' }); })();
export const boss = (() => { let g; return () => g ||= bodyGeo({ skin: '#c58860', hair: '#8e8a86', top: '#35618a', bottom: '#35618a', shoe: '#4a3020', sleeve: 'long', beard: true, bulk: 1.22, style: 'short', vol: .4 }); })();
export const OUTFITS = { polo: { top: '#646352', bottom: '#2f3440', shoe: '#ece7da', collar: true, watch: true }, beach: { top: '#a9b2c8', bottom: '#8a7c62', shoe: '#7a4a2a', shorts: true, sleeve: 'short', watch: true, hat: true }, night: { top: '#23242a', bottom: '#4a5568', shoe: '#c8342f', sleeve: 'long', collar: true, watch: true } };

const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3(), vE = new THREE.Vector3(), eul = new THREE.Euler(), mA = new THREE.Matrix4();
const X = (b, k) => b * 3 + k;

export class Human {
  constructor(geo, { hero = false, scale = 1 } = {}) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.tilt.scale.setScalar(scale); this.scale = scale;
    this.b = BIND.map((_, i) => { const b = new THREE.Bone(); const p = PAR[i]; b.position.set(BIND[i][0] - (p < 0 ? 0 : BIND[p][0]), BIND[i][1] - (p < 0 ? 0 : BIND[p][1]), BIND[i][2] - (p < 0 ? 0 : BIND[p][2])); return b; }); this.b.forEach((b, i) => { if (PAR[i] >= 0) this.b[PAR[i]].add(b); });
    this.skel = new THREE.Skeleton(this.b, inv.map(m => m.clone())); this.mesh = new THREE.SkinnedMesh(geo, bodyMat); this.mesh.add(this.b[0]); this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4); this.tilt.add(this.mesh);
    if (hero) { this.head = heroHead(); this.b[4].add(this.head); }
    this.P = new Float32Array(NB * 3); this.Q = new Float32Array(NB * 3); this.hy = 0; this.hz = 0; this.ph = Math.random(); this.t = Math.random() * 9; this.sp = 0; this.mode = 'move'; this.mt = 0; this.blend = 0; this.act = null; this.lean = 0; this.land = 0; this.blinkT = 2; this.look = 0; this.lookP = 0; this.fall = null; this.steer = 0; this.step = 0; this.Phy = 0;
  }
  setMode(m) { if (m === this.mode) return; this.Q.set(this.cur || this.P); this.Phy = this.hy; this.blend = 1; this.mode = m; this.mt = 0; }
  play(name, dur) { this.act = { name, t: 0, d: dur }; }
  // sagittal two-bone leg solve; y,z relative to the hip joint
  leg(side, y, z, pitch, splay = 0) {
    const P = this.P, a = side ? 14 : 11, d = clamp(hyp(y, z), .2, L1 + L2 - .002), k = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), f = Math.atan2(z, -y) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), hp = P[0];
    P[X(a, 0)] = -f - hp; P[X(a + 1, 0)] = k; P[X(a + 2, 0)] = pitch + f - k; P[X(a, 2)] = (side ? -1 : 1) * splay - P[2]; P[X(a, 1)] = 0;
  }
  gait(dt, v, crouch = 0) {
    const P = this.P, t = this.t, run = smooth(2, 4, v), cad = curve([[0, .8], [1.5, .96], [4.2, 1.42], [7, 1.72]], v), S = v / cad / this.scale, duty = curve([[0, .64], [1.6, .61], [4.2, .36], [7, .25]], v), lift = curve([[0, 0], [.6, .05], [1.5, .085], [4.2, .24], [7, .36]], v), am = smooth(0, 1.4, v); const old = this.ph; this.ph = (this.ph + dt * cad * smooth(0, .15, v)) % 1; const h = this.ph;
    if (v > .3 && (Math.floor(h * 2 + .02) !== Math.floor(old * 2 + .02))) this.step++;
    const c2 = Math.cos(h * 2 * TAU), s1 = Math.sin(h * TAU), c1 = Math.cos(h * TAU), br = Math.sin(t * 1.7);
    this.hy = -.022 - run * .035 - crouch * .28 + (1 - am) * (.012 + br * .003) + am * lerp(-.014, .034, run) * (run > .5 ? -c2 : c2) * 1; this.hz = 0;
    P[0] = .03 * am + run * .1; P[1] = c1 * -.11 * am * (1 + run * .5); P[2] = s1 * .045 * am * (1 - run * .3) + (1 - am) * Math.sin(t * .5) * .025;
    for (let s = 0; s < 2; s++) { const p = (h + s * .5) % 1, half = S * duty / 2; let z, y = 0, pt = 0; if (p < duty) { const q = p / duty; z = half - q * 2 * half; pt = lerp(-.28 * (1 - run * .75) * am * smooth(.22, 0, q), .55 * am, smooth(.6, 1, q)); y = smooth(.6, 1, q) * .055 * am; } else { const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); z = -half + e * 2 * half + Math.sin(q * Math.PI) * S * .02; y = Math.sin(Math.pow(q, .85) * Math.PI) * lift * lerp(1, 1.1, run) + (1 - smooth(0, .25, q)) * .055 * am; pt = lerp(.55 + run * .75, -.28 * (1 - run * .6), smooth(0, .8, q)) * am; } const id = 1 - am, off = s ? .03 : -.02; this.leg(s, -(.93 - .088) - this.hy + y, z * 1 + id * off + (run * -.03), pt, .015 + id * .045); }
    const sw = lerp(.42, .85, run) * am, al = P; const arm = (s, k) => { const a = s ? 8 : 5, sg = s ? -1 : 1, f = k * sw; al[X(a, 0)] = -f * (f > 0 ? .85 : 1) + run * .22 + (1 - am) * (.03 + br * .012); al[X(a, 1)] = sg * run * -.2; al[X(a, 2)] = sg * (.085 + run * .1 + br * .008 * (1 - am)); al[X(a + 1, 0)] = -(.16 + (1 - am) * .1 + run * 1.32 + Math.max(0, k) * lerp(.28, .3, run) * am); al[X(a + 1, 1)] = 0; al[X(a + 1, 2)] = sg * -.1 * run; al[X(a + 2, 0)] = -.08; al[X(a + 2, 1)] = 0; al[X(a + 2, 2)] = sg * -.08; };
    arm(0, -c1); arm(1, c1); // arms oppose the legs
    P[X(1, 0)] = .02 + run * .09 + br * .008; P[X(1, 1)] = c1 * .1 * am; P[X(1, 2)] = -P[2] * .7; P[X(2, 0)] = .015 + run * .04 + br * .014; P[X(2, 1)] = c1 * .14 * am * (1 + run * .4); P[X(2, 2)] = -P[2] * .5; P[X(3, 0)] = -.05 - run * .1; P[X(3, 1)] = -c1 * .08 * am; P[X(3, 2)] = 0; P[X(4, 0)] = -.02 - run * .1 - br * .008; P[X(4, 1)] = -c1 * .06 * am; P[X(4, 2)] = this.lean * -.3;
    if (am < .3) { P[X(4, 1)] += Math.sin(t * .37) * Math.sin(t * .23) * .4 * (1 - am * 3); }
  }
  set(list) { for (const b in list) { const i = B[b] * 3, v = list[b]; this.P[i] = v[0]; this.P[i + 1] = v[1]; this.P[i + 2] = v[2]; } }
  sit(bike, st, t) { const s = Math.sin(t * 31) * .006, k = st * .5; this.set({ hips: [bike ? .32 : -.16, 0, 0], spine: [bike ? .28 : .03 + s, 0, 0], chest: [bike ? .16 : .06, -k * .1, -k * .06], neck: [bike ? -.3 : .03, 0, 0], head: [bike ? -.38 : 0, k * -.35 + this.look, 0], armL: [-1.02 - k * .3, 0, .16], foreL: [-.62 + k * .4, 0, -.18], handL: [.2, 0, 0], armR: [-1.02 + k * .3, 0, -.16], foreR: [-.62 - k * .4, 0, .18], handR: [.2, 0, 0], thL: [bike ? -1.3 - .32 : -1.42, 0, bike ? .26 : .09], shL: [bike ? 1.5 : 1.02, 0, 0], ftL: [bike ? .1 : .3, 0, 0], thR: [bike ? -1.3 - .32 : -1.42, 0, bike ? -.26 : -.09], shR: [bike ? 1.5 : 1.0, 0, 0], ftR: [bike ? .1 : .3, 0, 0] }); this.hy = 0; this.hz = 0; }
  airPose(vy) { const u = smooth(-4, 4, vy), P = this.P; this.set({ hips: [.12, 0, 0], spine: [.08, 0, 0], chest: [.05, 0, 0], neck: [-.1, 0, 0], head: [-.1, 0, 0], armL: [lerp(-.5, -1.1, u), 0, lerp(.95, .4, u)], foreL: [-.75, 0, 0], handL: [0, 0, 0], armR: [lerp(-.3, .5, u), 0, lerp(-.95, -.45, u)], foreR: [-.75, 0, 0], handR: [0, 0, 0] }); this.hy = .02; void P; this.leg(0, -lerp(.74, .56, u), lerp(.12, .24, u), .25, .05); this.leg(1, -lerp(.78, .74, u), lerp(-.05, -.22, u), .6, .05); }
  action(dt) {
    const A = this.act; if (!A) return; A.t += dt; const u = A.t / A.d, P = this.P; if (u >= 1) { this.act = null; return; } const e = smooth(0, .12, u) * (1 - smooth(.78, 1, u)), mixs = (b, v, w) => { const i = B[b] * 3; for (let k = 0; k < 3; k++) P[i + k] = lerp(P[i + k], v[k], w); }, add = (b, k, v) => { P[X(B[b], k)] += v; };
    const guard = w => { mixs('armL', [-.95, .25, .3], w); mixs('foreL', [-1.95, 0, 0], w); mixs('armR', [-.75, -.25, -.3], w); mixs('foreR', [-2.1, 0, 0], w); mixs('handL', [0, 0, 0], w); mixs('handR', [0, 0, 0], w); }, hit = smooth(.12, .3, u) * (1 - smooth(.42, .72, u)), wind = smooth(0, .12, u) * (1 - smooth(.14, .3, u));
    if (A.name === 'jab' || A.name === 'cross') { guard(e); const L = A.name === 'jab', s = L ? 1 : -1, a = L ? 'arm' : 'arm', q = L ? 'L' : 'R'; void a; mixs('arm' + q, [-1.6, s * -.12, s * .1], hit); mixs('fore' + q, [-.12, 0, 0], hit); add('chest', 1, s * (-hit * .5 + wind * .3)); add('spine', 1, s * (-hit * .28 + wind * .15)); add('hips', 1, s * -hit * .2); add('spine', 0, hit * .14); add('head', 1, s * hit * .6); this.hz += hit * .09; this.hy -= hit * .03; }
    else if (A.name === 'kick') { guard(e); mixs('spine', [-.24, 0, 0], hit); add('hips', 0, -hit * .22); const l = lerp(.8, .55, hit), i = 14; void i; if (e > 0) { const sv = P.slice(42, 51); this.leg(1, lerp(-.72, -.1, hit), lerp(-.2 * wind, .8, hit), -.5 * hit, .06); for (let k = 0; k < 9; k++) P[42 + k] = lerp(sv[k], P[42 + k], Math.max(hit, wind)); } void l; }
    else if (A.name === 'hit') { const w = Math.sin(Math.min(1, u * 1.25) * Math.PI); add('chest', 0, -.35 * w); add('spine', 0, -.22 * w); add('head', 0, -.5 * w); add('chest', 1, .35 * w * (A.s || 1)); add('head', 1, .5 * w * (A.s || 1)); add('armL', 2, .5 * w); add('armR', 2, -.5 * w); this.hy -= w * .05; }
    else if (A.name === 'talk') { const w = e, q = Math.sin(A.t * 5.5), r = Math.sin(A.t * 3.7 + 1); mixs('armR', [-.62 + q * .16, 0, -.22], w); mixs('foreR', [-1.35 + r * .3, .3 * q, 0], w); mixs('handR', [-.3 * r, 0, 0], w); add('head', 0, q * .06 * w); add('head', 1, r * .1 * w); if (A.both) { mixs('armL', [-.55 - r * .15, 0, .24], w); mixs('foreL', [-1.3 - q * .3, 0, 0], w); } }
    else if (A.name === 'eat') { mixs('armR', [-1.1, .45, -.1], e); mixs('foreR', [-2.15 + Math.sin(A.t * 7) * .12, 0, 0], e); add('head', 0, e * .15); }
    else if (A.name === 'baton') { const up = smooth(0, .3, u) * (1 - smooth(.32, .48, u)); mixs('armR', [lerp(-1.2, -2.8, up), 0, -.25], e); mixs('foreR', [lerp(-.3, -1.3, up), 0, 0], e); add('chest', 1, up * .4 - hit * .35); add('spine', 0, hit * .2); }
    else if (A.name === 'reach') { mixs(A.r ? 'armR' : 'armL', [-1.15, 0, A.r ? -.15 : .15], e); mixs(A.r ? 'foreR' : 'foreL', [-.35, 0, 0], e); add('spine', 0, e * .1); }
    else if (A.name === 'cheer') { const q = Math.sin(A.t * 12) * .15; mixs('armR', [-2.9 + q, 0, -.25], e); mixs('foreR', [-.5, 0, 0], e); this.hy += Math.abs(Math.sin(A.t * 6)) * .02 * e; }
  }
  // dir: 1 falls forward, -1 backward
  knock(vx, vz, vy, power) { const b = vx * Math.sin(this.root.rotation.y) + vz * Math.cos(this.root.rotation.y); this.fall = { t: 0, dir: b > 0 ? 1 : -1, vx, vz, vy, spin: power > 9 ? 1 : 0, a: 0, air: vy > 0, ground: 0, seed: Math.random() * 9 }; this.setMode('fall'); }
  fallPose(dt, f) {
    f.t += dt; const lim = Math.PI / 2 * f.dir, tgt = f.spin && f.air ? this.tilt.rotation.x + f.dir * dt * 8 : lim; if (f.spin && f.air) this.tilt.rotation.x = tgt; else { const base = Math.round((this.tilt.rotation.x - lim) / TAU) * TAU + lim; this.tilt.rotation.x = damp(this.tilt.rotation.x, base, f.air ? 4 : 11, dt); }
    const w = f.air ? 1 : Math.exp(-f.ground * 5), s = f.seed, q = f.t * 11, fl = (a, k) => Math.sin(q + s * k) * a * w, d = f.dir; this.hy = -.0; this.hz = 0;
    this.set({ hips: [0, 0, 0], spine: [d * -.12 + fl(.2, 1), fl(.2, 3), 0], chest: [d * -.05 + fl(.15, 2), .1, 0], neck: [d * -.15, 0, 0], head: [d * -.2 + fl(.25, 4), d * .7, 0], armL: [-.5 + fl(.9, 5), 0, 1.15 + fl(.4, 2)], foreL: [-.8 + fl(.6, 7), 0, 0], handL: [0, 0, 0], armR: [-.9 + fl(.9, 6), 0, -.75 + fl(.4, 3)], foreR: [-1.1 + fl(.5, 8), 0, 0], handR: [0, 0, 0], thL: [(d > 0 ? .02 : -.35) + fl(.6, 9), 0, .18], shL: [.75 + fl(.5, 3), 0, 0], ftL: [.4, 0, 0], thR: [-.08 + fl(.6, 2), 0, -.14], shR: [.22 + fl(.4, 5), 0, 0], ftR: [.5, 0, 0] });
    this.tilt.position.y = damp(this.tilt.position.y, .12, 9, dt); this.tilt.position.z = damp(this.tilt.position.z, 0, 9, dt);
  }
  upright(dt, k = 9) { const r = this.tilt.rotation; r.x = damp(Math.atan2(Math.sin(r.x), Math.cos(r.x)), 0, k, dt); this.tilt.position.y = damp(this.tilt.position.y, 0, k, dt); this.tilt.position.z = damp(this.tilt.position.z, 0, k, dt); }
  // o: speed, turn (rad/s), vy, bike, steer, crouch
  update(dt, o = {}) {
    this.t += dt; this.mt += dt; this.sp = damp(this.sp, o.speed || 0, 12, dt); this.lean = damp(this.lean, clamp((o.turn || 0) * this.sp * .028, -.32, .32), 8, dt); this.land = Math.max(0, this.land - dt * 3.2); const m = this.mode;
    if (m === 'move') { this.gait(dt, this.sp, Math.sin(this.land * Math.PI * .9) * .55 * this.land + (o.crouch || 0)); this.upright(dt); this.tilt.rotation.z = -this.lean; } else this.tilt.rotation.z = damp(this.tilt.rotation.z, 0, 8, dt);
    if (m === 'air') { this.airPose(o.vy || 0); this.upright(dt); } else if (m === 'sit') { this.sit(o.bike, o.steer || 0, this.t); this.upright(dt, 14); } else if (m === 'fall') this.fallPose(dt, this.fall);
    else if (m === 'getup') { const u = clamp(this.mt / 1.05, 0, 1); this.gait(dt, 0, 0); const k = Math.sin(u * Math.PI); this.hy -= k * .34; const h = this.hy; this.leg(0, -.842 - h, .12 * k, 0, .1); this.leg(1, -.842 - h, -.2 * k, .5 * k, .08); this.P[X(1, 0)] += k * .6; this.P[X(5, 0)] -= k * .8; this.P[X(8, 0)] -= k * .5; this.upright(dt, 5.5); }
    if (m !== 'fall') this.action(dt); this.P[X(3, 1)] += this.look * .4 * (m === 'sit' ? 0 : 1); this.P[X(4, 1)] += this.look * .5 * (m === 'sit' ? 0 : 1); this.P[X(4, 0)] += this.lookP * .6;
    if (this.blend > 0) { this.blend = Math.max(0, this.blend - dt * 5); const w = smooth(0, 1, this.blend); this.cur = this.C ||= new Float32Array(NB * 3); for (let k = 0; k < NB * 3; k++) this.cur[k] = lerp(this.P[k], this.Q[k], w); this.hy = lerp(this.hy, this.Phy, w); } else this.cur = this.P;
    for (let k = 0; k < NB; k++) { eul.set(this.cur[k * 3], this.cur[k * 3 + 1], this.cur[k * 3 + 2], 'YXZ'); this.b[k].quaternion.setFromEuler(eul); } this.b[0].position.set(0, .96 + this.hy, this.hz);
    if (this.head) { this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5; this.head.userData.blink(this.blinkT < .12 || (this.dead)); }
  }
  // reach a world-space point with a hand (steering wheel, door handle)
  reach(side, target, w = 1, pole = -.7) {
    const a = side ? 8 : 5, up = this.b[a], lo = this.b[a + 1], ch = this.b[2]; ch.updateWorldMatrix(true, false); mA.copy(ch.matrixWorld).invert(); vA.copy(target).applyMatrix4(mA).sub(up.position); const d = clamp(vA.length(), .08, A1 + A2 - .004); vB.copy(vA).normalize(); vC.set(side ? -.6 : .6, -1, pole).normalize(); vC.addScaledVector(vB, -vC.dot(vB)).normalize();
    const ca = clamp((A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); vD.copy(vB).multiplyScalar(ca * A1).addScaledVector(vC, sa * A1); vE.copy(vB).multiplyScalar(d).sub(vD).normalize(); vD.normalize(); qA.setFromUnitVectors(vC.set(0, -1, 0), vD); qB.copy(qA).invert(); up.quaternion.slerp(qA, w); vE.applyQuaternion(qB); qA.setFromUnitVectors(vC.set(0, -1, 0), vE); lo.quaternion.slerp(qA, w); this.b[a + 2].quaternion.set(0, 0, 0, 1);
  }
  dispose() { this.skel.dispose(); }
}
