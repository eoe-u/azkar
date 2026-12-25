// Final image: multisampled HDR render, contact shadows (ambient occlusion), bloom, filmic grade.
import * as THREE from 'three';
import { RU } from './carmat.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
// one broken pixel must not spread through the glow: numbers that are not finite become 0 (bit test, compilers cannot drop it)
const OK = 'vec3 ok(vec3 c){uvec3 e=floatBitsToUint(c)&0x7f800000u;return vec3(e.x==0x7f800000u?0.:c.x,e.y==0x7f800000u?0.:c.y,e.z==0x7f800000u?0.:c.z);}\n';
export class Post {
  constructor(R) {
    this.R = R; this.on = true; this.ao = true; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    const H = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.a1 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.a2 = this.a1.clone(); this.b = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, H));
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), D = { value: this.rt.depthTexture }, near = this.near = { value: .12 }, far = this.far = { value: 1900 }, P = this.pr = { value: new THREE.Vector2() }, LIN = 'uniform highp sampler2D d;uniform float n,f;float Z(vec2 p){return n*f/(f-texture2D(d,p).x*(f-n));}';
    this.mA = m(LIN + `uniform vec2 pr,px;
      vec3 V(vec2 p,float z){return vec3((p*2.-1.)*pr*z,-z);}
      float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float z=Z(v);if(z>90.){gl_FragColor=vec4(1.);return;}vec3 P=V(v,z);
        vec3 l=V(v-vec2(px.x,0.),Z(v-vec2(px.x,0.))),r=V(v+vec2(px.x,0.),Z(v+vec2(px.x,0.))),b=V(v-vec2(0.,px.y),Z(v-vec2(0.,px.y))),t=V(v+vec2(0.,px.y),Z(v+vec2(0.,px.y)));
        vec3 dx=abs(l.z-P.z)<abs(r.z-P.z)?P-l:r-P,dy=abs(b.z-P.z)<abs(t.z-P.z)?P-b:t-P,N=normalize(cross(dx,dy));
        float o=0.,a=ig(gl_FragCoord.xy)*6.2832,R=.75;for(int i=0;i<10;i++){float k=(float(i)+.5)/10.,q=a+float(i)*2.3999;vec2 s=v+vec2(cos(q),sin(q))*sqrt(k)*min(R/z,.35)/pr*.5;float sz=Z(s);vec3 e=V(s,sz)-P;float L2=dot(e,e);o+=max(dot(N,e)-.012*z*.12-.012,0.)/(L2+.02)*step(L2,R*R*1.6);}
        gl_FragColor=vec4(vec3(clamp(1.-o*.15,0.,1.)),1.);}`, { d: D, n: near, f: far, pr: P, px: this.px = { value: new THREE.Vector2() } });
    this.mB = m(LIN + 'uniform sampler2D t;uniform vec2 dr;void main(){float z=Z(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 p=v+dr*float(i);float k=exp(-float(i*i)*.12)*max(0.,1.-abs(Z(p)-z)/(z*.03+.05));s+=texture2D(t,p).r*k;w+=k;}gl_FragColor=vec4(vec3(w>0.?s/w:1.),1.);}', { d: D, n: near, f: far, t: { value: null }, dr: { value: new THREE.Vector2() } });
    this.mD = m(OK + 'uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=(ok(texture2D(t,v+p*vec2(-1.,-1.)).rgb)+ok(texture2D(t,v+p*vec2(1.,-1.)).rgb)+ok(texture2D(t,v+p*vec2(-1.,1.)).rgb)+ok(texture2D(t,v+p).rgb))*.25;c=min(c,vec3(12.));float l=max(c.r,max(c.g,c.b));if(th>0.)c*=smoothstep(th,th*2.2,l);gl_FragColor=vec4(c,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mU = m('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=(texture2D(t,v+vec2(p.x,0.)).rgb+texture2D(t,v-vec2(p.x,0.)).rgb+texture2D(t,v+vec2(0.,p.y)).rgb+texture2D(t,v-vec2(0.,p.y)).rgb)*2.;c+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb;gl_FragColor=vec4(c/16.*.85,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } }); this.mU.blending = THREE.AdditiveBlending;
    this.mF = m(OK + LIN + `uniform sampler2D t,a,b;uniform float ao,bl,tm,ca,ct;uniform vec2 pr;uniform mat4 cm;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 c=ok(texture2D(t,v).rgb);if(ao>0.){float z=Z(v),o=mix(texture2D(a,v).r,1.,smoothstep(30.,85.,z));c*=mix(1.,o,ao);}
        if(ca>0.){float z=Z(v);if(z<700.){vec2 w=(cm*vec4((v*2.-1.)*pr*z,-z,1.)).xz*.0062+vec2(-ct*.021,ct*.012);c*=mix(vec3(1.),vec3(.66,.70,.78),ca*smoothstep(700.,250.,z)*smoothstep(.46,.68,N(w)*.68+N(w*2.7+4.)*.32));}} // clouds pass over the land
        c+=texture2D(b,v).rgb*bl;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 g=gl_FragColor.rgb;float l=dot(g,vec3(.3,.59,.11));g=mix(vec3(l),g,1.1);g=mix(g,g*g*(3.-2.*g),.22);g+=mix(vec3(-.004,.004,.014),vec3(.014,.004,-.012),smoothstep(.15,.8,l));
        vec2 q=(v-.5)*vec2(1.05,1.);g*=1.-smoothstep(.32,.85,length(q))*.26;g+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(g,1.);}`, { d: D, n: near, f: far, t: { value: this.rt.texture }, a: { value: this.a1.texture }, b: { value: this.b[0].texture }, ao: { value: 1 }, bl: { value: .1 }, tm: { value: 0 }, ca: { value: 0 }, ct: { value: 0 }, pr: P, cm: { value: new THREE.Matrix4() } }); this.mF.toneMapped = true;
  }
  size(w, h) { this.rt.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.a1.setSize(a, b); this.a2.setSize(a, b); this.px.value.set(1 / a, 1 / b); let x = a, y = b; for (const t of this.b) { t.setSize(x, y); x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); } this.w = w; this.h = h; }
  pass(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  render(scene, camera, night = 0, cloud = 0, time = 0) {
    const R = this.R; if (!this.on) { R.setRenderTarget(null); R.render(scene, camera); return; }
    R.setRenderTarget(this.rt); R.render(scene, camera); const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const T = Math.tan(camera.fov * Math.PI / 360); this.pr.value.set(T * camera.aspect, T); this.near.value = camera.near; this.far.value = camera.far;
    if (this.ao) { this.pass(this.mA, this.a2); const u = this.mB.uniforms; u.t.value = this.a2.texture; u.dr.value.set(this.px.value.x, 0); this.pass(this.mB, this.a1); u.t.value = this.a1.texture; u.dr.value.set(0, this.px.value.y); this.pass(this.mB, this.a2); }
    const B = this.b, d = this.mD.uniforms; let src = this.rt; B.forEach((t, i) => { d.t.value = src.texture; d.p.value.set(.5 / src.width, .5 / src.height); d.th.value = i ? 0 : 1 - night * .25; this.pass(this.mD, t); src = t; }); const au = R.autoClear; R.autoClear = false; for (let i = B.length - 1; i > 0; i--) { const u = this.mU.uniforms; u.t.value = B[i].texture; u.p.value.set(1 / B[i].width, 1 / B[i].height); this.pass(this.mU, B[i - 1]); } R.autoClear = au;
    const f = this.mF.uniforms; f.a.value = this.a2.texture; f.ao.value = this.ao ? 1 : 0; f.bl.value = .1 + night * .07; f.ca.value = cloud; f.ct.value = time; f.cm.value.copy(camera.matrixWorld); f.tm.value = (f.tm.value + 1.7) % 97; this.pass(this.mF, null); R.shadowMap.autoUpdate = sh;
  }
}

