// Every surface in the city is painted here at load time. No image files.
import * as THREE from 'three';
import { rng, canvasTex, TAU } from './core.js';

const R = rng(77);
function grain(c, w, h, n, a, light = '255,255,255', dark = '0,0,0') {
  for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < .5 ? light : dark},${R() * a})`; const s = 1 + R() * 2; c.fillRect(R() * w, R() * h, s, s); }
}
const LIT = ['#ffd38a', '#ffe2ae', '#ffc36b', '#dff0ff', '#ffb45e'];

const cell = {
  stone(c, e, x, y, s) {
    c.fillStyle = '#e9dcc0'; c.fillRect(x, y, s, s);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const o = (r % 2) * 16; c.fillStyle = `rgba(${R() < .5 ? '150,120,80' : '255,250,230'},${R() * .2})`; c.fillRect(x + Math.max(0, k * 32 + o), y + r * 16, Math.min(31, s - k * 32 - o), 15); }
    const wx = x + 38, wy = y + 30, ww = 52, wh = 72;
    for (let k = 0; k < 9; k++) { const a = Math.PI + k / 9 * Math.PI; c.fillStyle = k % 2 ? '#9d5a3e' : '#f3e8cf'; c.beginPath(); c.arc(wx + ww / 2, wy + 24, 36, a, a + Math.PI / 9); c.arc(wx + ww / 2, wy + 24, 25, a + Math.PI / 9, a, true); c.fill(); }
    const win = g => { g.beginPath(); g.arc(wx + ww / 2, wy + 24, 25, Math.PI, 0); g.lineTo(wx + ww - 1, wy + wh); g.lineTo(wx + 1, wy + wh); g.fill(); };
    c.fillStyle = '#2f3b40'; win(c); if (R() < .38) { e.fillStyle = R.pick(LIT); win(e); }
    for (const g of [c, e]) { g.strokeStyle = g === c ? '#5c3a22' : '#000'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(wx + k * 13, wy + 4); g.lineTo(wx + k * 13, wy + wh); g.stroke(); } for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(wx, wy + 24 + k * 14); g.lineTo(wx + ww, wy + 24 + k * 14); g.stroke(); } }
    c.fillStyle = '#cdb98f'; c.fillRect(wx - 6, wy + wh, ww + 12, 7); c.fillStyle = 'rgba(60,40,20,.35)'; c.fillRect(wx - 4, wy + wh + 7, ww + 8, 4);
  },
  stucco(c, e, x, y, s) {
    const g = c.createLinearGradient(0, y, 0, y + s); g.addColorStop(0, '#f6efe4'); g.addColorStop(1, '#ebe0d0'); c.fillStyle = g; c.fillRect(x, y, s, s);
    const sh = R.pick(['#2f6f6b', '#35618a', '#7b3f34', '#5a6b3c']), open = R() < .7, wx = x + 42, wy = y + 24, ww = 44, wh = 74;
    c.fillStyle = '#fffaf0'; c.fillRect(wx - 6, wy - 6, ww + 12, wh + 12); c.fillStyle = '#32434a'; c.fillRect(wx, wy, ww, wh);
    c.fillStyle = 'rgba(190,220,230,.35)'; c.beginPath(); c.moveTo(wx, wy + 40); c.lineTo(wx + 34, wy); c.lineTo(wx + ww, wy); c.lineTo(wx, wy + 58); c.fill();
    const shut = (sx, w) => { c.fillStyle = sh; c.fillRect(sx, wy - 2, w, wh + 4); c.fillStyle = 'rgba(0,0,0,.28)'; for (let k = 4; k < wh; k += 7) c.fillRect(sx + 3, wy + k, w - 6, 2); };
    if (open) { if (R() < .45) { e.fillStyle = R.pick(LIT); e.fillRect(wx, wy, ww, wh); e.fillStyle = '#000'; e.fillRect(wx + 20, wy, 4, wh); } c.fillStyle = '#fffaf0'; c.fillRect(wx + 20, wy, 4, wh); shut(wx - 26, 22); shut(wx + ww + 4, 22); } else { shut(wx, 21); shut(wx + 23, 21); }
    c.fillStyle = 'rgba(120,90,60,.12)'; c.fillRect(wx - 4 + R() * 40, wy + wh + 8, 5, s - 106);
  },
  modern(c, e, x, y, s) {
    c.fillStyle = '#e4e1da'; c.fillRect(x, y, s, s); c.fillStyle = '#c9c4ba'; c.fillRect(x, y + s - 12, s, 12); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x, y, s, 8);
    const wx = x + 16, wy = y + 22, ww = 74, wh = 82; c.fillStyle = '#37444b'; c.fillRect(wx, wy, ww, wh); const g = c.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, 'rgba(190,220,235,.55)'); g.addColorStop(.5, 'rgba(120,150,165,.15)'); g.addColorStop(1, 'rgba(190,220,235,.3)'); c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
    if (R() < .45) { e.fillStyle = R.pick(LIT); e.globalAlpha = .6 + R() * .4; e.fillRect(wx, wy, ww, wh); e.globalAlpha = 1; } if (R() < .5) { c.fillStyle = R.pick(['#d9c9ae', '#b9c7c5', '#d6a88b']); const w = 14 + R() * 24; c.fillRect(wx, wy, w, wh); e.fillStyle = 'rgba(0,0,0,.55)'; e.fillRect(wx, wy, w, wh); }
    c.strokeStyle = '#f4f2ec'; c.lineWidth = 4; c.strokeRect(wx, wy, ww, wh); c.fillStyle = '#f4f2ec'; c.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    if (R() < .5) { c.fillStyle = '#d8d8d4'; c.fillRect(x + 97, y + 70, 25, 20); c.fillStyle = '#8d8f8c'; c.beginPath(); c.arc(x + 109, y + 80, 7, 0, TAU); c.fill(); c.fillStyle = 'rgba(80,70,50,.2)'; c.fillRect(x + 106, y + 90, 4, 30); }
  },
  glass(c, e, x, y, s) {
    for (let k = 0; k < 2; k++) for (let r = 0; r < 2; r++) { const px = x + k * 64, py = y + r * 64, t = R(); const g = c.createLinearGradient(px, py, px + 64, py + 64); g.addColorStop(0, `hsl(${188 + t * 12},${28 + t * 14}%,${62 + t * 14}%)`); g.addColorStop(1, `hsl(196,32%,${36 + t * 12}%)`); c.fillStyle = g; c.fillRect(px, py, 64, 64); if (R() < .3) { e.fillStyle = R.pick(LIT); e.globalAlpha = .35 + R() * .5; e.fillRect(px + 2, py + 2, 60, 60); e.globalAlpha = 1; } c.strokeStyle = '#dfe9ea'; c.lineWidth = 2.5; c.strokeRect(px, py, 64, 64); }
    c.fillStyle = 'rgba(30,50,60,.35)'; c.fillRect(x, y + s - 14, s, 14); e.fillStyle = '#000'; e.fillRect(x, y + s - 14, s, 14);
  },
  office(c, e, x, y, s) {
    c.fillStyle = '#ded5c6'; c.fillRect(x, y, s, s); const g = c.createLinearGradient(0, y + 30, 0, y + 100); g.addColorStop(0, '#8fb0b8'); g.addColorStop(1, '#3d545c'); c.fillStyle = g; c.fillRect(x, y + 30, s, 66);
    for (let k = 0; k < 4; k++) { if (R() < .36) { e.fillStyle = R.pick(LIT); e.globalAlpha = .4 + R() * .5; e.fillRect(x + k * 32 + 2, y + 30, 28, 66); e.globalAlpha = 1; } c.fillStyle = '#efe8dc'; c.fillRect(x + k * 32 - 2, y + 30, 4, 66); }
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + 26, s, 4); c.fillStyle = '#f2ecdf'; c.fillRect(x, y + 96, s, 6);
  },
  tin(c, e, x, y, s) { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#d9d6cf' : '#bdb9b0'; c.fillRect(x + k * 8, y, 8, s); } c.fillStyle = 'rgba(140,70,30,.16)'; for (let k = 0; k < 7; k++) c.fillRect(x + R() * s, y + R() * 60, 3, 20 + R() * 50); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + s - 3, s, 3); }
};
export const FACADES = Object.keys(cell);

function facade(kind) {
  const ec = document.createElement('canvas'); ec.width = ec.height = 512; const e = ec.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512);
  const map = canvasTex(512, 512, c => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.save(); c.beginPath(); c.rect(i * 128, j * 128, 128, 128); c.clip(); e.save(); e.beginPath(); e.rect(i * 128, j * 128, 128, 128); e.clip(); cell[kind](c, e, i * 128, j * 128, 128); c.restore(); e.restore(); } grain(c, 512, 512, 5000, .07); });
  const em = new THREE.CanvasTexture(ec); em.wrapS = em.wrapT = THREE.RepeatWrapping; em.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true });
}

export const SHOPS = [
  ['شاورما القمر', 'QAMAR SHAWARMA', '#c8342f', '#fff3dc'], ['بن الميناء', 'HARBOR ROAST', '#3c2a20', '#f2d9a8'],
  ['مخبز النور', 'NOOR BAKERY', '#e6a23a', '#4a1f12'], ['صيدلية الحي', 'CORNER PHARMACY', '#0f8b6f', '#ffffff'],
  ['بكسل موبايل', 'PIXEL PHONES', '#3947b8', '#e8f2ff'], ['خياط الحارة', 'OLD LANE TAILOR', '#7c2f56', '#ffe8ee'],
  ['بقالة السلام', 'SALAM GROCERY', '#1f7fa0', '#fff8d8'], ['', '', '#8d8a82', '#444']];
function shops() {
  const ec = document.createElement('canvas'); ec.width = ec.height = 1024; const e = ec.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 1024);
  const map = canvasTex(1024, 1024, c => SHOPS.forEach(([ar, en, bg, fg], k) => {
    const x = (k % 2) * 512, y = (k >> 1) * 256; c.fillStyle = '#d8cdb8'; c.fillRect(x, y, 512, 256);
    if (!en) { for (let q = 0; q < 28; q++) { c.fillStyle = q % 2 ? '#a7a49b' : '#8f8c84'; c.fillRect(x + 20, y + 24 + q * 8, 472, 8); } c.strokeStyle = '#d6455f'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.arc(x + 170, y + 140, 46, .6, 5.2); c.stroke(); c.strokeStyle = '#2aa3a0'; c.beginPath(); c.moveTo(x + 250, y + 180); c.bezierCurveTo(x + 280, y + 70, x + 320, y + 220, x + 400, y + 100); c.stroke(); return; }
    c.fillStyle = '#26323a'; c.fillRect(x + 12, y + 74, 488, 170); const g = c.createLinearGradient(0, y + 74, 0, y + 244); g.addColorStop(0, '#f7dca4'); g.addColorStop(1, '#8a6a44'); c.fillStyle = g; c.fillRect(x + 18, y + 80, 330, 140);
    for (let s = 0; s < 3; s++) { c.fillStyle = '#5b4632'; c.fillRect(x + 18, y + 118 + s * 36, 330, 4); for (let q = 0; q < 20; q++) { c.fillStyle = `hsl(${R() * 360},45%,${40 + R() * 30}%)`; const h = 12 + R() * 16; c.fillRect(x + 24 + q * 16, y + 118 + s * 36 - h, 11, h); } }
    c.fillStyle = '#3a4a52'; c.fillRect(x + 368, y + 80, 118, 164); c.fillStyle = '#ffe3b0'; c.fillRect(x + 378, y + 90, 98, 120); c.fillStyle = '#3a4a52'; c.fillRect(x + 424, y + 84, 6, 160);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(x + 60, y + 220); c.lineTo(x + 160, y + 80); c.lineTo(x + 210, y + 80); c.lineTo(x + 110, y + 220); c.fill();
    e.fillStyle = '#b88848'; e.fillRect(x + 18, y + 80, 330, 140); e.fillRect(x + 378, y + 90, 98, 120);
    for (const q of [c, e]) { q.fillStyle = bg; q.fillRect(x + 6, y + 6, 500, 62); q.fillStyle = fg; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '38px Lalezar, sans-serif'; q.direction = 'rtl'; q.fillText(ar, x + 385, y + 40); q.direction = 'ltr'; q.font = '30px Lalezar, sans-serif'; q.fillText(en, x + 155, y + 40, 280); }
  }), false);
  const em = new THREE.CanvasTexture(ec); em.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true });
}
function boards() {
  const ads = [['#0f6f78', '#ffe9c4', 'QAMAR BAY FM', 'صوت المدينة'], ['#d6455f', '#fff', 'ZAHRA COLA', 'برد يومك'], ['#f0b45a', '#3a1626', 'VOTE NOBODY', 'صوّت لأحدٍ ما'], ['#2b2550', '#ffd9e0', 'MOONLIGHT FERRY', 'العبّارة الليلية']];
  const map = canvasTex(1024, 512, c => ads.forEach(([bg, fg, en, ar], k) => {
    const x = (k % 2) * 512, y = (k >> 1) * 256; c.save(); c.beginPath(); c.rect(x, y, 512, 256); c.clip(); c.fillStyle = bg; c.fillRect(x, y, 512, 256); c.fillStyle = 'rgba(255,255,255,.14)'; for (let q = 0; q < 6; q++) { c.beginPath(); c.arc(x + 430, y + 200, 40 + q * 44, 0, TAU); c.fill(); }
    c.fillStyle = fg; c.font = '66px Lalezar, sans-serif'; c.textBaseline = 'middle'; c.fillText(en, x + 30, y + 90, 450); c.font = '54px Lalezar, sans-serif'; c.direction = 'rtl'; c.textAlign = 'right'; c.fillText(ar, x + 480, y + 180); c.direction = 'ltr'; c.textAlign = 'left'; c.restore();
  }), false);
  return new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true });
}

export function makeMaterials() {
  const M = {}; for (const k of FACADES) M[k] = facade(k); M.shop = shops(); M.board = boards();
  M.road = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#6d6a68'; c.fillRect(0, 0, w, h); grain(c, w, h, 26000, .16); c.strokeStyle = 'rgba(30,28,28,.35)'; c.lineWidth = 2; for (let k = 0; k < 5; k++) { let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 9; q++) c.lineTo(x += R.range(-30, 30), y += R.range(-10, 40)); c.stroke(); } for (let k = 0; k < 4; k++) { c.fillStyle = `rgba(40,38,38,${.08 + R() * .1})`; c.fillRect(R() * w, R() * h, 60 + R() * 90, 40 + R() * 70); } }) });
  M.pave = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#cfc6b6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(${R() < .5 ? '110,95,75' : '255,250,240'},${R() * .18})`; c.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); } c.strokeStyle = 'rgba(90,80,66,.5)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } grain(c, w, h, 5000, .1); }) });
  M.grass = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#8b9a55'; c.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { c.fillStyle = `hsla(${62 + R() * 30},${30 + R() * 20}%,${32 + R() * 26}%,.5)`; c.fillRect(R() * w, R() * h, 1.5, 4); } }) });
  M.sand = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8cf9f'; c.fillRect(0, 0, w, h); grain(c, w, h, 12000, .12, '255,245,220', '120,85,40'); c.strokeStyle = 'rgba(150,110,60,.13)'; for (let y = 6; y < h; y += 13) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / w * TAU * 2 + y) * 4); c.stroke(); } }) });
  M.prop = new THREE.MeshLambertMaterial({ vertexColors: true });
  M.mark = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.leaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  M.wind = { value: 0 }; M.gust = { value: 1 };
  M.leaf.onBeforeCompile = s => { s.uniforms.wind = M.wind; s.uniforms.gust = M.gust; s.vertexShader = 'uniform float wind,gust;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=uv.x*gust;transformed.x+=sin(wind*1.7+position.x*.4+position.z*.3)*.16*sw;transformed.y+=sin(wind*2.3+position.z*.7)*.08*sw;'); };
  return M;
}
