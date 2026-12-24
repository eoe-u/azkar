// Mixer: recorded effects from two sprites, layered engine loops, ambience beds and streamed music. Sources are listed in CREDITS.md.
import { clamp, lerp, rand, hyp } from './core.js';
import BANK from './bank.js';
import { district } from './city.js';
import { coastAt } from './land.js';
export const STATIONS = [{ name: 'Slow Tide', sub: 'piano, bass, brushes', t: ['tide', 'lighthouse'] }, { name: 'Qamar FM', sub: 'guitar, flute, frame drum', t: ['courtyard', 'jasmine'] }, { name: 'Neon Coast 97', sub: 'electric piano, late drive', t: ['coast', 'exit9'] }, { name: 'Radio off', sub: '', t: [] }];
const VAR = { hard: 5, sand: 4, grass: 4, wood: 4, punch: 3, swing: 3, fall: 2, pain: 6, cry: 3, bump: 3, crash: 3, glass: 2, thunder: 2 };
// firing frequency at which each engine loop was built
const ENG = { car: [30, 54, 92, 140, 205], sport: [37, 66, 112, 172, 250], truck: [23, 38, 58, 84], bike: [52, 92, 150, 230, 330] };
const VOICE = { sedan: ['car', 1, 1], taxi: ['car', .95, .95], suv: ['car', .8, .7], hatch: ['car', 1.1, .85], van: ['car', .82, .85], pickup: ['car', .74, .8], police: ['sport', .9, 1.05], sport: ['sport', 1.02, 1.25], truck: ['truck', 1, .8], bike: ['bike', 1, 1.3] };

