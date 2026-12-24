// Sky dome, sun and moon, clouds, sea, rain and the day/night cycle.
import * as THREE from 'three';
import { texture } from './textures.js';
import { lerp, clamp, smooth, rand, TAU } from './core.js';

const KEY = [ // hour, zenith, horizon, sun colour, sun power, ambient sky, ambient ground, ambient power
  [0, '#070b24', '#1d2448', '#9fb4ff', 1.1, '#7384c4', '#4a4468', 1.35], [4.8, '#0c1236', '#3a3560', '#9fb4ff', .9, '#7384c4', '#4a4468', 1.3], [6.2, '#3d5a9c', '#ff9d73', '#ffb27a', 1.5, '#a9a8d8', '#8a6a5a', 1.15],
  [8.5, '#2c6fbd', '#a8cbdc', '#ffe2b4', 3.7, '#cfe2ff', '#a8906c', 1.35], [13, '#1f68b8', '#9ccbe0', '#fff0d6', 4.0, '#d4e6ff', '#b09a74', 1.4], [16.5, '#2f6fb0', '#e6cba4', '#ffd390', 3.6, '#d6dcf2', '#b08f66', 1.3],
  [18.6, '#4a4f96', '#ff8a62', '#ff9a5c', 2.2, '#b79fce', '#94604e', 1.15], [19.8, '#1b2458', '#86638f', '#a58bd0', .6, '#8d8ac4', '#5b4a66', 1.15], [21, '#0a0f2e', '#27305c', '#9fb4ff', 1.1, '#7384c4', '#4a4468', 1.35], [24, '#070b24', '#1d2448', '#9fb4ff', 1.1, '#7384c4', '#4a4468', 1.35]
].map(k => k.map((v, i) => typeof v === 'string' ? new THREE.Color(v) : v));

