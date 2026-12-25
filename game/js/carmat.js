// Car materials. The atlas rides on a clearcoat paint: colour and cut-outs in one texture,
// surface normal, roughness and paint mask in the other, driver's door in the third.
import * as THREE from 'three';

// one material for rubber, plastic, chrome and leather: roughness and metalness ride in the uv channel
export function finishMat() { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vFin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=uv;'); s.fragmentShader = 'varying vec2 vFin;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFin.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFin.y;'); }; return m; }

function skin(tex, color) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    s.uniforms.tA = { value: tex.a }; s.uniforms.tB = { value: tex.b }; s.uniforms.tD = { value: tex.d }; s.vertexShader = 'attribute float part;varying float vPart;varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=uv;vPart=part;');
    s.fragmentShader = 'uniform sampler2D tA,tB,tD;varying float vPart;varying vec2 vAt;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 aA=texture2D(tA,vAt),aB=texture2D(tB,vAt);float cutA=clamp((aA.a-.5)/max(fwidth(aA.a),1e-4)+.5,0.,1.);if(cutA<.02)discard;
        if(vPart>.5&&vPart<2.5){float dr=texture2D(tD,vAt).r;if(vPart>1.5?dr<.5:dr>.5)discard;}float pm=aB.a,inn=gl_FrontFacing?0.:1.;vec3 base=diffuseColor.rgb;float ink=smoothstep(.55,1.,1.-pm);diffuseColor.rgb=aA.rgb*mix(base,vec3(1.),ink);float mt=ink*smoothstep(.2,.32,min(aA.r,min(aA.g,aA.b)));mt*=1.-inn;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.145,.135),inn);diffuseColor.a=cutA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(aB.b,roughness,pm),.85,inn);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mt;')
      .replace('#include <normal_fragment_maps>', `if(inn<.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vAt),s1=dFdy(vAt);vec3 N=normal,c1=cross(q1,N),c0=cross(N,q0);vec3 T=c1*s0.x+c0*s1.x,Bt=c1*s0.y+c0*s1.y;float dt=max(dot(T,T),dot(Bt,Bt)),sc=dt==0.?0.:inversesqrt(dt);vec2 nx=aB.rg*2.-1.;nx*=step(.012,length(nx));normal=normalize(T*nx.x*sc+Bt*nx.y*sc+N*sqrt(max(0.,1.-dot(nx,nx))));}`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-inn)*mix(1.-smoothstep(.3,.6,aB.b),1.,pm);');
  }; m.customProgramCacheKey = () => 'carskin'; return m;
}
const S = {}; // shared by every car
export function shared() {
  if (S.trim) return S; const L = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }); S.trim = finishMat(); S.cab = finishMat(); S.cab.color.setScalar(1.9);
  S.glass = new THREE.MeshStandardMaterial({ color: '#0a1214', roughness: .03, metalness: 0, transparent: true, opacity: .52, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 }); S.clear = new THREE.MeshStandardMaterial({ color: '#0a1214', roughness: .03, metalness: 0, transparent: true, opacity: .10, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: .5 });
  S.cover = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .03, metalness: 0, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  S.hOff = new THREE.MeshStandardMaterial({ color: '#c3cace', roughness: .06, metalness: .85, side: THREE.DoubleSide }); S.hOn = L('#fff3d6', 2.4); S.tOff = new THREE.MeshStandardMaterial({ color: '#8a0f14', roughness: .15, side: THREE.DoubleSide }); S.tOn = L('#d3201f', 1); S.tBrake = L('#ff3a2e', 2.6); S.tRev = L('#fff4e4', 1.8); S.turn = L('#ff9412', 3); S.red = L('#ff2020', 1); S.blue = L('#2a5cff', 1); return S;
}
export function carMats(T, tex) { const P = {}; return Object.assign(Object.create(shared()), { paint: c => P[c] ||= skin(tex, c) }); }
