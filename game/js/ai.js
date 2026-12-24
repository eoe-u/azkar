// Everyone who is not you: drivers, pedestrians and the police.
import * as THREE from 'three';
import { Human } from './human.js';
import { crowd, person } from './people.js';
import { Vehicle, TYPES } from './vehicle.js';
import { DIRS, LANE, nodeX, nodeZ, blockX, blockZ, okNode, P, NX, NZ, district } from './city.js';
import { clamp, damp, dampAngle, wrap, hyp, rand, pick, smooth } from './core.js';

const LINES = {
  hi: ['مرحبا! Nice day for a walk.', 'أهلاً. You look like that guy from the videos.', 'The shawarma at Clock Square? Life changing.', 'Traffic is slow. Everything is slow. I like it.', 'They say the lighthouse keeper never sleeps.', 'يا هلا! Samir at the garage asks no questions.', 'If the patrol is on you, get off the main road.', 'I lost my car keys. And my car. Same day.', 'The moon is bigger here. Everyone says so.', 'Selling anything? No? Then we can be friends.'],
  hit: ['Hey! What was that for?', 'يا أخي! Are you serious?', 'Not the face!', 'Somebody call the patrol!'], flee: ['Run!', 'يا ساتر!', 'He is crazy!', 'Help! Patrol!'], jack: ['My car! حرامي!', 'I still owe payments on that!', 'Take the car, not the snacks!'], cop: ['Stop right there!', 'قف مكانك!', 'On the ground, now!', 'Bay Patrol! Do not move!'], near: ['Watch the road!', 'Slow down!', 'انتبه!']
};
export const say = k => pick(LINES[k]);

