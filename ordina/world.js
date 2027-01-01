// 風景・キャラクター・エフェクト（three.js）
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SK from 'three/addons/utils/SkeletonUtils.js';
export { T };
export const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.deviceMemory || 8) < 4;
export const R = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
export let ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
R.setPixelRatio(ratio); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
export const lowerRes = () => { if (ratio > .7) { ratio = Math.max(.7, ratio * .8); R.setPixelRatio(ratio); resize() } };
export const scene = new T.Scene(), cam = new T.PerspectiveCamera(52, 1, .1, 900);
export function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 66 : 52; cam.updateProjectionMatrix() }
addEventListener('resize', resize); resize();
const sun = new T.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
const fill = new T.HemisphereLight(0xffffff, 0x998877, .6); scene.add(sun, sun.target, fill);
const sunDir = new T.Vector3();
export function followSun(p) { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(sunDir, 40) }

const TL = new T.TextureLoader(), texC = {};
const load = u => new Promise((y, n) => TL.load(u, y, undefined, n));
export async function tex(n, col = true) { if (texC[n]) return texC[n]; const t = await load(`img/${n}.jpg`); t.wrapS = t.wrapT = T.RepeatWrapping; if (col) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return texC[n] = t }
const panos = {};
export function pano(id) { return panos[id] ||= load(`img/${id}${small || R.capabilities.maxTextureSize < 6144 ? '_s' : ''}.jpg`).then(t => { t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t }).catch(e => { delete panos[id]; throw e }) }

// ---- 実写360度写真を「空」と「地面」に投影する
// ムービー用：風景ぜんたいの明るさ・色
export const mood = { value: new T.Vector3(1, 1, 1) }; let baseL = [2, .6];
export function setMood(r, g, b, k, acts = []) { mood.value.set(r, g, b); sun.intensity = baseL[0] * k; fill.intensity = baseL[1] * k; acts.forEach(a => a.mats.forEach(m => m.envMapIntensity = m.userData.e * Math.max(.25, k))) }
const GL = `uniform sampler2D pano;uniform vec3 mood;const float PI=3.14159265;
vec4 look(vec3 d){d=normalize(d);vec2 uv=vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);vec2 a=dFdx(uv),b=dFdy(uv);if(abs(a.x)>.5)a.x-=sign(a.x);if(abs(b.x)>.5)b.x-=sign(b.x);return textureGrad(pano,uv,a,b);}
vec4 lookL(vec3 d,float l){d=normalize(d);return textureLod(pano,vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5),l);}`;
const VS = `varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const END = `\n#include <colorspace_fragment>\n}`;
const RAD = 130; export let shadeM = null; // 地面の影（第二弾では消えている）
let stageG = null; export let props = []; export let solids = [];
export const time = { value: 0 };
function mkSky(t, H, rad = RAD) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { mood, pano: { value: t }, H: { value: H } }, vertexShader: VS, fragmentShader: GL + `uniform float H;varying vec3 w;void main(){gl_FragColor=vec4(look(w-vec3(0.,H,0.)).rgb*mood,1.);` + END });
  const s = new T.Mesh(new T.SphereGeometry(rad, 96, 64), m); s.position.y = H; s.renderOrder = -10; s.frustumCulled = false; return s;
}
function mkGround(t, d, s) {
  const lum = s.mean[0] * .3 + s.mean[1] * .59 + s.mean[2] * .11;
  const m = new T.ShaderMaterial({ uniforms: { mood, pano: { value: t }, det: { value: d }, H: { value: s.H }, tile: { value: s.tile }, lum: { value: lum }, amt: { value: s.det }, own: { value: new T.Vector3(...(s.own || [0, 0, 0])) }, useOwn: { value: s.own ? 1 : 0 }, Rm: { value: s.sea ? 38 : RAD } }, vertexShader: VS,
    fragmentShader: GL + `uniform sampler2D det;uniform float H,tile,lum,amt,useOwn,Rm;uniform vec3 own;varying vec3 w;
    void main(){float r=length(w.xz);vec3 d=vec3(w.x,-H,w.z);float cd=distance(cameraPosition,w);
    mat2 rot=mat2(.8,.6,-.6,.8);vec3 a=texture2D(det,w.xz/tile).rgb,b=texture2D(det,rot*w.xz/(tile*2.7)+.37).rgb;
    vec3 t=mix(a,b,.42);float l=dot(t,vec3(.3,.59,.11))/lum;l=clamp(mix(1.,l,amt),.15,2.2);
    vec3 near;vec3 far=look(d).rgb;
    if(useOwn>.5){near=own*l*(t/max(dot(t,vec3(.3,.59,.11)),.001)*.35+.65);far=mix(own,lookL(vec3(w.x,.5,w.z),6.).rgb*.35,.35);if(Rm<60.)far=near;}
    else near=lookL(d,5.5).rgb*l;
    vec3 c=mix(near,far,smoothstep(12.,48.,cd));gl_FragColor=vec4(c*mood,1.);` + END });
  const g = new T.Mesh(new T.CircleGeometry(s.sea ? 38 : s.R || RAD, 96).rotateX(-Math.PI / 2), m); return g;
}
function mkSea(t) {
  const m = new T.ShaderMaterial({ uniforms: { mood, pano: { value: t }, time }, vertexShader: VS, fragmentShader: GL + `uniform float time;varying vec3 w;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float hh(vec2 p){return n(p*.35+time*.25)*.6+n(p*.9-time*.4)*.28+n(p*2.3+time*.7)*.12;}
  void main(){vec3 v=normalize(w-cameraPosition);float cd=distance(w,cameraPosition),k=1./(1.+cd*.12);float e=.12;float a=hh(w.xz),bx=hh(w.xz+vec2(e,0.)),bz=hh(w.xz+vec2(0.,e));
  vec3 N=normalize(vec3((a-bx)/e*.55*k,1.,(a-bz)/e*.55*k));vec3 r=reflect(v,N);r.y=abs(r.y)+.015;vec3 s=lookL(r,2.5).rgb;float f=.12+.88*pow(1.-max(dot(-v,N),0.),4.);
  vec3 c=mix(vec3(.03,.035,.06),s,f);float edge=length(w.xz)-38.;k=min(1.,k*4.);float foam=k*smoothstep(2.4,0.,edge+sin(time*.9+a*9.)*.9)*n(w.xz*3.+time*.4);c+=foam*vec3(.55,.42,.42);gl_FragColor=vec4(c,1.);` + END });
  const s = new T.Mesh(new T.CircleGeometry(RAD - .5, 64).rotateX(-Math.PI / 2), m); s.position.y = -.35; return s;
}
// ---- 小物
const rnd = (a, b) => a + Math.random() * (b - a);
function rockGeo(seed) { const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new T.Vector3(); const f = (x, y, z) => Math.sin(x * 2.1 + seed) * Math.cos(y * 1.7 + seed * 2) + Math.sin(z * 2.6 + seed * 3) * .6 + Math.sin((x + y) * 5 + seed) * .22 + Math.cos((z - x) * 6.3) * .16; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + f(v.x, v.y, v.z) * .2; p.setXYZ(i, v.x * k, v.y * k * .75, v.z * k) } g.computeVertexNormals(); return g }
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o };
const cyl = (a, b, h, m, x = 0, y = 0, z = 0, s = 12) => { const o = new T.Mesh(new T.CylinderGeometry(a, b, h, s), m); o.position.set(x, y, z); return o };
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });
const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true } }); return o };
function tree(m, leaf) {
  const g = new T.Group(), pts = [];
  const br = (p, d, len, r, n) => { const e = p.clone().addScaledVector(d, len), o = cyl(r * .62, r, len, m, 0, 0, 0, n > 2 ? 9 : 5); o.position.copy(p).lerp(e, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); g.add(o); if (!n) { pts.push(e); return } const c = n > 2 ? 3 : 2; for (let i = 0; i < c; i++) { const nd = d.clone().add(new T.Vector3(rnd(-.75, .75), rnd(-.05, .4), rnd(-.75, .75))).normalize(); br(e, nd, len * rnd(.6, .78), r * .6, n - 1) } };
  br(new T.Vector3(), new T.Vector3(rnd(-.06, .06), 1, rnd(-.06, .06)).normalize(), rnd(2.6, 3.6), .26, 4);
  if (leaf) { const n = 260, I = new T.InstancedMesh(new T.PlaneGeometry(.26, .2), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .9 }), n), o = new T.Object3D(), c = new T.Color(); for (let i = 0; i < n; i++) { const p = pts[i % pts.length]; o.position.set(p.x + rnd(-.7, .7), p.y + rnd(-.7, .5), p.z + rnd(-.7, .7)); o.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c.set([0xc98a1d, 0xb5541c, 0xd9a92c, 0x9c3d17][i % 4])) } I.castShadow = true; g.add(I) }
  return g;
}
export function vending() {
  const g = new T.Group(), red = std(0xd42a22, { roughness: .35 }), dk = std(0x20242c), lit = new T.MeshBasicMaterial({ color: 0xe9f6ff });
  g.add(box(1.15, 1.95, .75, red, 0, .98, 0), box(.98, 1.0, .03, lit, 0, 1.35, .375), box(.7, .2, .04, dk, 0, .38, .38), box(.1, .22, .04, dk, .4, .72, .38));
  const cs = [0xd8432e, 0x2f77c9, 0x37925a, 0xe7b434, 0x5b3622, 0xffffff];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) g.add(cyl(.055, .055, .2, std(cs[(i + r * 2) % 6], { roughness: .35 }), -.39 + i * .156, 1.02 + r * .32, .43));
  const hd = cv(x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#d42a22'; x.font = '900 104px "Zen Kaku Gothic New",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('自動販売機', 256, 256, 500) }, 512); hd.repeat.set(1, .3); hd.offset.set(0, .35);
  const h = new T.Mesh(new T.PlaneGeometry(1.1, .3), new T.MeshBasicMaterial({ map: hd })); h.position.set(0, 2.12, .39); g.add(box(1.2, .38, .76, red, 0, 2.13, 0), h);
  const l = new T.PointLight(0xdff1ff, 9, 9); l.position.set(0, 1.4, 1.3); g.add(l); shadow(g);
  // 遠くからでも見える青い光の柱
  const m = new T.Mesh(new T.CylinderGeometry(.7, .7, 20, 24, 1, true), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){gl_FragColor=vec4(.35,.72,1.,pow(1.-u.y,1.8)*(.42+.12*sin(t*2.+u.x*12.)));}' })); m.position.y = 12.5; g.add(m); return g;
}
function pole(m) { const g = new T.Group(); g.add(cyl(.13, .19, 9, m, 0, 4.5, 0), box(1.9, .1, .1, m, 0, 8.3, 0), box(1.5, .1, .1, m, 0, 7.7, 0), cyl(.24, .24, .7, std(0x8d9196), .35, 7, 0)); return g }
function lamp(col, on) { const g = new T.Group(), m = std(0x2b2f36, { roughness: .5, metalness: .4 }); g.add(cyl(.05, .09, 4.4, m, 0, 2.2, 0), box(.9, .07, .1, m, .4, 4.4, 0), box(.4, .06, .16, new T.MeshBasicMaterial({ color: on ? col : 0x777777 }), .7, 4.34, 0)); if (on) { const l = new T.PointLight(col, 26, 13); l.position.set(.7, 4, 0); g.add(l) } return g }