export class Audio {
  constructor(W) { this.W = W; this.vol = .8; this.mv = .35; this.st = 0; this.last = {}; this.lastV = {}; this.trk = [0, 0, 0]; this.raw = ['sfx', 'amb', 'win', 'lose'].map(n => fetch(`audio/${n}.mp3`).then(r => { if (!r.ok) throw Error(n + ' ' + r.status); return r.arrayBuffer(); }).catch(e => { console.warn('sound file missing:', e.message); return null; })); }
  start() {
    if (this.c) { this.c.resume(); return; } const C = this.c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    // buses: effects and engines share a light street reverb, ambience is muffled inside a car, music stays dry
    const lim = C.createDynamicsCompressor(), glue = C.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 2.5; glue.attack.value = .012; glue.release.value = .22; lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .09;
    this.out = this.g(this.vol); this.out.connect(lim).connect(C.destination); this.fx = this.g(1); this.fx.connect(glue).connect(this.out); this.engB = this.g(1); this.engB.connect(glue); this.ambF = this.f('lowpass', 16000, .5); this.ambB = this.g(1); this.ambB.connect(this.ambF).connect(this.out); this.uiB = this.g(1); this.uiB.connect(this.out); this.mus = this.g(0); this.mus.connect(this.out);
    const n = Math.floor(C.sampleRate * .9), ir = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / C.sampleRate; l += ((Math.random() * 2 - 1) - l) * lerp(.55, .12, Math.min(1, t * 2)); d[i] = i < 500 ? 0 : l * Math.exp(-t * 6.5); } } const cv = C.createConvolver(); cv.buffer = ir; this.rev = this.g(.3); this.rev.connect(cv).connect(this.out); const er = this.g(.12); this.engB.connect(er).connect(this.rev);
    this.el = document.createElement('audio'); this.el.preload = 'none'; this.el.onended = () => this.song(1); this.el.onerror = () => console.warn('music file could not be played'); C.createMediaElementSource(this.el).connect(this.mus);
    this.raw.forEach((p, i) => p.then(b => b && C.decodeAudioData(b)).then(b => b && this.ready(['sfx', 'amb', 'win', 'lose'][i], b)).catch(e => console.warn('sound could not be decoded:', e.message)));
  }
  g(v) { const g = this.c.createGain(); g.gain.value = v; return g; } f(t, fr, q) { const f = this.c.createBiquadFilter(); f.type = t; f.frequency.value = fr; f.Q.value = q; return f; } pan() { return this.c.createStereoPanner(); }
  set(p, v, t = .05) { p.setTargetAtTime(v, this.c.currentTime, t); }
  ready(k, b) {
    this[k] = b; if (k !== 'sfx' && k !== 'amb') return;
    const d = b.getChannelData(0); let m = 0, at = 0; for (let i = 0, n = Math.min(d.length, b.sampleRate * .35); i < n; i++) if (Math.abs(d[i]) > m) { m = Math.abs(d[i]); at = i; } this[k + 'T'] = at / b.sampleRate; // decoders differ in how much MP3 padding they keep, the marker removes the doubt
    if (k === 'sfx') { this.eng = this.voiceBox(); this.near = [0, 1, 2].map(() => this.voiceBox()); this.sirens = [0, 1].map(() => ({ a: this.loop('sfx', 'wail', this.engB), b: this.loop('sfx', 'yelp', this.engB) })); this.skid = this.loop('sfx', 'skid', this.fx); }
    else { this.bed = {}; for (const n in BANK.amb) this.bed[n] = this.loop('amb', n, ['wind', 'rush'].includes(n) ? this.out : this.ambB); }
  }
  loop(k, n, out, src) { const T = BANK[k][n], s = this.c.createBufferSource(), g = this.g(0), p = this.pan(), o = this[k + 'T'] + T[0]; s.buffer = this[k]; s.loop = true; s.loopStart = o; s.loopEnd = o + T[1]; s.connect(g); if (!src) g.connect(p).connect(out); else g.connect(out); s.start(0, o + Math.random() * T[1] * .98); return { s, g, p, f: s.playbackRate }; }
  voiceBox() { const lp = this.f('lowpass', 900, .6), g = this.g(0), p = this.pan(); lp.connect(g).connect(p).connect(this.engB); return { lp, g, p, L: [], rpm: 0, dop: 1 }; }
  bank(e, cl) { if (e.cl === cl) return; for (const l of e.L) { l.s.stop(); l.g.disconnect(); } e.cl = cl; e.L = ENG[cl].map((_, i) => this.loop('sfx', cl + i, e.lp, true)); }
  spat(o, ref = 9) { const c = this.W.camera.position, dx = o.x - c.x, dz = o.z - c.z, d = hyp(dx, dz), y = this.W.player.cam.yaw; const r = (-Math.cos(y) * dx + Math.sin(y) * dz) / (d || 1); return { v: ref / (ref + Math.max(0, d - 3)) * clamp((140 - d) / 40, 0, 1), p: clamp(r * Math.min(1, d / 8), -.85, .85), d }; }
  // play one recorded hit: o = position (null for interface), v = level, r = speed
  play(n, o, v = 1, { r = 1, at = 0, ref = 9, wet = .18, out } = {}) {
    if (!this.sfx || this.c.state !== 'running') return; if (VAR[n]) { let k; do k = 1 + Math.floor(Math.random() * VAR[n]); while (k === this.lastV[n] && VAR[n] > 1); this.lastV[n] = k; n += k; } const s = o ? this.spat(o, ref) : { v: 1, p: 0, d: 0 }, vol = v * s.v; if (vol < .006) return; const T = BANK.sfx[n], C = this.c, b = C.createBufferSource(), g = this.g(vol), t = C.currentTime + at + s.d / 700; b.buffer = this.sfx; b.playbackRate.value = r; let q = b;
    if (o) { const p = this.pan(); p.pan.value = s.p; if (s.d > 14) { const f = this.f('lowpass', clamp(15000 - (s.d - 14) * 170, 1400, 15000), .4); q.connect(f); q = f; } q.connect(g).connect(p).connect(out || this.fx); if (wet) { const w = this.g(wet + Math.min(.35, s.d / 140)); p.connect(w).connect(this.rev); } } else q.connect(g).connect(out || this.uiB); b.start(t, this.sfxT + T[0], T[1]);
  }
  lim(k, ms) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return true; this.last[k] = n; return false; }
  step(o, v) { const sea = o.z > 249, wood = sea && Math.abs(o.x) < 4.3, sand = o.z > 251 && !wood, i = Math.round(o.x / 76 + 3.5), j = Math.round(o.z / 76 + 2.5), lx = Math.abs(o.x - (i - 3.5) * 76), lz = Math.abs(o.z - (j - 2.5) * 76), green = !sea && lx < 26 && lz < 26 && (i === 3 && j === 4 ? lx > 2 && lz > 2 : district(i, j) === 'villas'); this.play(sand ? 'sand' : wood ? 'wood' : green ? 'grass' : 'hard', o, (sand || green ? .5 : .3) * (.35 + v * .65), { r: rand(.93, 1.08), wet: .1 }); if (this.W.sky.wet > .5 && !sand) this.play('sand', o, .16 * v, { r: 1.5 }); }
  whoosh(o) { this.play('swing', o, .55, { r: rand(.94, 1.1) }); }
  hit(o, v = 1) { this.play('punch', o, .5 + .4 * v, { r: rand(.92, 1.06) }); }
  thud(o, v) { if (!this.lim('thud', 90)) this.play('fall', o, .3 + .55 * v, { r: rand(.88, 1.02) }); }
  door(o, open) { this.play(open ? 'dooropen' : 'doorshut', o, open ? .65 : .75, { r: o.T?.box ? .82 : o.T?.bike ? 1.4 : rand(.97, 1.03) }); }
  crash(o, v, soft) { if (this.lim('crash', 90)) return; if (v > .34 && !soft) { this.play('crash', o, .45 + .55 * v, { r: rand(.9, 1.06), ref: 14, wet: .3 }); if (v > .7) this.play('clang', o, .3 * v, { at: .12, r: rand(.8, 1) }); } else this.play(soft ? 'knock' : 'bump', o, .25 + v * 1.1, { r: rand(.88, 1.1) }); }
  glass(o) { this.play('glass', o, .6, { at: .03 }); }
  boom(o) { this.play('boom', o, 1, { ref: 30, wet: .4, r: rand(.94, 1.03) }); this.set(this.mus.gain, 0, .05); }
  thunder() { this.play('thunder', null, rand(.4, .7), { at: rand(.4, 1.8), r: rand(.85, 1.05), out: this.c && this.ambB }); }
  ignition(o) { this.play('starter', o, .5, { r: o.T?.box ? .8 : o.T?.bike ? 1.25 : 1 }); this.engT = this.c ? this.c.currentTime + .56 : 0; }
  shutdown() { this.offT = this.c ? this.c.currentTime : 0; }
  horn(v, k) { if (this.lim('horn' + (k === 1), k === 1 ? 420 : 1500)) return; this.play(v.T.box ? 'horn2' : v.T.bike ? 'horn3' : 'horn1', v, .34 * k, { r: k === 1 ? 1 : rand(.92, 1.08), ref: 12, wet: .3 }); }
  voice(o, mood = 0) { if (!mood) { if (!this.lim('talk', 500)) this.play('talk', o, .22); return; } if (this.lim('vo', mood === 2 ? 220 : 1100)) return; const fem = (o.pitchV || 125) > 165; if (fem) this.play('cry', o, mood === 2 ? .38 : .3, { r: rand(.96, 1.1) }); else this.play('pain', o, mood === 2 ? .5 : .32, { r: rand(.84, .98) }); }
  ui(k) { this.play(k, null, { ok: .32, no: .3, cash: .5, tick: .55, go: .36, eat: .5 }[k] || .3); }
  heat() { this.play('heat', null, .34); } clearHeat() { this.play('clear', null, .45); }
  jingle(win) { const b = win ? this.win : this.lose; if (!b) return; const s = this.c.createBufferSource(), g = this.g(.7); s.buffer = b; s.connect(g).connect(this.uiB); s.start(); this.hush = this.c.currentTime + b.duration; }
  // ---- radio
  song(next) { const s = STATIONS[this.st]; if (!this.el || !s.t.length) { this.el?.pause(); return; } if (next) this.trk[this.st] = (this.trk[this.st] + 1) % s.t.length; const u = `audio/${s.t[this.trk[this.st]]}.mp3`; if (this.cur !== u) { this.cur = u; this.el.src = u; } this.el.play().catch(() => { }); }
  nextStation() { this.st = (this.st + 1) % STATIONS.length; this.play('static', null, .16); if (this.mv > 0) this.song(this.st < 3 && Math.random() < .5); this.W.save?.(); return STATIONS[this.st]; }
  attach() { this.inCar = true; } detach() { this.inCar = false; }
  drive(e, v, load, vol, pan, d, dt) {
    const [cl, k, tone] = VOICE[v.type] || VOICE.sedan, A = ENG[cl], hi = A.length - 1; this.bank(e, cl); if (e.v !== v) { e.v = v; e.rpm = v.rpm; e.d = d; } e.rpm += (v.rpm - e.rpm) * Math.min(1, dt * 11); const sp = clamp((e.d - d) / Math.max(dt, .008), -45, 45); e.d = d; e.dop += (1 + sp / 300 - e.dop) * Math.min(1, dt * 5); const fire = lerp(A[0], A[hi], clamp(e.rpm + (e.flare || 0), 0, 1.05)) * (1 + Math.sin(this.c.currentTime * 5.1) * .006), t = this.c.currentTime; let i = 0; while (i < hi - 1 && fire > A[i + 1]) i++; const x = clamp(Math.log(fire / A[i]) / Math.log(A[i + 1] / A[i]), 0, 1);
    e.L.forEach((l, n) => { l.g.gain.setTargetAtTime(n === i ? Math.cos(x * Math.PI / 2) : n === i + 1 ? Math.sin(x * Math.PI / 2) : 0, t, .03); l.f.setTargetAtTime(clamp(fire / A[n] * k * (v === this.W.player.car ? 1 : e.dop), .3, 3), t, .025); }); this.set(e.lp.frequency, (420 + 900 * e.rpm + load * 3400) * tone / (1 + d / 60), .07); this.set(e.g.gain, vol * (.5 + load * .5 + e.rpm * .28), .06); this.set(e.p.pan, pan, .05);
  }
  update(dt) {
    if (!this.c || this.c.state !== 'running') return; const W = this.W, p = W.player, car = p.car, now = this.c.currentTime, mute = W.paused, wet = W.sky.wet, nt = W.sky.night, cabin = car && !car.T.bike; dt = Math.max(dt, .004); this.set(this.out.gain, this.vol, .08); this.set(this.fx.gain, mute ? 0 : 1, .1); this.set(this.engB.gain, mute ? 0 : 1, .12);
    const radio = this.inCar && this.st < 3 && this.mv > .01 && !mute; if (radio !== this.radioOn) { this.radioOn = radio; clearTimeout(this.pz); if (radio) this.song(); else this.pz = setTimeout(() => this.el.pause(), 700); } this.set(this.mus.gain, radio && now > (this.hush || 0) ? this.mv * .85 : 0, .22);
    if (this.eng) {
      const live = car && car.engine && now > (this.engT || 0); if (live) { this.eng.flare = Math.max(0, .22 * (1 - (now - this.engT) / .7)) || 0; this.drive(this.eng, car, car.ctrl.gas, car.T.box ? .62 : car.T.bike ? .4 : .5, 0, 0, dt); } else { this.set(this.eng.g.gain, 0, .13); if (now - (this.offT || 0) < .6) for (const l of this.eng.L) this.set(l.f, .35, .2); }
      const near = W.vehicles.filter(v => v !== car && v.engine && v.health > 0).map(v => [v, this.spat(v, 6)]).sort((a, b) => b[1].v - a[1].v); this.near.forEach((e, i) => { const n = near[i]; if (n && n[1].v > .05) this.drive(e, n[0], n[0].ctrl.gas * .55, n[1].v * (cabin ? .26 : .42), n[1].p, n[1].d, dt); else this.set(e.g.gain, 0, .15); });
      const sr = W.vehicles.filter(v => v.siren && v.health > 0).map(v => [v, this.spat(v, 20)]).sort((a, b) => b[1].v - a[1].v); this.sirens.forEach((s, i) => { const n = sr[i], y = n && n[1].d < 24, V = n ? n[1].v * (cabin ? .2 : .3) * (i ? .6 : 1) : 0; if (n) { const c = clamp(((s.d ?? n[1].d) - n[1].d) / dt, -40, 40); s.d = n[1].d; s.dop = lerp(s.dop || 1, 1 + c / 340, Math.min(1, dt * 4)); for (const q of [s.a, s.b]) { this.set(q.f, s.dop * (i ? .94 : 1), .05); this.set(q.p.pan, n[1].p, .05); } } this.set(s.a.g.gain, y ? 0 : V, .12); this.set(s.b.g.gain, y ? V : 0, .12); });
      let sk = 0, sv = null; for (const v of W.vehicles) if (v.skidding) { const q = this.spat(v, 10).v * clamp(v.slip / 8 + (v.ctrl.brake ? .3 : 0) + (v.ctrl.hand ? .3 : 0), .15, 1); if (q > sk) { sk = q; sv = v; } } this.set(this.skid.g.gain, sk * .75 * (1 - wet * .65), .035); if (sv) { this.set(this.skid.f, clamp(.82 + sv.speed / 90 + (sv.T.box ? -.2 : 0), .6, 1.35), .06); this.set(this.skid.p.pan, this.spat(sv).p, .05); }
    }
    if (this.bed) {
      const B = this.bed, S = (n, v, t = .5) => this.set(B[n].g.gain, mute ? 0 : v, t), sp = car ? car.speed : 0, away = clamp((Math.max(Math.abs(p.x) - 320, -p.z - 245) - 10) / 190, 0, 1), sea = clamp((p.z - coastAt(p.x) - 165) / 95, 0, 1), i = clamp(Math.floor(p.x / 76 + 4), 0, 7), j = clamp(Math.floor(p.z / 76 + 3), 0, 5), D = district(i, j), dry = 1 - clamp(wet * 1.6, 0, 1), day = 1 - nt, green = sea < .4 && (away > .3 || D === 'villas' || (i === 3 && j === 4)) ? 1 : 0; this.set(this.ambF.frequency, cabin ? 750 : 15000, .15); let crowd = 0; if (!car) for (const q of W.peds.list) { const d = hyp(q.x - p.x, q.z - p.z); if (d < 26 && !q.cop && q.state !== 'ko') crowd += 1 - d / 26; }
      S('city', .5 * (1 - nt * .45) * (1 - sea * .5) * (green ? .6 : 1) * (1 - away * .92)); S('sea', sea * .75); S('port', D === 'harbor' ? .5 * (1 - away) : 0, 1); S('crowd', clamp(crowd * .05, 0, .3) * (1 - wet * .6), .8); S('birds', day * dry * (.22 + green * .5), 1.2); S('cicada', day * dry * green * .16, 1.5); S('cricket', nt * dry * (.22 + green * .3), 1.2); S('rain', wet * .6, .6); S('wind', (.16 + away * .16 + clamp((p.y || 0) / 60, 0, 1) * .2) + wet * .3 + sea * .14, 1); S('rush', clamp((sp - 9) / 48, 0, .55) * (car?.T.bike ? 1.7 : 1), .12); this.set(B.rush.f, .85 + sp / 110, .1); const f = W.city.fount, q = f && this.spat({ x: f.x, z: f.z }, 5); S('fountain', q && q.d < 70 ? q.v * .7 : 0, .2); if (q) this.set(B.fountain.p.pan, q.p, .1);
    }
  }
}