// ---------- drivers
const right = d => [-DIRS[d][1], DIRS[d][0]];
export class Driver {
  constructor(v, i, j, d, mode = 'cruise') { this.v = v; v.ai = this; this.i = i; this.j = j; this.d = d; this.pts = []; this.mode = mode; this.cruise = rand(9, 13) * (v.T.box ? .8 : 1); this.stuck = 0; this.rev = 0; this.wait = 0; this.honk = rand(2, 8); this.side = Math.random() < .5 ? -1 : 1; this.lane(d, i, j); }
  // lane points from node (i,j) heading d up to the next node
  lane(d, i, j) { const [dx, dz] = DIRS[d], [rx, rz] = right(d), X = nodeX(i), Z = nodeZ(j), ni = i + dx, nj = j + dz; for (const t of [13, 24, 37, 50]) this.pts.push({ x: X + dx * t + rx * LANE, z: Z + dz * t + rz * LANE }); const s = P - 14.5 - this.v.T.L / 2; this.pts.push({ x: X + dx * s + rx * LANE, z: Z + dz * s + rz * LANE, stop: [ni, nj, d % 2] }); this.i = ni; this.j = nj; this.d = d; }
  turn() {
    const { i, j, d } = this, opts = []; for (const k of [0, 1, 3]) { const e = (d + k) % 4; if (okNode(i + DIRS[e][0], j + DIRS[e][1])) opts.push(e); } let e; const W = this.v.world;
    if (this.mode === 'chase') { const t = W.police.last, q = o => Math.abs(nodeX(i + DIRS[o][0]) - t.x) + Math.abs(nodeZ(j + DIRS[o][1]) - t.z); if (okNode(i - DIRS[d][0], j - DIRS[d][1])) opts.push((d + 2) % 4); e = opts.sort((a, b) => q(a) - q(b))[0]; } else e = opts.includes(d) && Math.random() < .55 ? d : pick(opts);
    const [dx, dz] = DIRS[d], [rx, rz] = right(d), [ex, ez] = DIRS[e], [qx, qz] = right(e), X = nodeX(i), Z = nodeZ(j), A = [X - dx * 11 + rx * LANE, Z - dz * 11 + rz * LANE], C = [X + ex * 11 + qx * LANE, Z + ez * 11 + qz * LANE], B = e === d ? [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2] : [X + rx * LANE + qx * LANE, Z + rz * LANE + qz * LANE];
    if (e === (d + 2) % 4) this.pts.push({ x: X, z: Z, slow: 6 }); else for (let k = 1; k <= 5; k++) { const t = k / 5, u = 1 - t; this.pts.push({ x: u * u * A[0] + 2 * u * t * B[0] + t * t * C[0], z: u * u * A[1] + 2 * u * t * B[1] + t * t * C[1], slow: e === d ? 0 : 6.2 }); } this.lane(e, i, j);
  }
  update(dt) {
    const v = this.v, W = v.world, C = v.ctrl, sp = v.speed, s = Math.sin(v.yaw), c = Math.cos(v.yaw); if (v.health <= 0) { C.gas = 0; C.brake = 1; return; }
    if (this.route) { if (this.pts.length < 3 && this.route.length) this.pts.push(this.route.shift()); if (!this.pts.length) { C.gas = 0; C.brake = 1; this.done = true; return; } } else while (this.pts.length < 9) this.turn();
    while (this.pts.length > 1) { const p = this.pts[0], dx = p.x - v.x, dz = p.z - v.z, d = hyp(dx, dz); if (d < (p.stop ? 1.8 : 3) || (dx * s + dz * c < 0 && d < 16)) { this.pts.shift(); if (p.cb) p.cb(); } else break; }
    let max = this.mode === 'cruise' ? (this.panic > 0 ? 20 : this.cruise) : this.mode === 'race' ? 27 : 28 + W.police.level * 2.5, tx, tz; this.panic = Math.max(0, (this.panic || 0) - dt); const wild = this.mode !== 'cruise' || this.panic > 0; const look = 4.5 + sp * .42; let acc = 0, px = v.x, pz = v.z; for (let k = 0; k < this.pts.length; k++) { const p = this.pts[k], l = hyp(p.x - px, p.z - pz); if (acc + l >= look || k === this.pts.length - 1) { const t = clamp((look - acc) / l, 0, 1); tx ??= px + (p.x - px) * t; tz ??= pz + (p.z - pz) * t; } acc += l; if (p.slow && acc < 60) max = Math.min(max, Math.sqrt((p.slow * (wild ? 1.7 : 1)) ** 2 + 2 * (wild ? 9 : 4.5) * Math.max(0, acc - 2))); if (p.stop && !wild) { const st = W.city.signal(...p.stop); if (st === 2 || (st === 1 && acc > 9)) max = Math.min(max, Math.sqrt(2 * 5 * Math.max(0, acc - .8))); } px = p.x; pz = p.z; if (acc > 60) break; }
    if (this.dodge > 0) this.dodge -= dt; const pl = W.player; let direct = false; if (this.mode === 'chase') { const dx = pl.x - v.x, dz = pl.z - v.z, d = hyp(dx, dz); if (d < 75 && W.police.seen > 0 && W.city.clear(v.x, v.z, pl.x, pl.z)) { direct = true; const t = clamp(d / 30, 0, .9), pv = pl.car ? pl.car : { vx: pl.vx, vz: pl.vz }; tx = pl.x + pv.vx * t; tz = pl.z + pv.vz * t; if (!pl.car) max = Math.min(max, d < 11 ? 0 : 5 + d * .45); else if (pl.car.speed < 3 && d < 9) max = 0; this.pts.length = Math.min(this.pts.length, 9); this.off = true; } else if (this.off) { this.off = false; this.rejoin(); } }
    // look ahead for traffic and people
    let near = 1e9, nv = null; const gap = 5 + sp * (wild ? .5 : 1.25), chk = (x, z, r, o) => { const dx = x - v.x, dz = z - v.z, f = dx * s + dz * c, l = -dx * c + dz * s; if (f > 0 && f < gap + r + v.T.L / 2 && Math.abs(l) < v.r + r * .85 + .25) { const g = f - v.T.L / 2 - r; if (g < near) { near = g; nv = { l, o }; } } };
    for (const o of W.vehicles) if (o !== v && Math.abs(o.x - v.x) < 30 && Math.abs(o.z - v.z) < 30) { if (direct && o === pl.car) continue; const dy = Math.abs(Math.cos(o.yaw - v.yaw)); chk(o.x, o.z, dy > .7 ? o.T.L / 2 : o.r + .6, o); } if (!wild) { if (!pl.car) chk(pl.x, pl.z, .5, pl); for (const o of W.peds.list) if (Math.abs(o.x - v.x) < 20 && Math.abs(o.z - v.z) < 20 && o.state !== 'ko') chk(o.x, o.z, .4, o); }
    if (near < 1e8) { if (wild) { const sd = nv.l > 0 ? -1 : 1, a = this.dodge > 0 ? 7 : clamp(1 - near / gap, 0, 1) * 4.5; tx += -c * sd * a; tz += s * sd * a; max = Math.min(max, 9 + near * .8); } else if (this.wait < 9) max = Math.min(max, Math.sqrt(2 * 6 * Math.max(0, near - 1.4))); if (sp < 1 && !wild) { this.wait += dt; if ((this.honk -= dt) < 0) { this.honk = rand(4, 11); W.audio.horn(v, .4); if (nv.o === pl) W.hud.speech(v, say('near')); } } } else this.wait = Math.max(0, this.wait - dt * 2);
    const diff = wrap(Math.atan2(tx - v.x, tz - v.z) - v.yaw); if (wild && Math.abs(diff) > .5) max = Math.min(max, 13);
    if (this.rev > 0) { this.rev -= dt; C.gas = 0; C.brake = 1; C.steer = clamp(diff * 2, -1, 1); C.hand = 0; return; } C.steer = clamp(-diff * 2.6, -1, 1); const e = max - v.vf; C.gas = e > .3 ? clamp(e * .35, .18, 1) * (wild ? 1 : .62) : 0; C.brake = e < -1 && v.vf > .3 ? clamp(-e * .22, .1, 1) : 0; C.hand = max < .3 && sp < 1 ? 1 : 0;
    if (max > 2 && sp < .7) { this.stuck += dt; if (this.stuck > (wild ? 1.1 : 3)) { this.stuck = 0; this.rev = wild ? 1.3 : 1.4; this.dodge = 3.5; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
  }
  rejoin() { const v = this.v, W = v.world; const t = W.police.last; let i = clamp(Math.round(v.x / P + 4), 0, NX - 1), j = clamp(Math.round(v.z / P + 3), 0, NZ - 1); this.pts = [{ x: nodeX(i), z: nodeZ(j), slow: 9 }]; let best = 1e9, b = 0; for (let d = 0; d < 4; d++) { const a = i + DIRS[d][0], e = j + DIRS[d][1]; if (!okNode(a, e)) continue; const q = Math.abs(nodeX(a) - t.x) + Math.abs(nodeZ(e) - t.z); if (q < best) { best = q; b = d; } } this.lane(b, i, j); }
}

export class Traffic {
  constructor(W, max) { this.W = W; this.max = max; this.t = 0; this.parked = W.city.park.map(p => ({ ...p, v: null, gone: 0 })); }
  type(d) { const r = Math.random(); if (d === 'harbor') return r < .3 ? 'truck' : r < .6 ? 'pickup' : r < .85 ? 'sedan' : 'bike'; if (d === 'down') return r < .22 ? 'sport' : r < .42 ? 'taxi' : r < .72 ? 'sedan' : r < .92 ? 'suv' : 'bike'; if (d === 'villas') return r < .2 ? 'sport' : r < .52 ? 'suv' : r < .85 ? 'sedan' : 'bike'; return r < .4 ? 'sedan' : r < .54 ? 'taxi' : r < .66 ? 'pickup' : r < .78 ? 'suv' : r < .9 ? 'bike' : r < .96 ? 'truck' : 'sport'; }
  free(x, z, r) { return this.W.vehicles.every(v => hyp(v.x - x, v.z - z) > r); }
  spawn(near, far, type, mode) {
    const W = this.W, p = W.player; for (let k = 0; k < 24; k++) { const i = Math.floor(rand(0, NX)), j = Math.floor(rand(0, NZ)), d = Math.floor(rand(0, 4)), ni = i + DIRS[d][0], nj = j + DIRS[d][1]; if (!okNode(ni, nj)) continue; const t = rand(16, 48), [rx, rz] = right(d), x = nodeX(i) + DIRS[d][0] * t + rx * LANE, z = nodeZ(j) + DIRS[d][1] * t + rz * LANE, D = hyp(x - p.x, z - p.z); if (D < near || D > far || !this.free(x, z, 12)) continue; if (D < 100 && W.inView(x, z) && W.city.clear(W.camera.position.x, W.camera.position.z, x, z)) continue;
      const v = new Vehicle(W, type || (Math.random() < .05 ? 'police' : this.type(district(clamp(i, 0, 7), clamp(j, 0, 5)))), x, z, Math.atan2(DIRS[d][0], DIRS[d][1])); const a = new Driver(v, i, j, d, mode); a.pts = a.pts.filter(q => (q.x - x) * DIRS[d][0] + (q.z - z) * DIRS[d][1] > 2); v.engine = true; const sp = a.cruise * .8; v.vx = DIRS[d][0] * sp; v.vz = DIRS[d][1] * sp; this.crew(v, v.T.police); W.vehicles.push(v); return v; } return null;
  }
  crew(v, cop) { const h = new Human(cop ? person('cop') : pick(crowd()).geo); h.setMode('sit'); h.blend = 0; v.b.add(h.root); h.root.position.set(v.T.seat[0], v.T.seat[1] - .93, v.T.seat[2]); h.mesh.castShadow = !!v.T.bike; v.driver = { h, npc: true, cop }; h.update(.02, { bike: v.T.bike }); }
  remove(v) { const L = this.W.vehicles, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); if (v.driver?.npc) v.driver.h.dispose(); v.dead = true; v.dispose(); }
  update(dt) {
    const W = this.W, p = W.player; for (const v of W.vehicles) { if (v.ai) v.ai.update(dt); if (v.driver?.npc) { const d = hyp(v.x - p.x, v.z - p.z); if (d < 45) v.driver.h.update(dt, { bike: v.T.bike, steer: -v.steer / v.T.steer, ax: v.af, ay: v.lat }); } }
    if ((this.t -= dt) > 0) return; this.t = .35; let n = 0; for (const v of [...W.vehicles]) { const d = hyp(v.x - p.x, v.z - p.z); if (v.ai && v.ai.mode === 'cruise') { n++; if (d > 230 || (d > 50 && v.ai.wait > 14 && !W.inView(v.x, v.z))) this.remove(v); } else if (!v.ai && v !== p.car && !v.keep && d > (v.slot ? 190 : 150) && !W.inView(v.x, v.z)) { if (v.slot) v.slot.v = null; this.remove(v); } } if (n < this.max && W.vehicles.length < this.max + 34) this.spawn(70, 190);
    for (const s of this.parked) if (!s.v && !s.gone) { const d = hyp(s.x - p.x, s.z - p.z); if (d < 150 && (d > 75 || !W.inView(s.x, s.z) || W.time < 1) && this.free(s.x, s.z, 5.5)) { let t = this.type(s.d); if (t === 'police') t = 'sedan'; const v = new Vehicle(W, t, s.x, s.z, s.yaw + rand(-.03, .03)); v.slot = s; s.v = v; W.vehicles.push(v); if (W.vehicles.length > this.max + 34) break; } }
  }
  // throw the driver out of a car the player is stealing
  eject(v) { const d = v.driver; if (!d) return null; v.driver = null; v.ai = null; v.engine = true; const a = v.at([v.M.out[0] + .9, 0, v.M.out[2] - .5]), ped = this.W.peds.add(a.x, a.z, { human: d.h, cop: d.cop }); d.h.root.removeFromParent(); this.W.scene.add(d.h.root); d.h.mesh.castShadow = true; d.h.root.position.set(a.x, this.W.city.groundAt(a.x, a.z), a.z); d.h.root.rotation.y = v.yaw + 1.57; ped.yaw = v.yaw + 1.57; ped.knock(Math.cos(v.yaw) * 2.4, -Math.sin(v.yaw) * 2.4, 1.2, 3, 4); ped.after = d.cop ? 'cop' : Math.random() < .3 ? 'fight' : 'flee'; return ped; }
}

// ---------- pedestrians
export class Ped {
  constructor(W, x, z, o = {}) {
    this.W = W; this.x = x; this.z = z; this.vx = this.vz = 0; this.y = W.city.groundAt(x, z); this.yaw = rand(-3, 3); const g = o.cop || o.thug ? null : pick(crowd()); this.fem = g ? g.fem : false; this.h = o.human || new Human(o.cop ? person('cop') : o.thug ? person('thug') : g.geo, { scale: g ? g.h : 1.03 }); this.h.setMode('move'); W.scene.add(this.h.root); this.cop = o.cop; this.thug = o.thug; this.hp = o.cop ? 70 : o.thug ? 75 : 45; this.state = o.cop ? 'cop' : o.thug ? 'fight' : 'walk'; this.spd = rand(1.15, 1.75); this.cd = rand(.4, 1); this.t = 0; this.lat = rand(-.55, .5); this.tick = Math.random(); this.brave = Math.random() < .22; this.pitchV = this.fem ? rand(190, 250) : rand(95, 150); this.home(); W.scene.add(this.h.root);
  }
  home() { const i = clamp(Math.floor(this.x / P + 4), 0, 7), j = clamp(Math.floor(this.z / P + 3), 0, 5); this.bi = i; this.bj = j; this.dir = Math.random() < .5 ? 1 : -1; let b = 1e9; for (let k = 0; k < 4; k++) { const c = this.corner(k), d = hyp(c[0] - this.x, c[1] - this.z); if (d < b) { b = d; this.c = k; } } this.c = (this.c + (this.dir > 0 ? 1 : 0)) & 3; this.goal = this.corner(this.c); }
  corner(k, i = this.bi, j = this.bj) { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k & 3], r = 27.4 + (this.lat || 0); return [blockX(i) + s[0] * r, blockZ(j) + s[1] * r]; }
  next() { // at a corner: carry on round the block, or cross with the signal
    if (Math.random() < .5) { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][this.c], ax = Math.random() < .5, ni = this.bi + (ax ? s[0] : 0), nj = this.bj + (ax ? 0 : s[1]); if (ni >= 0 && ni < 8 && nj >= 0 && nj < 6) { const node = [Math.round((blockX(this.bi) + s[0] * P / 2) / P + 4), Math.round((blockZ(this.bj) + s[1] * P / 2) / P + 3)]; this.cross = { node, axis: ax ? 0 : 1 }; this.bi = ni; this.bj = nj; this.c = ax ? [1, 0, 3, 2][this.c] : [3, 2, 1, 0][this.c]; this.goal = this.corner(this.c); this.state = 'wait'; return; } }
    this.c = (this.c + this.dir + 4) & 3; this.goal = this.corner(this.c); if (Math.random() < .16) { this.state = 'idle'; this.t = rand(3, 9); }
  }
  say(k) { if (this.state === 'ko') return; this.W.audio.voice(this, k === 'flee' || k === 'hit' ? 1 : 0); this.W.hud.speech(this, say(k)); }
  knock(vx, vz, vy, power, lie = 2.2) { this.h.knock(vx, vz, vy, power); this.vy = vy; this.vx = vx; this.vz = vz; this.state = 'down'; this.t = lie; }
  damage(n, from, kx, kz, heavy) {
    if (this.state === 'ko') return; this.hp -= n; const W = this.W; W.audio.hit(this, heavy ? 1 : .6); W.fx.star(this.x, this.y + 1.45, this.z); if (this.hp <= 0) { this.knock(kx * 3.4, kz * 3.4, 2.2, 4, 1e9); this.state = 'ko'; this.t = 0; if (from === W.player) { W.onKO(this); if (!this.cop) W.dropCash(this.x, this.z, this.thug ? 60 : Math.floor(rand(8, 45))); } W.audio.voice(this, 2); return; }
    if (heavy) this.knock(kx * 3, kz * 3, 1.8, 3); else { this.h.play('hit', .5); this.h.act.s = Math.random() < .5 ? 1 : -1; this.vx = kx * 1.6; this.vz = kz * 1.6; this.stun = .42; } if (this.cop) this.after = 'cop'; else if (this.thug || this.brave) this.after = 'fight'; else this.after = 'flee'; if (this.state !== 'down') this.state = this.after; this.t = Math.max(this.t, 9); if (Math.random() < .6) this.say('hit');
  }
  scare(x, z, t = 7) { if (this.cop || this.thug || ['ko', 'down', 'fight', 'flee'].includes(this.state) || this.script) return; this.state = 'flee'; this.t = t + rand(0, 4); if (Math.random() < .3) this.say('flee'); void x; void z; }
  update(dt) {
    const W = this.W, p = W.player, dx = p.x - this.x, dz = p.z - this.z, D = hyp(dx, dz); let want = 0, dir = this.yaw, face = null, turnK = 7; this.stun = Math.max(0, (this.stun || 0) - dt); this.cd -= dt; this.t -= dt; const st = this.state;
    if (st === 'walk' || st === 'wait') { const gx = this.goal[0] - this.x, gz = this.goal[1] - this.z, d = hyp(gx, gz); dir = Math.atan2(gx, gz); if (st === 'wait' && this.cross) { if (W.city.signal(...this.cross.node, this.cross.axis) === 2) { this.state = 'walk'; this.cross = null; } } else { want = this.spd * (W.sky.wet > .5 ? 1.5 : 1); if (d < 1) { if (this.end) { this.end(); this.end = null; } else this.next(); } } if (this.still > 2.2) { this.still = 0; this.dir *= -1; this.next(); } }
    else if (st === 'idle') { if (this.t < 0) this.state = 'walk'; if (D < 4 && !p.car) face = Math.atan2(dx, dz); }
    else if (st === 'talk') { face = Math.atan2(dx, dz); if (this.t < 0) this.state = 'walk'; }
    else if (st === 'flee') { dir = Math.atan2(-dx, -dz) + Math.sin(W.time * .8 + this.lat * 9) * .5; want = this.stun ? 0 : 5.4; if (this.still > .4) dir += 1.4 * this.dir; if (this.t < 0 && D > 18) { this.state = 'walk'; this.home(); } }
    else if (st === 'dodge') { dir = this.dyaw; want = 4.6; if (this.t < 0) { this.state = 'walk'; } }
    else if (st === 'fight' || st === 'cop') {
      face = Math.atan2(dx, dz); const calm = st === 'cop' && W.police.level === 0; if (calm) { this.state = 'walk'; this.home(); } else if (st === 'fight' && !this.thug && (this.t < -6 || D > 26)) { this.state = 'walk'; this.home(); }
      const car = p.car, reach = car ? car.r + 1 : 1.25; if (D > reach) { const run = st === 'cop' ? 5.7 : 4.8; want = this.stun ? 0 : D > 3 ? run : 2.4; dir = this.steer(dx, dz); if (D > 2) face = null; } else if (!car && this.cd < 0 && !this.stun && !p.dead && p.state !== 'enter') { this.cd = this.cop ? rand(1, 1.6) : rand(.8, 1.5); this.h.play(this.cop ? 'baton' : pick(['jab', 'cross']), .55); this.strike = .2; }
      if (this.strike > 0 && (this.strike -= dt) <= 0) { if (D < 1.75 && !p.car) p.damage(this.cop ? 7 : 6, dx / D, dz / D, this.cop && Math.random() < .12); else W.audio.whoosh(this); } if (this.cop && Math.random() < dt * .14 && D < 25) this.say('cop');
      if (this.cop && this.unit) { const u = this.unit; if (u.dead) this.unit = null; else if (p.car && D > 22 && !u.driver && u.health > 0) { const ux = u.x - this.x, uz = u.z - this.z, ud = hyp(ux, uz); dir = Math.atan2(ux, uz); face = null; want = 5.8; if (ud < 3) { W.police.board(this, u); return; } } }
    } else if (st === 'down' || st === 'ko') {
      const f = this.h.fall, g = W.city.groundAt(this.x, this.z); this.vy = (this.vy || 0) - 13 * dt; this.y += this.vy * dt; if (this.y <= g) { if (f.air && this.vy < -2.5) { W.audio.thud(this, .4); } this.y = g; this.vy = this.vy < -4 ? -this.vy * .25 : 0; f.air = this.vy > 0; const k = Math.exp(-5 * dt); this.vx *= k; this.vz *= k; } if (!f.air) f.ground += dt; const q = { x: this.x + this.vx * dt, z: this.z + this.vz * dt }; W.city.collide(q, .35, this.y); this.x = q.x; this.z = q.z;
      if (st === 'down' && this.t < 0 && !f.air) { this.h.setMode('getup'); this.state = 'getup'; this.t = 1.05; this.vx = this.vz = 0; }
    } else if (st === 'getup' && this.t < 0) { this.h.setMode('move'); this.state = this.after || 'flee'; this.t = 8; }
    if (st !== 'down' && st !== 'ko') {
      // step out of the way of fast cars
      if (st === 'walk' || st === 'idle' || st === 'talk') for (const v of W.vehicles) { if (v.speed < 5) continue; const ex = this.x - v.x, ez = this.z - v.z, d = hyp(ex, ez); if (d > 14) continue; const u = v.speed, f = (ex * v.vx + ez * v.vz) / u, l = (ex * v.vz - ez * v.vx) / u; if (f > 0 && Math.abs(l) < 1.9 && f < u * .9) { const sd = l > 0 ? 1 : -1; this.dyaw = Math.atan2(v.vz / u * sd, -v.vx / u * sd); if (v.vz * sd / u * ex - v.vx * sd / u * ez < 0) this.dyaw += Math.PI; this.state = 'dodge'; this.t = .75; if (Math.random() < .4) this.say('near'); break; } }
      if (this.stun > 0) want = 0; const vt = [Math.sin(dir) * want, Math.cos(dir) * want], k = this.stun ? 5 : 8; this.vx = damp(this.vx, vt[0], k, dt); this.vz = damp(this.vz, vt[1], k, dt); const ox = this.x, oz = this.z, q = { x: this.x + this.vx * dt, z: this.z + this.vz * dt }; W.city.collide(q, .28, this.y); for (const v of W.vehicles) if (Math.abs(v.x - q.x) < 5 && Math.abs(v.z - q.z) < 5) pushOut(v, q, .3); this.x = q.x; this.z = q.z; if (this.z > 281) this.z = 281; const moved = hyp(this.x - ox, this.z - oz) / dt; this.still = want > .5 && moved < want * .3 ? (this.still || 0) + dt : 0; const g = W.city.stand(this.x, this.z, this.y + .2); this.y = damp(this.y, g, 14, dt); const oy = this.yaw; if (face !== null) this.yaw = dampAngle(this.yaw, face, 9, dt); else if (moved > .25) this.yaw = dampAngle(this.yaw, Math.atan2(this.vx, this.vz), turnK, dt); this.turn = wrap(this.yaw - oy) / dt; this.sp = moved;
      if (!p.car && !p.dead && D < .62 && p.state === 'foot' && Math.abs(p.y - this.y) < 1) { const n = (.62 - D) / (D || 1); this.x -= dx * n; this.z -= dz * n; }
    }
    // run over
    for (const v of W.vehicles) { const sp = v.speed; if (sp < 2.6 || (st === 'down' && this.h.fall.t < .5) || st === 'ko' && sp < 6) continue; const ex = this.x - v.x, ez = this.z - v.z; if (Math.abs(ex) > 5 || Math.abs(ez) > 5) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), f = ex * s + ez * c, l = ex * c - ez * s; if (Math.abs(f) < v.T.L / 2 + .3 && Math.abs(l) < v.r + .22 && this.y < v.y + 1.2 && !(st === 'ko')) { W.audio.hit(v, 1); v.vx *= .93; v.vz *= .93; const a = sp * .72; this.hp -= sp * 3.4; const ko = this.hp <= 0; this.knock(v.vx * .75 + c * l * .8, v.vz * .75 - s * l * .8, Math.min(7, 1.5 + a * .32), a, ko ? 1e9 : 2.6); if (ko) { this.state = 'ko'; W.audio.voice(this, 2); } else { this.after = this.cop ? 'cop' : 'flee'; } if (v === p.car) W.onRunOver(this, ko); break; } }
    const far = D > 55; this.h.ik = D < 22; this.tick += dt; if (!far || this.tick > .066) { const e = far ? this.tick : dt; this.tick = 0; this.h.update(e, { speed: this.sp || 0, turn: this.turn || 0 }); } const r = this.h.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.yaw;
  }
  steer(dx, dz) { const a = Math.atan2(dx, dz); if (this.still > .25) { this.bias = (this.bias || (Math.random() < .5 ? 1 : -1)); this.bt = .9; } this.bt = Math.max(0, (this.bt || 0) - .016); if (!this.bt) this.bias = 0; return a + (this.bias || 0) * 1.35; }
}
export function pushOut(v, q, r) { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), ex = q.x - v.x, ez = q.z - v.z, f = ex * s + ez * c, l = ex * c - ez * s, hl = v.T.L / 2 + r, hw = v.r + r; if (Math.abs(f) >= hl || Math.abs(l) >= hw) return false; const a = hl - Math.abs(f), b = hw - Math.abs(l); if (a < b) { const k = Math.sign(f) * a; q.x += s * k; q.z += c * k; } else { const k = Math.sign(l) * b; q.x += c * k; q.z -= s * k; } return true; }

