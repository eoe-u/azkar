// Skinned people. One body builder, one skeleton, fully procedural animation:
// gait comes from foot targets solved with two-bone IK, so feet plant instead of sliding.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, TAU, hyp, curve } from './core.js';
import { person, headParts, sway } from './people.js';

const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thL: 11, shL: 12, ftL: 13, thR: 14, shR: 15, ftR: 16 };
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const BIND = [[0, .96, 0], [0, 1.08, 0], [0, 1.26, 0], [0, 1.5, -.008], [0, 1.58, 0], [.19, 1.425, -.005], [.205, 1.145, -.01], [.212, .89, 0], [-.19, 1.425, -.005], [-.205, 1.145, -.01], [-.212, .89, 0], [.092, .93, 0], [.095, .505, .004], [.098, .088, -.012], [-.092, .93, 0], [-.095, .505, .004], [-.098, .088, -.012]];
const L1 = .425, L2 = .417, A1 = .281, A2 = .255, NB = 17;
export { B };

export const OUTFITS = { polo: {}, beach: { hat: true }, night: {} };

const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3(), vE = new THREE.Vector3(), eul = new THREE.Euler(), mA = new THREE.Matrix4();
const X = (b, k) => b * 3 + k;

// Verlet body used while someone is falling: joints are points, bones are sticks, the ground and walls push back.
const RP = [0, 2, 4, 5, 8, 6, 9, 7, 10, 11, 14, 12, 15, 13, 16], RR = [.11, .13, .1, .07, .07, .05, .05, .04, .04, .09, .09, .06, .06, .05, .05];
const STK = [[0, 1], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [0, 3], [0, 4], [1, 2], [2, 3], [2, 4], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]], LIM = [[7, 3, .2], [8, 4, .2], [13, 9, .32], [14, 10, .32], [2, 0, .58], [11, 12, .13], [13, 14, .12], [7, 0, .16], [8, 0, .16], [11, 1, .5], [12, 1, .5]];
const rM = new THREE.Matrix4(), rX = new THREE.Vector3(), rY = new THREE.Vector3(), rZ = new THREE.Vector3(), qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qT = new THREE.Quaternion(), qI = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
class Ragdoll {
  constructor(h, vx, vz, vy, power) {
    h.root.updateMatrixWorld(true); this.o = h.root.position.clone(); this.p = []; this.v = []; const spin = Math.random() - .5, car = power > 5 ? 1 : 0, l = hyp(vx, vz) || 1, dx = vx / l, dz = vz / l, k = Math.min(power, 16);
    for (let i = 0; i < 15; i++) { const q = new THREE.Vector3().setFromMatrixPosition(h.b[RP[i]].matrixWorld); if (i === 2) { rY.set(0, .11, .015).applyQuaternion(h.b[4].getWorldQuaternion(qT)); q.add(rY); } this.p.push(q); const u = clamp((q.y - this.o.y) / 1.7, 0, 1), f = car ? (.55 - u) * k * .42 : (u - .35) * (1.6 + k * .4), sd = (i % 2 ? 1 : -1) * spin; this.v.push(new THREE.Vector3(dx * f + dz * sd * k * .16 + (Math.random() - .5) * .7, car * (1 - u) * k * .12 + (Math.random() - .5) * .5, dz * f - dx * sd * k * .16 + (Math.random() - .5) * .7)); }
    this.q = this.p.map((p, i) => p.clone().addScaledVector(this.v[i], -1 / 90)); this.L = STK.map(([a, b]) => this.p[a].distanceTo(this.p[b])); const S = h.scale; // rest lengths from the skeleton, not from the pose
    const W = i => i === 2 ? [0, 1.69, .015] : BIND[RP[i]]; this.L = STK.map(([a, b]) => { const A = W(a), Bq = W(b); return hyp(A[0] - Bq[0], A[1] - Bq[1], A[2] - Bq[2]) * S; }); this.S = S; this.t = 0; this.acc = 0;
  }
  step(root, fall) {
    const P = this.p, Q = this.q, d = 1 / 90, mx = root.x - this.o.x, my = root.y - this.o.y, mz = root.z - this.o.z; // the actor carries the hips; limbs trail by inertia
    for (let i = 0; i < 15; i++) { const p = P[i], q = Q[i], vx = (p.x - q.x) * .992, vy = (p.y - q.y) * .995, vz = (p.z - q.z) * .992; q.copy(p); p.x += clamp(vx, -.14, .14); p.y += clamp(vy, -.16, .16) - 11 * d * d; p.z += clamp(vz, -.14, .14); } const c = P[0], ex = root.x - c.x, ez = root.z - c.z; for (const i of [0, 1, 9, 10]) { P[i].x += ex * .16; P[i].z += ez * .16; } if (fall.air && root.y > this.o.y - .2) { const ey = root.y + .72 * this.S * Math.max(.35, 1 - fall.t * .7) - c.y; if (ey > 0) for (const i of [0, 1, 9, 10]) P[i].y += ey * .1; } this.o.copy(root); void mx; void my; void mz;
    for (let n = 0; n < 7; n++) {
      STK.forEach(([a, b], i) => { const A = P[a], Bq = P[b], x = Bq.x - A.x, y = Bq.y - A.y, z = Bq.z - A.z, l = hyp(x, y, z) || 1e-5, k = (l - this.L[i]) / l * .5; A.x += x * k; A.y += y * k; A.z += z * k; Bq.x -= x * k; Bq.y -= y * k; Bq.z -= z * k; });
      for (const [a, b, m] of LIM) { const A = P[a], Bq = P[b], x = Bq.x - A.x, y = Bq.y - A.y, z = Bq.z - A.z, l = hyp(x, y, z) || 1e-5, M = m * this.S; if (l < M) { const k = (l - M) / l * .5; A.x += x * k; A.y += y * k; A.z += z * k; Bq.x -= x * k; Bq.y -= y * k; Bq.z -= z * k; } }
      rX.copy(P[3]).sub(P[4]).add(P[9]).sub(P[10]); rY.copy(P[1]).sub(P[0]); rZ.crossVectors(rX, rY).normalize(); // knees bend back, elbows bend forward
      for (const [a, m, b, s] of [[9, 11, 13, 1], [10, 12, 14, 1], [3, 5, 7, -1], [4, 6, 8, -1]]) { const A = P[a], K = P[m], Bq = P[b], e = ((K.x - (A.x + Bq.x) / 2) * rZ.x + (K.y - (A.y + Bq.y) / 2) * rZ.y + (K.z - (A.z + Bq.z) / 2) * rZ.z) * s; if (e < .012) { const k = (.012 - e) * .4 * s; K.addScaledVector(rZ, k); A.addScaledVector(rZ, -k * .5); Bq.addScaledVector(rZ, -k * .5); } }
      for (let i = 0; i < 15; i++) { const p = P[i], g = (n ? this.g[i] : (this.g ||= [])[i] = Human.ground ? Human.ground(p.x, p.z, p.y) : root.y) + RR[i] * this.S * .85; if (p.y < g) { p.y = g; const q = Q[i]; q.x += (p.x - q.x) * .07; q.z += (p.z - q.z) * .07; if (n === 6) q.y = Math.min(q.y + .0, p.y); } }
    }
    if (Human.wall) for (const i of [2, 1, 7, 8, 13, 14]) Human.wall(P[i], RR[i], P[i].y - .3);
  }
  // particle positions to bone rotations, in the actor's own frame
  pose(h) {
    qI.setFromAxisAngle(rY.set(0, 1, 0), -h.root.rotation.y); const P = this.p, dir = (a, b, o) => o.copy(P[b]).sub(P[a]).applyQuaternion(qI).normalize(), basis = (up0, up1, l, r, o) => { dir(up0, up1, rY); dir(r, l, rX); rZ.crossVectors(rX, rY).normalize(); rX.crossVectors(rY, rZ).normalize(); return o.setFromRotationMatrix(rM.makeBasis(rX, rY, rZ)); };
    basis(0, 1, 9, 10, qP); basis(0, 1, 3, 4, qC); const b = h.b; b[0].quaternion.copy(qP); b[0].position.copy(P[0]).sub(h.root.position).applyQuaternion(qI).divideScalar(h.scale); qA.copy(qP).slerp(qC, .5); b[1].quaternion.copy(qP).invert().multiply(qA); b[2].quaternion.copy(qA).invert().multiply(qC);
    vA.set(0, 1, 0).applyQuaternion(qC); vB.copy(P[3]).add(P[4]).multiplyScalar(.5).addScaledVector(vC.copy(P[1]).sub(P[0]).normalize(), .07); vB.subVectors(P[2], vB).applyQuaternion(qI).normalize(); qA.setFromUnitVectors(vA, vB); qB.identity().slerp(qA, .5).multiply(qC); b[3].quaternion.copy(qC).invert().multiply(qB); qA.multiply(qC); b[4].quaternion.copy(qB).invert().multiply(qA);
    const limb = (par, a, m, e, i, end) => { qA.copy(par); vA.copy(DOWN).applyQuaternion(qA); dir(a, m, vB); qB.setFromUnitVectors(vA, vB).multiply(qA); b[i].quaternion.copy(qA).invert().multiply(qB); vA.copy(DOWN).applyQuaternion(qB); dir(m, e, vB); qA.setFromUnitVectors(vA, vB).multiply(qB); b[i + 1].quaternion.copy(qB).invert().multiply(qA); b[i + 2].quaternion.setFromAxisAngle(vA.set(1, 0, 0), end); }; limb(qC, 3, 5, 7, 5, -.12); limb(qC, 4, 6, 8, 8, -.12); limb(qP, 9, 11, 13, 11, .5); limb(qP, 10, 12, 14, 14, .5);
  }
}