export class Sky {
  constructor(scene, quality) {
    this.scene = scene; this.hour = 16.8; this.wet = 0; this.rainT = 0; this.nextRain = 150; this.flash = 0; this.sunDir = new THREE.Vector3(0, 1, 0); this.zen = new THREE.Color(); this.hor = new THREE.Color();
    const u = this.u = { zen: { value: this.zen }, hor: { value: this.hor }, sun: { value: new THREE.Vector3() }, moon: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, night: { value: 0 }, wet: { value: 0 }, t: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      varying vec3 d;uniform vec3 zen,hor,sun,moon,sunC;uniform float night,wet,t;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,y),.62));
        float s=max(dot(v,sun),0.);c+=sunC*(pow(s,900.)*6.+pow(s,24.)*.28+pow(s,4.)*.13)*(1.-night)*(1.-wet*.85);
        if(night>.01){vec2 q=v.xz/(v.y+.35)*90.;float r=h(floor(q));float st=step(.988,r)*smoothstep(.5,.1,length(fract(q)-.5));c+=st*night*(.5+.5*sin(t*2.+r*900.))*(1.-wet)*smoothstep(.02,.25,v.y);
          float m=dot(v,moon);float disc=smoothstep(.9966,.9969,m);vec2 mp=(v.xy-moon.xy)*55.;float cr=.78+.3*fb(mp*1.4+3.);c=mix(c,vec3(1.05,.98,.84)*cr*1.25,disc*night);c+=vec3(.55,.55,.75)*pow(max(m,0.),160.)*.55*night;}
        if(v.y>.01){vec2 q=v.xz/(v.y+.12)*1.15+t*.006;float f=fb(q);float cl=smoothstep(mix(.52,.22,wet),mix(.82,.6,wet),f)*smoothstep(.0,.2,v.y);float li=fb(q+sun.xz*.18);vec3 cc=mix(mix(hor,vec3(1.),.55)*(1.-night*.85),mix(zen,hor,.5)*.8,clamp((li-.35)*1.7,0.,1.));cc=mix(cc,mix(hor,vec3(.42,.45,.5)*(1.-night*.8),.75),wet*.8);c=mix(c,cc,cl*.88);}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 2000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...u, fogD: { value: .002 }, nm: { value: texture('water_n') || (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; })() } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `
      varying vec3 w;uniform sampler2D nm;uniform vec3 zen,hor,sun,moon,sunC;uniform float night,wet,t,fogD;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float H(vec2 p){return n(p*.22+t*.35)+.55*n(p*.6-t*.5)+.28*n(p*1.7+t*.9);}
      float C(float x){return smoothstep(345.,480.,abs(x))*(26.*sin(x*.0105+.6)+12.*sin(x*.027)-8.);}
      void main(){vec2 p=w.xz;float cw=C(w.x),D=length(w-cameraPosition),e=.25+D*.01,k=1./(1.+D*.012);float a=H(p);vec3 N=normalize(vec3((a-H(p+vec2(e,0)))*k*.8/e*.4,1.,(a-H(p+vec2(0,e)))*k*.8/e*.4));vec2 q=(texture2D(nm,p*.035+t*vec2(.012,.02)).xy+texture2D(nm,p*.11-t*vec2(.03,.014)).xy+texture2D(nm,p*.013+t*.006).xy*1.4)/1.7-1.;N=normalize(N+vec3(q.x,0.,q.y)*mix(.42,.1,clamp(D/260.,0.,1.)));vec3 V=normalize(cameraPosition-w);
        float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 sk=mix(hor,zen,pow(smoothstep(0.,.75,R.y),.62));float dp=smoothstep(262.,330.,w.z-cw);
        vec3 deep=mix(vec3(.10,.52,.52),vec3(.015,.19,.27),dp)*(dot(sunC,vec3(.3))*(1.-night)+.12+(1.-night)*.25);vec3 c=mix(deep,sk,F);
        vec3 L=night>.5?moon:sun;c+=(night>.5?vec3(.7,.75,1.)*.8:sunC*1.6)*pow(max(dot(R,L),0.),180.)*(1.-wet*.9);
        float sh=w.z-cw-268.-sin(w.x*.08+t*.5)*2.-sin(t*.7)*2.5;float fm=smoothstep(2.4,0.,abs(sh))*smoothstep(.3,.7,n(p*1.6+t*.3));c=mix(c,vec3(.95)*(1.-night*.75),fm*.85);
        float al=smoothstep(-1.,8.,sh+1.5)*.35+.6;c=mix(hor,c,exp(-D*D*fogD*fogD));gl_FragColor=vec4(c,sh<-1.5?0.:al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, transparent: true })); this.sea.position.set(0, -.42, 205 + 1000); scene.add(this.sea);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = quality.shadow > 0; const s = this.sun.shadow; s.mapSize.set(quality.shadow || 512, quality.shadow || 512); const r = this.span = quality.span; Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 330 }); s.bias = -.0006; s.normalBias = .06; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.hemi); scene.fog = new THREE.FogExp2('#cde', .0022);
    const N = quality.rain, p = this.drops = new Float32Array(N * 6); this.dv = []; for (let i = 0; i < N; i++) this.dv.push([rand(-22, 22), rand(0, 22), rand(-22, 22), rand(22, 32)]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0ee', transparent: true, opacity: .35, fog: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
  }
  get night() { return this.hour > 12 ? smooth(18.7, 20, this.hour) : 1 - smooth(5.2, 6.5, this.hour); }
  get raining() { return this.wetTarget > 0; }
  setRain(on) { this.wetTarget = on ? 1 : 0; this.rainT = on ? rand(60, 110) : 0; this.nextRain = rand(200, 380); }
  update(dt, focus, cam, audio) {
    this.hour = (this.hour + dt / 38) % 24; // one hour = 38 s, a full day = 15 min
    if (this.wetTarget) { if ((this.rainT -= dt) < 0) this.setRain(false); } else if ((this.nextRain -= dt) < 0) this.setRain(true);
    this.cabin = window.__game?.cabin; this.wet += clamp((this.wetTarget || 0) - this.wet, -dt * .07, dt * .16); const w = this.wet, h = this.hour; let i = 1; while (KEY[i][0] < h) i++; const a = KEY[i - 1], b = KEY[i], t = (h - a[0]) / (b[0] - a[0]);
    const grey = new THREE.Color('#5d6a78'), dim = 1 - this.night * .82; this.zen.lerpColors(a[1], b[1], t).lerp(grey.clone().multiplyScalar(dim * .6), w * .8); this.hor.lerpColors(a[2], b[2], t).lerp(grey.clone().multiplyScalar(dim * 1.1), w * .8);
    const ang = (h - 6) / 12.8 * Math.PI, sd = new THREE.Vector3(Math.cos(ang) * .8, Math.sin(ang), .42).normalize(), md = new THREE.Vector3(-.35, .55, .8).normalize(); const day = h > 5.4 && h < 19.4; this.sunDir.copy(day ? sd : md); if (this.sunDir.y < .12) { this.sunDir.y = .12; this.sunDir.normalize(); }
    this.u.sun.value.copy(sd); this.u.moon.value.copy(md); this.u.night.value = this.night; this.u.wet.value = w; this.u.t.value += dt; this.u.sunC.value.lerpColors(a[3], b[3], t);
    this.sun.color.copy(this.u.sunC.value); const swap = Math.min(smooth(0, .35, Math.abs(h - 5.4)), smooth(0, .35, Math.abs(h - 19.4))); this.sun.intensity = lerp(a[4], b[4], t) * (1 - w * .72) * swap; this.hemi.color.lerpColors(a[5], b[5], t); this.hemi.groundColor.lerpColors(a[6], b[6], t); this.hemi.intensity = lerp(a[7], b[7], t) * lerp(.95, 1.55, this.night) * (1 - w * .1);
    if (w > .8 && Math.random() < dt * .06) { this.flash = 1; audio && audio.thunder(); } this.flash = Math.max(0, this.flash - dt * 3); const fl = this.flash > 0 ? (Math.sin(this.flash * 30) * .5 + .5) * this.flash : 0; this.hemi.intensity += fl * 4;
    const f = this.scene.fog; f.color.copy(this.hor); f.density = lerp(.0017, .0052, w); this.sea.material.uniforms.fogD.value = f.density * .8;
    const sy = Math.round((focus.y || 0) / 2) * 2, q = this.span * 2 / (this.sun.shadow.mapSize.x), sx = Math.round(focus.x / q) * q, sz = Math.round(focus.z / q) * q; this.sun.target.position.set(sx, sy, sz); this.sun.position.set(sx, sy, sz).addScaledVector(this.sunDir, 170); this.dome.position.copy(cam.position);
    this.rain.visible = w > .15; if (this.rain.visible) { this.rain.material.opacity = w * .34; const n = Math.floor(this.dv.length * w), p = this.drops, c = cam.position; for (let k = 0; k < n; k++) { const d = this.dv[k]; d[1] -= d[3] * dt; if (d[1] < -8) { d[0] = rand(-22, 22); d[1] = 14; d[2] = rand(-22, 22); } const dry = this.cabin && d[0] * d[0] + d[2] * d[2] < 9, x = c.x + d[0], y = dry ? -50 : c.y + d[1], z = c.z + d[2], o = k * 6; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + .05; p[o + 4] = y + .55; p[o + 5] = z + .03; } this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true; } void TAU;
  }
}