export async function setStage(s) {
  const [t, d, rk, rn, bk, bn] = await Promise.all([pano(s.id), tex(s.gt || 'g_' + s.id), tex('rock'), tex('rock_n', false), tex('bark'), tex('bark_n', false)]);
  if (stageG) { scene.remove(stageG); stageG.traverse(o => { if (o.geometry) o.geometry.dispose() }); scene.environment?.dispose() }
  for (const k in panos) if (k !== s.id) panos[k].then(x => { if (panos[k]) { x.dispose() } });
  const pm = new T.PMREMGenerator(R); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose();
  const g = stageG = new T.Group(); props = []; solids = [];
  g.add(mkSky(t, s.H, s.R), mkGround(t, d, s)); if (s.sea) g.add(mkSea(t));
  const sh = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: s.shade, color: 0x05060c })); shadeM = sh.material; sh.position.y = .015; sh.receiveShadow = true; g.add(sh);
  const a = (s.sun[0] - .5) * 2 * Math.PI, e = Math.max(.3, (.5 - s.sun[1]) * Math.PI); sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  sun.color.set(s.sunC); sun.intensity = s.sunI; fill.intensity = s.amb * .55; baseL = [sun.intensity, fill.intensity]; mood.value.set(1, 1, 1); envI.value = s.amb;
  const rockM = new T.MeshStandardMaterial({ map: rk, normalMap: rn, roughness: .95, envMapIntensity: s.amb, color: { lake: 0xdfeaf5, coast: 0xa08a86, night: 0x8f97b0 }[s.id] || 0xffffff }), barkM = new T.MeshStandardMaterial({ map: bk, color: 0x8d8278, normalMap: bn, roughness: 1, envMapIntensity: s.amb });
  const put = (o, x, z, r, ry = rnd(0, 6.3)) => { o.position.set(x, 0, z); o.rotation.y = ry; shadow(o); g.add(o); props.push(o); if (r) solids.push({ x, z, r, h: new T.Box3().setFromObject(o).max.y }); return o };
  const ok = (x, z, r) => Math.hypot(x, z - 26) > 6 + r && Math.hypot(x, z + 25) > 9 + r && (!s.p3 || Math.hypot(x, z - 7) > 4.5 + r) && Math.hypot(x - 5, z - 23) > 4 + r && solids.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r + 2.2);
  const scatter = (n, r, f, lo = 7, hi = 34) => { for (let i = 0, k = 0; i < n && k < 200; k++) { const A = rnd(0, 6.28), D = rnd(lo, hi), x = Math.cos(A) * D, z = Math.sin(A) * D; if (ok(x, z, r)) { f(x, z, i); i++ } } };
  const rock = (x, z, S) => { const o = new T.Group(), m = new T.Mesh(rockGeo(rnd(0, 99)), rockM); m.scale.setScalar(S); m.position.y = S * .3; o.add(m); put(o, x, z, S * .95) };
  if (s.id === 'town') {
    const con = std(0x9b9890, { roughness: .95 }), cone = std(0xe8501e, { roughness: .6 }), wh = std(0xf2f2f2);
    [[-17, 12], [-17, -8], [-17, -28]].forEach(([x, z]) => put(pole(con), x, z, .4, Math.PI / 2));
    scatter(5, .5, (x, z) => { const o = new T.Group(); o.add(cyl(.03, .19, .62, cone, 0, .33, 0), cyl(.1, .125, .12, wh, 0, .36, 0), box(.42, .04, .42, cone, 0, .02, 0)); put(o, x, z, .25) });
    scatter(4, 1.2, (x, z) => { const o = new T.Group(); for (let i = 0; i < 3; i++) o.add(box(1.5, .4, .4, con, rnd(-.1, .1), .2 + (i > 1 ? .4 : 0), i > 1 ? 0 : (i - .5) * .5)); put(o, x, z, .9) });
    scatter(5, 1, (x, z) => { const m = std([0x3d5a73, 0x7a4430, 0x66706a][x > 0 ? 0 : z > 0 ? 1 : 2], { metalness: .35, roughness: .55 }), o = new T.Group(); o.add(cyl(.3, .3, .9, m, 0, .45, 0, 20), cyl(.315, .315, .03, m, 0, .3, 0, 20), cyl(.315, .315, .03, m, 0, .6, 0, 20)); if (Math.random() < .5) { const b = cyl(.3, .3, .9, m, .75, .3, .2, 20); b.rotation.z = 1.57; o.add(b) } put(o, x, z, .7) });
    scatter(6, 1, (x, z) => rock(x, z, rnd(.35, .8)));
  } else if (s.id === 'forest') {
    scatter(small ? 11 : 17, .8, (x, z) => { const o = tree(barkM, 1); o.scale.setScalar(rnd(.95, 1.5)); put(o, x, z, .5) }, 9);
    scatter(4, 1.6, (x, z) => { const o = new T.Group(), l = cyl(.3, .36, 3.4, barkM, 0, .32, 0); l.rotation.z = Math.PI / 2; o.add(l); put(o, x, z, 1.3) });
    scatter(5, 1, (x, z) => rock(x, z, rnd(.5, 1.1)));
  } else if (s.id === 'lake') {
    const ice = new T.MeshPhysicalMaterial({ color: 0xa9dcff, roughness: .12, transmission: 0, transparent: true, opacity: .78, envMapIntensity: 1.5 });
    scatter(9, 1.3, (x, z) => { const o = new T.Group(); for (let i = 0; i < 5; i++) { const h = rnd(.9, 3.4), c = new T.Mesh(new T.ConeGeometry(rnd(.18, .45), h, 5), ice); c.position.set(rnd(-.6, .6), h * .42, rnd(-.6, .6)); c.rotation.set(rnd(-.35, .35), rnd(0, 6), rnd(-.35, .35)); o.add(c) } put(o, x, z, 1) });
    scatter(5, .8, (x, z) => put(tree(barkM, 0), x, z, .5), 20); scatter(6, 1, (x, z) => rock(x, z, rnd(.5, 1.2)));
  } else if (s.id === 'coast') {
    const st = std(0x8a7268, { roughness: .9 }), rp = std(0x5c4230); for (let i = 0; i < 40; i++) { const A = i / 40 * Math.PI * 2, x = Math.cos(A) * 36.6, z = Math.sin(A) * 36.6; put(cyl(.16, .2, 1.1, st), x, z, 0).position.y = .5; const r = cyl(.035, .035, 5.76, rp, 0, 0, 0, 6); r.rotation.z = Math.PI / 2; const o = new T.Group(); o.add(r); put(o, Math.cos(A + .0785) * 36.5, Math.sin(A + .0785) * 36.5, 0, -A - .0785 + Math.PI / 2).position.y = .82 }
    [[-12, 14], [12, 2], [-12, -12]].forEach(([x, z]) => put(lamp(0xffc27a, 1), x, z, .2, x < 0 ? 0 : 3.14)); scatter(10, 1.3, (x, z) => rock(x, z, rnd(.5, 1.7)));
  } else if (s.id === 'plaza') {
    const w = std(0xf1f2f4, { roughness: .6 }), wd = new T.MeshStandardMaterial({ map: bk, color: 0xd8c2a0, roughness: .8 }), gr = std(0x5d8a4a);
    scatter(7, 1.1, (x, z) => { const o = new T.Group(); o.add(box(1.9, .09, .5, wd, 0, .46, 0), box(1.9, .5, .07, wd, 0, .78, -.24), box(.09, .46, .46, w, -.8, .23, 0), box(.09, .46, .46, w, .8, .23, 0)); put(o, x, z, .85) });
    scatter(6, 1.1, (x, z) => { const o = new T.Group(); o.add(box(1.5, .62, 1.5, w, 0, .31, 0)); for (let i = 0; i < 9; i++) { const b = new T.Mesh(rockGeo(i), gr); b.scale.setScalar(rnd(.26, .42)); b.position.set(rnd(-.5, .5), .78, rnd(-.5, .5)); o.add(b) } put(o, x, z, 1) });
    [[-11, 13], [11, 3], [-11, -11]].forEach(([x, z]) => { const o = clockModel(12, 0); put(o, x, z, .25, x < 0 ? .5 : -.5) });
  } else if (s.id === 'road') {
    const wd = new T.MeshStandardMaterial({ map: bk, color: 0xb49a78, roughness: 1 }), y = std(0x2468b8, { roughness: .5 }), wh = std(0xffffff, { roughness: .5 });
    for (const sx of [-13, 13]) for (let z = -32; z < 31; z += 4) if (Math.hypot(sx, z) < 34) { const o = new T.Group(); o.add(cyl(.08, .1, 1.3, wd, 0, .65, 0), box(.05, .1, 4, wd, 0, .55, 2), box(.05, .1, 4, wd, 0, 1.05, 2)); put(o, sx, z, .2, 0) }
    [[-6, 12], [6, 0], [-6, -12]].forEach(([x, z]) => { const o = new T.Group(); o.add(cyl(.05, .05, 2.5, wh, 0, 1.25, 0), box(1.1, 1.1, .06, y, 0, 2.5, 0), box(.16, .6, .02, wh, 0, 2.42, .045)); const h = new T.Mesh(new T.ConeGeometry(.26, .36, 3), wh); h.scale.z = .08; h.position.set(0, 2.82, .045); o.add(h); put(o, x, z, .25, 0) }); scatter(9, 1, (x, z) => rock(x, z, rnd(.35, .95)));
  } else if (s.id === 'garage') {
    const con = std(0xc9cabf, { roughness: .9 }), ye = std(0xf2b81c, { roughness: .6 }), rb = std(0x1f2023), cone = std(0xe8501e), wh = std(0xf2f2f2);
    for (const x of [-15, 0, 15]) for (const z of [-15, -2, 11]) if (x || z !== -2) { const o = new T.Group(); o.add(box(1.1, 9, 1.1, con, 0, 4.5, 0), box(1.14, 1.5, 1.14, ye, 0, .95, 0)); put(o, x, z, .85, 0) }
    scatter(7, 1.1, (x, z) => { const o = new T.Group(); o.add(box(1.8, .16, .26, ye, 0, .08, 0), box(.3, .17, .27, rb, -.4, .08, 0), box(.3, .17, .27, rb, .4, .08, 0)); put(o, x, z, .5) }); scatter(6, .5, (x, z) => { const o = new T.Group(); o.add(cyl(.03, .19, .62, cone, 0, .33, 0), cyl(.1, .125, .12, wh, 0, .36, 0), box(.42, .04, .42, cone, 0, .02, 0)); put(o, x, z, .25) });
    { const o = new T.Group(), rd = std(0xd8662a, { roughness: .35 }), g1 = std(0x9aa0a8, { metalness: .6, roughness: .35 }); for (const z of [-.62, .62]) { const t = new T.Mesh(new T.TorusGeometry(.27, .085, 10, 24), rb); t.rotation.y = Math.PI / 2; t.position.set(0, .33, z); o.add(t) } o.add(box(.2, .26, 1, rd, 0, .62, 0), box(.26, .1, .6, rb, 0, .8, -.2), box(.5, .5, .5, rd, 0, 1.06, -.52), cyl(.02, .02, .7, g1, 0, .8, .55), cyl(.02, .02, .62, rb, 0, 1.12, .48)); o.children.at(-1).rotation.z = Math.PI / 2; put(o, -4, 19, .8, .7) } // 凛のバイク
  } else if (s.id === 'hill') {
    scatter(13, 1.3, (x, z) => rock(x, z, rnd(.5, 1.8))); scatter(small ? 4 : 7, .8, (x, z) => put(tree(barkM, 0), x, z, .5), 12);
  } else if (s.id === 'dawn') {
    scatter(small ? 6 : 9, .8, (x, z) => { const o = tree(barkM, 1); put(o, x, z, .5) }, 13);
    [[-9, 13], [8, 7], [-10, -3], [10, -9], [-7, -15]].forEach(([x, z]) => { const o = clockModel(12, 0); o.scale.setScalar(rnd(1, 1.5)); put(o, x, z, .3, rnd(-.6, .6)).rotation.z = rnd(-.2, .2) }); scatter(5, 1, (x, z) => rock(x, z, rnd(.4, 1)));
  } else if (s.p3) {
    const tr = (n, lf, lo) => scatter(small ? Math.ceil(n * .6) : n, .8, (x, z) => put(tree(barkM, lf), x, z, .5), lo), lan = L => L.forEach(([x, z]) => put(chochin(), x, z, .2, x < 0 ? 0 : Math.PI)), ck = (n, tilt) => scatter(n, 1, (x, z) => { const o = clockModel(rnd(0, 12) | 0, rnd(0, 60) | 0); o.scale.setScalar(rnd(.7, 1.5)); put(o, x, z, .3, rnd(-.8, .8)).rotation.z = rnd(-tilt, tilt) });
    const wd = new T.MeshStandardMaterial({ map: bk, color: 0xc2a078, roughness: 1 }), str = std(0xc9a86a);
    if (s.id === 'alley') { lan([[-7, 15], [7, 8], [-7, 1], [7, -6], [-7, -13]]); put(yataiModel(), -12, 9, 1.7, 1.2); put(yataiModel(), 13, -3, 1.7, -1.3); scatter(7, 1, (x, z) => { const o = new T.Group(); for (let i = 0; i < 3; i++) { const q = i > 1 ? [0, .95] : [(i - .5) * .82, .38]; o.add(cyl(.38, .38, .7, std(0xf0e6cf), q[0], q[1], 0, 18), cyl(.39, .39, .05, str, q[0], q[1] + .22, 0, 18), cyl(.39, .39, .05, str, q[0], q[1] - .22, 0, 18)) } put(o, x, z, .85) }); scatter(4, .6, (x, z) => put(kadomatsu(), x, z, .35)) }
    else if (s.id === 'park') { tr(11, 1, 11); scatter(5, 1.1, (x, z) => { const o = new T.Group(), w = std(0x6b6258); o.add(box(1.9, .09, .5, wd, 0, .46, 0), box(1.9, .5, .07, wd, 0, .78, -.24), box(.09, .46, .46, w, -.8, .23, 0), box(.09, .46, .46, w, .8, .23, 0)); put(o, x, z, .85) }); { const o = new T.Group(), m = std(0x4a7a9a, { metalness: .4, roughness: .5 }); for (const x of [-2, 2]) for (const q of [-1, 1]) { const l = cyl(.05, .05, 2.9, m, x, 1.35, q * .5); l.rotation.x = -q * .36; o.add(l) } const t = cyl(.05, .05, 4.1, m, 0, 2.68, 0); t.rotation.z = Math.PI / 2; o.add(t); for (const x of [-.9, .9]) o.add(cyl(.012, .012, 2, std(0x888888), x - .24, 1.66, 0), cyl(.012, .012, 2, std(0x888888), x + .24, 1.66, 0), box(.58, .05, .24, wd, x, .65, 0)); put(o, -8, 6, 1.8, .5) } lan([[8, 13], [-9, -6]]) }
    else if (s.id === 'waste') { ck(15, .35); scatter(8, 1, (x, z) => rock(x, z, rnd(.4, 1.4))) }
    else if (s.id === 'belfry') { lan([[-8, 15], [8, 9], [-10, 1], [10, -6], [-8, -14], [8, -17]]); scatter(8, 1, (x, z) => rock(x, z, rnd(.4, 1))); scatter(4, .6, (x, z) => put(kadomatsu(), x, z, .35)) }
    else { lan([[-7, 15], [7, 11], [-9, -2], [9, -8]]); put(yataiModel(), 12, 14, 1.7, -1.2); scatter(6, .6, (x, z) => put(kadomatsu(), x, z, .35)); ck(4, .1); scatter(5, 1, (x, z) => rock(x, z, rnd(.35, .9))) }
  } else {
    scatter(12, 1.4, (x, z) => { const o = new T.Group(), h = rnd(1.8, 4.2), m = new T.Mesh(rockGeo(rnd(0, 99)), rockM); m.scale.set(.8, h, .65); m.position.y = h * .5; m.rotation.z = rnd(-.16, .16); o.add(m); put(o, x, z, .95) });
    [[-9, 12], [9, 0], [-9, -12]].forEach(([x, z]) => put(lamp(0xffd9a0, 1), x, z, .2, x < 0 ? 0 : 3.14)); scatter(6, 1, (x, z) => rock(x, z, rnd(.4, 1)));
  }
  scene.add(g); setWeather(s.fx, g); return g;
}
export const add = o => (stageG.add(o), o);
export const envI = { value: 1 };
export function ending() { props.forEach(p => p.visible = false) }