export class Peds {
  constructor(W, max) { this.W = W; this.max = max; this.list = []; this.t = 0; }
  add(x, z, o) { const p = new Ped(this.W, x, z, o); this.list.push(p); return p; }
  remove(p) { const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); p.h.root.removeFromParent(); p.h.dispose(); p.gone = true; }
  scare(x, z, r, t) { for (const p of this.list) if (hyp(p.x - x, p.z - z) < r) p.scare(x, z, t); }
  update(dt) {
    for (const p of [...this.list]) if (!p.gone) p.update(dt); const W = this.W, q = W.player; if ((this.t -= dt) > 0) return; this.t = .25; let n = 0; for (const p of [...this.list]) { const d = hyp(p.x - q.x, p.z - q.z), vis = W.inView(p.x, p.z); if (!p.keep && !p.cop) n++; if (!p.keep && (d > 95 || (d > 60 && !vis) || (p.state === 'ko' && p.t < -14 && (!vis || d > 25)))) this.remove(p); } const busy = this.max * (W.sky.night > .6 ? .6 : 1) * (W.sky.wet > .5 ? .6 : 1);
    for (let k = 0; k < 6 && n < busy; k++) { const a = rand(0, 6.283), r = rand(W.time < 2 ? 8 : 32, 80), x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; const prom = z > 236 && z < 250 && Math.abs(x) < 290; let i = clamp(Math.floor(x / P + 4), 0, 7), j = clamp(Math.floor(z / P + 3), 0, 5), px, pz; if (prom) { px = x; pz = rand(239, 245); } else { const s = Math.floor(rand(0, 4)), o = rand(-26, 26), D = DIRS[s]; px = blockX(i) + D[0] * 27.4 - D[1] * o; pz = blockZ(j) + D[1] * 27.4 + D[0] * o; } const d = hyp(px - q.x, pz - q.z); if (d > 88 || d < 8 || (W.time > 2 && d < 60 && W.inView(px, pz) && W.city.clear(W.camera.position.x, W.camera.position.z, px, pz))) continue; const p = this.add(px, pz); n++; if (prom) { const go = () => { p.goal = [clamp(p.x + rand(-60, 60), -290, 290), rand(239, 245)]; p.end = go; if (Math.random() < .25) { p.state = 'idle'; p.t = rand(3, 10); } }; p.home = go; go(); } else if (Math.random() < .2) { p.state = 'idle'; p.t = rand(4, 14); if (Math.random() < .6) p.h.play('talk', rand(4, 9)); } }
  }
}

