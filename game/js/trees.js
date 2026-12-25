// Trees, shrubs and grass. Real limbs carry clusters of leaf shoots; every tree is an instance, drawn in
// three grades by distance, and the wind bends the trunk, sways each branch and flutters each leaf.
import * as THREE from 'three';
import { rng, clamp, lerp, smooth, hyp, TAU, col } from './core.js';
import { TILE, leafSheet } from './leaves.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Plant {
  constructor(seed, bend) { this.R = rng(seed); this.bd = bend; for (const k of 'pnucwi') this[k] = []; }
  // w: how far the wind moves this point: whole tree, branch, branch phase, flutter
  vert(p, n, u, v, c, br = 0, ph = 0, fl = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.w.push(this.bd * Math.pow(Math.max(0, p.y), 1.6), br, ph, fl); return this.p.length / 3 - 1; }
  // a tapering limb along points [vector, radius]
  limb(P, n, tile, c, br = () => 0, ph = 0, per = 1.5) {
    c = col(c); const F = P.map((q, k) => { const t = V().subVectors(P[Math.min(k + 1, P.length - 1)][0], P[Math.max(k - 1, 0)][0]).normalize(), a = V(0, 0, 1).cross(t); if (a.lengthSq() < .01) a.set(1, 0, 0); a.normalize(); return [a, V().crossVectors(t, a)]; }), [u0, v0, u1, v1] = tile, flip = tile === TILE.bark[0]; let vv = 0, dir = 1;
    for (let k = 0; k < P.length - 1; k++) { const l = clamp(P[k][0].distanceTo(P[k + 1][0]) / per, .08, 1); let a, b; if (flip) { if (vv + l * dir > 1 || vv + l * dir < 0) dir = -dir; a = vv; b = clamp(vv + l * dir, 0, 1); vv = b; } else { const m = Math.max(1, Math.round(l * 16)) / 16; if (vv + m > 1.001) vv = 0; a = vv; b = vv + m; vv = b; } const s = this.p.length / 3; for (const [q, f] of [[k, a], [k + 1, b]]) for (let i = 0; i <= n; i++) { const an = i / n * TAU, d = V().addScaledVector(F[q][0], Math.cos(an)).addScaledVector(F[q][1], Math.sin(an)), t = Math.abs(1 - i / n * 2); this.vert(V().copy(P[q][0]).addScaledVector(d, P[q][1]), d, lerp(u0, u1, t), lerp(v0, v1, f), c, br(q / (P.length - 1)), ph); } for (let i = 0; i < n; i++) { const j = s + i, m = j + n + 1; this.i.push(j, m + 1, j + 1, j, m, m + 1); } }
  }
  // a shoot: base point, direction it grows, side axis; colour runs from the shaded base to the lit tip
  card(o, up, side, w, h, t, c0, c1, nf, br, ph, fl) { const s = this.p.length / 3; for (const [a, b, u, v] of [[-.5, 0, 0, 1], [.5, 0, 2, 1], [.5, 1, 2, 3], [-.5, 1, 0, 3]]) { const p = V().copy(o).addScaledVector(side, a * w).addScaledVector(up, b * h); this.vert(p, nf(p), t[u], t[v], b ? c1 : c0, br * (.75 + .25 * b), ph, fl * (.25 + b)); } this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  ball(p, r, c, br, ph) { const g = new THREE.IcosahedronGeometry(1, 0), q = g.attributes.position, s = this.p.length / 3, t = TILE.flat[0], u = (t[0] + t[2]) / 2, v = (t[1] + t[3]) / 2; for (let i = 0; i < q.count; i++) { const d = V().fromBufferAttribute(q, i), k = .55 + .45 * smooth(-1, .7, d.y); this.vert(V().copy(p).addScaledVector(d, r), d, u, v, c.map(e => e * k), br, ph); this.i.push(s + i); } }
  build() { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); A('position', this.p, 3); A('normal', this.n, 3); A('uv', this.u, 2); A('color', this.c, 3); A('wd', this.w, 4); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// crown of a broad-leaved tree: clusters on an uneven shell, each at the end of a branch
function crown(G, o, lod) {
  const R = G.R, C = o.c, L = []; for (let k = 0; k < o.n; k++) { const f = (k + .5) / o.n, y = 1 - f * o.low, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996 + R.range(-.3, .3), q = R.range(o.r0, 1) * (1 - o.cr * .55), d = V(Math.sin(a) * r, y, Math.cos(a) * r); L.push({ p: V(C.x + d.x * o.R * q, C.y + d.y * o.H * q, C.z + d.z * o.R * q), d, cr: o.cr * o.R * R.range(.82, 1.2), ph: R(), y }); } if (o.heart) L.push({ p: C.clone(), d: V(0, 1, 0), cr: o.cr * o.R * 1.25, ph: 0, y: 0, in: 1 });
  const from = o.from, tone = o.tone || [1, 1, 1]; for (const [k, q] of L.entries()) {
    const amp = o.sway * (q.in ? .25 : 1) * smooth(0, o.R, hyp(q.p.x - C.x, q.p.z - C.z) + .4 * o.R); if (lod < 2 && !q.in) { let b = from[0], bd = 1e9; for (const f of from) { const d = f.distanceTo(q.p) + (f.y > q.p.y ? .5 : 0); if (d < bd) { bd = d; b = f; } } const m = V().lerpVectors(b, q.p, .5); m.y -= .06 * o.R; m.x += R.range(-.08, .08) * o.R; G.limb(lod ? [[b, o.tw], [q.p, o.tw * .3]] : [[b, o.tw], [m, o.tw * .7], [q.p, o.tw * .25]], lod ? 3 : 5, TILE.bark[0], o.wood, t => t * t * amp, q.ph); }
    const nf = p => { const a = V().subVectors(p, q.p).divideScalar(q.cr), b = V(p.x - C.x, p.y - C.y, p.z - C.z).divideScalar(o.R); return a.multiplyScalar(.5).addScaledVector(b, .75).addScaledVector(UP, .22).normalize(); };
    // light reaching a point of the crown: less near the middle and underneath
    const lit = p => { const d = hyp((p.x - C.x) / o.R, (p.y - C.y) / o.H, (p.z - C.z) / o.R), u = (p.y - C.y) / o.H; return lerp(.72, 1.42, smooth(.25, 1.02, d)) * lerp(.95, 1.08, smooth(-.75, .7, u)); }, tint = (k, v) => [k * v[0] * tone[0], k * v[1] * tone[1], k * v[2] * tone[2]], vary = () => { const a = R.range(.86, 1.14), b = R.range(-.07, .07); return [a * (1 + b), a, a * (1 - b)]; };
    const nc = lod === 2 ? (q.in ? 0 : 1) : lod ? 1 : 2; for (let m = 0; m < nc; m++) { const a = lod === 2 ? Math.atan2(q.d.x, q.d.z) + Math.PI / 2 + (k % 2 - .5) * 1.1 : R() * TAU, sd = V(Math.sin(a), 0, Math.cos(a)), w = q.cr * (lod === 2 ? 2.7 : lod ? 2.1 : 1.75), up = V(0, 1, 0).addScaledVector(q.d, lod ? .5 : .1).normalize(), b = q.p.clone().addScaledVector(up, -w * .5), v = vary(), e = (lod ? .92 : .62); G.card(b, up, sd, w, w, o.mass, tint(lit(b) * e, v), tint(lit(b.clone().addScaledVector(up, w)) * e, v), nf, amp, q.ph, .3); }
    const ns = q.in ? 0 : lod === 2 ? 0 : lod ? 4 : o.shoots; for (let m = 0; m < ns; m++) { const f = (m + .5) / ns, y = 1 - f * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = m * 2.39996 + q.ph * 9, d = V(Math.sin(a) * r, y, Math.cos(a) * r).addScaledVector(q.d, .75).normalize(), t = V(R.range(-1, 1), R.range(-.3, 1) - o.droop, R.range(-1, 1)).addScaledVector(d, -0).normalize(), up = V().copy(t).multiplyScalar(.85).addScaledVector(d, R.range(.35, .95)).normalize(), sd = V().crossVectors(up, d); if (sd.lengthSq() < .02) continue; sd.normalize(); const h = q.cr * o.card * R.range(.85, 1.2) * (lod ? 1.5 : 1), w = h * 1.02, b = q.p.clone().addScaledVector(d, q.cr * R.range(.3, .72)).addScaledVector(up, -h * .42), v = vary(); G.card(b, up, sd, w, h, o.tiles[(m + k) % o.tiles.length], tint(lit(b) * .8, v), tint(lit(b.clone().addScaledVector(up, h)) * 1.05, v), nf, amp, q.ph, 1); }
  }
  return L;
}

const MAKE = {
  orange(G, lod, big = 1) {
    const R = G.R, h = 1.75 * big, r0 = .115 * big, fork = V(R.range(-.12, .12), h, R.range(-.12, .12)), W = '#e2d8c8', c = V(fork.x * 1.5, h + 1.35 * big, fork.z * 1.5), from = [fork.clone()];
    G.limb([[V(0, -.1, 0), r0 * 1.7], [V(.01, .12, 0), r0 * 1.2], [V(.05, h * .5, -.03), r0], [fork, r0 * .92]], lod ? 6 : 10, TILE.bark[0], W); if (lod < 2) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + R.range(-.3, .3), e = V(fork.x + Math.sin(a) * .75 * big, fork.y + R.range(.65, 1.15) * big, fork.z + Math.cos(a) * .75 * big), m = V().lerpVectors(fork, e, .5); m.y -= .1 * big; G.limb([[V(fork.x, fork.y - .1, fork.z), r0 * .62], [m, r0 * .45], [e, r0 * .3]], lod ? 4 : 7, TILE.bark[0], W, t => t * .02); from.push(m, e); }
    const L = crown(G, { c, R: 1.62 * big, H: 1.42 * big, n: lod === 2 ? 11 : big > 1.4 ? 24 : 17, low: 1.62, r0: .8, cr: big > 1.4 ? .4 : .46, card: 1.22, shoots: big > 1.4 ? 11 : 10, droop: .2, sway: .1 * big, tw: r0 * .26, wood: W, from, mass: TILE.clump[0], tiles: TILE.orange, heart: 1 }, lod);
    if (big === 1 && lod < 2) for (let k = 0; k < (lod ? 0 : 22); k++) { const q = L[k % (L.length - 1)], a = R() * TAU, p = V(q.p.x + q.d.x * q.cr * .62 + Math.sin(a) * .2, q.p.y - R.range(.12, .4), q.p.z + q.d.z * q.cr * .62 + Math.cos(a) * .2); G.ball(p, R.range(.038, .047), k % 4 ? [.82, .24, .02] : [.8, .38, .05], .1, q.ph); }
  },
  ficus(G, lod) { MAKE.orange(G, lod, 1.95); },
  olive(G, lod) {
    const R = G.R, W = '#f1ebdd', T = [], ns = 3; for (let s = 0; s < ns; s++) { const a = s / ns * TAU + R.range(-.4, .4), tw = R.range(.5, 1), P = [[V(Math.sin(a) * .16, -.12, Math.cos(a) * .16), .24], [V(Math.sin(a) * .1, .35, Math.cos(a) * .1), .17]]; for (let k = 1; k <= 4; k++) { const t = k / 4, b = a + t * tw, r = .1 + t * t * .72; P.push([V(Math.sin(b) * r + R.range(-.05, .05), .35 + t * 1.45, Math.cos(b) * r + R.range(-.05, .05)), .16 - t * .085 + R.range(-.012, .02)]); } G.limb(P, lod === 2 ? 4 : lod ? 5 : 9, TILE.bark[0], W, t => t * t * .02); T.push(P[3][0], P[4][0], P[5][0]); }
    crown(G, { c: V(R.range(-.1, .1), 2.5, 0), R: 1.95, H: 1.32, n: lod === 2 ? 12 : 21, low: 1.66, r0: .62, cr: .36, card: 1.32, shoots: 10, droop: .25, sway: .13, tw: .036, wood: W, from: T, mass: TILE.sage[0], tiles: TILE.olive, heart: lod < 2, tone: [1.02, 1, .92] }, lod);
  },
  cypress(G, lod) {
    const R = G.R, H = 6.6, rad = t => .62 * Math.pow(Math.sin(clamp(t * 2.6 + .28, 0, Math.PI / 2)), .8) * Math.pow(1 - t, .72); G.limb([[V(0, -.1, 0), .15], [V(0, .7, 0), .1]], lod ? 5 : 8, TILE.bark[0], '#d8c4ab'); const nr = 7, core = [], dark = [.012, .02, .008], t = TILE.flat[0], N = lod === 2 ? 5 : 8, s = G.p.length / 3; for (let k = 0; k <= nr; k++) for (let i = 0; i <= N; i++) { const f = k / nr, a = i / N * TAU, r = rad(f) * .74, d = V(Math.sin(a), .15, Math.cos(a)); G.vert(V(d.x * r, .4 + f * H * .96, d.z * r), d, (t[0] + t[2]) / 2, (t[1] + t[3]) / 2, dark, .02 * f); } for (let k = 0; k < nr; k++) for (let i = 0; i < N; i++) { const a = s + k * (N + 1) + i, b = a + N + 1; G.i.push(a, a + 1, b + 1, a, b + 1, b); } void core;
    const n = lod === 2 ? 14 : lod ? 40 : 118; for (let k = 0; k < n; k++) { const f = Math.pow((k + .3) / n, .92), a = k * 2.39996, r = rad(f), d = V(Math.sin(a), 0, Math.cos(a)), h = (lod === 2 ? 2.3 : lod ? 1.65 : 1.12) * R.range(.8, 1.15) * (1 - f * .3), up = V(d.x * .2 + R.range(-.09, .09), 1, d.z * .2 + R.range(-.09, .09)).normalize(), sd = V().crossVectors(up, d).normalize(), b = V(d.x * r * .72, .28 + f * H * .9, d.z * r * .72), v = R.range(.8, 1.25), q = lerp(.62, 1, smooth(0, .25, f)) * v; G.card(b, up, sd, h * (lod === 2 ? .62 : .5), h, TILE.cypress[k % 2], [q * .6, q * .6, q * .55], [q * 1.15, q * 1.1, q], p => V(p.x, .16, p.z).normalize(), .035 + f * .03, k * .13 % 1, .55); }
  },
  palm(G, lod) {
    const R = G.R, h = 7.6, lx = R.range(.2, .75), a0 = R() * TAU, top = V(Math.sin(a0) * lx, h, Math.cos(a0) * lx), P = [[V(0, -.12, 0), .36], [V(0, .25, 0), .27]]; const m = lod ? 4 : 9; for (let k = 1; k <= m; k++) { const t = k / m; P.push([V(top.x * t * t, .25 + (h - .25) * t, top.z * t * t), lerp(.235, .185, t) + (k === m ? .05 : 0)]); } G.limb(P, lod === 2 ? 5 : lod ? 7 : 12, TILE.scar[0], '#fff4e0', () => 0, 0, 1.5);
    const n = lod === 2 ? 18 : lod ? 30 : 44, N = lod === 2 ? 3 : lod ? 4 : 8, pw = lod === 2 ? 1.35 : 1; for (let k = 0; k < n; k++) { const f = k / n, dry = f > .88, a = k * 2.39996 + R.range(-.15, .15), L = R.range(2.9, 3.55) * (dry ? .74 : 1) * (f < .1 ? .8 : 1), el = dry ? R.range(-1.25, -.95) : lerp(1.32, -.38, Math.pow(f / .88, .85)) + R.range(-.1, .1), sag = dry ? .1 : lerp(.95, 1.3, f) * R.range(.8, 1.15), s1 = Math.sin(a), c1 = Math.cos(a), tl = dry ? TILE.dry[0] : TILE.palm[0], q = dry ? R.range(.62, .85) : lerp(1.12, .66, f) * R.range(.9, 1.1), tw = R.range(-.35, .35), ph = R();
      const pts = []; let e = el, p = V(top.x + s1 * .12, top.y - .1 - f * .32, top.z + c1 * .12); for (let j = 0; j <= N; j++) { pts.push([p.clone(), e]); const st = L / N; e = Math.max(e - sag / N * (1.1 + j / N), -1.5); p = p.clone().add(V(s1 * Math.cos(e) * st, Math.sin(e) * st, c1 * Math.cos(e) * st)); }
      for (const sd of [-1, 1]) { const b = G.p.length / 3, um = (tl[0] + tl[2]) / 2, ue = sd < 0 ? tl[0] : tl[2]; for (let j = 0; j <= N; j++) { const t = j / N, [o, ea] = pts[j], wv = .82 * L / 3.3 * pw, fold = lerp(.5, -.42, t) * (dry ? .3 : 1) + tw * sd * t, nx = -Math.sin(ea) * s1, ny = Math.cos(ea), nz = -Math.sin(ea) * c1, edge = V(o.x + c1 * sd * wv * Math.cos(fold) + nx * wv * Math.sin(fold), o.y + ny * wv * Math.sin(fold), o.z - s1 * sd * wv * Math.cos(fold) + nz * wv * Math.sin(fold)), v = lerp(tl[1], tl[3], t), k0 = q * lerp(.42, 1.06, smooth(0, .4, t)), C = [k0, k0, k0 * .92]; for (const [pt, u, ed] of [[o, um, 0], [edge, ue, 1]]) G.vert(pt, V(nx * .7 + c1 * sd * .35 * ed + s1 * .25, Math.abs(ny) * .8 + .3, nz * .7 - s1 * sd * .35 * ed + c1 * .25).normalize(), u, v, C, t * t * .34, ph, ed * t * .9); } for (let j = 0; j < N; j++) { const i = b + j * 2; G.i.push(i, i + 1, i + 3, i, i + 3, i + 2); } } }
    if (!lod) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + R(), d = V(Math.sin(a), 0, Math.cos(a)); for (let j = 0; j < 9; j++) { const t = R(); G.ball(V(top.x + d.x * (.32 + t * .2) + R.range(-.09, .09), top.y - .55 - t * .75 + R.range(-.07, .07), top.z + d.z * (.32 + t * .2) + R.range(-.09, .09)), R.range(.045, .065), j % 2 ? [.42, .16, .03] : [.55, .27, .05], .04, k / 4); } }
  },
  shrub(G, lod, tile = TILE.shrub[0], tone = [1, 1, 1], n = 11, sz = .85) { const R = G.R; n = lod ? Math.ceil(n * .45) : n; for (let k = 0; k < n; k++) { const a = k * 2.39996, r = .3 * Math.sqrt(k / n) * sz, d = V(Math.sin(a), 0, Math.cos(a)), up = V(d.x * (.15 + r), 1, d.z * (.15 + r)).normalize(), sd = V(Math.cos(a + R.range(-.6, .6)), 0, -Math.sin(a + R.range(-.6, .6))), h = sz * R.range(.82, 1.12), v = R.range(.85, 1.15); G.card(V(d.x * r, -.06, d.z * r), up, sd, h * (lod ? 1.5 : 1.12), h, tile, tone.map(q => q * v * .45), tone.map(q => q * v * 1.08), p => V(p.x * 1.4, .7, p.z * 1.4).normalize(), .06, R(), .9); } },
  bush(G, lod) { MAKE.shrub(G, lod, TILE.shrub[0], [.98, .88, .66], 12, 1.05); }, bloom(G, lod) { MAKE.shrub(G, lod, TILE.bloom[0], [1, 1, 1], 13, 1.5); },
  litter(G) { const t = TILE.litter[0], C = [.95, .95, .95], s = G.p.length / 3; for (const [x, z, u, v] of [[-1.7, 1.2, 0, 1], [1.7, 1.2, 2, 1], [1.7, -1.2, 2, 3], [-1.7, -1.2, 0, 3]]) G.vert(V(x, 0, z), UP, t[u], t[v], C); G.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
};
// variants, sway of the trunk, seen up to (metres)
const KIND = { orange: [2, .0052, 800], ficus: [1, .0026, 850], olive: [2, .0045, 820], cypress: [1, .0042, 900], palm: [2, .0034, 850], shrub: [1, .02, 90], bush: [1, .02, 260], bloom: [1, .02, 170], litter: [1, 0, 60] };

