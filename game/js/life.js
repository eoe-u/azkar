// Home, garage, shops and the front desk: everything you do on foot at a fixed place.
import * as THREE from 'three';
import { POI } from './city.js';
import { HOME, STATION, ARMS as SHOP } from './places.js';
import { Vehicle, TYPES } from './vehicle.js';
import { Human } from './human.js';
import { person } from './people.js';
import { ARMS, ORDER } from './weapons.js';
import { hyp, clamp } from './core.js';

const $ = id => document.getElementById(id), GX0 = -109.7, GX1 = -88.2, GZ0 = 165, GZ1 = 178.4;
export const COLORS = { '#0c0d10': 'Black', '#e6e7e8': 'White', '#c4c8cc': 'Silver', '#3a3d42': 'Graphite', '#b3101a': 'Red', '#0f3f73': 'Blue', '#0c4f57': 'Deep teal', '#c9a40f': 'Yellow', '#c9530f': 'Orange' };
export class Life {
  constructor(W, S) {
    this.W = W; this.t = 0; this.first = true; this.slots = (S.cars || [{ t: 'wazir', c: '#0c0d10', h: 100 }, { t: 'najm', c: '#0c4f57', h: 100 }, null, null]).map(s => s && TYPES[s.t] ? { t: s.t, c: s.c, h: s.h } : null);
    // people who belong to a place
    const man = (k, x, z, ry, o = {}) => { const h = new Human(person(k), { scale: 1.02 }); h.root.position.set(x, .16, z); h.root.rotation.y = ry; W.scene.add(h.root); return { h, x, z, ry, ...o }; }; this.men = [man('cop', STATION.officer.x, STATION.officer.z, 0), man('cop', STATION.officer.x + 9, STATION.officer.z + 9.4, -1.9), man('thug', STATION.cell.x - 2.4, STATION.cell.z - .6, 1.2, { cell: 1 })]; for (const m of this.men) W.city.post(m.x, m.z, .3, 1.8);
  }
  state() { return this.slots.map(s => s && { t: s.t, c: s.c, h: Math.round(s.h) }); }
  // ---- garage: a car left inside is kept for good, and finds its own way home when you lose it
  bayFree(k) { const b = HOME.bays[k]; return this.W.vehicles.every(v => hyp(v.x - b.x, v.z - b.z) > 3.4 + v.r) && hyp(this.W.player.x - b.x, this.W.player.z - b.z) > 3.2; }
  garage(dt) {
    const W = this.W, p = W.player, near = hyp(p.x + 99, p.z - 172) < 150; if ((this.t -= dt) > 0) return; this.t = .4;
    this.slots.forEach((s, i) => { if (!s) return; if (s.v && (s.v.dead || (s.v.health <= 0 && s.v.wreck > 9))) { if (s.v === p.car) return; if (s.v.health <= 0) s.h = 100; s.v = null; } if (s.v && s.v !== p.car && hyp(s.v.x - HOME.bays[i].x, s.v.z - 172) > 170 && hyp(s.v.x - p.x, s.v.z - p.z) > 110 && !W.missions.cars.includes(s.v)) { W.traffic.remove(s.v); s.v = null; }
      if (s.v) { s.c = s.v.color; s.h = Math.max(20, s.v.health); return; } if (!near) return; const b = HOME.bays[i]; let k = this.bayFree(i) ? i : [0, 1, 2, 3].find(q => !this.slots[q] && this.bayFree(q)); if (k === undefined || !(this.first || !W.inView(b.x, b.z) || hyp(p.x - b.x, p.z - b.z) > 26)) return; const v = new Vehicle(W, s.t, HOME.bays[k].x, b.z, 0, s.c); v.owned = true; v.health = s.h; v.idle = 9; W.vehicles.push(v); s.v = v; }); this.first = false;
    if (near) for (const v of W.vehicles) if (v !== p.car && v.owned && !v.dead && v.health > 0 && v.speed < .3 && !v.T.police && v.x > GX0 && v.x < GX1 && v.z > GZ0 && v.z < GZ1 && !W.missions.cars.includes(v) && !this.slots.some(s => s?.v === v)) { const k = HOME.bays.reduce((a, b, i) => Math.abs(b.x - v.x) < Math.abs(HOME.bays[a].x - v.x) ? i : a, 0), i = !this.slots[k] ? k : this.slots.findIndex(s => !s); if (i < 0) { if (!v.told) { v.told = 1; W.hud.toast('Garage full. Sell a car at the workbench'); } continue; } this.slots[i] = { t: v.type, c: v.color, h: v.health, v }; W.audio.ui('ok'); W.hud.toast(v.T.name + ' is kept in your garage'); W.save(); }
  }
  // ---- menus
  menu(title, note, items) {
    const W = this.W, e = $('shop'); this.items = items; e.querySelector('h2').textContent = title; e.querySelector('p').textContent = note(); const L = $('shopl'); L.textContent = ''; items.forEach((it, i) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), c = document.createElement('i'); n.textContent = it.n; s.textContent = it.s || ''; c.textContent = it.p || ''; b.append(n, c, s); if (it.sw) { b.style.setProperty('--sw', it.sw); b.classList.add('sw'); } b.onclick = () => { if (it.f() === false) return; const q = it.back?.(); if (q) return this.menu(...q); e.querySelector('p').textContent = note(); if (it.close) this.shut(); }; L.append(b); if (i < 9) b.dataset.n = i + 1; }); e.hidden = false; W.paused = true; W.input.active = false; document.exitPointerLock?.(); L.firstChild?.focus();
  }
  shut() { if ($('shop').hidden) return; $('shop').hidden = true; const W = this.W; W.paused = false; W.input.active = true; W.input.flush(); W.input.lock(); W.save(); }
  pay(n) { const W = this.W, p = W.player; if (p.money < n) { W.audio.ui('no'); W.hud.toast('Not enough cash'); return false; } p.money -= n; W.audio.ui('cash'); return true; }
  arms() {
    const W = this.W, A = W.arms, cash = () => `Cash $${Math.round(W.player.money).toLocaleString('en-US')}. Everything here is legal somewhere.`, list = () => [...ORDER.filter(k => ARMS[k].price).map(k => { const T = ARMS[k], o = A.own[k]; if (!o) return { n: T.name, s: { bat: 'Ash wood. Heavy swing.', pistol: 'Pistol, 15 rounds. Accurate and light.', smg: 'Submachine gun, 30 rounds. Fast and loose.', shotgun: 'Pump shotgun, 6 shells. Close range.', rifle: 'Rifle with a sight, 30 rounds. Long range.' }[k], p: '$' + T.price, f: () => { if (!this.pay(T.price)) return false; A.give(k); A.select(k); }, back: () => ['Falcon Arms', cash, list()] }; if (!T.mag) return { n: T.name, s: 'Yours', p: '', f: () => { A.select(k); return false; } }; return { n: T.name + ' ammunition', s: `${T.pack[0]} rounds. You carry ${o.mag + o.res}.`, p: '$' + T.pack[1], f: () => { if (o.res > 600) { W.hud.toast('You cannot carry more'); return false; } if (!this.pay(T.pack[1])) return false; A.give(k, T.pack[0]); W.hud.weapon?.(); }, back: () => ['Falcon Arms', cash, list()] }; }), { n: 'Padded vest', s: 'Full armor', p: '$150', f: () => { if (W.player.armor >= 100 || !this.pay(150)) return false; W.player.armor = 100; } }, { n: 'Leave', f: () => { }, close: 1 }]; this.menu('Falcon Arms', cash, list());
  }
  bench() {
    const W = this.W, note = () => `${this.slots.filter(Boolean).length} of 4 bays taken. Park any car inside and it stays yours.`, main = () => ['Your garage', note, [...this.slots.map((s, i) => s && ({ n: TYPES[s.t].name, s: `Bay ${i + 1}, condition ${Math.round(s.h)}%`, p: 'Open', sw: s.c, f: () => { }, back: () => one(s, i) })).filter(Boolean), { n: 'Leave', f: () => { }, close: 1 }]], one = (s, i) => { const T = TYPES[s.t], v = Math.round(T.value * .4 * s.h / 100); return [T.name, () => `Bay ${i + 1}, condition ${Math.round(s.h)}%`, [{ n: 'Repair', s: 'Dents, glass and engine. At home it is free.', f: () => { s.h = 100; s.v?.repair(); W.audio.ui('ok'); }, back: () => one(s, i) }, ...Object.keys(COLORS).filter(c => c !== s.c).slice(0, 8).map(c => ({ n: COLORS[c], s: '', p: '$20', sw: c, f: () => { if (!this.pay(20)) return false; s.c = c; s.v?.recolor(c); }, back: () => one(s, i) })), ...(T.unique ? [] : [{ n: 'Sell', s: 'The buyer collects it today.', p: '+$' + v, f: () => { W.player.money += v; W.audio.ui('cash'); if (s.v && s.v !== W.player.car) W.traffic.remove(s.v); this.slots[i] = null; W.save(); }, back: main }]), { n: 'Back', f: () => { }, back: main }]]; }; this.menu(...main());
  }
  desk() {
    const W = this.W, l = W.police.level, fine = 120 * l; if (l) return this.menu('Bay Patrol', () => 'You are wanted. You can settle it here, without handcuffs.', [{ n: 'Pay the fine', s: 'They stop looking for you.', p: '$' + fine, f: () => { if (!this.pay(fine)) return false; W.police.clear(); W.hud.toast('Your record is clean'); }, close: 1 }, { n: 'Leave', f: () => { }, close: 1 }]);
    this.menu('Bay Patrol', () => 'The night shift is short of drivers. Interested?', [{ n: 'Go on patrol', s: 'Take a patrol car, stop a runaway driver. Paid per arrest.', p: '$350', f: () => { if (W.missions.active) { W.hud.toast('Finish your job first'); return false; } W.missions.patrol(); }, close: 1 }, { n: 'Leave', f: () => { }, close: 1 }]);
  }
  wardrobe() { const W = this.W, p = W.player; this.menu('Wardrobe', () => 'What are you wearing today?', [...[['polo', 'Olive polo'], ['beach', 'Beach day'], ['night', 'Night shift']].map(([k, n]) => ({ n, f: () => { p.wear(k); W.fits?.(); W.audio.ui('tick'); }, close: 1 })), { n: p.glasses ? 'Glasses off' : 'Glasses on', f: () => { p.specs(!p.glasses); W.fits?.(); }, close: 1 }, { n: 'Leave', f: () => { }, close: 1 }]); }
  // ---- a night's sleep
  sleep() {
    const W = this.W, p = W.player, h = p.h; if (W.police.level) { W.audio.ui('no'); W.hud.toast('Not with the patrol outside'); return; } if (W.missions.active && !W.missions.bed) { W.audio.ui('no'); W.hud.toast('Finish the job first'); return; }
    p.state = 'sleep'; p.vx = p.vz = 0; this.nap = 0; W.freeze = true; W.arms.mesh.visible = false; h.setMode('move'); W.shot = (cam, dt) => { const k = Math.min(1, this.nap / 3); cam.position.set(-116.6 + k * .5, 2.05 - k * .15, 179.2 - k * .4); cam.lookAt(-113.6, .7, 176.7); if (cam.fov !== 46) { cam.fov = 46; cam.updateProjectionMatrix(); } };
  }
  rest(dt) {
    const W = this.W, p = W.player, h = p.h; this.nap += dt; h.update(dt, { speed: 0 }); h.lookP = 0; h.lid = 1; h.root.position.set(-114.62, .74, 176.6); h.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))); h.dead = true; // eyes shut
    if (this.nap > 2 && !this.dark) { this.dark = 1; $('fade').classList.add('on'); }
    if (this.nap > 3.4) { const S = W.sky, o = S.hour; S.hour = o > 19 || o < 5 ? 7.2 : (o + 8) % 24; p.hp = 100; p.stam = 1; h.dead = false; this.dark = 0; p.state = 'foot'; W.freeze = false; W.shot = null; p.x = HOME.stand.x; p.z = HOME.stand.z; p.y = W.city.groundAt(p.x, p.z); h.root.rotation.set(0, 0, 0); p.yaw = -Math.PI / 2; p.place(); p.cam.yaw = -2.2; p.cam.pitch = .1; p.cam.snap = true; $('fade').classList.remove('on'); W.hud.toast(S.hour < 12 && S.hour > 4 ? 'Good morning' : S.hour < 18 ? 'Good afternoon' : 'Good evening'); this.first = true; W.save(); W.missions.event('slept'); }
  }
  // what is within reach
  near() {
    const W = this.W, p = W.player, d = q => hyp(q.x - p.x, q.z - p.z); if (d(HOME.stand) < 1.5) return { t: 'Sleep and save', act: () => this.sleep() }; if (d(HOME.wardrobe) < 1.5) return { t: 'Change clothes', act: () => this.wardrobe() }; if (d(HOME.bench) < 1.7) return { t: 'Garage and cars', act: () => this.bench() }; if (d(STATION.desk) < 2) return { t: W.police.level ? 'Settle your fine' : 'Talk to the desk', act: () => this.desk() }; if (d({ x: SHOP.x, z: SHOP.z - 1.5 }) < 2.4) return { t: 'Falcon Arms', act: () => W.police.level && W.police.seen ? (W.audio.ui('no'), W.hud.toast('Not while they can see you')) : this.arms() }; return null;
  }
  update(dt) { const W = this.W, p = W.player; this.garage(dt); for (const m of this.men) { const dx = p.x - m.x, dz = p.z - m.z, D = hyp(dx, dz); m.h.root.visible = D < 60; if (D > 30) continue; let y = Math.atan2(dx, dz) - m.ry; y = Math.atan2(Math.sin(y), Math.cos(y)); m.h.look = D < 9 ? clamp(y, -1, 1) : 0; if (D < 5 && !m.h.act && Math.random() < dt * .3) m.h.play('talk', 3); m.h.update(dt, {}); } }
}
void POI;
