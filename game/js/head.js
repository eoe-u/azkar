// Head sculpting. Coordinates are "portrait pixels": landmarks were measured on the player's
// ID portrait, then rebuilt as a stylised mesh and a hand-painted texture. No photo is shipped.
import * as THREE from 'three';
import { curve, clamp, lerp, smooth, rng, canvasTex, col, shade, TAU, hyp } from './core.js';

const K = .000375, CX = 465, EYE = 920, EX = .93; // metres per portrait pixel
const W = [[600, 0], [604, 52], [615, 98], [640, 146], [690, 187], [760, 207], [880, 212], [960, 210], [1040, 201], [1100, 186], [1150, 164], [1190, 134], [1220, 100], [1245, 58], [1256, 4]];
const ZF = [[600, 0], [604, 66], [615, 108], [640, 148], [700, 180], [780, 197], [860, 205], [893, 207], [925, 197], [990, 199], [1060, 201], [1090, 200], [1115, 203], [1152, 195], [1185, 199], [1212, 198], [1236, 180], [1250, 140], [1256, 95]];
const ZB = [[600, 0], [604, 80], [615, 128], [640, 172], [700, 212], [800, 236], [900, 232], [980, 206], [1050, 176], [1100, 160], [1150, 120], [1200, 90], [1256, 60]];
const ZC = [[1040, 0], [1150, 22], [1256, 92]];
const g2 = (x, y, sx, sy) => Math.exp(-(x * x) / (2 * sx * sx) - (y * y) / (2 * sy * sy));

export function headPoint(th, py, lift = 0, o = {}) {
  const w = curve(W, py) * (o.w || 1), s = Math.sin(th), c = Math.cos(th), zc = curve(ZC, py);
  let x = w * Math.sign(s) * Math.pow(Math.abs(s), EX), z = c > 0 ? zc + (curve(ZF, py) - zc) * Math.pow(c, .82) : zc - (curve(ZB, py)) * Math.pow(-c, .85);
  if (c > 0) {
    const n = o.nose || 1, bridge = smooth(880, 960, py) * (1 - smooth(1052, 1070, py));
    z += n * (bridge * lerp(12, 50, smooth(900, 1040, py)) * Math.exp(-(x * x) / (2 * lerp(15, 21, smooth(900, 1045, py)) ** 2)) + 13 * g2(x, py - 1038, 17, 13));
    for (const sd of [-1, 1]) { z += n * 17 * g2(x - sd * 27, py - 1044, 10, 12); z -= 17 * g2(x - sd * 92, py - 922, 36, 20); z += 9 * g2(x - sd * 92, py - 922, 26, 13); z += 8 * g2(x - sd * 95, py - 880, 48, 12); z += 6 * g2(x - sd * 125, py - 1000, 38, 26); }
    z += 9 * g2(x, py - 1108, 40, 9) + 11 * g2(x, py - 1128, 34, 9) - 7 * g2(x, py - 1152, 40, 9) + 9 * g2(x, py - 1200, 36, 20);
  }
  const l = hyp(x, z) || 1; x += x / l * lift; z += z / l * lift;
  const up = lift * smooth(760, 600, py); return [x * K, (EYE - py) * K + up * K + .079, z * K + .012];
}
const thetaOf = (px, py) => { const d = clamp(Math.abs(px - CX) / Math.max(1, curve(W, py)), 0, 1); return Math.sign(px - CX) * Math.asin(Math.pow(d, 1 / EX)); };