// ---- 天気の粒
let W = null;
function setWeather(k, g) {
  const c = { dust: [90, 0xfff0d0, .05, -.05, .35], leaf: [240, 0xffffff, .2, -.9, .7], snow: [700, 0xffffff, .075, -.9, .4], spark: [160, 0xffc080, .07, .45, .3], mote: [220, 0xfff8e0, .075, .4, .25] }[k], n = c[0], p = new Float32Array(n * 3), col = new Float32Array(n * 3), C = new T.Color();
  for (let i = 0; i < n; i++) { p.set([rnd(-20, 20), rnd(0, 12), rnd(-20, 20)], i * 3); C.set(k === 'leaf' ? [0xd9a92c, 0xb5541c, 0xc98a1d][i % 3] : c[1]).toArray(col, i * 3) }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.Points(G, new T.PointsMaterial({ size: c[2], vertexColors: true, map: k === 'leaf' ? leafT() : dotT(), transparent: true, opacity: k === 'dust' ? .5 : .9, depthWrite: false, alphaTest: k === 'leaf' ? .3 : 0, blending: k === 'spark' || k === 'mote' ? T.AdditiveBlending : T.NormalBlending })); m.frustumCulled = false; W = { m, p, n, c }; g.add(m);
}
const cv = (f, s = 64) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t };
let _d, _l; const dotT = () => _d ||= cv(x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) });
const leafT = () => _l ||= cv(x => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 60); x.quadraticCurveTo(6, 10, 60, 4); x.quadraticCurveTo(56, 56, 4, 60); x.fill() });

