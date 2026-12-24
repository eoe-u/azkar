// Particles (smoke, dust, sparks, water, cash) and tyre marks.
import * as THREE from 'three';
import { rand, clamp } from './core.js';
const N = 420, SK = 700;
export class Fx {
  constructor(scene, tex) {
    this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N); this.d = Array.from({ length: N }, () => ({ l: 0 })); this.k = 0;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('rgba', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: tex }, h: { value: 800 } }, vertexShader: 'attribute vec4 rgba;attribute float size;varying vec4 c;uniform float h;void main(){c=rgba;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D m;varying vec4 c;void main(){float a=texture2D(m,gl_PointCoord).a;gl_FragColor=vec4(c.rgb,c.a*a);}' })); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    this.sp = new Float32Array(SK * 12); this.sk = 0; const q = this.sg = new THREE.BufferGeometry(), ix = []; q.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); for (let i = 0; i < SK; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); q.setIndex(ix); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#16130f', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; scene.add(m); this.night = 0;
  }
  emit(x, y, z, vx, vy, vz, size, life, r, g, b, a, grow = 1, grav = 0) { const d = this.d[this.k]; Object.assign(d, { x, y, z, vx, vy, vz, size, l: life, L: life, r, g, b, a, grow, grav }); this.k = (this.k + 1) % N; }
  smoke(x, y, z, k = .5, dark = 0) { const c = (dark ? .12 : .72) * (1 - this.night * .75); this.emit(x, y, z, rand(-.4, .4), rand(.4, 1.1), rand(-.4, .4), rand(.5, .8), rand(.8, 1.6), c, c, c, k, 2.6); }
  sparks(x, y, z, n) { while (n-- > 0) this.emit(x, y, z, rand(-4, 4), rand(1, 5), rand(-4, 4), rand(.05, .11), rand(.2, .5), 1, .75, .3, 1, 0, 12); }
  dust(x, y, z) { const c = 1 - this.night * .7; this.emit(x, y, z, rand(-.5, .5), rand(.2, .7), rand(-.5, .5), .4, .7, .75 * c, .64 * c, .48 * c, .28, 2.2); }
  water(x, y, z) { this.emit(x, y, z, rand(-.8, .8), rand(6, 8), rand(-.8, .8), .28, 1, .75, .88, .95, .5, 1, 10); }
  fire(x, y, z) { this.emit(x, y, z, rand(-.4, .4), rand(1.2, 2.4), rand(-.4, .4), rand(.6, 1), rand(.3, .6), 1.4, .55, .12, .7, .4); if (Math.random() < .4) this.smoke(x, y + .8, z, .6, 1); }
  boom(x, y, z) { for (let i = 0; i < 46; i++) this.emit(x, y + .6, z, rand(-7, 7), rand(1, 9), rand(-7, 7), rand(1, 2.4), rand(.35, .9), 1.5, rand(.4, .8), .15, .9, 1.4, 3); for (let i = 0; i < 24; i++) this.emit(x, y + 1, z, rand(-2.5, 2.5), rand(1, 4), rand(-2.5, 2.5), rand(1.4, 2.4), rand(1.6, 3), .08, .08, .08, .65, 2); this.sparks(x, y + 1, z, 30); }
  star(x, y, z) { for (let i = 0; i < 7; i++) this.emit(x, y, z, rand(-2.4, 2.4), rand(-1, 2.6), rand(-2.4, 2.4), .09, .28, 1, .95, .8, .95, 0, 4); }
  skid(o, x, y, z, nx, nz) { // o keeps the last edge for this wheel
    const a = [x - nx * .1, y + .02, z - nz * .1, x + nx * .1, y + .02, z + nz * .1]; if (o.a && o.f && Math.hypot(a[0] - o.a[0], a[2] - o.a[2]) < 1.6) { this.sp.set([...o.a, ...a], this.sk * 12); this.sk = (this.sk + 1) % SK; this.sg.attributes.position.needsUpdate = true; } o.a = a; o.f = true;
  }
  update(dt, H) {
    this.pts.material.uniforms.h.value = H; for (let i = 0; i < N; i++) { const d = this.d[i]; if (d.l <= 0) { this.s[i] = 0; continue; } d.l -= dt; const u = clamp(d.l / d.L, 0, 1); d.vy -= d.grav * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < .05) { d.y = .05; d.vy *= -.35; } this.p[i * 3] = d.x; this.p[i * 3 + 1] = d.y; this.p[i * 3 + 2] = d.z; this.s[i] = d.size * (1 + (1 - u) * d.grow); this.c[i * 4] = d.r; this.c[i * 4 + 1] = d.g; this.c[i * 4 + 2] = d.b; this.c[i * 4 + 3] = d.a * Math.min(1, u * 1.6); }
    for (const k of ['position', 'rgba', 'size']) this.g.attributes[k].needsUpdate = true;
  }
}
