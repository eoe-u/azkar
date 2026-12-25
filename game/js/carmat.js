// Car materials. The atlas rides on a clearcoat paint: colour and cut-outs in one texture,
// surface normal, roughness and paint mask in the other, driver's door in the third.
import * as THREE from 'three';

// What the street really looks like around the car, captured live (post.js). Paint, glass and chrome read from it.
export const RU = { tR: { value: null }, kR: { value: 0 }, cR: { value: new THREE.Vector3() }, gR: { value: 1 } };
const RF = 'uniform samplerCube tR;uniform float kR,gR;uniform vec3 cR;\nfloat rK(vec3 vp){vec3 w=cameraPosition+(vec4(-vp,0.)*viewMatrix).xyz;return kR*(1.-smoothstep(45.,95.,distance(w,cR)));}\nvec3 rC(vec3 V,vec3 N,float lod){vec3 r=(vec4(reflect(-V,N),0.)*viewMatrix).xyz;return textureLod(tR,r,lod).rgb*gR;}\n';
const bind = s => Object.assign(s.uniforms, RU), MAPS = THREE.ShaderChunk.lights_fragment_maps;
// one material for rubber, plastic, chrome and leather: roughness and metalness ride in the uv channel
export function finishMat() { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { bind(s); s.vertexShader = 'varying vec2 vFin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=uv;'); s.fragmentShader = 'varying vec2 vFin;\n' + RF + s.fragmentShader.replace('#include <lights_fragment_maps>', MAPS + '\n{float k=rK(vViewPosition);if(k>0.)radiance=mix(radiance,rC(geometryViewDir,geometryNormal,material.roughness*7.),k*(1.-smoothstep(.45,.7,material.roughness)));}').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFin.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFin.y;'); }; return m; }

// metallic paint keeps its colour in the reflection; solid white, black, red and yellow do not
const flake = c => { const h = {}; new THREE.Color(c).getHSL(h); return h.l > .8 || h.l < .012 || h.s > .72 ? 0 : .62; };
function skin(tex, color) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    bind(s); s.uniforms.uM = { value: flake(color) }; s.uniforms.tA = { value: tex.a }; s.uniforms.tB = { value: tex.b }; s.uniforms.tD = { value: tex.d }; s.vertexShader = 'attribute float part;varying float vPart;varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=uv;vPart=part;');
    s.fragmentShader = RF + 'uniform float uM;uniform sampler2D tA,tB,tD;varying float vPart;varying vec2 vAt;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 aA=texture2D(tA,vAt),aB=texture2D(tB,vAt);float cutA=clamp((aA.a-.5)/max(fwidth(aA.a),1e-4)+.5,0.,1.);if(cutA<.02)discard;
        if(vPart>.5&&vPart<2.5){float dr=texture2D(tD,vAt).r;if(vPart>1.5?dr<.5:dr>.5)discard;}float pm=aB.a,inn=gl_FrontFacing?0.:1.;vec3 base=diffuseColor.rgb;float ink=smoothstep(.55,1.,1.-pm);diffuseColor.rgb=aA.rgb*mix(base,vec3(1.),ink);float mt=ink*smoothstep(.2,.32,min(aA.r,min(aA.g,aA.b)));mt*=1.-inn;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.145,.135),inn);diffuseColor.a=cutA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(aB.b,roughness,pm),.85,inn);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(mt,uM*pm*(1.-inn));')
      .replace('#include <lights_fragment_maps>', MAPS + `\n{float k=rK(vViewPosition)*(1.-inn);if(k>0.){clearcoatRadiance=mix(clearcoatRadiance,rC(geometryViewDir,geometryClearcoatNormal,.0),k);radiance=mix(radiance,rC(geometryViewDir,geometryNormal,4.),k);}}`)
      .replace('#include <normal_fragment_maps>', `if(inn<.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vAt),s1=dFdy(vAt);vec3 N=normal,c1=cross(q1,N),c0=cross(N,q0);vec3 T=c1*s0.x+c0*s1.x,Bt=c1*s0.y+c0*s1.y;float dt=max(dot(T,T),dot(Bt,Bt)),sc=dt==0.?0.:inversesqrt(dt);vec2 nx=aB.rg*2.-1.;nx*=step(.012,length(nx));normal=normalize(T*nx.x*sc+Bt*nx.y*sc+N*sqrt(max(0.,1.-dot(nx,nx))));}`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-inn)*mix(.35*(1.-smoothstep(.3,.6,aB.b)),1.,pm);');
  }; m.customProgramCacheKey = () => 'carskin'; return m;
}
const S = {}; // shared by every car
export function shared() {
  if (S.trim) return S; const L = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }); S.trim = finishMat(); S.cab = finishMat(); S.cab.color.setScalar(1.9);
  // glass: a dark tint that turns into a mirror towards the edges
  const pane = (tint, gain) => { const m = new THREE.MeshStandardMaterial({ color: '#0a1214', roughness: .03, metalness: 0, transparent: true, opacity: tint, side: THREE.DoubleSide, depthWrite: false }); m.onBeforeCompile = s => { bind(s); s.uniforms.gG = { value: gain }; s.fragmentShader = RF + 'uniform float gG;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{vec3 V=normalize(vViewPosition),N=normalize(normal);float f=(.045+.955*pow(1.-clamp(abs(dot(N,V)),0.,1.),5.))*gG,k=rK(vViewPosition);vec3 rr=mix(radiance,rC(V,N,.0),k);rr=mix(vec3(dot(rr,vec3(.25,.6,.15))),rr,.6);float al=opacity+f*(1.-opacity);outgoingLight=(diffuseColor.rgb*.06*opacity+rr*f+reflectedLight.directSpecular*gG)/max(al,.02);diffuseColor.a=al;}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'pane'; return m; }; S.glass = pane(.6, 1.2); S.clear = pane(.08, .5); S.cover = pane(0, 1.3); Object.assign(S.cover, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  S.hOff = new THREE.MeshStandardMaterial({ color: '#c3cace', roughness: .06, metalness: .85, side: THREE.DoubleSide }); S.hOn = L('#fff3d6', 2.4); S.day = L('#eef4ff', 2.1); S.tOff = new THREE.MeshStandardMaterial({ color: '#960f15', roughness: .15, side: THREE.DoubleSide }); S.tOn = L('#d3201f', 1); S.tBrake = L('#ff3a2e', 2.6); S.tRev = L('#fff4e4', 1.8); S.turn = L('#ff9412', 3); S.red = L('#ff2020', 1); S.blue = L('#2a5cff', 1); return S;
}
export function carMats(T, tex) { const P = {}; return Object.assign(Object.create(shared()), { paint: c => P[c] ||= skin(tex, c) }); }