// ---- エフェクトの粒（火花＝加算、けむり＝黒）
class Pool {
  constructor(n, add) { this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ l: 0 })); const G = new T.BufferGeometry(); this.p = new Float32Array(n * 3).fill(-99); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); G.setAttribute('position', new T.BufferAttribute(this.p, 3)); G.setAttribute('col', new T.BufferAttribute(this.c, 4)); G.setAttribute('sz', new T.BufferAttribute(this.s, 1));
    this.m = new T.Points(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { h: { value: 800 } }, vertexShader: `attribute vec4 col;attribute float sz;uniform float h;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*h/max(.1,-p.z);gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*pow(max(0.,1.-d),${add ? '1.6' : '1.1'}));}` })); this.m.frustumCulled = false; scene.add(this.m) }
  put(x, y, z, vx, vy, vz, l, s, col, a = 1, g = 0, grow = 0) { const d = this.d[this.i]; this.i = (this.i + 1) % this.n; Object.assign(d, { x, y, z, vx, vy, vz, l, L: l, s, a, g, grow, col: tc.set(col).toArray() }) }
  up(dt) { this.m.material.uniforms.h.value = innerHeight * ratio * .95; for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.l <= 0) { this.p[i * 3 + 1] = -99; continue } d.l -= dt; d.vy -= d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; this.p.set([d.x, d.y, d.z], i * 3); const k = Math.max(0, d.l / d.L); this.c.set([...d.col, d.a * Math.min(1, k * 2)], i * 4); this.s[i] = d.s * (1 + d.grow * (1 - k)) } const A = this.m.geometry.attributes; A.position.needsUpdate = A.col.needsUpdate = A.sz.needsUpdate = true }
}
const tc = new T.Color(); export const sparks = new Pool(700, true), smoke = new Pool(420, false);
export function burst(p, col, n = 26, sp = 5, s = .22) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), e = rnd(-.4, 1.4), v = rnd(.3, 1) * sp; sparks.put(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, rnd(.25, .7), rnd(.5, 1) * s, col, 1, 7) } sparks.put(p.x, p.y, p.z, 0, 0, 0, .16, s * 13, col, .9) }
export function puff(p, r, n = 14, light) { if (light) { for (let i = 0; i < n * 1.6; i++) { const a = rnd(0, 6.28); sparks.put(p.x + Math.cos(a) * r * .5, p.y + rnd(0, r * 1.4), p.z + Math.sin(a) * r * .5, Math.cos(a) * rnd(.2, 1.6), rnd(.5, 2.8), Math.sin(a) * rnd(.2, 1.6), rnd(.6, 1.5), rnd(.1, .34) * r, 0xfff3cf, .85) } return } for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); smoke.put(p.x + Math.cos(a) * r * .5, p.y + rnd(0, r), p.z + Math.sin(a) * r * .5, Math.cos(a) * rnd(.3, 2), rnd(.5, 2.5), Math.sin(a) * rnd(.3, 2), rnd(.6, 1.4), rnd(.4, .9) * r, 0x05050a, .7, 0, 1.2) } }
export function pillar(p, col, n = 40) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = rnd(.2, .9); sparks.put(p.x + Math.cos(a) * r, p.y + rnd(0, .5), p.z + Math.sin(a) * r, 0, rnd(1.5, 5), 0, rnd(.4, 1.1), rnd(.12, .3), col, .9) } }
export function tickFx(dt, c) {
  time.value += dt; sparks.up(dt); smoke.up(dt);
  if (W) { const { p, n, c: k } = W, t = time.value; for (let i = 0; i < n; i++) { const j = i * 3; p[j] += Math.sin(t * .8 + i) * k[4] * dt + .25 * dt; p[j + 1] += k[3] * (1 + (i % 5) * .13) * dt; p[j + 2] += Math.cos(t * .7 + i * 2) * k[4] * dt; for (const [q, o] of [[0, c.x], [2, c.z]]) { if (p[j + q] > o + 20) p[j + q] -= 40; else if (p[j + q] < o - 20) p[j + q] += 40 } if (p[j + 1] < 0) p[j + 1] = 12; else if (p[j + 1] > 12) p[j + 1] = 0 } W.m.geometry.attributes.position.needsUpdate = true }
}