// ---- painted face
const TW = 2048, TH = 1024, Y0 = 590, Y1 = 1262;
const uv = (th, py) => [th / TAU + .5, 1 - (py - Y0) / (Y1 - Y0)];
function paintFace(closed) {
  const R = rng(5);
  return canvasTex(TW, TH, c => {
    const M = (px, py) => { const [u, v] = uv(thetaOf(px, py), py); return [u * TW, (1 - v) * TH]; }, T = (th, py) => { const [u, v] = uv(th, py); return [u * TW, (1 - v) * TH]; };
    const poly = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => { const q = M(...p); i ? c.lineTo(...q) : c.moveTo(...q); }); c.closePath(); c.fill(); };
    const spl = pts => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8; o.push([0, 1].map(q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t))); } } o.push(pts[pts.length - 1]); return o; };
    const line = (pts, w, s) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); spl(pts).forEach((p, i) => { const q = M(...p); i ? c.lineTo(...q) : c.moveTo(...q); }); c.stroke(); };
    const soft = (px, py, rx, ry, s, a) => { const [x, y] = M(px, py); c.save(); c.translate(x, y); c.scale(rx * 1.55, ry * 1.52); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${s},${a})`); g.addColorStop(.5, `rgba(${s},${a * .5})`); g.addColorStop(1, `rgba(${s},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    c.fillStyle = '#dc9f78'; c.fillRect(0, 0, TW, TH);
    const sg = c.createLinearGradient(0, 0, TW, 0); sg.addColorStop(.25, 'rgba(140,78,48,.55)'); sg.addColorStop(.36, 'rgba(165,95,60,.18)'); sg.addColorStop(.5, 'rgba(255,214,170,.10)'); sg.addColorStop(.64, 'rgba(165,95,60,.18)'); sg.addColorStop(.75, 'rgba(140,78,48,.55)'); c.fillStyle = sg; c.fillRect(0, 0, TW, TH);
    soft(465, 790, 170, 80, '255,214,176', .55); soft(465, 1190, 90, 40, '244,190,150', .4);
    for (const s of [-1, 1]) { soft(465 + s * 130, 1000, 70, 45, '236,140,108', .42); soft(465 + s * 120, 975, 45, 18, '255,206,166', .5); soft(465 + s * 92, 910, 62, 34, '150,86,60', .5); soft(465 + s * 88, 962, 44, 13, '165,98,72', .42); soft(465 + s * 165, 1070, 50, 70, '168,100,66', .4); soft(465 + s * 33, 985, 16, 60, '176,104,74', .42); soft(465 + s * 190, 850, 40, 70, '150,86,56', .35); }
    soft(465, 960, 13, 80, '255,216,184', .6); soft(465, 1036, 26, 19, '255,196,164', .75); soft(465, 1068, 42, 11, '150,78,56', .6);
    for (let i = 0; i < 2600; i++) { c.fillStyle = R() < .5 ? 'rgba(255,225,195,.07)' : 'rgba(120,60,35,.06)'; c.fillRect(R() * TW, R() * TH, 3, 3); }
    // nose
    for (const s of [-1, 1]) { poly([[465 + s * 14, 1052], [465 + s * 24, 1046], [465 + s * 35, 1052], [465 + s * 26, 1058]], 'rgba(70,30,22,.9)'); line([[465 + s * 40, 1024], [465 + s * 50, 1040], [465 + s * 43, 1056], [465 + s * 34, 1057]], 5, 'rgba(150,80,56,.75)'); }
    // eyes, set from the portrait: outer corner, inner corner
    const eye = (o, n, cx, s) => {
      const top = [[o, 929], [cx + s * 25, 905], [cx, 897], [cx - s * 24, 906], [n, 934]], bot = [[n, 934], [cx - s * 20, 944], [cx + s * 6, 948], [cx + s * 28, 942], [o, 929]]; line([[o + s * 4, 915], [cx + s * 20, 887], [cx - s * 14, 886], [n + s * 2, 910]], 4, 'rgba(120,62,42,.7)');
      if (closed) { poly([...spl(top), ...spl(bot)], '#cf9069'); line(bot, 9, '#2a1a14'); return; }
      const shape = [...spl(top), ...spl(bot)]; poly(shape, '#ece2da'); c.save(); c.beginPath(); shape.forEach((p, i) => { const q = M(...p); i ? c.lineTo(...q) : c.moveTo(...q); }); c.clip();
      const [ix, iy] = M(cx, 919), r = 31; c.fillStyle = '#2a1710'; c.beginPath(); c.arc(ix, iy, r, 0, TAU); c.fill(); const g = c.createRadialGradient(ix, iy + 8, 4, ix, iy, r); g.addColorStop(0, '#8a512c'); g.addColorStop(.7, '#5a3019'); g.addColorStop(1, '#2a1710'); c.fillStyle = g; c.beginPath(); c.arc(ix, iy, r - 3, 0, TAU); c.fill(); c.fillStyle = '#0d0806'; c.beginPath(); c.arc(ix, iy, 12, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,18,12,.42)'; const [, ty] = M(cx, 899); c.fillRect(ix - 90, ty - 6, 180, 24); c.fillStyle = '#fff'; c.beginPath(); c.arc(ix + 8, iy - 11, 5.5, 0, TAU); c.fill(); c.restore();
      line(top, 11, '#1f130f'); line([[o - s * -7, 925], [o, 929]], 7, '#1f130f'); line(bot, 3.5, 'rgba(90,45,32,.8)');
    }; eye(320, 418, 374, -1); eye(614, 513, 558, 1);
    // brows: thick and dark, slightly heavier towards the centre
    const brow = (t, b) => { poly([...spl(t), ...spl(b)], 'rgba(38,24,17,.86)'); const A = spl(t), B = spl(b).reverse(); for (let i = 0; i < 150; i++) { const k = R(), p = A[Math.floor(k * (A.length - 1))], q = B[Math.floor(k * (B.length - 1))], v = R(), x = lerp(p[0], q[0], v), y = lerp(p[1], q[1], v), dir = p[0] < CX ? -1 : 1; line([[x, y], [x + dir * 9, y - 5], [x + dir * 17, y - 5 + k * 4]], 2.6, 'rgba(26,16,11,.8)'); } };
    brow([[436, 874], [388, 859], [342, 867], [290, 901]], [[316, 897], [366, 890], [405, 896], [435, 903]].slice()); brow([[505, 870], [552, 854], [596, 864], [640, 896]], [[612, 892], [558, 887], [530, 892], [504, 902]].slice());
    // lips
    poly(spl([[386, 1115], [430, 1103], [455, 1099], [465, 1102], [476, 1099], [500, 1103], [534, 1114], [465, 1119]]), '#b9655a'); poly(spl([[392, 1116], [430, 1118], [465, 1119], [500, 1118], [530, 1115], [500, 1135], [465, 1141], [425, 1135], [392, 1116]]), '#d17f75'); soft(462, 1129, 34, 6, '255,190,176', .55); line([[384, 1116], [425, 1117], [465, 1120], [500, 1117], [537, 1115]], 5, '#6d2e28');
    // facial hair
    const hair = (n, f, w = 2.6) => { for (let i = 0; i < n; i++) { const h = f(R(), R()); if (h) line(h, w, `rgba(${30 + R() * 28},${19 + R() * 16},${12 + R() * 10},${.55 + R() * .4})`); } };
    for (const s of [-1, 1]) { poly(spl([[465 + s * 8, 1082], [465 + s * 45, 1079], [465 + s * 82, 1097], [465 + s * 94, 1116], [465 + s * 66, 1106], [465 + s * 10, 1097]]), 'rgba(52,33,23,.42)'); hair(210, (a, b) => { const x = 465 + s * (5 + a * 86), y = 1077 + a * a * 24 + b * 17; return [[x, y], [x + s * 7, y + 8], [x + s * 12, y + 12]]; }); }
    hair(60, (a, b) => { const x = 440 + a * 46, y = 1148 + b * 15; return [[x, y], [x, y + 9]]; });
    for (const s of [-1, 1]) { // jaw beard: sparse on the cheek edge, dense on the jawline
      const edge = [[204, 985], [196, 1030], [176, 1078], [140, 1130], [95, 1172], [45, 1194], [0, 1200]]; const E = spl(edge);
      for (let k = 0; k < 7; k++) { const pts = E.map(([x, y]) => [465 + s * x, y + k * 6]); pts.push([465, 1262], [465 + s * 200, 1262]); const up = E.length; void up; c.fillStyle = `rgba(46,30,20,${.06 + k * .012})`; c.beginPath(); pts.slice(0, E.length).forEach((p, i) => { const q = M(...p); i ? c.lineTo(...q) : c.moveTo(...q); }); c.lineTo(...T(0, 1262)); c.lineTo(...T(s * 1.75, 1262)); c.lineTo(...T(s * 1.75, 985)); c.closePath(); c.fill(); }
      hair(1100, (a, b) => { const p = E[Math.floor(a * (E.length - 1))], d = Math.pow(b, .75) * 62, x = 465 + s * p[0], y = p[1] + d - 7; if (y > 1255) return null; return [[x, y], [x - s * 3, y + 8], [x - s * 8, y + 15]]; });
      for (let i = 0; i < 420; i++) { const th = s * lerp(1.18, 1.62, R()), py = lerp(900, 1180, R()), [x, y] = T(th, py); c.strokeStyle = 'rgba(38,24,16,.62)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R() * 6 - 3, y + 16); c.stroke(); }
    }
    for (const [x, y, r] of [[291, 933, 4.5], [345, 1026, 3], [352, 1058, 2.6], [592, 968, 2.4], [648, 962, 2.6], [430, 1152, 2], [512, 868, 2], [570, 985, 2]]) { const [a, b] = M(x, y); c.fillStyle = 'rgba(84,42,26,.78)'; c.beginPath(); c.arc(a, b, r * 1.3, 0, TAU); c.fill(); }
    // scalp under the hair
    const hg = c.createLinearGradient(0, 0, 0, TH * .22); hg.addColorStop(0, '#1d1510'); hg.addColorStop(.55, 'rgba(29,21,16,.95)'); hg.addColorStop(1, 'rgba(29,21,16,0)'); c.fillStyle = hg; c.fillRect(0, 0, TW, TH * .2); for (const s of [0, TW * .8]) { c.fillStyle = '#1d1510'; c.fillRect(s, 0, TW * .2, TH * .62); }
  }, false);
}

