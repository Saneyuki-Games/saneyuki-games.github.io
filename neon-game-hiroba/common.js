/* ミニゲーム共通：音・画面の文字・3Dの土台・おわりの画面 */
const $ = i => document.getElementById(i);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a);
const CY = '#19f0ff', PK = '#ff3da8', LI = '#d4ff3a', OR = '#ff8a2b', VI = '#8fa8ff', GO = '#ffd23a';

/* ---------- 音 ---------- */
let ac, sfx, mus, bgmOn = false, bstep = 0, bnext = 0, bset = { tempo: .125, ch: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 67], [43, 55, 59, 62]] };
function audio() {
  if (!ac) try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const l = ac.createDynamicsCompressor(); l.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(l); mus.connect(l); volume();
  } catch (e) { return; }
  if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {});
}
function volume() { if (!ac) return; const o = Wallet.data(); sfx.gain.value = (o.vs ?? 50) / 100; mus.gain.value = (o.vm ?? 50) / 100 * .26; }
function tone(f, d, type = 'square', vol = .2, to = 0, late = 0, out) {
  if (!ac || ac.state !== 'running') return;
  const t = out ? late : ac.currentTime + late, o = ac.createOscillator(), n = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  n.gain.setValueAtTime(vol, t); n.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(n).connect(out || sfx); o.start(t); o.stop(t + d + .02);
}
const jingle = (a, d = .08) => a.forEach((f, n) => tone(f, .17, 'square', .16, 0, n * d));
setInterval(() => {
  if (!bgmOn || !ac || ac.state !== 'running') return;
  if (bnext < ac.currentTime) bnext = ac.currentTime + .05;
  while (bnext < ac.currentTime + .25) {
    const c = bset.ch[(bstep >> 4) % 4], i = bstep % 16, hz = m => 440 * 2 ** ((m - 69) / 12);
    if (i % 4 !== 3) tone(hz(c[0]), .16, 'sawtooth', .2, 0, bnext, mus);
    tone(hz(c[[1, 3, 2, 3, 1, 2, 3, 2][i % 8]] + (i > 7 ? 24 : 12)), .15, 'triangle', .26, 0, bnext, mus);
    if (i % 4 === 0) tone(130, .13, 'sine', .75, 42, bnext, mus);
    bnext += bset.tempo; bstep++;
  }
}, 90);
addEventListener('pointerdown', audio, true); addEventListener('keydown', audio, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else if (ac) ac.resume().catch(() => {}); });

function fly(s, x, y, c) { const e = document.createElement('div'); e.className = 'fly'; e.textContent = s; e.style.cssText = `left:${clamp(x, 60, innerWidth - 60)}px;top:${clamp(y, 60, innerHeight)}px;color:${c}`; document.body.append(e); setTimeout(() => e.remove(), 1000); }