// ---------- police
const LV = [0, 8, 22, 45, 80, 130];
export class Police {
  constructor(W) { this.W = W; this.pts = 0; this.level = 0; this.seen = 0; this.lost = 0; this.last = { x: 0, z: 0 }; this.units = []; this.t = 0; this.arrest = 0; }
  crime(n, x, z, sure) { const W = this.W; if (W.player.dead) return; const w = sure || this.level > 0 || W.peds.list.some(p => p.state !== 'ko' && hyp(p.x - x, p.z - z) < (p.cop ? 45 : 24)) || W.vehicles.some(v => v.driver?.npc && hyp(v.x - x, v.z - z) < (v.T.police ? 50 : 18)); if (!w) return; this.pts += n; this.raise(); }
  raise() { let l = 0; while (l < 5 && this.pts >= LV[l + 1]) l++; if (l > this.level) { this.level = l; this.seen = 5; this.lost = 0; this.last = { x: this.W.player.x, z: this.W.player.z }; this.W.audio.heat(l); this.W.hud.heat(l, true); for (const v of this.W.vehicles) if (v.T.police && v.ai && v.ai.mode === 'cruise') this.enlist(v); } }
  set(l) { this.pts = Math.max(this.pts, LV[l]); this.raise(); }
  clear() { this.pts = 0; this.level = 0; this.lost = 0; this.arrest = 0; this.W.hud.heat(0); for (const v of this.units) { v.siren = false; if (v.ai) { v.ai.mode = 'cruise'; v.ai.rejoin(); } } this.units = []; for (const p of this.W.peds.list) if (p.cop && p.state === 'cop') { p.state = 'walk'; p.home(); } }
  enlist(v) { v.siren = true; v.ai.mode = 'chase'; v.ai.rejoin(); this.units.push(v); }
  board(p, u) { this.W.traffic.crew(u, true); u.engine = true; const i = clamp(Math.round(u.x / P + 4), 0, 8), j = clamp(Math.round(u.z / P + 3), 0, 6); let d = 0; while (!okNode(i + DIRS[d][0], j + DIRS[d][1])) d++; new Driver(u, i, j, d, 'chase'); u.ai.rejoin(); if (!this.units.includes(u)) this.units.push(u); u.siren = true; this.W.peds.remove(p); }
  update(dt) {
    const W = this.W, p = W.player; this.units = this.units.filter(v => !v.dead && v.T.police && v !== p.car); if (!this.level) { this.pts = Math.max(0, this.pts - dt * .5); return; }
    let see = false, close = false; const chk = (x, z, r) => { const d = hyp(x - p.x, z - p.z); if (d < r && (d < 12 || W.city.clear(x, z, p.x, p.z))) see = true; return d; }; for (const v of this.units) if (v.driver && v.health > 0) chk(v.x, v.z, 72); for (const c of W.peds.list) if (c.cop && c.state === 'cop') { const d = chk(c.x, c.z, 45); if (d < (p.car ? 2.6 : 1.9)) close = true; }
    if (see) { this.seen = 1.5; this.lost = 0; this.last.x = p.x; this.last.z = p.z; } else { this.seen = Math.max(0, this.seen - dt); if (!this.seen) this.lost += dt * (hyp(p.x - this.last.x, p.z - this.last.z) > 50 ? 1.5 : 1); } this.need = 9 + this.level * 4; if (this.lost > this.need) { this.clear(); W.audio.clearHeat(); W.hud.toast('You lost them.'); W.missions.event('escaped'); return; }
    // arrest
    if (close && !p.dead && (p.car ? p.car.speed < 1.5 : hyp(p.vx, p.vz) < 1.2 || p.state === 'fall')) { this.arrest += dt; if (this.arrest > 2.6) { p.busted(); this.arrest = 0; } } else this.arrest = Math.max(0, this.arrest - dt * 1.5);
    // officers leave the car when you are on foot or stopped
    for (const v of this.units) { if (!v.driver?.npc || v.health <= 0) continue; const d = hyp(v.x - p.x, v.z - p.z); if (d < 15 && v.speed < 3 && (!p.car || p.car.speed < 2)) { const h = v.driver.h; h.root.removeFromParent(); h.dispose(); v.driver = null; v.ai = null; v.ctrl = { gas: 0, brake: 1, steer: 0, hand: 1 }; v.doorT = 0; for (const s of [1, -1]) { if (s < 0 && this.level < 2) break; const q = v.at([s * v.M.out[0], 0, v.M.out[2]]), c = W.peds.add(q.x, q.z, { cop: true }); c.unit = v; c.yaw = v.yaw; if (s > 0) c.say('cop'); } W.audio.door(v, 0); } }
    if ((this.t -= dt) < 0) { this.t = 1.6; const act = this.units.filter(v => v.health > 0 && hyp(v.x - p.x, v.z - p.z) < 170).length; for (const v of [...this.units]) if (hyp(v.x - p.x, v.z - p.z) > 210) W.traffic.remove(v); for (const c of [...W.peds.list]) if (c.cop && hyp(c.x - p.x, c.z - p.z) > 80) W.peds.remove(c); if (act < Math.ceil(this.level * 1.2)) { const v = W.traffic.spawn(65, 150, 'police', 'chase'); if (v) { v.siren = true; this.units.push(v); v.ai.rejoin(); } } }
  }
}
void THREE; void TYPES; void smooth;