// Reflections: the live sky plus a rough skyline, filtered for every roughness level.
// the street around the car, one side of the cube each frame, so paint and glass show what is really there
export class Street {
  constructor(R, scene, size) { this.R = R; this.scene = scene; this.f = 0; this.n = 0; this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cc = new THREE.CubeCamera(.4, 1700, this.rt); for (const c of this.cc.children) c.layers.set(3); this.pos = new THREE.Vector3(1e9, 0, 0); RU.tR.value = this.rt.texture; }
  // what can appear in the paint: the sky, the ground and whatever stands within a block; thousands of small props stay out
  collect() { const L = this.L = [], s = new THREE.Sphere(); this.scene.updateMatrixWorld(); this.scene.traverse(q => { if (q.isLight || q.material?.isShaderMaterial && q.isMesh) q.layers.enable(3); else if (q.isMesh) { const G = q.geometry; if (q.userData.refl !== undefined) { if (q.userData.refl) q.layers.enable(3); return; } if (q.isInstancedMesh) { if (!q.boundingSphere) q.computeBoundingSphere(); s.copy(q.boundingSphere); if (s.radius > 200 || q.count > 900) return; } else { if (!G.boundingSphere) G.computeBoundingSphere(); s.copy(G.boundingSphere); } s.applyMatrix4(q.matrixWorld); L.push({ q, x: s.center.x, z: s.center.z, r: s.radius }); } }); }
  sort(p) { for (const o of this.L) { const d = Math.hypot(o.x - p.x, o.z - p.z) - o.r; d < 45 ? o.q.layers.enable(3) : o.q.layers.disable(3); } }
  face(f, p) { const R = this.R, cc = this.cc, a = R.shadowMap.autoUpdate, b = R.getRenderTarget(); if (cc.coordinateSystem !== R.coordinateSystem) { cc.coordinateSystem = R.coordinateSystem; cc.updateCoordinateSystem(); } cc.position.copy(p); cc.updateMatrixWorld(); R.shadowMap.autoUpdate = false; this.rt.texture.generateMipmaps = f === 5; R.setRenderTarget(this.rt, f); R.render(this.scene, cc.children[f]); R.setRenderTarget(b); R.shadowMap.autoUpdate = a; }
  update(p, every = 1) { RU.cR.value.copy(p); if (p.distanceTo(this.pos) > 25) { this.sort(p); for (let i = 0; i < 6; i++) this.face(i, p); } else if (++this.n % every === 0) { if (!this.f) this.sort(p); this.face(this.f, p); this.f = (this.f + 1) % 6; } this.pos.copy(p); RU.kR.value = 1; }
}
export class Env {
  constructor(R, scene, sky) {
    this.pm = new THREE.PMREMGenerator(R); this.scene = scene; this.t = 0; const s = this.s = new THREE.Scene(); this.sky = sky; const d = this.dome = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), sky.dome.material); s.add(d);
    this.gr = new THREE.MeshBasicMaterial({ color: '#555' }); const g = new THREE.Mesh(new THREE.CircleGeometry(78, 24).rotateX(-Math.PI / 2), this.gr); g.position.y = -2; s.add(g); this.bm = []; for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, h = 5 + (k * 7 % 11) * 1.5, m = new THREE.MeshBasicMaterial(), b = new THREE.Mesh(new THREE.BoxGeometry(9, h, 6), m); if (k % 6 === 5) continue; m.userData.k = .55 + (k * 5 % 7) / 14; this.bm.push(m); b.position.set(Math.sin(a) * 42, h / 2 - 2, Math.cos(a) * 42); b.lookAt(0, h / 2 - 2, 0); s.add(b); }
  }
  update(dt, force) { if ((this.t -= dt) > 0 && !force) return; this.t = 4; const S = this.sky, l = S.hemi.color.clone().multiplyScalar(S.hemi.intensity * .16).add(S.sun.color.clone().multiplyScalar(S.sun.intensity * .11)), o0 = this.l0; if (o0 && !force && Math.abs(l.r - o0.r) + Math.abs(l.g - o0.g) + Math.abs(l.b - o0.b) < .035 * (o0.r + o0.g + o0.b) + .004 && Math.abs(S.hour - this.h0) < 1.2) return; this.l0 = l.clone(); this.h0 = S.hour; this.gr.color.copy(l).multiplyScalar(.42); for (const m of this.bm) m.color.copy(l).multiplyScalar(m.userData.k); const o = this.rt; this.rt = this.pm.fromScene(this.s, .015, .1, 200); this.scene.environment = this.rt.texture; o?.dispose(); }
}