// ---- キャラクター
const GL2 = new GLTFLoader(); GL2.setMeshoptDecoder(MeshoptDecoder); const models = {};
const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer };
export async function loadModels(tick) { for (const n in MODELS) { const g = await GL2.parseAsync(b64(MODELS[n]), ''); g.anims = {}; g.animations.forEach(a => { const k = a.name.replace(/\|CharacterArma.*$/, '').split('|').pop().replace(/^(Man|Skeleton|Bat|Dragon|TRex|Velociraptor|Triceratops)_/, ''); g.anims[k] ||= a }); g.scene.updateMatrixWorld(true); models[n] = g; tick() } window.MODELS = null }
const NAT = { adventurer: 1.82, hooded_adventurer: 1.84, worker: 4.81, monarch: 1.87, wolf: 2.99, stag: 5.84, wyvern: 3.4, bat: 4.64, skeleton: 5.06, raptor: 5.04, trex: 14.99, ghost: 3.1, ghost_skull: 3.09, orc_brute: 3.04, dragon: 2.87, demon: 2.96, fox: 3.05, husky: 3.34, deer: 4.34, triceratops: 18.05, robot_walker: .7, robot_gunner: .94, chest: 1 };
const AN = { idle: ['Idle_Neutral', 'Idle', 'Flying', 'Flying_Idle'], walk: ['Walk', 'Flying', 'Flying_Idle'], run: ['Run', 'Gallop', 'Running', 'Flying', 'Fast_Flying'], atk: ['Sword_Slash', 'SwordSlash', 'Attack_Headbutt', 'Attack', 'Weapon', 'Headbutt'], atk2: ['Kick_Right', 'Punch', 'Attack2', 'Attack_Kick', 'Attack'], hit: ['HitRecieve', 'HitReact', 'Idle_HitReact_Left', 'Hit', 'none'], die: ['Death'], win: ['Wave', 'Clapping'], ready: ['Idle_Sword', 'Standing', 'Idle', 'Flying', 'Flying_Idle'], point: ['Interact', 'Punch'], roll: ['Roll', 'Run'] };
const LOOK = {
  adventurer: { Green: 0x2a3a57, LightGreen: 0xe4e6ea, Brown: 0x3b404b, Brown2: 0x2b2f38, Hair: 0x15110f, Eyebrows: 0x15110f, Skin: 0xe0a880, Gold: 0xb9bcc4, Grey: 0x4a4f5a, Black: 0x16171b },
  hooded_adventurer: { LightBrown: 0xd86a2b, DarkBrown: 0x353b49, Brown: 0x2a2f3b, Brown2: 0x3a4152, Metal: 0xdfe3ea, Metal_Dark: 0x4a5160, Skin: 0xeab690, White: 0x4a3023, Black: 0x20242d, Gold: 0xf0c04a },
  worker: { Shirt: 0xe9e4d8, Skin: 0xd59a6c, Pants: 0x2b3042, Socks: 0xf4f1ea, Hair: 0x14110f, Eyes: 0x111111 }
};
const EYEP = { worker: [.019, .935, .07], skeleton: [.04, .87, .09] };
const EYES = /^(Eyes?|Eyes_Black|Material\.011)$/;
export class Actor {
  constructor(id, h, o = {}) {
    const g = models[id]; this.id = id; this.g = new T.Group(); this.m = SK.clone(g.scene); this.sc = h / (NAT[id] ||= new T.Box3().setFromObject(g.scene).getSize(new T.Vector3()).y); this.m.scale.multiplyScalar(this.sc); this.g.add(this.m); this.h = h; this.anims = g.anims; this.mx = new T.AnimationMixer(this.m); this.cur = null; this.mats = []; this.dis = { value: 0 }; this.glow = { value: 0 }; this.light = !!o.light;
    const cache = {};
    this.m.traverse(c => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false; const one = M => cache[M.uuid] ||= this.mat(M, id, o); c.material = Array.isArray(c.material) ? c.material.map(one) : one(c.material); if (id === 'hooded_adventurer' && c.name.startsWith('Sword')) c.visible = false } if (id === 'hooded_adventurer' && c.name === 'Sword') c.visible = false });
    if (o.weapon) this.arm(o.weapon); else if ((o.shade || o.time) && EYEP[id]) this.eyes(o.shade || 0x9ffff2, EYEP[id]); this.play('idle');
  }
  mat(M, id, o) {
    const m = new T.MeshStandardMaterial({ color: M.color, map: M.map || null, roughness: .82, metalness: 0, side: M.side }); const L = o.look ? { ...LOOK[id], ...o.look } : LOOK[id];
    if (o.time) { if (/^Eye|Eyes/.test(M.name) && id !== 'worker') { m.color.set(0); m.emissive.set(0x7ff5e6); m.emissiveIntensity = 1.6 } else m.color.lerp(new T.Color(0x3b2817), .78); m.metalness = .35; m.roughness = .45 } else if (o.gold) { m.color.set(/Eye|Black/.test(M.name) ? 0x2a1a08 : 0xffc12e); m.metalness = .55; m.roughness = .28; m.emissive.set(0x6b4300) } else if (o.light) { if ((id === 'hooded_adventurer' ? /Eye/ : /Eye|Black/).test(M.name)) m.color.set(0x241a2e); else m.color.lerp(new T.Color(0xffffff), .86); m.roughness = .35 } else if (o.shade) { const eye = id !== 'worker' && EYES.test(M.name), gold = M.name === 'Gold'; if (eye) { m.color.set(0); m.emissive.set(o.shade); m.emissiveIntensity = 3.5 } else if (gold) m.color.set(0xd9a441); else m.color.lerp(new T.Color(0x040408), .93); m.roughness = .55; m.userData.eye = eye; }
    else if (L && L[M.name] !== undefined) m.color.set(L[M.name]); if (/Hair|Skin|Eye/.test(M.name)) m.roughness = .6;
    m.envMapIntensity = m.userData.e = envI.value * (o.shade ? .32 : .95);
    const rim = new T.Color(o.time || (o.gold) ? (o.time || 0xffe9a0) : o.light || o.shade || 0xffffff), dis = this.dis, glow = this.glow, k = o.time ? .95 : o.gold ? 1.2 : o.light ? 1.1 : o.shade ? .85 : 0, lg = o.light && !/Eye|Black/.test(M.name) ? .2 : 0, gk = o.gold ? 1 : 0;
    m.onBeforeCompile = s => { s.uniforms.dis = dis; s.uniforms.glow = glow; s.uniforms.rim = { value: rim }; s.uniforms.uT = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float dis,glow,uT;uniform vec3 rim;float hs(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.6);totalEmissiveRadiance+=rim*fr*${k.toFixed(2)}*(.75+.25*sin(uT*3.+vW.y*4.))+vec3(glow+${lg.toFixed(2)});\nif(dis>0.){float q=hs(vW*14.);if(q<dis)discard;totalEmissiveRadiance+=rim*smoothstep(.12,0.,q-dis)*3.;}`) };
    m.customProgramCacheKey = () => 'a' + k + '_' + lg + gk; this.mats.push(m); return m;
  }
  eyes(col, e) { // 影の光る目
    let b; this.m.traverse(o => { if (!b && o.isBone && /^Head/i.test(o.name)) b = o }); if (!b) return; this.play('idle'); this.mx.update(.02); this.g.updateMatrixWorld(true); const p = b.getWorldPosition(new T.Vector3()), M = new T.MeshBasicMaterial({ color: col });
    for (const x of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(.017 * this.h / 1.8, 8, 6), M); o.scale.set(1.5, .8, 1); o.position.set(p.x + x * e[0] * this.h, e[1] * this.h, p.z + e[2] * this.h); this.g.add(o); b.attach(o) }
  }
  arm(w) {
    const names = this.id === 'worker' ? ['MiddleHandR', 'PalmR'] : ['WristR']; let b; this.m.traverse(o => { if (!b && names.includes(o.name)) b = o }); if (!b) return;
    const g = new T.Group();
    if (w === 'umbrella') { const v = new T.MeshPhysicalMaterial({ color: 0xeaf6ff, transparent: true, opacity: .72, roughness: .15, side: T.DoubleSide, envMapIntensity: 1.4 }), s = std(0xe8ebee, { metalness: .7, roughness: .3 }), n = new T.MeshStandardMaterial({ color: 0xf6f6f2, roughness: .4 }); g.add(cyl(.011, .011, .95, s, 0, .42, 0, 8), cyl(.014, .044, .7, v, 0, .47, 0, 8)); const h = new T.Mesh(new T.TorusGeometry(.05, .014, 8, 14, Math.PI), n); h.position.set(.05, -.1, 0); h.rotation.z = Math.PI; g.add(h, cyl(.015, .015, .14, n, 0, -.03, 0, 8)); this.shine = g.children[1].material }
    else if (w === 'light') { const k = std(0x23262e, { metalness: .5, roughness: .4 }); g.add(cyl(.026, .026, .24, k, 0, .06, 0), cyl(.05, .03, .08, k, 0, .21, 0), cyl(.044, .044, .01, new T.MeshBasicMaterial({ color: 0xfff6cf }), 0, .252, 0)) }
    else { const k = std(0x2c2d31, { metalness: .65, roughness: .38, side: T.DoubleSide }), p = new T.Mesh(new T.SphereGeometry(.23, 24, 10, 0, 6.3, 0, 1.25), k); p.rotation.x = Math.PI / 2; p.position.set(0, .42, -.06); g.add(cyl(.02, .02, .3, std(0x6b4528), 0, .1, 0), p) }
    shadow(g); this.m.updateMatrixWorld(true); const q = new T.Vector3(); b.getWorldScale(q); g.scale.setScalar(1 / q.x * (this.id === 'worker' ? 1.15 : 1)); b.add(g); this.wp = g;
    this.play('ready'); this.mx.update(.02); this.g.updateMatrixWorld(true); const bq = b.getWorldQuaternion(new T.Quaternion()).invert(), dir = new T.Vector3(0, w === 'umbrella' ? -.35 : .1, 1).normalize(); g.quaternion.copy(bq.multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir))); const adj = { adventurer: [0, .07, .02], hooded_adventurer: [0, .07, .02], worker: [0, .04, .02] }[this.id]; g.position.set(...adj.map(v => v / q.x));
  }
  clip(k) { for (const n of AN[k]) if (this.anims[n]) return this.anims[n] }
  play(k, once, fade = .14, sp = 1) { if (this.cur === k && !once) return 0; const c = this.clip(k); if (!c) return .3; const a = this.mx.clipAction(c); if (this.act && this.act !== a) this.act.fadeOut(fade); a.reset(); a.timeScale = sp; a.setLoop(once ? T.LoopOnce : T.LoopRepeat); a.clampWhenFinished = true; if (this.act !== a) a.fadeIn(fade); a.play(); this.act = a; this.cur = k; return c.duration / sp }
  up(dt) { this.mx.update(dt); if (this.glow.value > 0) this.glow.value = Math.max(0, this.glow.value - dt * 4); if (this.ring) this.ring.rotation.z += dt * .35; if (this.hands) for (const p of this.hands) p.rotation.z -= p.userData.s * dt }
  face(p, k = 1) { const a = Math.atan2(p.x - this.g.position.x, p.z - this.g.position.z); let d = (a - this.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.g.rotation.y += d * k }
  whiten(k) { this.mats.forEach(m => { m.userData.c0 ||= m.color.clone(); m.color.copy(m.userData.c0).lerp(tc.set(0xffffff), k * .9); m.emissive.setScalar(.35 * k) }) }
  halo(r = .62, col = 0xfff3c0) { const M = new T.MeshBasicMaterial({ color: col }), g = new T.Group(), h = this.h; g.add(new T.Mesh(new T.TorusGeometry(h * .19, h * .008, 8, 48), M), new T.Mesh(new T.TorusGeometry(h * .235, h * .004, 8, 48), M)); for (let i = 0; i < 12; i++) { const b = new T.Mesh(new T.ConeGeometry(h * .012, h * .13, 4), M), a = i * Math.PI / 6; b.position.set(Math.cos(a) * h * .31, Math.sin(a) * h * .31, 0); b.rotation.z = a - Math.PI / 2; g.add(b) } g.position.set(0, h * .9, -h * .12); this.g.add(g); this.ring = g; return this }
  clockRing() { const h = this.h, g = new T.Group(), M = new T.MeshBasicMaterial({ color: 0xffd79a }), N = new T.MeshBasicMaterial({ color: 0x7ff5e6 }); g.add(new T.Mesh(new T.TorusGeometry(h * .3, h * .008, 8, 60), M), new T.Mesh(new T.TorusGeometry(h * .25, h * .004, 8, 60), M)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, b = new T.Mesh(new T.BoxGeometry(h * .01, h * (i % 3 ? .03 : .055), h * .01), M); b.position.set(Math.sin(a) * h * .275, Math.cos(a) * h * .275, 0); b.rotation.z = -a; g.add(b) } for (const [l, w, s] of [[.13, .016, -.6], [.2, .01, -3]]) { const p = new T.Group(), b = new T.Mesh(new T.BoxGeometry(h * w, h * l, h * .008), N); b.position.y = h * l * .45; p.add(b); p.userData.s = s; g.add(p) } g.position.set(0, h * .9, -h * .16); this.g.add(g); this.hands = g.children.filter(c => c.userData.s); return this }
  shadowOn(b) { this.m.traverse(c => { if (c.isMesh) c.castShadow = b }) }
  mid(o = .55) { const p = this.g.position.clone(); p.y += this.h * o; return p }
  kill() { this.g.removeFromParent(); this.mats.forEach(m => m.dispose()) }
}
// 思い出の写真：その場所の実写風景を切りぬいたもの
const smallImg = {}; export async function photoModel(id, i) {
  const im = await (smallImg[id] ||= new Promise((y, n) => { const m = new Image(); m.onload = () => y(m); m.onerror = n; m.src = `img/${id}_s.jpg` })), W = im.width, H = im.height, t = cv(x => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 192, 192); x.drawImage(im, W * ((i * .167 + .04) % .86), H * .34, H * .26, H * .2, 12, 12, 168, 130); x.fillStyle = '#8a7f70'; x.font = '700 22px sans-serif'; x.textAlign = 'center'; x.fillText('いつもの日', 96, 174) }, 192);
  const g = new T.Group(), p = new T.Mesh(new T.PlaneGeometry(.62, .62), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide })); g.add(p); return g;
}
// 日常ルーレットの小道具
export function chochin(h = 2.6, col = 0xff6a3a) { const g = new T.Group(), w = std(0x3a2a20), m = new T.MeshStandardMaterial({ color: 0xff8a5a, emissive: col, emissiveIntensity: .95, roughness: .7 }); g.add(cyl(.05, .07, h, w, 0, h / 2, 0), box(.7, .06, .06, w, .28, h - .1, 0)); const s = new T.Mesh(new T.SphereGeometry(.24, 18, 12), m); s.scale.y = 1.3; s.position.set(.52, h - .55, 0); g.add(s, cyl(.13, .13, .06, std(0x1a1512), .52, h - .24, 0), cyl(.13, .13, .06, std(0x1a1512), .52, h - .87, 0)); const l = new T.PointLight(0xff9a5a, 9, 8); l.position.set(.52, h - .6, .3); g.add(l); return g }
export function yataiModel() { // 鉄の屋台
  const g = new T.Group(), w = std(0x7a4e2c, { roughness: .9 }), d = std(0x4a2e1a), rf = std(0x9c2b1e), r = std(0xb9281c, { roughness: .3 }); g.add(box(3, .12, 1.1, w, 0, 1.02, 0), box(2.9, .95, .9, d, 0, .5, 0), box(3.5, .1, 2, rf, 0, 2.72, 0)); for (const x of [-1.45, 1.45]) for (const z of [-.75, .75]) g.add(box(.09, 2.7, .09, d, x, 1.35, z));
  const t = cv(x => { x.fillStyle = '#b3241b'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#fff8ea'; x.font = '900 96px "Shippori Mincho B1",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ラーメン 鉄', 256, 70) }, 512); t.repeat.set(1, .27); t.offset.set(0, .73); const n = new T.Mesh(new T.PlaneGeometry(3, .62), new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .9 })); n.position.set(0, 2.36, .8); const nb = n.clone(); nb.position.z = -.8; nb.rotation.y = Math.PI; n.material.side = T.FrontSide; g.add(n, nb);
  for (const x of [-.9, 0, .9]) { g.add(cyl(.2, .1, .15, r, x, 1.16, .25, 20), cyl(.18, .18, .02, std(0xd9a24a, { roughness: .25 }), x, 1.235, .25, 20), cyl(.22, .22, .07, w, x, .55, 1.15, 16), cyl(.04, .04, .55, d, x, .28, 1.15)) } g.add(cyl(.32, .3, .45, std(0x8d9196, { metalness: .7, roughness: .3 }), .9, 1.3, -.25, 20)); const l = new T.PointLight(0xffc98a, 14, 9); l.position.set(0, 2.3, .2); g.add(l); return shadow(g);
}
export function bellModel() { // 除夜の鐘
  const g = new T.Group(), w = std(0x6e3322, { roughness: .8 }), b = new T.MeshStandardMaterial({ color: 0x5f6b52, metalness: .75, roughness: .42, envMapIntensity: 1.3 }), rf = std(0x2b2f38); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) g.add(box(.2, 3.4, .2, w, x, 1.7, z)); for (const z of [-1.5, 1.5]) g.add(box(3.5, .18, .18, w, 0, 3.3, z)); for (const x of [-1.5, 1.5]) g.add(box(.18, .18, 3.5, w, x, 3.3, 0)); g.add(box(.18, .18, 3.2, w, 0, 3.3, 0));
  const r = new T.Mesh(new T.ConeGeometry(3.1, 1.3, 4), rf); r.rotation.y = Math.PI / 4; r.position.y = 4.05; g.add(r); const B = new T.Group(), pr = [[.0, 1.5], [.3, 1.48], [.5, 1.35], [.56, 1.1], [.6, .4], [.7, .1], [.72, 0], [.62, 0]].map(([x, y]) => new T.Vector2(x, y)); B.add(new T.Mesh(new T.LatheGeometry(pr, 32), b)); for (const y of [.3, .95]) { const q = new T.Mesh(new T.TorusGeometry(y < .5 ? .635 : .585, .025, 8, 32), b); q.rotation.x = Math.PI / 2; q.position.y = y; B.add(q) } B.position.y = 1.65; g.add(B); const s = cyl(.1, .1, 1.5, w, 0, 2.05, 1.6); s.rotation.x = Math.PI / 2; g.add(s); shadow(g); g.bell = B; g.stick = s; return g;
}
function kadomatsu() { const g = new T.Group(), b = std(0x6f9a4a, { roughness: .5 }), st = std(0xc9a86a), p = std(0x2f5a34); g.add(cyl(.32, .28, .5, st, 0, .25, 0, 16)); [[0, 1.5], [-.14, 1.2], [.14, 1.0]].forEach(([x, h], i) => { const c = cyl(.085, .085, h, b, x, .4 + h / 2, i ? .08 : -.05, 12); g.add(c); const e = cyl(.087, .087, .02, std(0xf1ecc8), x, .4 + h, i ? .08 : -.05, 12); g.add(e) }); for (let i = 0; i < 8; i++) { const c = new T.Mesh(new T.ConeGeometry(.09, .5, 5), p); const a = i * .785; c.position.set(Math.cos(a) * .24, .65, Math.sin(a) * .24); c.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(c) } g.add(box(.5, .05, .02, std(0xd02a2a), 0, .42, .3)); return g }
export function trainModel() {
  const g = new T.Group(), sv = std(0xd9dde2, { metalness: .5, roughness: .35 }), gr = std(0x2f9a5b, { roughness: .5 }), gl = std(0x1b2530, { roughness: .15, metalness: .3 }), dk = std(0x2a2c31), li = new T.MeshBasicMaterial({ color: 0xfff6d0 }), sk = [0xe0a880, 0xd59a6c, 0xeab690];
  for (let c = 0; c < 4; c++) { const z = -c * 8.3; g.add(box(2.7, 2.7, 8, sv, 0, 1.95, z), box(2.74, .32, 8.02, gr, 0, 1.25, z), box(2.5, .2, 7.8, dk, 0, 3.38, z)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const w = box(.04, .85, 1.35, gl, s * 1.36, 2.35, z - 2.9 + i * 1.95); g.add(w); for (let k = 0; k < 2; k++) { const h = new T.Mesh(new T.SphereGeometry(.17, 8, 6), std(sk[(i + k + c) % 3])); h.position.set(s * 1.32, 2.15, z - 3.2 + i * 1.95 + k * .55); h.scale.x = .5; g.add(h) } } for (const q of [-2.6, 2.6]) g.add(box(2.2, .5, 1.6, dk, 0, .35, z + q)) }
  g.add(box(2.3, 1.05, .05, gl, 0, 2.5, 4.02), box(.4, .22, .06, li, -.9, 1.25, 4.04), box(.4, .22, .06, li, .9, 1.25, 4.04)); const t = cv(x => { x.fillStyle = '#111'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffb53a'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('満員', 128, 34) }, 256); t.repeat.set(1, .25); t.offset.set(0, .75); const s = new T.Mesh(new T.PlaneGeometry(1.3, .33), new T.MeshBasicMaterial({ map: t })); s.position.set(0, 3.16, 4.06); g.add(s); return shadow(g);
}
export function tubModel() { const g = new T.Group(), m = std(0xb9c0c8, { metalness: .85, roughness: .28, side: T.DoubleSide }); g.add(cyl(1.5, 1.2, .8, m, 0, .4, 0, 36), cyl(1.58, 1.58, .07, m, 0, .03, 0, 36)); g.children[0].rotation.x = Math.PI; return shadow(g) }
export function ramenModel() { const g = new T.Group(), r = std(0xb9281c, { roughness: .3 }), w = std(0xfaf6ea); g.add(cyl(.95, .45, .7, r, 0, .5, 0, 32), cyl(.45, .5, .16, r, 0, .08, 0, 24), cyl(.86, .86, .04, std(0xc98a3a, { roughness: .2 }), 0, .83, 0, 32)); for (let i = 0; i < 7; i++) { const n = new T.Mesh(new T.TorusGeometry(.2 + i * .07, .03, 6, 28), std(0xf3d77e)); n.rotation.x = Math.PI / 2; n.position.set((i % 3 - 1) * .07, .87, (i % 2) * .08); g.add(n) } const n = cyl(.24, .24, .05, w, .35, .92, .25, 10); g.add(n, cyl(.28, .28, .06, std(0xb97a52), -.35, .92, .2, 16), box(.5, .55, .03, std(0x1d3a2a), 0, 1.1, -.62)); return shadow(g) }
export function phoneModel() { const g = new T.Group(), t = cv(x => { x.fillStyle = '#16324f'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 62px sans-serif'; x.fillText('部長', 128, 100); x.font = '700 30px sans-serif'; x.fillText('着信中…', 128, 150); x.fillStyle = '#39c26b'; x.beginPath(); x.arc(128, 205, 32, 0, 7); x.fill() }, 256), s = new T.Mesh(new T.PlaneGeometry(1.1, 2), new T.MeshBasicMaterial({ map: t })); s.position.z = .07; g.add(box(1.24, 2.2, .12, std(0x15171c, { roughness: .3 })), s); return shadow(g) }
export function clockModel(H = 7, mi = 42) { // 駅前の時計（7時42分）
  const g = new T.Group(), k = std(0x23272f, { metalness: .5, roughness: .4 }), f = cv(x => { x.fillStyle = '#fbfaf4'; x.fillRect(0, 0, 512, 512); x.translate(256, 256); x.fillStyle = '#15171c'; x.font = '700 52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); x.fillRect(i % 5 ? -2 : -5, -240, i % 5 ? 4 : 10, i % 5 ? 14 : 28); x.restore() } for (let i = 1; i < 13; i++) x.fillText(i, Math.sin(i * Math.PI / 6) * 180, -Math.cos(i * Math.PI / 6) * 180) }, 512);
  g.add(cyl(.06, .08, 3.4, k, 0, 1.7, 0)); const h = cyl(.62, .62, .2, k, 0, 3.7, 0, 48); h.rotation.x = Math.PI / 2; const d = new T.Mesh(new T.CircleGeometry(.56, 48), new T.MeshStandardMaterial({ map: f, roughness: .5 })); d.position.set(0, 3.7, .105); g.add(h, d);
  const hand = (l, w, z, c, a) => { const p = new T.Group(), b = box(w, l, .012, std(c), 0, l * .42, 0); p.add(b); p.position.set(0, 3.7, z); p.rotation.z = -a * Math.PI / 180; g.add(p); return p }; hand(.3, .04, .12, 0x15171c, (H + mi / 60) * 30); g.min = hand(.44, .028, .135, 0x15171c, mi * 6); g.sec = hand(.48, .012, .15, 0xd8331f, 210); return shadow(g);
}
let _b; export function pool() { _b ||= cv(x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(2,2,8,1)'); g.addColorStop(.7, 'rgba(2,2,8,.94)'); g.addColorStop(1, 'rgba(2,2,8,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }, 128); const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: _b, transparent: true, depthWrite: false })); m.position.y = .03; m.scale.setScalar(.01); return m }
export function chestModel() { const g = models.chest.scene.clone(true); const b = new T.Box3().setFromObject(g), s = b.getSize(new T.Vector3()), o = new T.Group(); g.scale.multiplyScalar(.85 / Math.max(s.x, s.z)); o.add(g); const b2 = new T.Box3().setFromObject(o); g.position.y -= b2.min.y; return shadow(o) }