/* ---------- 3Dの土台 ---------- */
function Stage(cv, bg = '#05071a') {
  const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 5, 6000);
  scene.background = new THREE.Color(bg);
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#2a1050', .8));
  const sun = new THREE.DirectionalLight('#ffffff', .7); sun.position.set(-200, 500, 400); scene.add(sun);
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
  const soft = tex(64, 64, q => { const d = q.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, '#fff'); d.addColorStop(.3, 'rgba(255,255,255,.42)'); d.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = d; q.fillRect(0, 0, 64, 64); });
  const env = (() => {
    const t = tex(256, 128, (q, w, h) => { const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#dff3ff'); d.addColorStop(.3, '#5b7bff'); d.addColorStop(.52, '#12082f'); d.addColorStop(.75, '#7a1f9a'); d.addColorStop(1, '#101440'); q.fillStyle = d; q.fillRect(0, 0, w, h); q.fillStyle = CY; q.fillRect(20, 30, 46, 16); q.fillStyle = PK; q.fillRect(160, 30, 50, 16); });
    t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(ren), r = p.fromEquirectangular(t).texture; p.dispose(); return r;
  })();
  const S = {
    ren, scene, cam, tex, soft, env, W: 0, H: 0, onsize: null,
    lit: (c, e = .35, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: .35, metalness: .3, envMap: env, envMapIntensity: .6, ...o }),
    flat: (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o }),
    mesh(geo, mat, x = 0, y = 0, z = 0, par = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; },
    pool(x, y, z, s, c, a = .6, par = scene) { const m = S.mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: c, map: soft, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false }), x, y, z, par); m.rotation.x = -Math.PI / 2; return m; },
    stars(n, box) { const p = [], c = [], k = ['#ffffff', '#8fd8ff', '#ff9ad6'].map(x => new THREE.Color(x)); for (let i = 0; i < n; i++) { p.push(rnd(box[0], box[1]), rnd(box[2], box[3]), rnd(box[4], box[5])); const e = k[i % 3]; c.push(e.r, e.g, e.b); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); scene.add(new THREE.Points(b, new THREE.PointsMaterial({ size: 10, map: soft, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); },
    sp(v) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * S.W, (1 - p.y) / 2 * S.H]; },
    ray(x, y) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / S.W * 2 - 1, 1 - y / S.H * 2), cam); return r; },
    size() { const r = cv.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return; S.W = r.width; S.H = r.height; ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * q); ren.setSize(S.W, S.H, false); cam.aspect = S.W / S.H; cam.updateProjectionMatrix(); S.onsize && S.onsize(S.W, S.H); },
    run(f) { let last = 0; const loop = now => { const raw = now - last, dt = clamp(raw / 1000, 0, .05); last = now; if (raw < 200) { slow += ((raw > 24 ? 1 : -1) - slow) * .012; if (slow > .6 && q > .5) { q -= .2; slow = 0; S.size(); } } if (S.W && f(dt, now / 1000) !== false) ren.render(scene, cam); requestAnimationFrame(loop); }; requestAnimationFrame(t => { last = t; loop(t); }); }
  };
  let q = 1, slow = 0;
  const ro = new ResizeObserver(() => S.size()); ro.observe(cv.parentElement);
  /* 火花 */
  const N = 220, pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), pg = new THREE.BufferGeometry(); let ps = [];
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 26, map: soft, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  S.boom = (x, y, z, c, n = 20, f = 260) => { c = new THREE.Color(c); for (let i = 0; i < n && ps.length < N; i++) { const a = rnd(0, 6.28), b = rnd(-1, 1), s = rnd(.2, 1) * f, k = Math.sqrt(1 - b * b); ps.push({ x, y, z, a: Math.cos(a) * k * s, b: b * s + 80, d: Math.sin(a) * k * s, t: 1, c }); } };
  S.dot = (x, y, z, c, t = .5) => { if (ps.length < N) ps.push({ x, y, z, a: 0, b: 0, d: 0, t, c: new THREE.Color(c), still: 1 }); };
  S.sparks = dt => { ps = ps.filter(p => (p.t -= dt * 1.7) > 0); for (let i = 0; i < N; i++) { const p = ps[i], k = i * 3; if (!p) { pc[k] = pc[k + 1] = pc[k + 2] = 0; continue; } if (!p.still) p.b -= 400 * dt; p.x += p.a * dt; p.y += p.b * dt; p.z += p.d * dt; pp[k] = p.x; pp[k + 1] = p.y; pp[k + 2] = p.z; pc[k] = p.c.r * p.t; pc[k + 1] = p.c.g * p.t; pc[k + 2] = p.c.b * p.t; } pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true; };
  return S;
}

/* ---------- 時間つきミニゲーム（はじまり・点・おわり） ---------- */
function Mini(o) { /* id, cost, time, begin(), coins(score) */
  document.body.insertAdjacentHTML('beforeend', `<div class="hud"><div style="flex:1"><div class="num" id="sc">0</div></div><div class="num" id="tm" style="color:var(--c)"></div><div style="flex:1;text-align:right"><button id="quit">ひろばへ</button></div></div>
<div class="over" id="end" hidden><div class="box"><h2 id="eh"></h2><div class="num" id="es"></div><p id="eb" style="font-size:14px"></p><p class="coin" id="ec" style="font-size:20px;color:var(--gold)"></p><button class="go" id="again"></button><button class="sub" id="back">ひろばへ</button></div></div>`);
  const G = {
    on: false, score: 0, t: 0,
    add(n, x, y, c) { G.score = Math.max(0, G.score + n); $('sc').textContent = G.score; fly((n > 0 ? '+' : '') + n, x, y, c); },
    start() {
      if (!Wallet.pay(o.id, o.cost)) { $('ec').textContent = 'コインが たりないよ'; return; }
      audio(); $('end').hidden = true; G.score = 0; $('sc').textContent = 0; G.t = o.time; G.on = true; bgmOn = true; o.begin(); fly('スタート！', innerWidth / 2, innerHeight * .4, LI); jingle([523, 784, 1047]);
    },
    tick(dt) {
      if (!G.on) return; const a = Math.ceil(G.t); G.t -= dt; const b = Math.max(0, Math.ceil(G.t)); $('tm').textContent = b;
      if (a !== b && b <= 5 && b > 0) tone(880, .08, 'square', .14);
      if (G.t <= 0) {
        G.on = false; bgmOn = false; const c = o.coins(G.score), nb = Wallet.best(o.id, G.score); Wallet.coin += c;
        $('eh').textContent = nb ? '新記録！' : 'おしまい！'; $('es').textContent = G.score; $('eb').textContent = `さいこう記録 ${Wallet.getBest(o.id)}　もっているコイン ${Wallet.coin}まい`;
        $('ec').textContent = `● ${c}まい ゲット！`; $('again').textContent = `もう1回　● ${o.cost}`; jingle(nb ? [523, 659, 784, 1047, 1319] : [784, 659, 523]);
        setTimeout(() => { $('end').hidden = false; }, 700);
      }
    }
  };
  $('again').onclick = G.start; $('back').onclick = $('quit').onclick = goPlaza;
  addEventListener('keydown', e => { if (e.key === 'Escape') goPlaza(); });
  return G;
}
