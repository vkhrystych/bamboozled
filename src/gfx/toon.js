import * as THREE from 'three';
// One cel-shaded look for the whole game. Every platform owns a "soft" uniform set; the vertex shader
// pushes a dent under the pogo tip, raises a rim around it, squashes, shears and ripples the whole thing.

const ramp = (() => { const n = 256, d = new Uint8Array(n); const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let i = 0; i < n; i++) { const x = i / (n - 1); d[i] = 255 * (0.12 + 0.36 * ss(0.44, 0.475, x) + 0.52 * ss(0.62, 0.66, x)); }
  const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();

export const INK = new THREE.Color(0x14101c);
export const shared = { uTime: { value: 0 }, uRim: { value: new THREE.Color(0xfff0d8) }, uInk: { value: INK } };

// grove only: stalks and leaves thin out along the line from the camera to the hero
export const uFocus = { value: new THREE.Vector3() };
const THIN = { stalk: 'vec3 ax=(instanceMatrix*vec4(0.,position.y,0.,1.)).xyz; transformed.xz*=opened(ax,.7,2.);', leaf: 'transformed*=opened(instanceMatrix[3].xyz,2.6,4.8);' }, OPENED = `uniform vec3 uFocus; float opened(vec3 w,float a,float b){ vec3 d=uFocus-cameraPosition; float t=clamp(dot(w-cameraPosition,d)/dot(d,d),0.,.95); return smoothstep(a,b,length(w-cameraPosition-d*t)); }\n`;

export function softUniforms(bot = -1, top = 1, r = 0.75) {
  return { uDent: { value: new THREE.Vector4(0, 0, 0, 0) }, uDentR: { value: r }, uSq: { value: new THREE.Vector4() }, uRip: { value: new THREE.Vector4(0, 0, 5, 0) }, uHop: { value: new THREE.Vector2(0, 9) }, uYr: { value: new THREE.Vector2(bot, top) } };
}
const DFM = /* glsl */`
uniform vec4 uDent; uniform float uDentR; uniform vec4 uSq; uniform vec4 uRip; uniform vec2 uHop; uniform vec2 uYr;
vec3 dfm(vec3 p){
  float H=max(uYr.y-uYr.x,.01), h=clamp((p.y-uYr.x)/H,0.,1.3), d=length(p.xz-uDent.xz), top=smoothstep(.1,.85,h);
  float R=uDentR; p.y-=uDent.w*exp(-d*d/(R*R))*top;
  float rr=(d-R*1.75)/(R*.6); p.y+=uDent.w*.3*exp(-rr*rr)*top;
  p.y+=uRip.x*sin(d*uRip.z-uRip.y)*exp(-d*.55)*top;
  p.y=uYr.x+(p.y-uYr.x)*(1.-uSq.x); p.xz*=1.+uSq.x*(.25+.55*sin(clamp(h,0.,1.)*3.1416));
  p.xz+=uSq.yz*h*h; return p; }
#ifdef PIV
attribute vec3 aPiv; attribute float aRnd;
vec3 pivd(vec3 p){ float t=uHop.y*(1.6+aRnd), dd=length(aPiv.xz-uDent.xz);
  float hop=uHop.x*(.35+aRnd)*abs(sin(t*3.1416))*exp(-t*1.1)*exp(-dd*.45);
  return p+dfm(aPiv)-aPiv+vec3(0.,hop,0.); }
#endif
`;
const BEGIN = (soft) => soft ? /* glsl */`
#ifdef PIV
 vec3 transformed=pivd(position);
#else
 vec3 transformed=dfm(position);
#endif
` : 'vec3 transformed=position;';
const NORMAL = /* glsl */`
vec3 objectNormal=normal;
#ifndef PIV
 { vec3 T=normalize(abs(normal.y)>.9?cross(normal,vec3(1.,0.,0.)):cross(normal,vec3(0.,1.,0.))), B=cross(normal,T); float e=.03;
   vec3 a=dfm(position), b=dfm(position+T*e), c=dfm(position+B*e); vec3 n=cross(b-a,c-a); objectNormal=normalize(dot(n,normal)<0.?-n:n); }
#endif
`;

const depthCache = new Map();
export function toon(o = {}, soft = null, piv = false) {
  const m = new THREE.MeshToonMaterial({ color: o.color ?? 0xffffff, gradientMap: ramp, vertexColors: o.vc !== false, map: o.map || null, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1, fog: o.fog !== false, alphaTest: o.alphaTest || 0 });
  const own = { uGloss: { value: new THREE.Vector4(o.gloss ?? 0, o.tight ?? 0.965, o.rim ?? 0.22, o.jelly ?? 0) } };
  if (piv) m.defines = { ...(m.defines || {}), PIV: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, { uRim: shared.uRim }, soft || {});
    if (soft) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DFM).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', BEGIN(true));
    if (o.thin) { s.uniforms.uFocus = uFocus; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + OPENED).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + THIN[o.thin]); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uGloss; uniform vec3 uRim;')
      .replace('#include <opaque_fragment>', /* glsl */`
      { vec3 N=normalize(normal), E=normalize(vViewPosition); float nv=clamp(dot(N,E),0.,1.);
        #if NUM_DIR_LIGHTS > 0
        vec3 Ld=directionalLights[0].direction; vec3 Hh=normalize(Ld+E); float sp=dot(N,Hh);
        float lit=smoothstep(-.1,.3,dot(N,Ld));
        outgoingLight+=uGloss.x*lit*(smoothstep(uGloss.y,uGloss.y+.012,sp)+.28*smoothstep(uGloss.y-.09,uGloss.y-.06,sp))*uRim;
        float back=pow(clamp(dot(-Ld,E)*.5+.5,0.,1.),2.);
        outgoingLight+=diffuseColor.rgb*uGloss.w*(.25+.6*pow(1.-nv,2.)+.5*back);
        #endif
        outgoingLight+=uGloss.z*smoothstep(.62,.72,1.-nv)*(.35+.65*clamp(N.y*.5+.5,0.,1.))*mix(diffuseColor.rgb,uRim,.45); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hh' + (soft ? 's' : '') + (piv ? 'p' : '') + (o.thin || '');
  return m;
}

export function inkMat(soft = null, piv = false, width = 1, color = null, thin = null) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, defines: piv ? { PIV: 1 } : {},
    uniforms: { ...(soft || {}), uInk: color ? { value: new THREE.Color(color) } : shared.uInk, uW: { value: width }, uFocus, fogColor: fogU.color, fogDensity: fogU.density },
    vertexShader: (soft ? DFM : '') + (thin ? OPENED : '') + /* glsl */`uniform float uW; varying float vD;
    void main(){ ${BEGIN(!!soft)} ${thin ? THIN[thin] : ''} vec4 mv=vec4(transformed,1.); vec3 n=normal;
      #ifdef USE_INSTANCING
      mv=instanceMatrix*mv; n=mat3(instanceMatrix)*n;
      #endif
      mv=modelViewMatrix*mv; n=normalize(normalMatrix*n); vD=-mv.z;
      mv.xyz+=n*uW*clamp(vD*.0030,.010,.075); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`uniform vec3 uInk,fogColor; uniform float fogDensity; varying float vD;
    void main(){ float f=1.-exp(-fogDensity*fogDensity*vD*vD); gl_FragColor=vec4(mix(uInk,fogColor,clamp(f+smoothstep(40.,120.,vD)*.5,0.,1.)),1.);
      #include <colorspace_fragment>
    }`,
  });
}
export const fogU = { color: { value: new THREE.Color() }, density: { value: 0.008 } };

function depthMat(soft, piv) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); if (piv) m.defines = { ...(m.defines || {}), PIV: 1 };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, soft); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DFM).replace('#include <begin_vertex>', BEGIN(true)); };
  m.customProgramCacheKey = () => 'hhd' + (piv ? 'p' : ''); return m;
}

// mesh + ink outline + matching shadow
export function part(geo, o = {}, soft = null) {
  const piv = !!geo.attributes.aPiv, mesh = new THREE.Mesh(geo, toon(o, soft, piv));
  mesh.castShadow = o.cast !== false && !o.transparent; mesh.receiveShadow = o.receive !== false;
  if (soft) mesh.customDepthMaterial = depthMat(soft, piv);
  if (o.ink !== 0) { const l = new THREE.Mesh(geo, inkMat(soft, piv, o.ink ?? 1, o.inkColor)); l.castShadow = l.receiveShadow = false; mesh.add(l); mesh.ink = l; if (soft) l.frustumCulled = true; }
  return mesh;
}