// hairline height by angle, in portrait pixels
const LINE = [[0, 712], [.5, 716], [.85, 752], [1.1, 830], [1.3, 930], [1.45, 985], [1.62, 930], [1.8, 900], [2.1, 960], [2.6, 1085], [3.15, 1110]];
const wave = (a, s) => 1 + .15 * Math.sin(a * 6 + s * 7) + .1 * Math.sin(a * 13 - s * 11 + 2) + .07 * Math.sin(a * 23 + s * 17);
export function hairPoint(th, s, o = {}) {
  const b = curve(o.line || LINE, Math.abs(th)), py = lerp(601, b, Math.pow(s, .8)), c = Math.cos(th), side = 1 - Math.abs(c), T = (lerp(92, 66, side) + (c > 0 ? 8 * c : -14 * -c)) * (o.vol || 1) * wave(th, s) * (1 - smooth(.72, 1, s) * .82);
  return headPoint(th, py, T, o);
}
function shell(f, nu, nv, tex) {
  const p = [], t = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(...q[0]); t.push(...(q[1] || [i / nu, j / nv])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (tex) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = hyp(x, y, z); n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } } return g;
}
const frontAng = u => { const t = u * 2 - 1; return Math.PI * Math.sign(t) * (Math.abs(t) * .55 + Math.pow(Math.abs(t), 2.4) * .45); }; // denser grid on the face