const WIND = `
attribute vec4 wd;uniform float wind,gust;
vec3 sway(vec3 b,float ph){ // b: where the plant stands; gusts roll over the land from the sea
  float f=sin(dot(b.xz,vec2(.043,.027))-wind*.62)*.5+sin(dot(b.xz,vec2(-.021,.061))-wind*.41+1.7)*.5,s=(.32+.68*smoothstep(-.55,.8,f))*gust,q=dot(b.xz,vec2(.37,.73)),p=(wd.z+ph)*6.2832;
  vec3 o=vec3(.86,0.,-.5)*(wd.x*s*(1.+.45*sin(wind*1.55+q)));
  o+=vec3(sin(wind*1.9+p+q),.75*sin(wind*2.45+p*1.7),cos(wind*1.65+p*1.3))*wd.y*s;
  o+=vec3(sin(wind*7.3+position.y*9.+p),sin(wind*8.9+position.x*11.),sin(wind*6.7+position.z*9.))*wd.w*.021*s;return o;}
`, MOVE = `#include <begin_vertex>
#ifdef USE_INSTANCING
{mat3 im=mat3(instanceMatrix);vec3 b=instanceMatrix[3].xyz;transformed+=sway(b,fract(b.x*.13+b.z*.17))*im/dot(im[0],im[0]);}
#else
transformed+=sway(modelMatrix[3].xyz,0.);
#endif`;
// keeps leaves full when they shrink into the distance
const FULL = `#include <map_fragment>
{vec2 d=fwidth(vMapUv)*TS;diffuseColor.a*=1.+max(0.,log2(max(d.x,d.y)))*.32;}`;
export function plantMaterial(M, low, sheet, fade) {
  const map = sheet || leafSheet(low), m = new THREE.MeshLambertMaterial({ vertexColors: true, map, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: !low }), TS = map.image.width.toFixed(1);
  const hook = (s, f) => { s.uniforms.wind = M.wind; s.uniforms.gust = M.gust; s.vertexShader = WIND + s.vertexShader.replace('#include <begin_vertex>', MOVE); if (fade) { s.uniforms.eye = fade.eye; s.vertexShader = 'uniform vec3 eye;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed*=smoothstep(${fade.r.toFixed(1)},${(fade.r * .72).toFixed(1)},distance(instanceMatrix[3].xz,eye.xz));`); } if (f) f(s); };
  m.onBeforeCompile = s => hook(s, s => { s.vertexShader = 'varying float leafy;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nleafy=step(.001,wd.w);'); const RE = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', L = THREE.ShaderChunk.lights_lambert_pars_fragment; if (!L.includes(RE)) console.warn('leaf light');
    // light wraps round a crown and shines through the leaves when the sun stands behind them
    s.fragmentShader = `#define TS ${TS}\nvarying float leafy;\n` + s.fragmentShader.replace('#include <map_fragment>', FULL).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=mix(1.,faceDirection,leafy);').replace('#include <lights_lambert_pars_fragment>', L.replace(RE, `float dotNL = mix( saturate( dot( geometryNormal, directLight.direction ) ), saturate( ( dot( geometryNormal, directLight.direction ) + .28 ) / 1.28 ), leafy );
	reflectedLight.directDiffuse += leafy * directLight.color * material.diffuseColor * vec3( 1.12, 1.2, .5 ) * ( .08 + .34 * pow( saturate( - dot( geometryViewDir, directLight.direction ) ), 3. ) );`)); });
  m.customProgramCacheKey = () => 'plant' + low + !!fade; if (fade) return m; const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42, side: THREE.DoubleSide }); d.onBeforeCompile = s => hook(s); d.customProgramCacheKey = () => 'plantd'; return m;
}

// a tuft of grass, and leaf paint that lets it shrink away at the edge of the meadow
export function tuft() { const G = new Plant(5, .05), t = TILE.grass[0]; for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI + .3, sd = V(Math.cos(a), 0, -Math.sin(a)); G.card(V(sd.z * .1, 0, -sd.x * .1), V(sd.z * .16, 1, -sd.x * .16), sd, 1.05, .52, t, [.5, .5, .5], [1.15, 1.15, 1.1], () => V(0, 1, 0), 0, k / 3, 1.6); } return G.build(); }
export function fadeMaterial(M, low, r) { const eye = { value: V(0, 0, 0) }, m = plantMaterial(M, low, M.tree.map, { r, eye }); m.userData.eye = eye; return m; }

export class Flora {
  constructor(M, low) { this.M = M; this.low = low; this.L = {}; this.t = 0; this.at = V(1e9, 0, 0); this.R = rng(515); }
  add(t, x, y, z, s = 1, a = this.R() * TAU, tone) { const R = this.R, v = R.range(.86, 1.12); (this.L[t] ||= []).push([x, y, z, s, Math.sin(a) * s, Math.cos(a) * s, ...(tone || [v * R.range(.94, 1.06), v, v * R.range(.9, 1.04)]), s * R.range(.93, 1.08)]); }
  finish(scene) {
    this.S = []; for (const t in this.L) { const [nv, bend, far] = KIND[t], A = this.L[t]; for (let v = 0; v < nv; v++) { const P = A.filter((_, k) => k % nv === v), one = t === 'litter', grass = far < 300; if (!P.length) continue; const lods = one ? [0] : grass ? [0, 1] : [0, 1, 2], G = lods.map(l => { const g = new Plant(t.length * 97 + v * 31, bend); MAKE[t](g, l); const cap = l === 0 ? Math.min(P.length, one ? 90 : 420) : P.length, m = new THREE.InstancedMesh(g.build(), this.M.tree, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = !l && !one; m.receiveShadow = !l; m.customDepthMaterial = this.M.tree.userData.depth; m.count = 0; m.userData.refl = l === 0 && !one; m.name = t + l; scene.add(m); return m; }); this.S.push({ P, G, far, grass }); } } this.L = {};
  }
  update(dt, e) { // sorts every plant into its grade around the eye
    if ((this.t -= dt) > 0 && this.at.distanceToSquared(e) < 64) return; this.t = .35; this.at.copy(e); const lo = this.low, n0 = lo ? 26 : 58, n1 = lo ? 90 : 165, k = lo ? .62 : 1; for (const { P, G, far, grass } of this.S) { const a = grass ? Math.min(far * .3, n0) : n0, r = [a * a, G.length > 2 ? n1 * n1 : (far * k) ** 2, (far * k) ** 2], n = [0, 0, 0], A = G.map(m => m.instanceMatrix.array), C = G.map(m => m.instanceColor.array); for (const q of P) { const dx = q[0] - e.x, dz = q[2] - e.z, d = dx * dx + dz * dz; if (d > r[2]) continue; let l = d < r[0] ? 0 : d < r[1] ? 1 : 2; if (l >= G.length) continue; if (n[l] >= G[l].instanceMatrix.count) { if (l + 1 < G.length) l++; else continue; } const o = n[l]++ * 16, m = A[l]; m[o] = q[5]; m[o + 2] = -q[4]; m[o + 5] = q[9]; m[o + 8] = q[4]; m[o + 10] = q[5]; m[o + 12] = q[0]; m[o + 13] = q[1]; m[o + 14] = q[2]; m[o + 15] = 1; const c = o / 16 * 3; C[l][c] = q[6]; C[l][c + 1] = q[7]; C[l][c + 2] = q[8]; } G.forEach((m, l) => { m.count = n[l]; m.visible = n[l] > 0; for (const b of [m.instanceMatrix, m.instanceColor]) { b.clearUpdateRanges(); b.addUpdateRange(0, n[l] * b.itemSize); b.needsUpdate = true; } }); }
  }
}
export { MAKE, KIND, Plant };
