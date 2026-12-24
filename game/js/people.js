// Loads the sculpted people: geometry in a compact binary, posed by the same 17 bones as everything else.
import * as THREE from 'three';

const G = {}, T = {}, M = {};
const tex = async (f, srgb = true) => { if (f in T) return T[f]; const t = await new THREE.TextureLoader().loadAsync('people/' + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return T[f] = t; };

// models are base64 text, because artifact visitors on a public link are not served .bin files
async function bin(name) {
  const s = await fetch(`people/${name}.txt`).then(r => { if (!r.ok) throw Error(name); return r.text(); }), b = (Uint8Array.fromBase64?.(s) || Uint8Array.from(atob(s), c => c.charCodeAt(0))).buffer, hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl;
  const take = (C, n) => { const a = new C(b, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; }, g = new THREE.BufferGeometry(), A = (k, a, s, z = false) => g.setAttribute(k, new THREE.BufferAttribute(a, s, z));
  A('position', take(Float32Array, h.n * 3), 3); h.u16 ? A('uv', take(Uint16Array, h.n * 2), 2, true) : A('uv', take(Float32Array, h.n * 2), 2); A('normal', take(Int8Array, h.n * 4), 4, true); A('skinIndex', take(Uint8Array, h.n * 4), 4); A('skinWeight', take(Uint8Array, h.n * 4), 4, true);
  g.setIndex(new THREE.BufferAttribute(take(h.big ? Uint32Array : Uint16Array, h.i), 1)); if (h.morph) { g.morphAttributes.position = [new THREE.BufferAttribute(take(Float32Array, h.n * 3), 3)]; g.morphTargetsRelative = true; }
  g.userData = { inv: h.inv.map(m => new THREE.Matrix4().set(...m, 0, 0, 0, 1)), names: h.mats || [] }; if (h.mats) for (const [s, c, m] of h.groups) g.addGroup(s, c, m); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .1, 0), 2.4);
  if (h.near) { const f = new THREE.BufferGeometry(), ix = g.index.array; for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(new THREE.BufferAttribute(ix.slice(h.near), 1)); g.setIndex(new THREE.BufferAttribute(ix.slice(0, h.near), 1)); f.boundingSphere = g.boundingSphere; g.userData.far = f; g.userData.fem = h.fem; } return g;
}

// skin lets a little red light through where it turns away from the eye
const flesh = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float sss=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5);outgoingLight+=diffuseColor.rgb*vec3(.55,.16,.08)*sss*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse);\n#include <opaque_fragment>'); }; return m; };
// hair cards are lit as one volume and swing with the head
export const sway = { value: new THREE.Vector3() };
const tress = m => { m.onBeforeCompile = s => { s.uniforms.sway = sway; s.vertexShader = 'uniform vec3 sway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fr=1.-uv.y;transformed+=sway*fr*fr*(.7+.6*sin(position.x*190.+position.z*130.));'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; return m; };
const std = o => new THREE.MeshStandardMaterial(o);

function straw() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c99a63'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { g.fillStyle = (x + y) % 16 ? '#dbb079' : '#a87a48'; g.fillRect(x + 1, y + 1, 6, 6); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export async function loadHero() {
  const [head, headN, body, eye, hair, shell, lash] = await Promise.all([tex('head.jpg'), tex('head_n.jpg', false), tex('body.jpg'), tex('eye.jpg'), tex('hair.webp'), tex('hair_o.jpg'), tex('lash.webp')]);
  Object.assign(M, {
    face: flesh(std({ map: head, normalMap: headN, roughness: .56 })), eye: std({ map: eye, roughness: .1, envMapIntensity: .35 }), lash: std({ map: lash, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }), shell: std({ map: shell, roughness: .66 }),
    hair: tress(std({ map: hair, alphaTest: .36, side: THREE.DoubleSide, roughness: .62 })), frame: std({ color: '#17130f', roughness: .28 }), lens: new THREE.MeshBasicMaterial({ color: '#c8dce4', transparent: true, opacity: .012, depthWrite: false }), hat: std({ map: straw(), side: THREE.DoubleSide, roughness: .9 }),
    skin: flesh(std({ map: body, roughness: .58 })), strap: std({ color: '#1b1c20', roughness: .6 }), steel: std({ color: '#b9bec4', roughness: .25, metalness: .9 }), dial: std({ color: '#0b0f16', roughness: .1 })
  }); M.side = M.hair.clone(); tress(M.side); M.hat.visible = false;
  await Promise.all([bin('head').then(g => { G.head = g; g.userData.mats = g.userData.names.map(n => M[n]); }), ...['polo', 'night', 'beach'].map(async k => { const [g, c, n, s] = await Promise.all([bin(k), tex(k + '.jpg'), tex(k + '_n.jpg', false), tex(k + '_shoe.jpg')]); const own = { cloth: std({ map: c, normalMap: n, roughness: .88, side: THREE.DoubleSide }), shoe: std({ map: s, roughness: .55 }) }; g.userData.mats = g.userData.names.map(q => own[q] || M[q]); G[k] = g; })]);
}
// what the rest of the game needs from a head: hat, glasses, eyelids
export function headParts(mesh) { const see = (...n) => ({ set visible(v) { n.forEach(k => { M[k].visible = v; }); }, get visible() { return M[n[0]].visible; } }); return { userData: { hat: see('hat'), glasses: see('frame', 'lens'), hair: see('hair', 'shell'), blink: v => { mesh.morphTargetInfluences[0] = v; } } }; }

// ---- everyone else: one texture and one draw call each, with a lighter copy for the distance
const FOLK = ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7'];
export const loadFolk = () => Promise.all([...FOLK, 'cop', 'thug', 'samir'].map(async k => { const [g, t] = await Promise.all([bin(k), tex(k + '.webp')]); g.userData.mats = std({ map: t, alphaTest: .4, roughness: .78, side: THREE.DoubleSide }); G[k] = g; }));
let list = null;
export const crowd = () => list ||= FOLK.map((k, i) => ({ geo: G[k], fem: G[k].userData.fem, h: (G[k].userData.fem ? .925 : .97) + (i * 7 % 10) * .006 }));
export const person = k => G[k];