export function heroHead() {
  const G = new THREE.Group(), R = rng(11), open = paintFace(false), shut = paintFace(true), skin = new THREE.MeshStandardMaterial({ map: open, roughness: .56 });
  const face = new THREE.Mesh(shell((u, v) => { const th = frontAng(u), py = lerp(600.5, 1256, v); return [headPoint(th, py), uv(th, py)]; }, 96, 84, true), skin); G.add(face);
  // ears
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 12, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const rim = hyp(y, z); if (x * s > 0 && rim < .72) x *= .1; p.setXYZ(i, x * .011 + s * (.0805 + z * -.007), y * .032 * (y < 0 ? .95 : 1) + .051, z * .0185 * (y > 0 ? 1.1 : .75) - .004); } g.computeVertexNormals(); G.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#cf8a66' }))); }
  // hair: a wavy shell plus swept clumps
  const strands = canvasTex(256, 256, c => { c.fillStyle = '#231a13'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 520; i++) { const x = R() * 256; c.strokeStyle = R() < .45 ? 'rgba(74,54,38,.4)' : 'rgba(8,5,3,.5)'; c.lineWidth = 1 + R(); c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 14, 80, x - 14, 170, x + 8, 256); c.stroke(); } }); strands.repeat.set(5, 1);
  const hm = new THREE.MeshStandardMaterial({ map: strands, side: THREE.DoubleSide, roughness: .5 }), hair = new THREE.Group(); hair.add(new THREE.Mesh(shell((u, v) => { const th = (u * 2 - 1) * Math.PI; return [hairPoint(th, v)]; }, 72, 26, true), hm));
  const P = [], N = [], ix = []; for (let k = 0; k < 330; k++) {
    const fr = k < 150, th0 = fr ? R.range(-1.05, 1.05) : R.range(-Math.PI, Math.PI), s0 = fr ? R.range(.72, .98) : R.range(.3, .9), dth = fr ? R.range(.1, .55) : R.range(-.45, .45), ds = fr ? -R.range(.4, .8) : R.range(.05, .22), r0 = R.range(.002, .0042), n = 6, b0 = P.length / 3, lift = R.range(.001, .008) * (fr ? 1.5 : 1); let pv = null;
    for (let q = 0; q <= n; q++) { const t = q / n, th = th0 + dth * t * t + Math.sin(t * 5 + k) * .035, s = clamp(s0 + ds * t, .04, 1), a = hairPoint(th, s), l = hyp(a[0], a[1] - .09, a[2]) || 1, o = Math.sin(t * Math.PI * .85) * lift - .002, ctr = [a[0] + a[0] / l * o, a[1] + (a[1] - .09) / l * o + (fr ? o * .5 : 0), a[2] + a[2] / l * o], r = r0 * Math.sin(Math.PI * clamp(.18 + t * .82, 0, .985)); const out = new THREE.Vector3(a[0], a[1] - .09, a[2]).normalize(), dir = pv ? new THREE.Vector3(ctr[0] - pv[0], ctr[1] - pv[1], ctr[2] - pv[2]).normalize() : new THREE.Vector3(.1, 1, 0).normalize(), sd = new THREE.Vector3().crossVectors(dir, out).normalize(); for (let e = 0; e < 5; e++) { const an = e / 5 * TAU, v = sd.clone().multiplyScalar(Math.cos(an) * 2.6).addScaledVector(out, Math.sin(an) * .8); P.push(ctr[0] + v.x * r, ctr[1] + v.y * r, ctr[2] + v.z * r); v.normalize(); N.push(v.x, v.y, v.z); } pv = ctr; }
    for (let q = 0; q < n; q++) for (let e = 0; e < 5; e++) { const a = b0 + q * 5 + e, b = b0 + q * 5 + (e + 1) % 5; ix.push(a, b, b + 5, a, b + 5, a + 5); }
  } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); tg.setIndex(ix); hair.add(new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ color: '#2e221a', side: THREE.DoubleSide }))); G.add(hair);
  // glasses
  const gl = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ color: '#221c1e', roughness: .35 }), rr = (sh, w, h, r) => { sh.moveTo(-w + r, h); sh.lineTo(w - r, h); sh.quadraticCurveTo(w, h, w, h - r); sh.lineTo(w * .93, -h + r); sh.quadraticCurveTo(w * .9, -h, w * .9 - r, -h); sh.lineTo(-w * .9 + r, -h); sh.quadraticCurveTo(-w * .9, -h, -w * .93, -h + r); sh.lineTo(-w, h - r); sh.quadraticCurveTo(-w, h, -w + r, h); };
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); rr(sh, .0315, .0215, .010); const ho = new THREE.Path(); rr(ho, .0288, .0186, .0085); const len = new THREE.ShapeGeometry(sh); sh.holes.push(ho); const e = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .0035, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 1, curveSegments: 6 }), fm), L = new THREE.Mesh(len, new THREE.MeshStandardMaterial({ color: '#cfe8d8', roughness: .05, metalness: .2, transparent: true, opacity: .13, depthWrite: false })); for (const m of [e, L]) { m.position.set(s * .0365, .076, .0955); m.rotation.y = s * .13; gl.add(m); } const t = new THREE.Mesh(new THREE.BoxGeometry(.003, .007, .1), fm); t.position.set(s * .0765, .085, .046); t.rotation.y = s * -.07; gl.add(t); const hg = new THREE.Mesh(new THREE.BoxGeometry(.012, .009, .004), fm); hg.position.set(s * .0712, .087, .0915); gl.add(hg); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(.014, .005, .004), fm); br.position.set(0, .0825, .0985); gl.add(br); G.add(gl);
  // straw sun hat
  const weave = canvasTex(128, 128, c => { c.fillStyle = '#c99a63'; c.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { c.fillStyle = (x + y) % 16 ? '#dbb079' : '#a87a48'; c.fillRect(x + 1, y + 1, 6, 6); } }); weave.repeat.set(30, 8);
  const hat = new THREE.Mesh(shell((u, v) => { const a = u * TAU, s = Math.sin(a), c = Math.cos(a); let r, y; if (v < .5) { const t = v / .5; r = .114 * Math.pow(Math.sin(t * Math.PI / 2), .55); y = .235 - .1 * Math.pow(t, 4); } else { const t = (v - .5) / .5; r = lerp(.112, .215, t); y = .135 + Math.abs(s) * .045 * t * t - Math.abs(c) * .012 * t * t; } return [[s * r * (v < .5 ? .93 : 1), y, c * r + .002]]; }, 48, 18, true), new THREE.MeshLambertMaterial({ map: weave, side: THREE.DoubleSide })); hat.visible = false; G.add(hat);
  G.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); G.userData = { hat, glasses: gl, hair, blink: v => { const m = v ? shut : open; if (skin.map !== m) { skin.map = m; } } }; G.scale.setScalar(1.06); return G;
}