export class Human {
  constructor(geo, { hero = false, scale = 1 } = {}) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.tilt.scale.setScalar(scale); this.scale = scale;
    this.b = BIND.map((_, i) => { const b = new THREE.Bone(); const p = PAR[i]; b.position.set(BIND[i][0] - (p < 0 ? 0 : BIND[p][0]), BIND[i][1] - (p < 0 ? 0 : BIND[p][1]), BIND[i][2] - (p < 0 ? 0 : BIND[p][2])); return b; }); this.b.forEach((b, i) => { if (PAR[i] >= 0) this.b[PAR[i]].add(b); });
    this.skel = new THREE.Skeleton(this.b, BIND.map(b => new THREE.Matrix4().makeTranslation(-b[0], -b[1], -b[2]))); this.mesh = new THREE.SkinnedMesh(geo, geo.userData.mats); this.mesh.add(this.b[0]); this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4); this.tilt.add(this.mesh);
    this.dress(geo); if (hero) { const g = person('head'), m = this.face = new THREE.SkinnedMesh(g, g.userData.mats); m.bind(this.skel, new THREE.Matrix4()); m.castShadow = true; m.boundingSphere = this.mesh.boundingSphere; this.tilt.add(m); this.head = headParts(m); }
    this.P = new Float32Array(NB * 3); this.Q = new Float32Array(NB * 3); this.hy = 0; this.hz = 0; this.ph = Math.random(); this.t = Math.random() * 9; this.sp = 0; this.mode = 'move'; this.mt = 0; this.blend = 0; this.act = null; this.lean = 0; this.land = 0; this.blinkT = 2; this.look = 0; this.lookP = 0; this.fall = null; this.steer = 0; this.step = 0; this.Phy = 0;
  }
  // change clothes: geometry, its materials and its rest pose travel together
  dress(geo) { const u = geo.userData; this.mesh.geometry = this.near = geo; this.far = u.far; this.mesh.material = u.mats; this.skel.boneInverses = u.inv; }
  lod() { if (!this.far) return; const e = this.mesh.matrixWorld.elements, d = (e[12] - Human.eye.x) ** 2 + (e[14] - Human.eye.z) ** 2, f = this.mesh.geometry === this.far; if (f ? d < 196 : d > 289) this.mesh.geometry = f ? this.near : this.far; }
  setMode(m) { if (m === this.mode) return; if (this.rag && m !== 'fall') { this.snap = { q: this.b.map(b => b.quaternion.clone()), p: this.b[0].position.clone(), t: m === 'getup' ? .8 : .25 }; this.rag = null; this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0); } this.Q.set(this.cur || this.P); this.Phy = this.hy; this.blend = 1; this.mode = m; this.mt = 0; }
  // each foot finds the ground under it, so one can stand on the kerb and the other on the road
  plant(dt, v) { if (!this.ik || !Human.ground || this.mode !== 'move') { this.fg = null; return; } const F = this.fg ||= [0, 0], r = this.root, s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y); for (let i = 0; i < 2; i++) { const X = (i ? -1 : 1) * .11, Z = .04 + (v > .5 ? Math.cos((this.ph + i * .5) * TAU) * Math.min(.32, v * .1) : 0), g = Human.ground(r.position.x + c * X + s * Z, r.position.z - s * X + c * Z, r.position.y + .3) - r.position.y; F[i] = damp(F[i], Math.abs(g) < .32 ? clamp(g, -.24, .26) : 0, 16, dt); } }
  // the upper body has mass: it lags behind acceleration, whips on turns, sways with the car
  inertia(dt, o) {
    if (dt <= 0 || this.mode === 'fall') return; const I = this.I ||= { x: 0, v: 0, z: 0, w: 0, s: this.sp }; let ax, az; if (this.mode === 'sit') { ax = clamp((o.ax || 0) * -.011, -.2, .24); az = clamp((o.ay || 0) * .016, -.26, .26); } else { ax = clamp((this.sp - I.s) / dt * .013, -.2, .2) - this.land * .22; az = clamp((o.turn || 0) * this.sp * -.007, -.12, .12); } I.s = this.sp; const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let k = 0; k < n; k++) { I.v += ((ax - I.x) * 95 - I.v * 9.5) * h; I.x += I.v * h; I.w += ((az - I.z) * 80 - I.w * 8) * h; I.z += I.w * h; }
    const P = this.P, a = I.x, b = I.z; P[X(1, 0)] += a * .55; P[X(2, 0)] += a * .5; P[X(4, 0)] -= a * .55; P[X(1, 2)] += b * .5; P[X(2, 2)] += b * .5; P[X(4, 2)] -= b * .7; if (this.mode !== 'sit') { const L = clamp(I.v * .1, -.35, .35), W = clamp(I.w * .09, -.25, .25); P[X(5, 0)] += L; P[X(8, 0)] += L; P[X(6, 0)] -= Math.abs(L) * .6; P[X(9, 0)] -= Math.abs(L) * .6; P[X(5, 2)] += W + .055; P[X(8, 2)] += W - .055; }
  }
  play(name, dur) { this.act = { name, t: 0, d: dur }; }
  // sagittal two-bone leg solve; y,z relative to the hip joint
  leg(side, y, z, pitch, splay = 0) {
    const P = this.P, a = side ? 14 : 11, d = clamp(hyp(y, z), .2, L1 + L2 - .002), k = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), f = Math.atan2(z, -y) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), hp = P[0];
    P[X(a, 0)] = -f - hp; P[X(a + 1, 0)] = k; P[X(a + 2, 0)] = pitch + f - k; P[X(a, 2)] = (side ? -1 : 1) * splay - P[2]; P[X(a, 1)] = 0;
  }
  gait(dt, v, crouch = 0) {
    const P = this.P, t = this.t, run = smooth(2, 4, v), cad = curve([[0, .8], [1.5, .96], [4.2, 1.42], [7, 1.72]], v), S = v / cad / this.scale, duty = curve([[0, .64], [1.6, .61], [4.2, .36], [7, .25]], v), lift = curve([[0, 0], [.6, .05], [1.5, .085], [4.2, .24], [7, .36]], v), am = smooth(0, 1.4, v); const old = this.ph; this.ph = (this.ph + dt * cad * smooth(0, .15, v) * (this.back ? -1 : 1) + 1) % 1; const h = this.ph;
    if (v > .3 && (Math.floor(h * 2 + .02) !== Math.floor(old * 2 + .02))) this.step++;
    const c2 = Math.cos(h * 2 * TAU), s1 = Math.sin(h * TAU), c1 = Math.cos(h * TAU), br = Math.sin(t * 1.7);
    this.plant(dt, v); this.hy = (this.fg ? Math.min(this.fg[0], this.fg[1]) : 0) -.022 - run * .035 - crouch * .28 + (1 - am) * (.012 + br * .003) + am * lerp(-.014, .034, run) * (run > .5 ? -c2 : c2) * 1; this.hz = 0;
    P[0] = .03 * am + run * .1; P[1] = c1 * -.11 * am * (1 + run * .5); P[2] = s1 * .045 * am * (1 - run * .3) + (1 - am) * Math.sin(t * .5) * .025;
    for (let s = 0; s < 2; s++) { const p = (h + s * .5) % 1, half = S * duty / 2; let z, y = 0, pt = 0; if (p < duty) { const q = p / duty; z = half - q * 2 * half; pt = lerp(-.28 * (1 - run * .75) * am * smooth(.22, 0, q), .55 * am, smooth(.6, 1, q)); y = smooth(.6, 1, q) * .055 * am; } else { const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); z = -half + e * 2 * half + Math.sin(q * Math.PI) * S * .02; y = Math.sin(Math.pow(q, .85) * Math.PI) * lift * lerp(1, 1.1, run) + (1 - smooth(0, .25, q)) * .055 * am; pt = lerp(.55 + run * .75, -.28 * (1 - run * .6), smooth(0, .8, q)) * am; } const id = 1 - am, off = s ? .03 : -.02; this.leg(s, -(.93 - .088) - this.hy + y + (this.fg ? this.fg[s] : 0), z * 1 + id * off + (run * -.03), pt, .015 + id * .045); }
    const sw = lerp(.42, .85, run) * am, al = P; const arm = (s, k) => { const a = s ? 8 : 5, sg = s ? -1 : 1, f = k * sw; al[X(a, 0)] = -f * (f > 0 ? .85 : 1) + run * .22 + (1 - am) * (.03 + br * .012); al[X(a, 1)] = sg * run * -.2; al[X(a, 2)] = sg * (.085 + run * .1 + br * .008 * (1 - am)); al[X(a + 1, 0)] = -(.16 + (1 - am) * .1 + run * 1.32 + Math.max(0, k) * lerp(.28, .3, run) * am); al[X(a + 1, 1)] = 0; al[X(a + 1, 2)] = sg * -.1 * run; al[X(a + 2, 0)] = -.08; al[X(a + 2, 1)] = 0; al[X(a + 2, 2)] = sg * -.08; };
    arm(0, -c1); arm(1, c1); // arms oppose the legs
    P[X(1, 0)] = .02 + run * .09 + br * .008; P[X(1, 1)] = c1 * .1 * am; P[X(1, 2)] = -P[2] * .7; P[X(2, 0)] = .015 + run * .04 + br * .014; P[X(2, 1)] = c1 * .14 * am * (1 + run * .4); P[X(2, 2)] = -P[2] * .5; P[X(3, 0)] = -.05 - run * .1; P[X(3, 1)] = -c1 * .08 * am; P[X(3, 2)] = 0; P[X(4, 0)] = -.02 - run * .1 - br * .008; P[X(4, 1)] = -c1 * .06 * am; P[X(4, 2)] = this.lean * -.3;
    if (am < .3) { P[X(4, 1)] += Math.sin(t * .37) * Math.sin(t * .23) * .4 * (1 - am * 3); }
  }
  set(list) { for (const b in list) { const i = B[b] * 3, v = list[b]; this.P[i] = v[0]; this.P[i + 1] = v[1]; this.P[i + 2] = v[2]; } }
  sit(bike, st, t) { const s = Math.sin(t * 31) * .006, k = st * .5; this.set({ hips: [bike ? .32 : -.16, 0, 0], spine: [bike ? .28 : .03 + s, 0, 0], chest: [bike ? .16 : .06, -k * .1, -k * .06], neck: [bike ? -.3 : .03, 0, 0], head: [bike ? -.38 : 0, k * -.35 + this.look, 0], armL: [-1.02 - k * .3, 0, .16], foreL: [-.62 + k * .4, 0, -.18], handL: [.2, 0, 0], armR: [-1.02 + k * .3, 0, -.16], foreR: [-.62 - k * .4, 0, .18], handR: [.2, 0, 0], thL: [bike ? -1.3 - .32 : -1.42, 0, bike ? .26 : .09], shL: [bike ? 1.5 : 1.02, 0, 0], ftL: [bike ? .1 : .3, 0, 0], thR: [bike ? -1.3 - .32 : -1.42, 0, bike ? -.26 : -.09], shR: [bike ? 1.5 : 1.0, 0, 0], ftR: [bike ? .1 : .3, 0, 0] }); this.hy = 0; this.hz = 0; }
  // half in, half out of a car: near leg still on the road, far leg already in, head tucked under the roof
  climb(o) {
    const P = this.P, sv = P.slice(), H = .96 + o.y, n = o.side > 0 ? 0 : 1, k = o.k; const stand = (s, w, lat) => { const a = s ? 14 : 11, q = P.slice(X(a, 0), X(a, 0) + 9); this.leg(s, -Math.max(.3, H - .1), .06, .1, clamp(lat, 0, .75)); for (let i = 0; i < 9; i++) P[X(a, 0) + i] = lerp(q[i], P[X(a, 0) + i], w); }; stand(n, o.out, Math.atan2(Math.max(0, .34 - o.x), H) * k); stand(1 - n, 1 - k, 0); void sv;
    const w = 1 - k * (1 - o.out * .5); for (const [b, v] of [['armL', [-.45, 0, .25]], ['foreL', [-.7, 0, 0]], ['armR', [-.55, 0, -.25]], ['foreR', [-.8, 0, 0]]]) for (let i = 0; i < 3; i++) P[X(B[b], i)] = lerp(P[X(B[b], i)], v[i], w); P[X(1, 0)] += o.duck * .42; P[X(2, 0)] += o.duck * .3; P[X(3, 0)] += o.duck * .1; P[X(4, 0)] -= o.duck * .22; P[X(1, 2)] += o.duck * .16 * o.side * -1;
  }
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
    else if (A.name === 'aim') { const r = A.r || 0; mixs('armR', [-1.52 - r * .16, .06, .02], e); mixs('foreR', [-.05, 0, 0], e); mixs('handR', [0, 0, 0], e); mixs('armL', [-1.3, -.42, .1], e); mixs('foreL', [-.62, 0, 0], e); add('chest', 1, -.12 * e); }
    else if (A.name === 'reach') { mixs(A.r ? 'armR' : 'armL', [-1.15, 0, A.r ? -.15 : .15], e); mixs(A.r ? 'foreR' : 'foreL', [-.35, 0, 0], e); add('spine', 0, e * .1); }
    else if (A.name === 'cheer') { const q = Math.sin(A.t * 12) * .15; mixs('armR', [-2.9 + q, 0, -.25], e); mixs('foreR', [-.5, 0, 0], e); this.hy += Math.abs(Math.sin(A.t * 6)) * .02 * e; }
  }
  // dir: 1 falls forward, -1 backward
  knock(vx, vz, vy, power) { const b = vx * Math.sin(this.root.rotation.y) + vz * Math.cos(this.root.rotation.y); this.fall = { t: 0, dir: b > 0 ? 1 : -1, vx, vz, vy, spin: 0, a: 0, air: vy > 0, ground: 0, seed: Math.random() * 9 }; this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0); this.setMode('fall'); this.blend = 0; this.rag = new Ragdoll(this, vx, vz, vy, power); }
  fallPose(dt, f) { f.t += dt; const R = this.rag; if (!R) return; R.acc = Math.min(R.acc + dt, .09); while (R.acc > 0) { R.step(this.root.position, f); R.acc -= 1 / 90; } }
  upright(dt, k = 9) { const r = this.tilt.rotation; r.x = damp(Math.atan2(Math.sin(r.x), Math.cos(r.x)), 0, k, dt); this.tilt.position.y = damp(this.tilt.position.y, 0, k, dt); this.tilt.position.z = damp(this.tilt.position.z, 0, k, dt); }
  // o: speed, turn (rad/s), vy, bike, steer, crouch
  update(dt, o = {}) {
    this.lod();    this.t += dt; this.mt += dt; this.sp = damp(this.sp, o.speed || 0, 12, dt); this.lean = damp(this.lean, clamp((o.turn || 0) * this.sp * .028, -.32, .32), 8, dt); this.land = Math.max(0, this.land - dt * 3.2); const m = this.mode; this.back = !!o.back;
    if (m === 'move') { this.gait(dt, this.sp, Math.sin(this.land * Math.PI * .9) * .55 * this.land + (o.crouch || 0)); this.upright(dt); this.tilt.rotation.z = -this.lean; } else this.tilt.rotation.z = damp(this.tilt.rotation.z, 0, 8, dt);
    if (m === 'air') { this.airPose(o.vy || 0); this.upright(dt); } else if (m === 'sit') { this.sit(o.bike, o.steer || 0, this.t); if (this.board) this.climb(this.board); this.upright(dt, 14); } else if (m === 'fall') this.fallPose(dt, this.fall);
    else if (m === 'getup') { const u = clamp(this.mt / 1.05, 0, 1); this.gait(dt, 0, 0); const k = Math.sin(u * Math.PI); this.hy -= k * .34; const h = this.hy; this.leg(0, -.842 - h, .12 * k, 0, .1); this.leg(1, -.842 - h, -.2 * k, .5 * k, .08); this.P[X(1, 0)] += k * .6; this.P[X(5, 0)] -= k * .8; this.P[X(8, 0)] -= k * .5; this.upright(dt, 5.5); }
    this.inertia(dt, o); if (m !== 'fall') this.action(dt); this.P[X(3, 1)] += this.look * .4 * (m === 'sit' ? 0 : 1); this.P[X(4, 1)] += this.look * .5 * (m === 'sit' ? 0 : 1); this.P[X(4, 0)] += this.lookP * .6;
    if (this.blend > 0) { this.blend = Math.max(0, this.blend - dt * 5); const w = smooth(0, 1, this.blend); this.cur = this.C ||= new Float32Array(NB * 3); for (let k = 0; k < NB * 3; k++) this.cur[k] = lerp(this.P[k], this.Q[k], w); this.hy = lerp(this.hy, this.Phy, w); } else this.cur = this.P;
    for (let k = 0; k < NB; k++) { eul.set(this.cur[k * 3], this.cur[k * 3 + 1], this.cur[k * 3 + 2], 'YXZ'); this.b[k].quaternion.setFromEuler(eul); } this.b[0].position.set(0, .96 + this.hy, this.hz); if (this.rag) this.rag.pose(this); if (this.snap) { const S = this.snap; S.e = (S.e || 0) + dt; const w = smooth(0, 1, S.e / S.t); if (w >= 1) this.snap = null; else { this.b.forEach((b, i) => { qT.copy(b.quaternion); b.quaternion.copy(S.q[i]).slerp(qT, w); }); this.b[0].position.lerpVectors(S.p, vA.copy(this.b[0].position), w); } }
    if (this.head) { this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5; this.lid = damp(this.lid || 0, this.blinkT < .13 || this.dead ? 1 : 0, 38, dt); this.head.userData.blink(this.lid); const I = this.I, t = this.t; if (I) sway.value.set(clamp(-I.w * .02 - I.z * .05, -.014, .014) + Math.sin(t * 2.3) * .0012, clamp(-Math.abs(I.v) * .012, -.01, 0), clamp(-I.v * .03 - this.sp * .0012, -.016, .014) + Math.sin(t * 3.1) * .001); }
  }
  // reach a world-space point with a hand (steering wheel, door handle)
  reach(side, target, w = 1, pole = -.7) {
    const a = side ? 8 : 5, up = this.b[a], lo = this.b[a + 1], ch = this.b[2]; ch.updateWorldMatrix(true, false); mA.copy(ch.matrixWorld).invert(); vA.copy(target).applyMatrix4(mA).sub(up.position); const d = clamp(vA.length(), .08, A1 + A2 - .004); vB.copy(vA).normalize(); vC.set(side ? -.6 : .6, -1, pole).normalize(); vC.addScaledVector(vB, -vC.dot(vB)).normalize();
    const ca = clamp((A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); vD.copy(vB).multiplyScalar(ca * A1).addScaledVector(vC, sa * A1); vE.copy(vB).multiplyScalar(d).sub(vD).normalize(); vD.normalize(); qA.setFromUnitVectors(vC.set(0, -1, 0), vD); qB.copy(qA).invert(); up.quaternion.slerp(qA, w); vE.applyQuaternion(qB); qA.setFromUnitVectors(vC.set(0, -1, 0), vE); lo.quaternion.slerp(qA, w); this.b[a + 2].quaternion.set(0, 0, 0, 1);
  }
  // turn a hand so its fingers point along dir and the palm looks along pn
  palm(side, dir, pn, w = 1) { const b = this.b[side ? 10 : 7]; b.parent.updateWorldMatrix(true, false); vD.copy(dir).normalize().negate(); vE.copy(pn).multiplyScalar(side ? 1 : -1); vE.addScaledVector(vD, -vE.dot(vD)).normalize(); vC.crossVectors(vE, vD); mA.makeBasis(vE, vD, vC); qA.setFromRotationMatrix(mA); b.parent.getWorldQuaternion(qB); qA.premultiply(qB.invert()); b.quaternion.slerp(qA, w); }
  dispose() { this.skel.dispose(); }
}
Human.eye = new THREE.Vector3();