// Low-detail head for pedestrians, written straight into the skinned body mesh.
export function crowdHead(add, o) {
  const skin = col(o.skin), dark = shade(o.skin, .82), hc = col(o.hair), shp = { w: o.w || 1, nose: o.nose || 1 }, U = 18, V = 15, tri = (P, C, flip) => add(P, C, flip);
  const grid = (f, colr, nu, nv) => { const P = [], C = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const th = (i / nu * 2 - 1) * Math.PI; P.push(f(th, j / nv)); C.push(colr(th, j / nv)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu; I.push(a, a + nu, b + nu, a, b + nu, b); } tri(P, C, I); };
  grid((th, v) => headPoint(th, lerp(600.5, 1255, v), 0, shp), (th, v) => { const py = lerp(600, 1255, v), a = Math.abs(th); if (o.beard && a < 1.7 && py > 1085 + (a < .5 ? 60 : 0) - (a > 1.1 ? 110 : 0)) return hc; return a > 1.2 || py > 1190 ? dark : skin; }, U, V);
  const q = (x, py, w, h, c, z) => { const y = (EYE - py) * K + .079, zz = headPoint(thetaOf(CX + x, py), py, z, shp)[2]; tri([[(x - w) * K, y - h * K, zz], [(x + w) * K, y - h * K, zz], [(x + w) * K, y + h * K, zz], [(x - w) * K, y + h * K, zz]], [c, c, c, c], [0, 1, 2, 0, 2, 3]); };
  for (const s of [-1, 1]) { q(s * 90, 922, 34, 13, col('#efe6dc'), 6); q(s * 90, 922, 13, 13, col('#2a1912'), 9); q(s * 92, 882, 42, 8, hc, 8); } q(0, 1118, 44, 9, col(o.lip || '#a85a50'), 9);
  if (o.veil) { const v = col(o.veil); grid((th, t) => { const a = Math.abs(th), op = lerp(740, 1235, smooth(.2, .9, a) * .0 + 0); void op; const py = lerp(600.5, 1255, t), front = a < .95 && py > 735; return headPoint(th, py, front ? -30 : 24 + 10 * t, shp); }, () => v, 22, 12); }
  else if (o.cap) { const c = col(o.cap); grid((th, t) => headPoint(th, lerp(601, 790, t), 26, shp), () => c, 16, 5); const P = [], C = [], I = []; for (let i = 0; i <= 8; i++) { const a = (i / 8 - .5) * 2.2, p = headPoint(a, 790, 22, shp), f = headPoint(a, 790, 22 + 95 * Math.cos(a * .72), shp); P.push(p, [f[0], f[1] - .012, f[2]]); C.push(shade(o.cap, .6), shade(o.cap, .6)); if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k, k - 2, k + 1, k - 1, k - 2, k, k + 1); } } tri(P, C, I); }
  else if (o.style !== 'bald') { const long = o.style === 'long', L = long ? [[0, 705], [.6, 730], [.9, 860], [1.15, 1140], [1.6, 1240], [3.15, 1255]] : LINE; grid((th, t) => hairPoint(th, t, { ...shp, line: L, vol: o.vol || .7 }), () => hc, 20, 9); if (long) { const P = [], C = [], I = []; for (let j = 0; j < 5; j++) for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8 - .5) * 2.7, t = j / 4; P.push([Math.sin(a) * (.098 - t * .01), .02 - t * .16, Math.cos(a) * (.105 - t * .01) + .0]); C.push(hc); } for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const a = j * 9 + i; I.push(a, a + 10, a + 9, a, a + 1, a + 10, a, a + 9, a + 10, a, a + 10, a + 1); } tri(P, C, I); } }
}
