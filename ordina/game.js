// 黎明のオルディナ：進行・フィールド・バトル
import { T, R, scene, cam, setStage, pano, loadModels, Actor, chestModel, vending, add, props, solids, burst, puff, pillar, sparks, smoke, tickFx, followSun, lowerRes, time, small, setMood, clockModel, pool, resize, shadeM, photoModel, trainModel, tubModel, ramenModel, phoneModel, bellModel, yataiModel, chochin } from './world.js';
const $ = q => document.querySelector(q), D = window.D, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => s.replace(/\{(.+?)\|(.+?)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
const p2 = () => S && S.stage > 4, pt = () => S ? (S.stage / 5 | 0) + 1 : 1, lastSt = () => S.stage % 5 === 4, TN = () => ['影', '光', '時'][pt() - 1], skin = (st, c) => st.p3 ? { time: c || st.rim } : st.p2 ? { light: c || st.rim } : { shade: c || st.rim };
const touch = matchMedia('(pointer:coarse)').matches;

// ---------- 音
const A = { on: true, buf: {} };
function initAudio() {
  if (A.c) { A.c.resume(); return } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = A.c = new C(); A.out = c.createGain(); A.out.gain.value = A.on ? 1 : 0; A.out.connect(c.destination); A.mus = c.createGain(); A.mus.gain.value = .5; A.mus.connect(A.out);
  const con = c.createConvolver(), l = c.sampleRate * 2.6, ir = c.createBuffer(2, l, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 2.6) } con.buffer = ir; A.rev = con; const w = c.createGain(); w.gain.value = .55; con.connect(w); w.connect(A.mus);
  for (const n in SOUNDS) { const b = atob(SOUNDS[n]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); c.decodeAudioData(u.buffer, x => A.buf[n] = x, () => { }) }
  fetch('battle.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { A.bat = b; if (A.want === 'battle') music('battle') }).catch(() => { });
}
// ---------- 声
const VC = {}; let vNow = null, vEnd = 0; A.voice = true; try { A.voice = localStorage.getItem('ordina-voice') !== '0' } catch (e) { }
const vd = (w, t) => VOICES[D.vid(w, t)]?.[0] || 0, vload = (w, t) => { const id = D.vid(w, t); if (!VOICES[id] || !A.c) return Promise.resolve(null); return VC[id] ||= ((A.vf ||= {})[VOICES[id][3] || 0] ||= fetch(['voice-cast.mp3', 'voice-cast2.mp3', 'voice-cast3.mp3', 'voice-cast4.mp3'][VOICES[id][3] || 0]).then(r => r.arrayBuffer())).then(b => b.slice(VOICES[id][1], VOICES[id][1] + VOICES[id][2])).then(b => new Promise((y, n) => A.c.decodeAudioData(b, y, n))).catch(() => { delete VC[id]; A.vf = {}; return null }) };
function hushV() { vNow?.stop(); vNow = null; vEnd = 0; if (A.c) A.mus.gain.setTargetAtTime(.5, A.c.currentTime, .25) }
function speak(w, t, duck = .16, vol = 1.25) { // だれが, セリフ
  hushV(); if (!A.voice || !A.c || !vd(w, t)) return; let dead = false, src = null; const me = vNow = { stop() { dead = true; try { src?.stop() } catch (e) { } } }; vEnd = A.c.currentTime + 9;
  vload(w, t).then(b => { if (dead || !b) return; src = A.c.createBufferSource(); const g = A.c.createGain(); g.gain.value = vol; src.buffer = b; src.connect(g); g.connect(A.out); vEnd = A.c.currentTime + b.duration; A.mus.gain.setTargetAtTime(duck, A.c.currentTime, .08); src.onended = () => { if (vNow === me) hushV() }; src.start() });
}
const NM = { minato: '湊', rin: '凛', tetsu: '鉄', nox: 'ノクス', lux: 'ルクス', tokiwa: 'トキワ' };
function shout(k, g, must) { const L = D.story.shout[k]?.[g]; if (!L || !A.c || (!must && (A.c.currentTime < vEnd || Math.random() < .3))) return; speak(NM[k], pick(L), .36, 1.15) }
const preShout = () => ['minato', 'rin', 'tetsu', 'nox', 'lux', 'tokiwa'].forEach(k => { if (S.party.includes(k) || (k === 'nox' && S.stage === 4) || (k === 'lux' && S.stage === 9) || (k === 'tokiwa' && S.stage === 14)) Object.values(D.story.shout[k]).flat().forEach(t => vload(NM[k], t)) });
const sfx = (n, v = .7, r = 1) => { const b = A.buf[n]; if (!b) return; const s = A.c.createBufferSource(), g = A.c.createGain(); s.buffer = b; s.playbackRate.value = r * rnd(.96, 1.04); g.gain.value = v; s.connect(g); g.connect(A.out); s.start() };
function note(f, t, d, v, type = 'triangle', wet = 1) { const c = A.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (d > 1.5 ? .5 : .012)); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(A.mus); if (wet) g.connect(A.rev); o.start(t); o.stop(t + d + .05) }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// ピアノの音を計算で作る（一度作った音は使いまわす）
const PN = {}; function pno(m, t, v, pan = 0) {
  const c = A.c, r = 22050; if (!PN[m]) { const f = hz(m), n = r * (m < 50 ? 4.5 : 3.4) | 0, b = PN[m] = c.createBuffer(1, n, r), d = b.getChannelData(0); for (let h = 1; h < 9; h++) { const F = f * h * Math.sqrt(1 + .0005 * h * h); if (F > 9000) break; const a = [0, 1, .52, .3, .2, .11, .08, .05, .03][h], q = (.75 + h * .55) * (m < 50 ? .7 : 1.05), w = 2 * Math.PI * F / r; for (let i = 0; i < n; i++) d[i] += a * Math.exp(-q * i / r) * (Math.sin(w * i) + .6 * Math.sin(w * 1.0011 * i)) } let pk = 0; for (let i = 0; i < n; i++) { if (i < 90) d[i] *= i / 90; if (i < 700) d[i] += (Math.random() - .5) * .16 * (1 - i / 700); if (i > n - 2000) d[i] *= (n - i) / 2000; pk = Math.max(pk, Math.abs(d[i])) } for (let i = 0; i < n; i++) d[i] /= pk }
  const s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); s.buffer = PN[m]; l.type = 'lowpass'; l.frequency.value = 900 + v * 5200; g.gain.value = v * 1.7; s.connect(l); l.connect(g); let o = g; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; g.connect(o) } o.connect(A.mus); o.connect(A.rev); s.start(t);
}
function breath(t) { // 影が通りすぎるような、低い息の音
  const c = A.c, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); if (!A.nz) { A.nz = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = A.nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } n.buffer = A.nz; n.loop = true; f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(180, t); f.frequency.linearRampToValueAtTime(rnd(380, 620), t + 1.6); f.frequency.linearRampToValueAtTime(150, t + 3.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + 1.7); g.gain.linearRampToValueAtTime(0, t + 3.7); n.connect(f); f.connect(g); let o = g; if (c.createStereoPanner) { o = c.createStereoPanner(); const p = Math.random() < .5 ? -.9 : .9; o.pan.setValueAtTime(p, t); o.pan.linearRampToValueAtTime(-p, t + 3.7); g.connect(o) } o.connect(A.mus); o.connect(A.rev); n.start(t); n.stop(t + 3.8);
}
// 影のうろつくフィールドの曲：[拍, 高さ] ×8小節
const MEL = [[[0, 3], [3, 2], [5, 0]], [[4, 8], [6, 7]], [[0, 3], [3, 2], [5, -1]], [[2, 0], [7, 1]], [[0, 7], [2, 8], [3, 7], [6, 3]], [[0, 6], [4, 5]], [[0, 3], [2, 2], [4, 1]], [[0, 0]]], BAS = [[0, 15], [0, 15], [-4, 16], [-4, 16], [-7, 15], [-7, 15], [-5, 16], [0, 15]];
function shadowPiano(st) {
  const root = [45, 43, 40, 42, 38][st], bt = [.43, .41, .47, .4, .45][st]; let i = 0, nx = A.c.currentTime + .15;
  A.iv = setInterval(() => { if (nx < A.c.currentTime) nx = A.c.currentTime + .05; while (nx < A.c.currentTime + .8) {
    const s = i % 8, b = (i >> 3) % 8, lap = (i >> 6) % 3, [o, th] = BAS[b], hu = () => nx + rnd(0, .022), n = { 0: 0, 2: 7, 3: 12, 4: th, 6: 12, 7: 7 }[s];
    if (n !== undefined && !(lap === 2 && s % 2)) pno(root + o + n, hu(), s ? rnd(.13, .19) : .34, -.25);
    if (s === 0) { pno(root + o - 12, hu(), .3, -.35); if (b % 2 === 0) note(hz(root + o - 12), nx, bt * 15, .05, 'sine') }
    if (i >= 16) for (const [q, m] of MEL[b]) if (q === s) { pno(root + 24 + m, hu(), rnd(.3, .4), .2); if (lap === 1) pno(root + 36 + m, hu() + .03, .11, .5) }
    if (b === 7 && s === 5) { pno(root + 36, hu(), .12, .7); pno(root + 37, hu() + .06, .1, .7) }
    if (s === 1 && b % 2 && Math.random() < .55) breath(nx); nx += bt * (b === 7 && s > 4 ? 1.12 : 1); i++ } }, 150);
}
// 第二弾のフィールドの曲：明るすぎて、なんだか落ちつかないオルゴール
function bel(m, t, v, pan = 0) { const c = A.c, f = hz(m); let o = c.createGain(); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; o.connect(p); p.connect(A.mus); p.connect(A.rev) } else { o.connect(A.mus); o.connect(A.rev) } for (const [h, a, d] of [[1, 1, 1.5], [2.01, .35, .9], [3.02, .22, .5], [5.43, .12, .22]]) { const q = c.createOscillator(), g = c.createGain(); q.frequency.value = f * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + d); q.connect(g); g.connect(o); q.start(t); q.stop(t + d + .05) } }
const LMEL = [[[0, 12], [2, 16], [4, 19]], [[0, 23], [3, 21], [4, 19]], [[0, 16], [2, 18], [4, 21]], [[0, 19]], [[0, 12], [2, 16], [4, 19]], [[0, 24], [3, 23], [4, 18]], [[0, 16], [2, 15], [4, 12]], [[1, 13]]], LBAS = [0, 4, 2, 7, 0, 9, 5, 1];
function lightBox(st) {
  const root = [60, 62, 57, 59, 60][st], bt = [.33, .3, .36, .38, .34][st]; let i = 0, nx = A.c.currentTime + .15;
  A.iv = setInterval(() => { if (nx < A.c.currentTime) nx = A.c.currentTime + .05; while (nx < A.c.currentTime + .8) {
    const s = i % 6, b = (i / 6 | 0) % 8, lap = (i / 48 | 0) % 4, o = LBAS[b];
    if (s === 0) { pno(root - 24 + o, nx, .26, -.3); note(hz(root - 12 + o), nx, bt * 7, .03, 'sine') } if (s === 2 || s === 4) { bel(root + o + (b === 7 ? 6 : 7), nx, .035, -.4); bel(root + o + (b === 7 ? 3 : 4), nx + .012, .03, .4) }
    for (const [q, m] of LMEL[b]) if (q === s) { bel(root + m, nx + rnd(0, .012), .085, .15); if (lap === 2) bel(root + m + 12, nx + .05, .03, .6); if (lap === 3 && Math.random() < .3) bel(root + m + 1, nx + .09, .03, -.7) }
    if (b === 7 && s === 5) nx += bt * (lap === 3 ? 3 : 1); if (b === 3 && s === 1 && Math.random() < .5) breath(nx); nx += bt * (1 + (b === 6 ? s * .035 : 0)); i++ } }, 150);
}
// 除夜の鐘の音
function gong(v = .5) { const c = A.c; if (!c) return; const t = c.currentTime; for (const [f, a, d] of [[82, 1, 7], [131, .55, 5.5], [164.5, .4, 5], [221, .3, 3.5], [283, .22, 2.6], [392, .14, 1.6], [611, .08, .8]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .5, t + .012); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g); g.connect(A.out); g.connect(A.rev); o.start(t); o.stop(t + d + .1) } sfx('impact', .5, .5) }
// 第三弾のフィールドの曲：こわれた時計と、さびしいお琴
function plk(m, t, v, pan = 0) { const c = A.c, f = hz(m), o = c.createOscillator(), q = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = 'sawtooth'; q.type = 'triangle'; for (const [x, d] of [[o, 1], [q, 2.003]]) { x.frequency.setValueAtTime(f * d * 1.018, t); x.frequency.exponentialRampToValueAtTime(f * d, t + .05); x.connect(l); x.start(t); x.stop(t + 1.9) } l.type = 'lowpass'; l.Q.value = 2; l.frequency.setValueAtTime(4200, t); l.frequency.exponentialRampToValueAtTime(420, t + .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + 1.8); l.connect(g); let e = g; if (c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e) } e.connect(A.mus); e.connect(A.rev) }
const KMEL = [[[0, 12], [3, 13], [4, 12]], [[0, 8], [2, 7], [5, 5]], [[0, 7], [3, 8], [6, 12]], [[0, 7]], [[0, 17], [2, 13], [4, 12]], [[0, 8], [3, 12], [4, 8], [6, 7]], [[0, 5], [2, 1], [4, 0]], [[0, 0]]], KBAS = [0, 0, -4, -5, -7, -4, 1, 0];
function koto(st) {
  const root = [57, 55, 52, 50, 48][st], bt = [.4, .44, .42, .48, .46][st]; let i = 0, nx = A.c.currentTime + .2;
  A.iv = setInterval(() => { if (nx < A.c.currentTime) nx = A.c.currentTime + .05; while (nx < A.c.currentTime + .8) { const s = i % 8, b = (i >> 3) % 8, lap = (i >> 6) % 3, o = KBAS[b]; note(s % 2 ? 1500 : 1900, nx, .03, .022, 'square', 1); if (s === 0) pno(root - 12 + o, nx, .26, -.3); if (s === 4) pno(root - 5 + o, nx, .15, -.2); if (b % 2 === 0 && s === 0) note(hz(root - 24 + (o < -5 ? o + 12 : o)), nx, bt * 15, .045, 'sine');
    for (const [q, m] of KMEL[b]) if (q === s) { plk(root + m, nx + rnd(0, .02), .09, .2); if (lap === 1) plk(root + m + 12, nx + .09, .035, -.5) } if (b === 7 && s >= 2 && s < 7 && lap !== 1) plk(root + [0, 1, 5, 7, 8][s - 2] + 12, nx - (s - 2) * .17, .045, .5); if (b === 3 && s === 4 && Math.random() < .5) breath(nx); nx += bt; i++ } }, 150);
}
function music(k) {
  A.want = k; if (!A.c) return; if (A.src) { try { A.src.stop() } catch (e) { } A.src = null } clearInterval(A.iv);
  if (k === 'battle') { if (!A.bat) return; const s = A.src = A.c.createBufferSource(); s.buffer = A.bat; s.loop = true; const g = A.c.createGain(); g.gain.value = .75; s.connect(g); g.connect(A.mus); s.start(); return }
  if (k === null) return; if (typeof k === 'number') return k > 9 ? koto(k - 10) : k > 4 ? lightBox(k - 5) : shadowPiano(k); const N = D.stages[k === 'title' ? 3 : 0].notes, seq = [0, 0, -4, -2]; let i = 0, nx = A.c.currentTime + .1; const bt = k === 'title' ? .52 : .44;
  A.iv = setInterval(() => { while (nx < A.c.currentTime + .6) { const b = i >> 3, tr = seq[b % 4]; if (i % 8 === 0) { [N[0] - 12, N[0], N[2], N[1]].forEach(m => note(hz(m + tr), nx, bt * 9, .05, 'sine')) } const p = [0, 2, 3, 4, 3, 2, 4, 1][(i * (b % 2 ? 3 : 1)) % 8]; if (i % 2 === 0 || Math.random() < .55) note(hz(N[p] + tr + (b % 4 === 3 ? 12 : 0)), nx, 1.2, .075); if (i % 16 === 12) note(hz(N[4] + tr + 12), nx, 2.4, .035, 'sine'); nx += bt; i++ } }, 150);
}

// ---------- 時計（await wait(秒)）
let timers = []; const wait = s => new Promise(r => timers.push({ t: s, r })), tweens = [];
const tween = (d, f, e = k => k * k * (3 - 2 * k)) => new Promise(r => tweens.push({ t: 0, d, f, e, r }));

// ---------- 状態
const KEY = 'ordina-save-1'; let S = null, state = 'title', stage = null, hero = null, foes = [], chests = [], vend = null, portal = null, npc = null, near = null, B = null, seen = {};
const fresh = () => ({ stage: 0, party: ['minato'], lv: 1, exp: 0, yen: 60, wl: 0, charm: 0, items: { onigiri: 3, coffee: 1, drink: 0, bento: 0 }, hp: {}, mp: {}, dawn: 0, known: {}, clue: 0, vt: 0, bond: 0, mem: {} });
const KEY2 = 'ordina-save-2', CLR = 'ordina-clear', getJ = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, setJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
// 第二弾のはじまり：第一弾をクリアした強さから（記録がなくても、クリアした時と同じくらいの強さで始まる）
const fresh2 = () => { const c = getJ(CLR) || {}; return { ...fresh(), part: 2, stage: 5, party: ['minato', 'nox'], lv: Math.max(15, c.lv || 0), yen: Math.max(800, c.yen || 0), wl: Math.max(5, c.wl || 0), charm: Math.max(5, c.charm || 0), items: { onigiri: Math.max(3, c.items?.onigiri || 0), coffee: Math.max(3, c.items?.coffee || 0), drink: Math.max(2, c.items?.drink || 0), bento: Math.max(2, c.items?.bento || 0) }, dawn: 1, clue: 5, vt: 1 } };
const KEY3 = 'ordina-save-3', CLR2 = 'ordina-clear-2', keyOf = p => p === 3 ? KEY3 : p === 2 ? KEY2 : KEY;
const fresh3 = () => { const c = getJ(CLR2) || {}; return { ...fresh(), part: 3, stage: 10, party: ['minato', 'nox', 'rin'], lv: Math.max(33, c.lv || 0), yen: Math.max(4000, c.yen || 0), wl: Math.max(8, c.wl || 0), charm: Math.max(10, c.charm || 0), items: { onigiri: Math.max(3, c.items?.onigiri || 0), coffee: Math.max(4, c.items?.coffee || 0), drink: Math.max(3, c.items?.drink || 0), bento: Math.max(4, c.items?.bento || 0) }, dawn: 1, clue: 10, vt: 1, mem: c.mem || {} } };
const save = () => setJ(keyOf(S.part), { ...S, stage: S.stage + (portal && !lastSt() ? 1 : 0) }); // ボスをたおしたあとは、次の章から
const loadS = part => { const s = getJ(keyOf(part)); if (!s || !s.party) return null; const o = { ...fresh(), ...s }; o.clue = Math.max(o.clue, o.clear ? (part || 1) * 5 : o.stage); return o };
const st = k => { const s = D.stat(k, S.lv); s.atk += S.wl * 5; s.def += S.charm * 2; s.atk += 4 * memDone(); return s };
const MEM = 6, memDone = () => Object.values(S.mem || {}).filter(a => a.length >= MEM).length;
const healAll = () => S.party.forEach(k => { const s = st(k); S.hp[k] = s.hp; S.mp[k] = s.mp });

// ---------- 入力
const keys = {}; let yaw = 0, pitch = .3, dist = 6.2, stick = null, press = 0, onAct = null, menuBack = null;
addEventListener('keydown', e => {
  keys[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  const act = ['Space', 'Enter', 'KeyF', 'KeyE'].includes(e.code);
  if (!$('#narr').hidden || !$('#dlg').hidden) { if (act) { e.preventDefault(); onAct?.() } return }
  const box = !$('#pan').hidden ? $('#pan') : $('#cmd').children.length ? $('#cmd') : null;
  if (box && $('#ring').hidden) { const bs = [...box.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement); const mv = { ArrowDown: 1, ArrowRight: 1, KeyS: 1, ArrowUp: -1, ArrowLeft: -1, KeyW: -1 }[e.code]; if (mv && bs.length) { bs[(i + mv + bs.length) % bs.length].focus(); sfx('ui', .3) } if (act && bs.length) { e.preventDefault(); (i < 0 ? bs[0] : bs[i]).click() } if (e.code === 'Escape' || e.code === 'Backspace') menuBack?.(); return }
  if (M) { if (e.code === 'Escape') $('#skip').click(); return }
  if (state === 'battle') { if (act) { e.preventDefault(); tapTime() } return }
  if (state === 'field' && (e.code === 'KeyK' || e.code === 'KeyX')) return sdash();
  if (state === 'field' && (e.code === 'KeyJ' || e.code === 'KeyC')) return jump();
  if (state === 'field') { if (act) { e.preventDefault(); action() } if (e.code === 'KeyM' || e.code === 'Escape') menu() }
});
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0 });
const ptr = {}; const C = $('#c');
C.addEventListener('pointerdown', e => { if (state === 'battle') { tapTime(); return } if (state !== 'field') return; if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; const s = $('#stick'); s.style.left = e.clientX - 66 + 'px'; s.style.top = e.clientY - 66 + 'px'; s.style.bottom = 'auto' } else ptr[e.pointerId] = { x: e.clientX, y: e.clientY, m: 0, mouse: e.pointerType === 'mouse' }; try { C.setPointerCapture(e.pointerId) } catch (e) { } });
C.addEventListener('pointermove', e => { if (stick && stick.id === e.pointerId) { let dx = (e.clientX - stick.x) / 50, dy = (e.clientY - stick.y) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l } stick.dx = dx; stick.dy = dy; $('#stick i').style.transform = `translate(${dx * 40}px,${dy * 40}px)` } const p = ptr[e.pointerId]; if (p) { const dx = e.clientX - p.x, dy = e.clientY - p.y; p.m += Math.abs(dx) + Math.abs(dy); yaw -= dx * .0055; pitch = clamp(pitch + dy * .004, .06, .95); p.x = e.clientX; p.y = e.clientY } });
const up = e => { if (stick && stick.id === e.pointerId) { stick = null; $('#stick i').style.transform = '' } const p = ptr[e.pointerId]; if (p) { if (p.m < 6 && p.mouse && state === 'field') action(); delete ptr[e.pointerId] } };
C.addEventListener('pointerup', up); C.addEventListener('pointercancel', up); C.addEventListener('wheel', e => { dist = clamp(dist + e.deltaY * .005, 3.5, 11) }, { passive: true }); document.addEventListener('contextmenu', e => e.preventDefault());
$('#dbtn').onpointerdown = e => { e.preventDefault(); sdash() }; $('#jbtn').onpointerdown = e => { e.preventDefault(); jump() }; $('#abtn').onclick = () => state === 'field' && action(); $('#mbtn').onclick = () => state === 'field' && menu(); $('#hbtn').onclick = () => state === 'field' && goHome();
$('#bt').addEventListener('pointerdown', () => { });

// ---------- 会話・ナレーション
let skipAll = false, onEvent = null; $('#skip').onclick = () => { skipAll = true; M?.wake?.(); onAct?.() };
async function say(lines) {
  const prev = state; state = 'talk'; skipAll = false; $('#dlg').hidden = false; $('#skip').hidden = false; hudShow();
  let li = 0; for (const [n, t, ev] of lines) { li++; if (skipAll) break; if (ev) onEvent?.(); speak(n, t); if (lines[li]) vload(lines[li][0], lines[li][1]); $('#dlg h3').textContent = n; const el = $('#dlg div'), full = esc(t); sfx('ui', .25, n === 'ノクス' ? .5 : 1);
    const parts = full.match(/<ruby>.*?<\/ruby>|[\s\S]/g); let i = 0, done = false; await new Promise(res => { const iv = setInterval(() => { i += 1; el.innerHTML = parts.slice(0, i).join(''); if (i >= parts.length) { done = true; clearInterval(iv) } }, 26); onAct = () => { if (!done && !skipAll) { done = true; clearInterval(iv); el.innerHTML = full } else { clearInterval(iv); res() } } }) }
  hushV(); onAct = null; $('#dlg').hidden = true; $('#skip').hidden = true; state = prev; hudShow();
}
$('#dlg').onclick = () => onAct?.(); $('#narr').onclick = () => onAct?.();
async function narrate(L) { skipAll = false; const n = $('#narr'), d = n.firstElementChild; n.hidden = false; $('#skip').hidden = false; for (const t of L) { if (skipAll) break; d.style.opacity = 0; await new Promise(r => setTimeout(r, 350)); d.innerHTML = esc(t); d.style.opacity = 1; speak('', t); await new Promise(r => onAct = r) } hushV(); onAct = null; n.hidden = true; $('#skip').hidden = true }
const fade = async (on, t = 500) => { $('#fade').style.opacity = on ? 1 : 0; await new Promise(r => setTimeout(r, t)) };
async function banner(sub, t, d = 2.4, c = '') { const b = $('#banner'); b.className = c; b.children[0].textContent = sub; b.children[1].textContent = t; b.style.opacity = 1; await wait(d); b.style.opacity = 0 }
function panel(html) { const p = $('#pan'); p.hidden = false; p.firstElementChild.innerHTML = html; p.querySelector('button')?.focus(); return p.firstElementChild }
const closeP = () => { $('#pan').hidden = true; menuBack = null };

// ---------- 画面の表示
function hudShow() { $('#hud').hidden = !['field'].includes(state); $('#bt').hidden = state !== 'battle'; $('#stick').hidden = !touch; $('#dbtn').hidden = !p2() }
const card = (k, act) => { const s = st(k), hp = Math.max(0, Math.round(S.hp[k])), mp = Math.round(S.mp[k]); return `<div class="pc${act ? ' act' : ''}${hp <= 0 ? ' ko' : ''}"><h4>${D.heroes[k].name}<small>Lv ${S.lv}</small></h4><div class="nums"><span>HP</span><span>${hp}/${s.hp}</span></div><div class="bar${hp < s.hp * .3 ? ' low' : ''}"><i style="width:${hp / s.hp * 100}%"></i></div><div class="nums"><span>気力</span><span>${mp}/${s.mp}</span></div><div class="bar m"><i style="width:${mp / s.mp * 100}%"></i></div></div>` };
function drawHud() { $('#mini').innerHTML = S.party.map(k => card(k)).join(''); $('#yen').innerHTML = `${S.yen}円<br>思い出 ${S.mem?.[S.stage]?.length || 0}/${MEM}`; $('#place span').textContent = D.stages[S.stage].sub; $('#place b').textContent = D.stages[S.stage].name }
function drawMap() { const c = $('#map').getContext('2d'), k = 112 / 38; c.clearRect(0, 0, 224, 224); c.save(); c.translate(112, 112); c.rotate(yaw); const dot = (p, r, col) => { c.fillStyle = col; c.beginPath(); c.arc((p.x) * k, (p.z) * k, r, 0, 7); c.fill() }; solids.forEach(s => dot(s, Math.max(2, s.r * k * .8), 'rgba(255,255,255,.22)')); chests.forEach(x => !x.open && dot(x.g.position, 5, '#ffdf9e')); if (bell) dot(bell.position, 9, bell.cd > 0 ? '#8a7a5a' : '#ffb45a'); if (vend) { dot(vend.position, 13, '#fff'); dot(vend.position, 10, '#1c86ff') } foes.forEach(f => dot(f.a.g.position, f.boss ? 11 : 6, f.boss ? '#ff4a3a' : f.gold ? '#ffd23a' : f.aggr ? '#ff7a5c' : '#b9a7ff')); if (portal) dot(portal.position, 9, '#fff'); const h = hero.g; c.translate(h.position.x * k, h.position.z * k); c.rotate(-h.rotation.y); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 12); c.lineTo(7, -7); c.lineTo(-7, -7); c.fill(); c.restore() }

// ---------- ステージ
async function enter(i, talk = true) {
  state = 'load'; hudShow(); await fade(1); S.stage = i; stage = D.stages[i]; $('#title').hidden = true;
  foes.forEach(f => f.a.kill()); chests = []; foes = []; photos = []; portal = null; npc = null; hero?.kill(); followers.forEach(f => f.kill()); followers = [];
  await setStage(stage); healAll(); save(); if (!lastSt()) pano(D.stages[i + 1].id).catch(() => { });
  air = false; hero = mk('minato'); hero.shadowOn(!!S.clear && !p2()); bell = null; /* 湊には影がない（第四章の伏線） */ scene.add(hero.g); hero.g.position.set(0, 0, 26); hero.g.rotation.y = Math.PI; yaw = 0; pitch = .24; dist = 6.2;
  S.party.slice(1).forEach((k, n) => addF(k, n));
  vend = vending(); vend.position.set(5, 0, 23); vend.rotation.y = -.9; add(vend); solids.push({ x: 5, z: 23, r: .8 });
  stage.foes.forEach((f, n) => spawn(f, n)); spawnBoss();
  stage.loot.forEach((it, n) => { const g = chestModel(), p = spot(9, 32); g.position.copy(p); g.rotation.y = rnd(0, 6); add(g); chests.push({ g, it, n }); solids.push({ x: p.x, z: p.z, r: .6, h: .7 }) });
  if (stage.p3) { bell = bellModel(); bell.position.set(0, 0, 7); bell.cd = 0; add(bell); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) solids.push({ x, z: 7 + z, r: .25 }); solids.push({ x: 0, z: 7, r: .8 }) }
  spawnGold(); photos = []; const got = (S.mem ||= {})[i] ||= []; for (let n = 0; n < MEM; n++) if (!got.includes(n)) { const g = await photoModel(stage.id, n), p = spot(6, 30), low = solids.filter(s => s.h < 1.3 && s.h > .35 && s.r > .5); if (n % 3 === 2 && low.length) { const s = low[Math.random() * low.length | 0]; p.set(s.x, s.h + 1.1, s.z) } else p.y = n % 2 ? 2.55 : 1.1; g.position.copy(p); add(g); photos.push({ g, n, y: p.y }) }
  lookD = 0; camSnap(); state = 'talk'; music(i); drawHud(); await fade(0, 100); banner(stage.sub, stage.name, 2); await wait(2.4); if (talk) { await say(D.story.start[i]); if (!S.vt) { S.vt = 1; const y0 = yaw; yaw = Math.atan2(hero.g.position.x - vend.position.x, hero.g.position.z - vend.position.z) - .35; await say(D.story.vend); yaw = y0; save() } } state = 'field'; hudShow(); drawHud();
}
let followers = []; const mk = k => new Actor(D.heroes[k].model, D.heroes[k].h, { weapon: D.heroes[k].weapon, shade: D.heroes[k].shade }), dark = a => { if (a.key === 'nox') a.shine?.color.set(0x35244f) };
function addF(k, n) { const a = mk(k); a.key = k; a.g.position.copy(hero.g.position).add(V([-1.4, 1.4, -2.3][n], 0, [1.6, 1.6, .8][n])); a.g.rotation.y = Math.PI; scene.add(a.g); dark(a); if (pt() === 2 || k === 'nox') a.shadowOn(false); followers.push(a) }
function spot(lo, hi) { for (let i = 0; i < 300; i++) { const a = rnd(0, 6.28), d = rnd(lo, hi), p = V(Math.cos(a) * d, 0, Math.sin(a) * d); if (p.distanceTo(V(0, 0, 26)) > 10 && p.distanceTo(V(0, 0, -25)) > 9 && solids.every(s => Math.hypot(s.x - p.x, s.z - p.z) > s.r + 1.2) && foes.every(f => f.a.g.position.distanceTo(p) > 6)) return p } return V(0, 0, 0) }
function spawn(ids, n) { const e = D.enemies[ids[0]], aggr = n === 3, a = new Actor(e.model, e.h * (aggr ? 1.25 : 1), skin(stage, aggr ? (stage.p2 ? 0xff5a30 : stage.p3 ? 0xff4a5a : 0xff2a1a) : 0)); const p = spot(4, 28); a.g.position.copy(p); a.fly = e.fly || 0; scene.add(a.g); foes.push({ a, ids, n, home: p.clone(), aggr, t: rnd(0, 3), goal: p.clone(), stun: 0, sp: 1.3 }) }
function spawnBoss() { const e = D.enemies[stage.boss], a = new Actor(e.model, e.h, skin(stage)); if (e.lux) a.halo(); if (e.tokiwa) a.clockRing(); a.fly = e.fly || 0; a.g.position.set(0, 0, -25); scene.add(a.g); foes.push({ a, ids: [stage.boss], boss: true, aggr: true, home: V(0, 0, -25), goal: V(0, 0, -25), t: 0, stun: 0, size: e.h * .33 }) }
// 金色のレア敵：近づくと逃げる。つかれて止まったところをつかまえる
let photos = [], bell = null;
async function ringBell() { if (bell.cd > 0) return; bell.cd = 22; const b = bell; hero.face(b.position); hero.play('atk', true, .08, 1.4); slash = .6; await wait(.25); gong(.6); flash('#ffe2a8', .45, .9); tween(3, k => { b.bell.rotation.x = Math.sin(k * 26) * .13 * (1 - k); b.stick.position.z = 1.6 + Math.sin(k * 26) * .25 * (1 - k) }, k => k); const R0 = new T.Mesh(new T.RingGeometry(.96, 1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, side: T.DoubleSide, depthWrite: false })); R0.position.set(0, .3, 7); scene.add(R0); tween(1.8, k => { R0.scale.setScalar(1 + k * 36); R0.material.opacity = 1 - k }, k => k).then(() => scene.remove(R0)); foes.forEach(f => { f.stun = Math.max(f.stun, 9); popW(f.a.mid(1.1), '時が止まった', 'txt') }); popW(b.position.clone().setY(3), 'ゴォォーン……', 'just') }
function spawnGold() { const e = D.enemies.gold, a = new Actor(e.model, e.h, { gold: 1 }), p = spot(8, 26); a.g.position.copy(p); scene.add(a.g); foes.push({ a, ids: ['gold'], n: 9, gold: 1, home: p.clone(), goal: p.clone(), t: 1, stun: 0, run: 2.2, rest: 0 }) }
function goldAI(f, h, d, dt) {
  const p = f.a.g.position; if (Math.random() < dt * 14) sparks.put(p.x + rnd(-.5, .5), rnd(.1, 1.3), p.z + rnd(-.5, .5), 0, .7, 0, .7, .16, 0xffd75a);
  if (f.rest > 0) { f.rest -= dt; f.a.play('idle'); f.a.face(h, dt * 4); if (f.rest <= 0) f.run = 2.3; return true }
  if (d < 9.5) { if (!f.saw) { f.saw = 1; popW(f.a.mid(1.3), 'レア敵！', 'just'); sfx('gem', .9, 1.3); speak('湊', '金色のやつ！　にがすか！', .3) } f.run -= dt; if (f.run <= 0) { f.rest = 1.5; popW(f.a.mid(1.3), 'ゼェ、ゼェ…', 'txt'); return true }
    const v = p.clone().sub(h).setY(0).normalize(), r = Math.hypot(p.x, p.z); if (r > 24) v.addScaledVector(p.clone().setY(0).normalize(), -(r - 24) * .22).normalize(); if (v.length() < .2) v.set(-p.z, 0, p.x).normalize(); p.addScaledVector(v, 7.2 * dt); f.a.face(p.clone().add(v), Math.min(1, dt * 12)); f.a.play('run'); return true }
  f.run = Math.min(2.3, f.run + dt); return false;
}
function photoTick(h, dt) {
  for (const q of [...photos]) { const p = q.g.position; q.g.rotation.y += dt * 1.6; p.y = q.y + Math.sin(time.value * 2 + q.n) * .08; if (Math.random() < dt * 4) sparks.put(p.x + rnd(-.3, .3), p.y + rnd(-.3, .3), p.z + rnd(-.3, .3), 0, .3, 0, .7, .12, 0xfff0c0);
    if (Math.hypot(p.x - h.x, p.z - h.z) < 1.15 && Math.abs(h.y + 1.05 - p.y) < .95) { photos.splice(photos.indexOf(q), 1); q.g.visible = false; const a = S.mem[S.stage]; a.push(q.n); const y = 15 * (S.stage + 1); S.yen += y; burst(p, 0xfff0c0, 26, 4); sfx('coin', .8, 1 + a.length * .08); popW(p, `思い出 ${a.length} / ${MEM}　+${y}円`, 'txt just'); if (a.length >= MEM) memAll(); drawHud(); save() } }
}
async function memAll() { S.items.bento++; healAll(); pillar(hero.g.position, 0xffdf9e, 90); await say([['湊', '思い出の写真、ぜんぶそろった！'], ['', '思い出の力で、みんなのこうげき力が 4 上がった！　さらに HPと気力が全回復して「まくのうち弁当」をもらった！']]); drawHud() }
const dead = [];
function openPortal() { const g = new T.Group(), m = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 5, 40, 1, true), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float a=pow(1.-u.y,1.6)*(.55+.25*sin(u.x*50.+t*2.)+.2*sin(u.x*23.-t*3.));gl_FragColor=vec4(1.,.82,.55,a*.85);}' })); m.position.y = 2.5; g.add(m); const l = new T.PointLight(0xffcf8a, 30, 14); l.position.y = 1.6; g.add(l); g.position.set(0, 0, -25); add(g); portal = g }

// ---------- フィールド
const vel = V(); let lookD = 0, camP = V(0, 3, 30), camL = V(), safe = 0, slash = 0, stepT = 0;
const camSnap = () => { fieldCam(1) };
function fieldCam(k) { const h = hero.g.position, l = h.clone().add(V(0, 1.35 - lookD, 0)), c = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist * (innerWidth < innerHeight ? 1.2 : 1)).add(l); c.y = Math.max(.35, c.y); camL.lerp(l, k); camP.lerp(c, k) }
// ジャンプ：低い岩や箱には乗れる
const top = (s, d) => s.h * Math.sqrt(Math.max(0, 1 - .6 * (d / s.r) ** 2)), floorAt = p => { let y = 0; for (const s of solids) if (s.h < 1.35) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < s.r && top(s, d) <= p.y + .25) y = Math.max(y, top(s, d)) } return y };
let air = false, dashCd = 0;
// 影ダッシュ：影になって、敵やものをすりぬける（第二弾）
function sdash() {
  if (state !== 'field' || !p2() || dashCd > 0 || slash > 0) return; dashCd = 1.1; safe = Math.max(safe, .9); const p = hero.g.position, a = hero.g.rotation.y, from = p.clone(), to = from.clone().add(V(Math.sin(a) * 7.5, 0, Math.cos(a) * 7.5)); if (Math.hypot(to.x, to.z) > 34) to.setLength(34); sfx('dash', .8, .6); hero.m.visible = false; const q = pool(); q.scale.setScalar(1.5); scene.add(q); slash = .3;
  tween(.28, k => { if (!B) { p.x = from.x + (to.x - from.x) * k; p.z = from.z + (to.z - from.z) * k } q.position.set(p.x, .04, p.z); for (let i = 0; i < 3; i++) smoke.put(p.x + rnd(-.4, .4), rnd(.1, 1.5), p.z + rnd(-.4, .4), rnd(-.5, .5), rnd(0, 1), rnd(-.5, .5), .6, .6, 0x1a1030, .7, 0, 1) }, k => k).then(() => { scene.remove(q); hero.m.visible = true; collide(p, .4) });
}
function jump() { if (state !== 'field' || air || slash > 0) return; air = true; hero.vy = 7.2; hero.play('run'); sfx('dash', .35, 1.5); followers.forEach((f, i) => wait(.1 + i * .08).then(() => { if (state === 'field' && !(f.g.position.y > 0)) f.vy = 6.4 })) }
function gravity(dt) {
  const p = hero.g.position, fl = floorAt(p); if (air || p.y > fl + .02) { hero.vy = (hero.vy || 0) - 18 * dt; p.y += hero.vy * dt; air = true; if (hero.vy <= 0 && p.y <= fl) { p.y = fl; hero.vy = 0; air = false; sfx('step', .4, .8); for (let i = 0; i < 8; i++) smoke.put(p.x + rnd(-.3, .3), fl + .06, p.z + rnd(-.3, .3), rnd(-1, 1), .3, rnd(-1, 1), .5, .35, 0xb5aa98, .3, 0, 1) } } else { p.y = fl; hero.vy = 0 }
  followers.forEach(f => { const q = f.g.position; if (f.vy || q.y > 0) { f.vy = (f.vy || 0) - 18 * dt; q.y += f.vy * dt; if (q.y <= 0) { q.y = 0; f.vy = 0 } } });
}
function collide(p, r) { for (const s of solids) { if (!s.r) continue; if (s.h < 1.35 && p.y > .05 && p.y >= top(s, Math.min(s.r, Math.hypot(p.x - s.x, p.z - s.z))) - .2) continue; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m && d > .001) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m } } const d = Math.hypot(p.x, p.z); if (d > 34) { p.x *= 34 / d; p.z *= 34 / d } }
function field(dt) {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); if (stick) { x = stick.dx; z = stick.dy } const l = Math.hypot(x, z);
  const h = hero.g.position; safe -= dt; slash -= dt; dashCd -= dt;
  if (l > .12 && slash <= 0) { const m = Math.min(1, l), sp = m > .6 ? 5.9 : 2.6, dx = x / l * Math.cos(yaw) + z / l * Math.sin(yaw), dz = -x / l * Math.sin(yaw) + z / l * Math.cos(yaw); h.x += dx * sp * dt; h.z += dz * sp * dt; hero.face(h.clone().add(V(dx, 0, dz)), Math.min(1, dt * 13)); hero.play(m > .6 || air ? 'run' : 'walk'); collide(h, .4); stepT -= air ? 0 : dt; if (stepT < 0) { stepT = .31; sfx('step', .16); if (!stick) yaw -= x * .012 } if (!Object.keys(ptr).length) yaw -= x / l * dt * .75 } else if (slash <= 0 && !air) hero.play('idle');
  gravity(dt);
  followers.forEach((f, i) => { const an = hero.g.rotation.y + [.55, -.55, 1.25][i], back = V(Math.sin(an), 0, Math.cos(an)).multiplyScalar(i > 1 ? -2.2 : -1.9).add(h).setY(f.g.position.y), p = f.g.position, d = p.distanceTo(back); if (d > 14) p.copy(back); if (d > .7) { const v = back.clone().sub(p).setY(0).normalize(); p.addScaledVector(v, Math.min(d * 2.4, 6.6) * dt); f.face(back, Math.min(1, dt * 10)); f.play(d > 1.5 ? 'run' : 'walk'); collide(p, .35) } else f.play('idle') });
  near = null; let bd = 99;
  for (const f of foes) { const p = f.a.g.position, d = p.distanceTo(h), sz = f.size || .5; f.stun -= dt; f.t -= dt;
    if (f.stun > 0) f.a.play('idle'); else if (f.gold && goldAI(f, h, d, dt)) { } else if (f.aggr && safe <= 0 && d < (f.boss ? 12 : 9.5) && h.distanceTo(f.home) < 20) { if (!f.saw) { f.saw = 1; sfx(f.boss ? 'boss' : 'hurt', .8, .7); popW(f.a.mid(1.15), '！', 'just') } const v = h.clone().sub(p).setY(0).normalize(); p.addScaledVector(v, (f.boss ? 5 : 4.3) * dt); f.a.face(h, Math.min(1, dt * 7)); f.a.play('run'); if (d < 1.3 + sz) { start(f, 'foe'); return } }
    else { f.saw = 0; if (f.t < 0) { f.t = rnd(2.5, 6); const a = rnd(0, 6.28); f.goal = f.home.clone().add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(f.boss ? rnd(0, 2.5) : rnd(1, 5))) } const g = p.distanceTo(f.goal); if (g > .4) { p.addScaledVector(f.goal.clone().sub(p).setY(0).normalize(), 1.3 * dt); f.a.face(f.goal, Math.min(1, dt * 4)); f.a.play('walk') } else f.a.play('idle') }
    collide(p, sz * .7); p.y = f.a.fly ? f.a.fly + Math.sin(time.value * 2 + f.t) * .12 : 0; f.a.up(dt); if (Math.random() < dt * (f.boss ? 26 : 7) && d < 26 && !f.gold) (f.a.light ? sparks : smoke).put(p.x + rnd(-.4, .4) * f.a.h * .5, p.y + rnd(0, .5) * f.a.h, p.z + rnd(-.4, .4) * f.a.h * .5, 0, rnd(.4, 1.1), 0, rnd(.7, 1.5), f.a.h * (f.a.light ? .1 : .3), f.a.light ? 0xfff0c8 : 0x04040a, .5, 0, 1);
    if (d - sz < 2.7 && d < bd) { bd = d; near = { k: 'foe', f, t: f.boss ? 'ボスにこうげき' : 'こうげき' } } }
  photoTick(h, dt); if (bell) { bell.cd -= dt; if (bell.position.distanceTo(h) < 3.1 && bd > 2.5) near = { k: 'bell', t: bell.cd > 0 ? 'ひびいている…' : '鐘をつく' } }
  for (const c of chests) if (!c.open && c.g.position.distanceTo(h) < 2 && bd > 2.5) near = { k: 'chest', c, t: 'あける' };
  if (vend.position.distanceTo(h) < 3.1 && !near) near = { k: 'vend', t: '自販機を使う' };
  if (portal && portal.position.distanceTo(h) < 2.6) near = { k: 'portal', t: '次の場所へ' };
  for (let i = dead.length; i--;) { dead[i].t -= dt; if (dead[i].t < 0) { spawn(dead[i].ids, dead[i].n); dead.splice(i, 1) } }
  $('#abtn').textContent = near ? near.t : 'こうげき'; const tp = $('#tip'); tp.hidden = !near || touch; if (near && !touch) { const s = `<kbd>スペース</kbd>${near.t}`; if (tp.innerHTML !== s) tp.innerHTML = s }
  { const wp = $('#wp'), d = vend.position.distanceTo(h); wp.hidden = d < 4; if (d >= 4) { const v = vend.position.clone().setY(2.9).project(cam), back = v.z > 1; let x = back ? -v.x : v.x, y = back ? -1 : v.y; const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .62); if (m > 1 || back) { x /= Math.max(m, .01); y /= Math.max(m, .01) } y = Math.max(y, -.12); wp.style.left = (x * .5 + .5) * 100 + '%'; wp.style.top = (-y * .5 + .5) * 100 + '%'; const low = S.party.some(k => S.hp[k] < st(k).hp * .45), s = `自販機${low ? '（回復）' : ''} ${Math.round(d)}m`; if (wp.textContent !== s) wp.textContent = s; wp.style.background = low ? '#d42a22' : '' } }
  fieldCam(1 - Math.exp(-dt * 9)); drawMap();
}
async function action() {
  if (slash > 0) return; if (!near || near.k === 'foe') { slash = .55; if (near) hero.face(near.f.a.g.position); hero.play('atk', true, .08, 1.7); sfx('dash', .5); const f = near?.f, p = hero.g.position.clone().add(V(Math.sin(hero.g.rotation.y), 0, Math.cos(hero.g.rotation.y)).multiplyScalar(1.1)); arc(p.setY(1.1), hero.g.rotation.y); if (f) { state = 'hit'; await wait(.22); burst(f.a.mid(), 0xfff2c8, 24); f.a.glow.value = 1; sfx('impact', .8); state = 'field'; start(f, 'hero') } return }
  if (near.k === 'chest') { const c = near.c; c.open = true; S.items[c.it]++; let ex = ''; if (c.n === 1) { S.charm++; ex = '\nさらに「お守り」を手に入れた！　みんなの守りが上がった！' } sfx('coin'); pillar(c.g.position, 0xffdf9e); c.g.visible = false; solids.splice(solids.findIndex(s => s.x === c.g.position.x), 1); await say([['', `「${D.items[c.it].name}」を手に入れた！${ex}`]]); drawHud(); save() }
  else if (near.k === 'bell') ringBell(); else if (near.k === 'vend') shop(); else if (near.k === 'portal') { sfx('revive'); if (!lastSt()) enter(S.stage + 1); }
}
const arcM = new T.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
function arc(p, ry, col = 0xfff1d0, s = 1, tilt = rnd(-.5, .5)) { const m = arcM.clone(); m.color.set(col); const g = new T.Mesh(new T.RingGeometry(.75, 1.25, 32, 1, 0, 2.6), m); g.position.copy(p); g.rotation.set(-Math.PI / 2 + tilt, 0, ry - 2.8, 'YXZ'); g.scale.setScalar(s); scene.add(g); tween(.24, k => { g.rotation.z = ry - 2.8 + k * 2.2; m.opacity = 1 - k; g.scale.setScalar(s * (1 + k * .4)) }).then(() => { scene.remove(g); g.geometry.dispose(); m.dispose() }) }

// ---------- 自販機・メニュー
const btn = (t, d = '', e = '', dis = 0, i = '') => `<button class="cb" data-i="${i}" ${dis ? 'disabled' : ''}><span>${t}</span><em>${e}</em>${d ? `<small>${d}</small>` : ''}</button>`;
function shop(msg = 'ガコン。……なぜか、この自販機だけは動いている。') {
  state = 'menu'; hudShow(); const wc = D.weaponCost[S.wl];
  const p = panel(`<h2 class="min">自動販売機</h2><p>${msg}</p><p>もっているお金　<b>${S.yen}円</b></p><div class="list">${btn('ひと休みする', 'HPと気力を全回復して、記録（セーブ）する', '0円', 0, 'rest')}${wc ? btn(`武器をきたえる（いま +${S.wl}）`, 'みんなのこうげき力 +5', wc + '円', S.yen < wc, 'wp') : ''}${Object.entries(D.items).map(([k, v]) => btn(v.name, `${v.d}（${S.items[k]}こ持っている）`, v.price + '円', S.yen < v.price, k)).join('')}${btn('出る', '', '', 0, 'x')}</div>`);
  menuBack = () => { closeP(); state = 'field'; hudShow(); drawHud() }; p.onclick = e => { const i = e.target.closest('button')?.dataset.i; if (!i) return; if (i === 'x') return menuBack(); if (i === 'rest') { healAll(); save(); sfx('revive'); return shop('あたたかい缶を飲んで、元気になった。記録もしておいた。') } if (i === 'wp') { S.yen -= wc; S.wl++; sfx('level_up'); save(); return shop(`武器が強くなった！（+${S.wl}）`) } S.yen -= D.items[i].price; S.items[i]++; const hit = Math.random() < .2; if (hit) S.items[i]++; sfx(hit ? 'level_up' : 'coin'); save(); shop(hit ? `ピピピピ……<b style="color:var(--gold)">当たり！！</b>　もう1こ、「${D.items[i].name}」が出てきた！` : `「${D.items[i].name}」を買った。ピピピピ……　くじは、はずれ。`); const b = p.querySelector(`[data-i="${i}"]`); if (b && !b.disabled) b.focus() };
}
function menu() {
  state = 'menu'; hudShow(); const nx = D.need(S.lv);
  const p = panel(`<h2 class="min">メニュー</h2><p>レベル ${S.lv}　次のレベルまで 経験値${nx - S.exp}</p><dl>${S.party.map(k => { const h = D.heroes[k], s = st(k); return `<dt>${h.name}</dt><dd>${h.job}。HP ${Math.round(S.hp[k])}/${s.hp}　気力 ${Math.round(S.mp[k])}/${s.mp}　攻 ${s.atk}　守 ${s.def}<br>${h.weaponName} +${S.wl}</dd>` }).join('')}</dl><div class="list">${Object.entries(D.items).filter(([k, v]) => v.hp && S.items[k]).map(([k, v]) => btn(`${v.name}を食べる`, 'HPがいちばんへっている人が使う', '×' + S.items[k], 0, k)).join('')}${btn(TN() + 'の記録', TN() + 'の正体について、わかったこと', S.clue - (pt() - 1) * 5 + ' / 5', 0, 'memo')}${btn(A.on ? '音：オン' : '音：オフ', '', '', 0, 'snd')}${btn(A.voice ? '声：オン' : '声：オフ', '', '', 0, 'vo')}${btn('あそびかた', '', '', 0, 'how')}${btn('ホームにもどる', '', '', 0, 'home')}${btn('とじる', '', '', 0, 'x')}</div>`);
  menuBack = () => { closeP(); state = 'field'; hudShow(); drawHud() }; p.onclick = e => { const i = e.target.closest('button')?.dataset.i; if (!i) return; if (i === 'x') menuBack(); else if (i === 'snd') { A.on = !A.on; if (A.out) A.out.gain.value = A.on ? 1 : 0; menu() } else if (i === 'vo') { A.voice = !A.voice; try { localStorage.setItem('ordina-voice', A.voice ? '1' : '0') } catch (e) { } menu() } else if (i === 'home') goHome(menu); else if (i === 'memo') memos(menu); else if (i === 'how') how(menu); else { const k = [...S.party].sort((a, b) => S.hp[a] / st(a).hp - S.hp[b] / st(b).hp)[0]; S.hp[k] = Math.min(st(k).hp, S.hp[k] + D.items[i].hp); S.items[i]--; sfx('gem'); menu() } };
}
// ホーム（タイトル画面）にもどる
function goHome(back) {
  state = 'menu'; hudShow(); const cl = () => { closeP(); state = 'field'; hudShow(); drawHud() }, no = back || cl; const p = panel(`<h2 class="min">ホームにもどる？</h2><p>レベル・お金・道具は、ここで記録されます。</p><p>「つづきから」を選ぶと、${portal && !lastSt() ? '次の章' : 'この章'}の最初から始まります。</p><div class="list">${btn('ホームにもどる', '', '', 0, 'y')}${btn('ゲームをつづける', '', '', 0, 'n')}</div>`); menuBack = no;
  p.onclick = e => { const i = e.target.closest('button')?.dataset.i; if (i === 'n') no(); if (i === 'y') { save(); closeP(); sfx('confirm'); title() } };
}
function memos(back) { const p = panel(`<h2 class="min">${TN()}の記録</h2><dl>${D.story.clue.slice((pt() - 1) * 5, pt() * 5).map((c, i) => `<dt>第${'一二三四五'[i]}章</dt><dd>${i < S.clue - (pt() - 1) * 5 ? `<b>${c.memo[0]}</b><br>${c.memo[1]}` : '？？？（ボスをたおすと分かる）'}</dd>`).join('')}</dl><div class="list">${btn('もどる', '', '', 0, 'x')}</div>`); menuBack = back; p.onclick = e => { if (e.target.closest('button')) back() } }
const VCR = 'VOICEVOX:玄野武宏、VOICEVOX:中部つるぎ、VOICEVOX:雀松朱司、VOICEVOX:麒ヶ島宗麟、VOICEVOX:白上虎太郎、VOICEVOX:黒沢冴白、VOICEVOX:九州そら';
function how(back) { const p = panel(`<h2 class="min">あそびかた</h2><dl>${touch ? '<dt>歩く</dt><dd>画面の左がわをさわって動かす</dd><dt>見まわす</dt><dd>画面の右がわをなぞる</dd><dt>こうげき・ジャンプ</dt><dd>右下のボタン。低い岩や箱の上に乗れる</dd>' : '<dt>歩く</dt><dd>WASD または 矢印キー</dd><dt>見まわす</dt><dd>マウスでドラッグ（ホイールで近づく）</dd><dt>こうげき・決定</dt><dd>スペースキー、またはクリック</dd><dt>ジャンプ</dt><dd>J キー、または右下のボタン。低い岩や箱の上に乗れる</dd><dt>メニュー</dt><dd>M キー</dd>'}${pt() === 3 ? '<dt>時もどし</dt><dd>1回のバトルで1回だけ。みんなのHPと気力をバトルのはじめにもどす</dd><dt>大きな鐘</dt><dd>近づいて「鐘をつく」と、しばらく敵の時間が止まる</dd>' : ''}${p2() ? `<dt>影ダッシュ</dt><dd>${touch ? '右下のボタン' : 'K キー、または右下のボタン'}。敵をすりぬけて進む</dd><dt>きずなゲージ</dt><dd>ジャストでたまる。満タンになると、全員の合体技が使える</dd>` : ''}<dt>バトル開始</dt><dd>敵に近づいてこうげきすると、こちらが先に動けて、最初のターンはこうげき力が2倍になる。赤く光る敵とボスは、むこうからおそってくる</dd><dt>ジャスト！</dt><dd>バトル中、ちぢむ輪が白い輪とかさなった瞬間に${touch ? '画面をタップ' : 'スペースキー'}。こうげきなら大ダメージ、守りならダメージ半分以下</dd><dt>日常ルーレット</dt><dd>1回のバトルで1回だけ使える運だめし。満員電車が敵につっこむことも！</dd><dt>思い出の写真</dt><dd>各ステージに6まい。全部集めると、みんなのこうげき力が上がる。高い所の写真はジャンプで取る</dd><dt>黄金ぎつね</dt><dd>逃げ回るレア敵。つかれて止まったらチャンス！　経験値とお金がたくさんもらえる</dd><dt>弱点</dt><dd>打・光・火・影の弱点をつくとダメージ1.5倍</dd><dt>自動販売機</dt><dd>回復、買い物、武器の強化、記録ができる</dd><dt>声</dt><dd>${VCR}</dd></dl><div class="list">${btn('わかった', '', '', 0, 'x')}</div>`); menuBack = back; p.onclick = e => { if (e.target.closest('button')) back() } }

// ---------- バトル
const scr = p => { const v = p.clone().project(cam); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight, v.z < 1] };
function popW(p, t, c = '') { const [x, y, o] = scr(p); if (!o) return; const e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; e.style.left = clamp(x, 40, innerWidth - 40) + 'px'; e.style.top = clamp(y, 50, innerHeight - 40) + 'px'; e.style.position = 'fixed'; e.style.zIndex = 7; e.style.pointerEvents = 'none'; document.body.append(e); setTimeout(() => e.remove(), 1000) }
let ring = null; const tapTime = () => { if (spin) { spin.stop = true; return } if (ring && ring.hit === null) { ring.hit = ring.t; sfx('ui', .4) } };
function openRing(u, dur, def) { ring = { u, t: 0, dur, hit: null, def }; const r = $('#ring'); r.className = def ? 'def' : ''; r.lastElementChild.textContent = (touch ? 'タップ' : 'スペース') + (def ? 'で守る！' : 'でジャスト！'); r.hidden = false }
function judge() { const r = ring; ring = null; $('#ring').hidden = true; if (window.AUTO) return Math.random() < .5 ? 'just' : 'good'; if (!r || r.hit === null) return ''; const d = Math.abs(r.hit - r.dur); return d < .1 ? 'just' : d < .23 ? 'good' : '' }
let shake = 0; const flash = (c, o = .8, d = .4) => { const f = $('#flash'); f.style.background = c; tween(d, k => f.style.opacity = o * (1 - k)) };
const bmsg = t => { const m = $('#msg'); m.hidden = !t; m.innerHTML = esc(t || '') };
const view = (p, l, sp = 3) => { B.cp = innerWidth < innerHeight * .75 ? l.clone().add(p.clone().sub(l).multiplyScalar(1.4)) : p; B.cl = l; B.cs = sp };
async function start(f, who) {
  if (state === 'battle') return; state = 'battle'; air = false; hero.vy = 0; followers.forEach(x => x.vy = 0); near = null; const boss = !!f.boss; sfx(boss ? 'boss' : 'downed', .9); flash(boss ? '#ff3a20' : '#ffffff', .85, .6); hudShow();
  const h = hero.g.position, fp = f.a.g.position; let dir = fp.clone().sub(h).setY(0); if (dir.length() < .1) dir.set(0, 0, -1); dir.normalize(); const c = h.clone().lerp(fp, .5).setY(0); if (c.length() > 25) c.setLength(25); const side = V(-dir.z, 0, dir.x), gap = 3 + (boss ? D.enemies[f.ids[0]].h * .42 : 0);
  hero.m.visible = true; B = { f, boss, first: who, dir, side, c, gap, allies: [], foes: [], turn: 0, buff: 0, cp: camP.clone(), cl: camL.clone(), cs: 3, hid: [] };
  props.concat(vend ? [vend] : []).forEach(p => { if (p.visible && p.position.distanceTo(c) < gap + 6) { p.visible = false; B.hid.push(p) } }); foes.forEach(x => x !== f && (x.a.g.visible = false)); photos.forEach(q => { q.g.visible = false; B.hid.push(q.g) }); chests.forEach(x => x.g.visible && (x.g.visible = false, B.hid.push(x.g)));
  const acts = [hero, ...followers]; S.party.forEach((k, i) => { const s = st(k), n = S.party.length, a = acts[i], o = (n === 1 ? 0 : n === 2 ? [-.95, .95][i] : n === 4 ? [-.9, .9, -2.7, 2.7][i] : [0, -1.9, 1.9][i]); const home = c.clone().addScaledVector(dir, -gap - (n === 3 && !i ? -.4 : 0)).addScaledVector(side, o); a.g.position.copy(home); a.face(fp); a.play('ready'); B.allies.push({ k, name: D.heroes[k].name, a, home, ally: 1, ...s, mhp: s.hp, mmp: s.mp, get hp() { return S.hp[k] }, set hp(v) { S.hp[k] = clamp(v, 0, s.hp) }, get mp() { return S.mp[k] }, set mp(v) { S.mp[k] = clamp(v, 0, s.mp) } }); if (S.hp[k] <= 0) a.play('die', true) });
  const cnt = {}, nm = f.ids.filter((x, i) => f.ids.indexOf(x) !== i); f.ids.forEach((id, i) => { const e = D.foe(id, S.stage), a = i ? new Actor(e.model, e.h, e.gold ? { gold: 1 } : skin(stage)) : f.a; if (i) scene.add(a.g); a.g.visible = true; const n = f.ids.length, home = c.clone().addScaledVector(dir, gap * .9 + (n === 3 && i === 1 ? .7 : 0)).addScaledVector(side, (i - (n - 1) / 2) * 2.3); if (e.fly) home.y = e.fly; a.g.position.copy(home); a.face(c); a.play('ready'); cnt[id] = (cnt[id] || 0) + 1; B.foes.push({ ...e, id, name: e.name + (nm.includes(id) ? 'ABC'[cnt[id] - 1] : ''), a, home, mhp: e.hp }) });
  B.snap = B.allies.map(a => [a.hp, a.mp]); collideOff(); music('battle'); preShout(); drawB(); overview(8); camP.copy(B.cp.clone().addScaledVector(side, 6).setY(4.5)); camL.copy(B.cl);
  if (boss) { banner('ボスが あらわれた', D.enemies[stage.boss].name, 1.9); await wait(2.1); if (!f.met) { f.met = 1; await say(D.story.boss[S.stage]) } state = 'battle'; hudShow() }
  bmsg(who === 'hero' ? '先制こうげき！　最初のターンは、こうげき力2倍！' : boss ? `${D.enemies[stage.boss].name}が おそいかかってきた！` : 'ふいうちだ！　敵が先に動く！'); await wait(1.3); bmsg('');
  let r; try { r = await loop(who) } catch (e) { console.error(e); r = 'flee' } await finish(r);
}
const collideOff = () => { };
const dbl = () => B.first === 'hero' && B.turn <= 1; // 自分からこうげきした時、最初のターンはこうげき力2倍
const alive = t => t.filter(u => u.hp > 0);
function overview(sp = 2.4) { const { c, dir, side, gap, boss } = B, k = innerWidth < innerHeight ? 1.5 : 1; view(c.clone().addScaledVector(dir, -(gap + 4.6) * k).addScaledVector(side, 3.4).setY(boss ? 2.9 : 2.7), c.clone().addScaledVector(dir, boss ? 1.6 : .8).setY(boss ? 1.9 : 1), sp) }
function drawB(act) { $('#party').innerHTML = B.allies.map(u => card(u.k, act === u)).join(''); $('#foes').innerHTML = B.foes.filter(u => u.hp > 0).map(u => `<div class="fo"><b><span>${u.name}</span><small>${S.known[u.id] ? '弱点 ' + D.el[u.w] : ''}</small></b><div class="bar"><i style="width:${u.hp / u.mhp * 100}%"></i></div></div>`).join(''); $('#bond').hidden = !p2(); $('#bond i').style.width = S.bond + '%'; $('#bond').className = S.bond >= 100 ? 'full' : '' }
const bondUp = n => { if (p2() && S.bond < 100) { S.bond = Math.min(100, S.bond + n); if (S.bond >= 100) { sfx('level_up', .6); popW(B.allies[0].a.mid(1.3), 'きずなゲージ 満タン！', 'txt just') } } };
function choose(title, opts, back) { return new Promise(res => { const c = $('#cmd'); c.innerHTML = `<h3>${title}</h3>` + opts.map((o, i) => btn(o.t, o.d, o.e, o.dis, i)).join('') + (back ? btn('もどる', '', '', 0, -1) : ''); const end = v => { c.innerHTML = ''; c.onclick = null; menuBack = null; sfx(v < 0 ? 'ui' : 'confirm', .5); res(v) }; menuBack = back ? () => end(-1) : null; c.onclick = e => { const b = e.target.closest('button'); if (b) end(+b.dataset.i) }; if (!touch) c.querySelector('button:not([disabled])')?.focus({ preventScroll: true }); if (window.AUTO) setTimeout(() => { const i = opts.findIndex(o => !o.dis); end(window.AUTO(title, opts) ?? i) }, 30) }) }
async function target(list, t) { if (list.length === 1) return list[0]; const i = await choose(t, list.map(u => ({ t: u.name, e: u.ally ? `HP ${Math.round(u.hp)}` : S.known[u.id] ? '弱点 ' + D.el[u.w] : '' })), 1); return i < 0 ? null : list[i] }
const comboName = n => n > 3 ? ['いつもの四人前', 'いつもの{四人前|よにんまえ}'] : n > 2 ? ['光影大盛り斬り', '{光影大盛|こうえいおおも}り{斬|ぎ}り'] : ['光影一閃', '{光影一閃|こうえいいっせん}'];
async function command(u) {
  const { dir, side } = B; view(u.home.clone().addScaledVector(dir, -3.5 - B.gap * .12).addScaledVector(side, 1.5).setY(2.15), B.c.clone().addScaledVector(dir, 1.4).setY(B.boss ? 1.8 : 1.05), 4); drawB(u);
  const sk = D.heroes[u.k].skills.filter(([l, id]) => l <= S.lv || (id === 'dawn' && S.dawn)).map(x => x[1]);
  for (; ;) {
    const nA = alive(B.allies).length, ops = [['atk', { t: 'たたかう' }], ['skill', { t: 'とくぎ' }], ['guard', { t: 'まもる' }], ['item', { t: 'どうぐ', dis: !Object.values(S.items).some(x => x) }], ['flee', { t: 'にげる', dis: B.boss }]];
    if (!B.rl) ops.push(['rl', { t: '？ 日常ルーレット', d: '1回のバトルで1回だけ。何が起こるかな？' }]); if (pt() === 3 && !B.tm) ops.push(['tm', { t: '↺ 時もどし', d: 'みんなのHPと気力を、バトルのはじめにもどす（1回だけ）' }]); if (p2() && S.bond >= 100 && nA > 1) ops.push(['combo', { t: '★ 合体技', d: `${comboName(nA)[0]}：全員で敵ぜんぶに大ダメージ` }]);
    const ci = await choose(`${u.name}の番${dbl() ? '　こうげき力2倍！' : ''}`, ops.map(x => x[1])), ck = ops[ci][0], c = ['atk', 'skill', 'guard', 'item', 'flee'].indexOf(ck); if (c < 0) return { k: ck };
    if (c === 0) { const t = await target(alive(B.foes), 'どの敵に？'); if (t) return { k: 'atk', t } }
    if (c === 1) { const i = await choose('とくぎ', sk.map(id => { const s = D.skills[id]; return { t: s.name + (s.el ? `（${D.el[s.el]}）` : ''), e: '気力 ' + s.mp, d: s.d, dis: u.mp < s.mp } }), 1); if (i < 0) continue; const s = D.skills[sk[i]]; let t = null; if (s.to === 'one') t = await target(alive(B.foes), 'どの敵に？'); else if (s.to === 'ally') t = await target(alive(B.allies), 'だれに？'); else return { k: 'skill', s, id: sk[i] }; if (t) return { k: 'skill', s, id: sk[i], t } }
    if (c === 2) return { k: 'guard' };
    if (c === 3) { const ks = Object.keys(D.items).filter(k => S.items[k]), i = await choose('どうぐ', ks.map(k => ({ t: D.items[k].name, e: '×' + S.items[k], d: D.items[k].d, dis: D.items[k].revive && !B.allies.some(a => a.hp <= 0) })), 1); if (i < 0) continue; const it = D.items[ks[i]], t = await target(it.revive ? B.allies.filter(a => a.hp <= 0) : alive(B.allies), 'だれに？'); if (t) return { k: 'item', it, id: ks[i], t } }
    if (c === 4) return { k: 'flee' };
  }
}
const COL = { hit: 0xfff0c4, light: 0xfff7a8, fire: 0xff7a2a, dark: 0x9a6bff };
function hurt(u, d, o = {}) { u.hp = Math.max(0, u.hp - d); popW(u.a.mid(.75), d, (o.just && !u.ally ? 'just' : u.ally ? 'hurt' : '')); burst(u.a.mid(), COL[o.el] || (u.ally ? stage.rim : COL.hit), o.just ? 44 : 24, o.just ? 7 : 5, .2 + u.a.h * .03); if (o.el === 'fire') pillar(u.a.g.position, 0xff6a1a, 36); if (o.el === 'light') pillar(u.a.g.position, 0xfff2b0, 26); if (o.el === 'dark') { pillar(u.a.g.position, 0x8a5cff, 30); puff(u.a.g.position, 1.1, 8) } u.a.glow.value = .8; sfx(o.just ? 'big_kill' : u.ally ? 'hurt' : 'impact', .8); shake = Math.max(shake, o.just ? .3 : .14); drawB(B.act); if (u.hp <= 0) return ko(u); if (u.ally && !B.quiet) shout(u.k, 'hurt'); u.a.play('hit', true, .05); wait(.5).then(() => { if (u.hp > 0 && B) u.a.play('ready') }) }
function ko(u) { u.a.play('die', true); u.a.glow.value = 0; if (u.ally) { sfx('downed'); shout(u.k, 'ko', 1); return } sfx('kill'); const a = u.a; puff(a.g.position, a.h * .6, 22, a.light); tween(u.boss ? 2.2 : .9, k => a.dis.value = k, k => k).then(() => a.g.visible = false) }
const healU = (u, n) => { u.hp += n; popW(u.a.mid(.8), '+' + Math.round(n), 'heal'); pillar(u.a.g.position, 0x9affc0, 30) };
const closeUp = (u, t) => { const m = u.home.clone().lerp(t.home, .62), r = 4.2 + (t.a.h + u.a.h) * .55, k = innerWidth < innerHeight ? 1.35 : 1; view(m.clone().addScaledVector(B.side, (u.ally ? 1 : 1) * r * k).addScaledVector(B.dir, -1.6).setY(1.7 + t.a.h * .16), m.setY(.9 + Math.max(t.a.h, u.a.h) * .16), 5) };
async function strike(u, t, pw, o = {}) { // 近づいてなぐる
  if (u.ally) { if (!o.pw) shout(u.k, 'atk') } else if (u.id === 'b_night') shout('nox', 'atk'); else if (u.lux) shout('lux', 'atk'); else if (u.tokiwa) shout('tokiwa', 'atk'); const n = o.n || 1, reach = (t.size || t.a.h * .3) + (u.ally ? .75 : u.a.h * .34), to = t.home.clone().add(u.home.clone().sub(t.home).setY(0).setLength(reach)); to.y = u.home.y; closeUp(u, t); u.a.face(t.home); const from = u.a.g.position.clone(); u.a.play('run'); sfx('dash', .4); await tween(.42, k => u.a.g.position.lerpVectors(from, to, k), k => k);
  for (let i = 0; i < n && t.hp > 0; i++) { const heavy = i % 2 && u.ally, c = u.a.clip(heavy ? 'atk2' : 'atk'), sp = n > 1 ? 1.7 : u.ally ? 1.05 : 1, hitAt = c.duration / sp * .46, lead = n > 1 ? .12 : .34, dur = hitAt + lead; openRing(t, dur, !u.ally); wait(lead).then(() => u.a.play(heavy ? 'atk2' : 'atk', true, .06, sp)); if (u.ally && u.a.shine && o.id === 'dawn') u.a.shine.emissive.set(0xffc860); await wait(dur); if (u.ally) arc(t.a.mid(.5).add(u.home.clone().sub(t.home).setY(0).setLength(.4)), u.a.g.rotation.y, COL[o.el || 'hit'], .9 + t.a.h * .22); await wait(.1); hitOne(u, t, pw, o, judge()); await wait(n > 1 ? .16 : .42) }
  if (u.a.shine) u.a.shine.emissive.set(0); if (u.hp > 0) { u.a.play('run'); const f2 = u.a.g.position.clone(); await tween(.34, k => u.a.g.position.lerpVectors(f2, u.home, k), k => k); u.a.face(t.home); u.a.play('ready') }
}
function hitOne(u, t, pw, o, j) {
  const el = o.el || (u.ally ? 'hit' : null), weak = el && t.w === el; let mul = 1;
  if (u.ally) { mul = j === 'just' ? 1.45 : j === 'good' ? 1.15 : 1; if (dbl() && !o.rl) mul *= 2; if (weak && !S.known[t.id]) S.known[t.id] = 1 } else { mul = (j === 'just' ? .3 : j === 'good' ? .65 : 1) * (t.guard ? .5 : 1) * (B.buff > 0 ? .6 : 1) }
  if (j) bondUp(j === 'just' ? (u.ally ? 12 : 8) : 4); if (j) popW((u.ally ? t : t).a.mid(1.15), j === 'just' ? 'ジャスト！' : 'グッド！', 'txt just'); const dm = D.dmg(u.atk, pw, t.def, { weak, mul }); if (o.drain && u.hp > 0) wait(.35).then(() => B && healU(u, Math.min(dm * o.drain, u.mhp - u.hp))); hurt(t, dm, { just: j === 'just', el }); if (weak) popW(t.a.mid(.4), '弱点！', 'txt'); if (u.ally && dbl() && !o.rl) popW(t.a.mid(.15), 'こうげき力2倍！', 'txt just')
}
// 合体技：全員が一度におそいかかる
async function combo() {
  const A3 = alive(B.allies), F = alive(B.foes), nm = comboName(A3.length)[1], EL = { minato: 'light', nox: 'dark', tetsu: 'fire', rin: 'light' }; S.bond = 0; drawB(); bmsg(`合体技『${nm}』！！`); sfx('level_up'); sfx('boss', .5, 1.4);
  const mid = A3.reduce((v, a) => v.add(a.home), V()).multiplyScalar(1 / A3.length); view(mid.clone().addScaledVector(B.dir, 3.4).addScaledVector(B.side, 1.2).setY(1.15), mid.clone().setY(1.35), 8); A3.forEach((a, i) => { a.a.play('ready'); pillar(a.a.g.position, COL[EL[a.k]], 46) }); flash('#fff', .6, .7);
  for (const a of A3) { shout(a.k, 'combo', 1); await wait(Math.max(.9, vd(NM[a.k], D.story.shout[a.k].combo[0]) + .1)) }
  const T0 = F[F.length >> 1], tc = T0.home.clone(); view(B.c.clone().addScaledVector(B.side, 7.5 + B.gap * .6).addScaledVector(B.dir, -1).setY(2.6 + (B.boss ? 1 : 0)), B.c.clone().addScaledVector(B.dir, B.gap * .5).setY(1.4), 6); openRing(T0, 1.05);
  const from = A3.map(a => a.a.g.position.clone()), to = A3.map((a, i) => tc.clone().addScaledVector(B.dir, -1.5 - T0.a.h * .3).addScaledVector(B.side, (i - (A3.length - 1) / 2) * 1.7).setY(0)); A3.forEach(a => a.a.play('run')); tween(.62, k => A3.forEach((a, i) => a.a.g.position.lerpVectors(from[i], to[i], k)), k => k * k).then(() => A3.forEach(a => a.a.play('atk', true, .06, 1.25)));
  await wait(1.05); A3.forEach((a, i) => wait(i * .1).then(() => arc(T0.a.mid(.5), a.a.g.rotation.y, COL[EL[a.k]], 1.6 + T0.a.h * .3, [-.8, .8, 0, .4][i]))); await wait(.1); const j = judge(); flash('#fff7d8', .9, .7); shake = .6;
  for (const a of A3) { F.forEach(t => { if (t.hp > 0 || t === T0) { if (t.hp > 0) hitOne(a, t, 1.9, { el: EL[a.k] }, j) } }); S.bond = 0; await wait(.24) } drawB(); await wait(.7);
  A3.forEach(a => a.a.play('run')); await tween(.42, k => A3.forEach((a, i) => a.a.g.position.lerpVectors(to[i], a.home, k)), k => k); A3.forEach(a => a.a.play('ready')); bmsg('');
}
async function doAct(u, c) {
  drawB(u); B.act = u; if (c.k === 'combo') return combo(); if (c.k === 'rl') return roulette(u); if (c.k === 'tm') return timeBack(u);
  if (c.k === 'atk') { bmsg(`${u.name}の こうげき！`); await strike(u, c.t.hp > 0 ? c.t : alive(B.foes)[0], 1) }
  else if (c.k === 'guard') { u.guard = 1; u.mp += 3; bmsg(`${u.name}は 身を守っている（気力 +3）`); shout(u.k, 'guard'); popW(u.a.mid(1.1), 'まもり', 'txt'); await wait(.7) }
  else if (c.k === 'item') { S.items[c.id]--; bmsg(`${u.name}は ${c.it.name}を使った！`); shout(u.k, 'item'); u.a.play('point', true); await wait(.5); sfx('gem'); if (c.it.revive) { c.t.hp = c.t.mhp * c.it.revive; c.t.a.play('ready'); sfx('revive'); popW(c.t.a.mid(1), '復活！', 'heal') } if (c.it.hp) healU(c.t, Math.min(c.it.hp, c.t.mhp - c.t.hp)); if (c.it.mp) { c.t.mp += c.it.mp; popW(c.t.a.mid(.8), '気力 +' + c.it.mp, 'heal txt') } drawB(u); await wait(.8); u.a.play('ready') }
  else if (c.k === 'skill') { const s = c.s; u.mp -= s.mp; bmsg(`${u.name}の「${s.name}」！`); shout(u.k, c.id, 1); drawB(u); pillar(u.a.g.position, s.el ? COL[s.el] : 0x9affc0, 34); sfx('gem', .7);
    if (c.id === 'dawn') { const L = u.home.clone().addScaledVector(B.dir, 2.2).addScaledVector(B.side, .9).setY(1.5); view(L, u.a.mid(.75), 7); flash('#ffd79a', .7, 1); sfx('level_up'); await wait(1) }
    if (s.heal) { u.a.play('win', true); await wait(.6); sfx('revive', .7); (s.to === 'party' ? alive(B.allies) : [c.t]).forEach(t => healU(t, Math.min(t.mhp * s.heal, t.mhp - t.hp))); drawB(u); await wait(.8); u.a.play('ready') }
    else if (s.buff) { u.a.play('point', true); await wait(.5); B.buff = 3; sfx('level_up', .6); alive(B.allies).forEach(t => { pillar(t.a.g.position, 0x7cc4ff, 30); popW(t.a.mid(1), '守りアップ！', 'txt') }); await wait(.8); u.a.play('ready') }
    else if (s.to === 'all') { u.a.play('point', true); const m = alive(B.foes); openRing(m[m.length >> 1], .75); await wait(.85); const j = judge(); flash('#fff6cf', .75, .5); m.forEach(t => hitOne(u, t, s.pw, s, j)); await wait(.8); u.a.play('ready') }
    else await strike(u, c.t.hp > 0 ? c.t : alive(B.foes)[0], s.pw, { ...s, id: c.id }) }
  bmsg('');
}
// 時もどし：みんなのHPと気力をバトルのはじめの状態にもどす
async function timeBack(u) {
  B.tm = 1; bmsg('「時もどし」！　時間が、まきもどる……！'); shout(u.k, 'time', 1); u.a.play('point', true); const m = B.allies[0].home.clone().lerp(B.c, .2); view(m.clone().addScaledVector(B.dir, 5).addScaledVector(B.side, 1.4).setY(2), m.clone().setY(1.1), 6); flash('#e8b46a', .6, 1.4); const g = new T.Group(), M = new T.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, side: T.DoubleSide, depthWrite: false }); g.add(new T.Mesh(new T.RingGeometry(3.3, 3.42, 64), M)); for (let i = 0; i < 12; i++) { const b = new T.Mesh(new T.PlaneGeometry(.08, i % 3 ? .3 : .6), M), a = i * Math.PI / 6; b.position.set(Math.sin(a) * 3, Math.cos(a) * 3, 0); b.rotation.z = -a; g.add(b) } const h1 = new T.Mesh(new T.PlaneGeometry(.1, 2.5).translate(0, 1.2, 0), M), h2 = new T.Mesh(new T.PlaneGeometry(.14, 1.7).translate(0, .8, 0), M); g.add(h1, h2); g.rotation.x = -Math.PI / 2; g.position.copy(m).setY(.08); scene.add(g); if (A.c) for (let i = 0; i < 12; i++) note(1400 + i * 60, A.c.currentTime + i * .1, .05, .09, 'square', 1);
  await tween(1.5, k => { h1.rotation.z = k * 19; h2.rotation.z = k * 5; M.opacity = Math.min(1, (1 - k) * 3) }, k => k); scene.remove(g); sfx('revive'); B.allies.forEach((a, i) => { const [hp, mp] = B.snap[i]; if (a.hp <= 0) a.a.play('ready'); const d = hp - a.hp; if (d > 0) healU(a, d); else pillar(a.a.g.position, 0xffdf9e, 20); a.mp = Math.max(a.mp, mp) }); drawB(); await wait(1.2); u.a.play('ready'); bmsg('');
}
// 日常ルーレット
let spin = null;
async function roulette(u) {
  B.rl = 1; u.a.play('point', true); speak('湊', 'いちかばちか！　日常ルーレット！', .3); const R0 = D.roulette, box = $('#rl'), cells = box.children[1]; cells.innerHTML = R0.map(r => `<span style="background:${r.c}">${r.name}</span>`).join(''); box.lastElementChild.textContent = touch ? '画面をタップで止める！' : 'スペースキーで止める！'; box.hidden = false; R0.forEach(() => 0); await wait(.3);
  let i = Math.random() * 6 | 0, t = 0; spin = { stop: !!window.AUTO }; const on = () => { [...cells.children].forEach((c, j) => c.className = j === i ? 'on' : ''); sfx('ui', .5, 1.2) }; while (!spin.stop && t < 5) { i = (i + 1) % 6; on(); await wait(.09); t += .09 } for (const d of [.16, .26, .4]) { i = (i + 1) % 6; on(); await wait(d) } spin = null; sfx('confirm', .9); await wait(.55); box.hidden = true;
  const r = R0[window.RL ?? i], F = () => alive(B.foes), c = B.c, mid = c.clone().addScaledVector(B.dir, B.gap * .9), put = o => (scene.add(o), o), wideV = () => view(c.clone().addScaledVector(B.dir, -(B.gap + 5.5)).addScaledVector(B.side, 2).setY(4), mid.clone().setY(1.2), 5), hit = (pw, j = 'good') => F().forEach(t => hitOne({ ...u, ally: 1, hp: u.hp, a: u.a, k: u.k, atk: B.allies.reduce((s, a) => s + a.atk, 0) / B.allies.length }, t, pw, { rl: 1 }, j)); bmsg(`「${r.name}」！！`);
  if (r.id === 'train') { speak('', 'まもなく、満員電車がまいります。ごちゅういください。', .3); wideV(); const g = put(trainModel()), s = B.side, fy = Math.atan2(s.x, s.z); g.rotation.y = fy; g.position.copy(mid).addScaledVector(s, -70); await wait(A.voice && A.c ? 2.6 : 1.2); sfx('boss', .8, 1.5); let done = 0; shake = 1.4; await tween(1.7, k => { g.position.copy(mid).addScaledVector(s, -46 + k * 118); if (!done && k > .36) { done = 1; flash('#fff', .6, .4); hit(1.9) } }, k => k); scene.remove(g); await wait(.5) }
  else if (r.id === 'tub') { speak('湊', '上から、タライ！？', .3); wideV(); const t = F().sort((a, b) => b.hp - a.hp)[0], g = put(tubModel()), y = t.home.y + t.a.h; g.position.copy(t.home).setY(18); await wait(.9); await tween(.45, k => g.position.y = 18 + (y - 18) * k, k => k * k); sfx('big_kill', 1, 1.8); sfx('impact', 1, 1.6); shake = .6; hitOne({ ...u, ally: 1, atk: u.atk }, t, 2.6, { rl: 1 }, 'good'); t.stun = 1; await tween(.7, k => { g.position.y = y + Math.sin(k * 3.14) * 1.6 - k * y; g.rotation.z = k * 2.6; g.position.addScaledVector(B.side, .03) }, k => k); await wait(.5); scene.remove(g); if (t.hp > 0) { popW(t.a.mid(1.1), '目がまわった！', 'txt'); await wait(.7) } }
  else if (r.id === 'ramen') { speak('湊', '出前のラーメンが、とどいた！', .3); const m = B.allies[0].home.clone().lerp(c, .3); view(m.clone().addScaledVector(B.dir, 3.6).addScaledVector(B.side, 1.6).setY(2.1), m.clone().addScaledVector(B.dir, -1).setY(1), 5); const g = put(ramenModel()); await tween(.7, k => { g.position.copy(m).setY(6 * (1 - k)); g.rotation.y = k * 5 }); sfx('confirm', .9, .7); for (let i = 0; i < 26; i++) smoke.put(m.x + rnd(-.5, .5), 1, m.z + rnd(-.5, .5), 0, rnd(.6, 1.6), 0, rnd(.8, 1.6), .6, 0xffffff, .35, 0, 1); await wait(.5); sfx('revive'); B.allies.forEach(a => { if (a.hp <= 0) { a.hp = 1; a.a.play('ready') } healU(a, Math.min(a.mhp * .7, a.mhp - a.hp)); a.mp += 12 }); drawB(); await wait(1.2); scene.remove(g) }
  else if (r.id === 'pay') { speak('湊', 'やった、給料日だ！', .3); overview(4); const y = Math.round(D.stages[S.stage].base.yen * rnd(3, 6)); for (let i = 0; i < 70; i++) { const p = B.allies[0].home; sparks.put(p.x + rnd(-3, 3), rnd(4, 9), p.z + rnd(-3, 3), 0, -2, 0, rnd(1, 1.8), rnd(.2, .4), 0xffd23a, 1, 5) } for (let i = 0; i < 5; i++) { sfx('coin', .8, 1 + i * .1); await wait(.16) } S.yen += y; bmsg(`給料が入った！　${y}円 もらった！`); await wait(1.4) }
  else if (r.id === 'phone') { speak('湊', 'もしもし、部長ですか？　代わりますね。', .3); wideV(); const g = put(phoneModel()); g.position.copy(mid).addScaledVector(B.dir, -1.8).setY(9); g.rotation.y = Math.atan2(-B.dir.x, -B.dir.z); tween(.5, k => g.position.y = 9 - 6.2 * k); for (let i = 0; i < 9; i++) { g.rotation.z = (i % 2 ? .12 : -.12); if (A.c && i % 3 < 2) { note(1250, A.c.currentTime, .1, .08, 'square', 0); note(1500, A.c.currentTime + .1, .1, .08, 'square', 0) } await wait(.26) } F().forEach(t => { t.stun = 1; t.charge = 0; popW(t.a.mid(1.1), 'はい、はい…', 'txt') }); bmsg('敵は電話に出てしまった！　つぎの番は動けない！'); await wait(1.5); scene.remove(g) }
  else { speak('湊', 'ねこだ。……かわいい。', .3); const a = new Actor('cat', .62), p = c.clone().addScaledVector(B.dir, -.4), s = B.side; scene.add(a.g); B.pet = a; a.g.position.copy(p).addScaledVector(s, -5); a.face(p); a.play('walk'); view(p.clone().addScaledVector(B.dir, 1.7).addScaledVector(s, 2.3).setY(1.15), p.clone().addScaledVector(B.dir, -.5).setY(.55), 5); await tween(1.7, k => a.g.position.copy(p).addScaledVector(s, -5 + 5 * k), k => k); a.face(B.allies[0].home); a.play('idle'); if (A.c) { note(880, A.c.currentTime, .3, .1); note(660, A.c.currentTime + .18, .4, .08) } popW(a.mid(1.6), 'ニャー', 'just'); await wait(1); B.allies.forEach(x => { if (x.hp > 0) { healU(x, Math.min(x.mhp * .25, x.mhp - x.hp)); x.mp += x.mmp * .35 } }); F().forEach(t => { t.atk = Math.round(t.atk * .8); popW(t.a.mid(1), 'いやされた', 'txt') }); drawB(); bmsg('みんな、いやされた！　HPと気力が回復！　敵のこうげき力ダウン！'); await wait(1.7); a.g.rotation.y = Math.atan2(s.x, s.z); a.play('run'); await tween(1, k => a.g.position.copy(p).addScaledVector(s, 7 * k), k => k); a.kill(); B.pet = null }
  bmsg(''); u.a.play('ready'); drawB();
}
async function foeAct(u) {
  B.act = null; drawB(); const L = alive(B.allies); if (!L.length) return;
  if (u.stun) { u.stun = 0; bmsg(`${u.name}は 動けない！`); await wait(.9); bmsg(''); return }
  if (u.gold && B.turn >= 2 && Math.random() < .3) { bmsg(`${u.name}は 逃げだした！`); sfx('dash', .8, 1.3); const p = u.home.clone(); u.a.face(p.clone().add(B.dir)); u.a.play('run'); await tween(.8, k => u.a.g.position.copy(p).addScaledVector(B.dir, 14 * k), k => k); u.hp = 0; u.exp = u.yen = 0; u.a.g.visible = false; await wait(.4); bmsg(''); return }
  if (u.boss && B.turn % 4 === 3 && !u.charge) { u.charge = 1; bmsg(`${u.name}は 力をためている……！　「まもる」がおすすめだ！`); view(u.home.clone().addScaledVector(B.dir, -u.a.h * 1.5 - 1.5).addScaledVector(B.side, 1.5).setY(1.2), u.a.mid(.6), 4); sfx('boss', .8, .8); for (let i = 0; i < 5; i++) { puff(u.a.g.position, u.a.h * .5, 6, u.a.light); u.a.glow.value = .5; await wait(.26) } await wait(.4); bmsg(''); return }
  if (u.charge) { u.charge = 0; bmsg(`${u.name}の「${u.cry}」！！`); if (u.id === 'b_night') shout('nox', 'cry', 1); if (u.lux) shout('lux', 'cry', 1); if (u.tokiwa) shout('tokiwa', 'cry', 1); overview(4); u.a.play('atk', true, .1, .8); const mid = L[L.length >> 1]; openRing(mid, .85, 1); sfx('boss', 1, .7); await wait(.85); const col = stage.rim; for (let i = 0; i < 60; i++) { const p = B.c.clone().addScaledVector(B.side, rnd(-4, 4)).addScaledVector(B.dir, rnd(0, 2)); sparks.put(p.x, rnd(.2, 2.6), p.z, -B.dir.x * rnd(8, 15), rnd(-.5, 1), -B.dir.z * rnd(8, 15), .55, rnd(.2, .6), col) } await wait(.1); const j = judge(); flash('#' + new T.Color(col).getHexString(), .5, .5); shake = .5; L.forEach(t => hitOne(u, t, 1.25, {}, j)); await wait(1); u.a.play('ready'); bmsg(''); return }
  const n = u.boss && L.length > 1 && B.turn % 2 ? 2 : 1; for (let i = 0; i < n; i++) { const l = alive(B.allies); if (!l.length) break; const t = pick(l); bmsg(`${u.name}の こうげき！`); await strike(u, t, 1) } bmsg('');
}
async function phase2(u) { const q2 = p2(); B.p2 = 1; u.atk = Math.round(u.atk * 1.12); S.dawn = 1; music('battle'); state = 'talk'; if (u.tokiwa) { const h0 = u.hp; flash('#e8b46a', .7, 1.4); sfx('boss', 1, .5); await tween(1.6, k => { u.hp = h0 + (u.mhp * .75 - h0) * k; drawB() }) } await say(u.tokiwa ? D.story.p3.phase2 : q2 ? D.story.p2.phase2 : D.story.phase2); if (q2) S.bond = 100; state = 'battle'; hudShow(); B.allies.forEach(a => { if (a.hp <= 0) a.a.play('ready'); a.hp = Math.max(a.hp, a.mhp * .6); a.mp = a.mmp; pillar(a.a.g.position, 0xffdf9e, 40) }); sfx('level_up'); flash('#ffe2a8', .7, .8); drawB(); await wait(.8) }
async function loop(who) {
  let first = true;
  for (; ;) {
    B.turn++; B.allies.forEach(a => a.guard = 0); let ord = [...alive(B.allies), ...alive(B.foes)].sort((a, b) => b.spd * rnd(.85, 1.15) - a.spd * rnd(.85, 1.15)); if (first) { ord = ord.filter(u => who === 'hero' ? u.ally : who === 'foe' && !B.boss ? !u.ally : 1); first = false }
    for (const u of ord) { if (u.hp <= 0) continue; if (!alive(B.foes).length || !alive(B.allies).length) break; if (u.ally) { u.guard = 0; const c = await command(u); if (c.k === 'flee') { bmsg('にげだした！'); if (Math.random() < .8) { sfx('dash'); await wait(.7); return 'flee' } bmsg('まわりこまれてしまった！'); await wait(.9); bmsg(''); continue } overview(5); await doAct(u, c) } else { overview(5); await foeAct(u) } const n = B.foes[0]; if ((n.id === 'b_night' || n.lux || n.tokiwa) && !B.p2 && n.hp < n.mhp * .5 && n.hp > 0) await phase2(n); await wait(.12) }
    if (B.buff > 0) B.buff--; if (!alive(B.foes).length) return 'win'; if (!alive(B.allies).length) return 'lose';
  }
}
async function finish(r) {
  const f = B.f, boss = B.boss; bmsg(''); overview(2); B.act = null;
  if (r === 'win') {
    await wait(boss ? 2 : .9); let e = 0, y = 0; B.foes.forEach(x => { e += x.exp; y += x.yen }); S.yen += y; alive(B.allies).forEach(a => a.a.play('win')); music(null); sfx('revive'); if (!boss) shout(pick(alive(B.allies)).k, 'win', 1); const h = B.allies[0].home; view(B.c.clone().addScaledVector(B.dir, .6).addScaledVector(B.side, 1).setY(1.6), h.clone().setY(1.15), 2.5);
    if (e) { S.exp += e; let up = 0; const before = S.party.map(k => D.heroes[k].skills.filter(s => s[0] <= S.lv).length); while (S.exp >= D.need(S.lv)) { S.exp -= D.need(S.lv); const o = S.party.map(k => st(k)); S.lv++; up++; S.party.forEach((k, i) => { const n = st(k); if (S.hp[k] > 0) S.hp[k] += n.hp - o[i].hp; S.mp[k] = Math.min(n.mp, S.mp[k] + 6) }) } bmsg(`勝利！　経験値 ${e}　お金 ${y}円`); await wait(1.5); if (up) { sfx('level_up'); alive(B.allies).forEach(a => pillar(a.a.g.position, 0xffdf9e, 50)); bmsg(`レベルアップ！　Lv ${S.lv} になった！`); if (!boss) shout(pick(alive(B.allies)).k, 'up', 1); await wait(1.5); for (let i = 0; i < S.party.length; i++) { const k = S.party[i], now = D.heroes[k].skills.filter(s => s[0] <= S.lv); for (const s of now.slice(before[i])) if (s[1] !== 'dawn' || !S.dawn) { bmsg(`${D.heroes[k].name}は「${D.skills[s[1]].name}」をおぼえた！`); sfx('gem'); await wait(1.5) } } } } else { bmsg('勝利！'); await wait(1.4) }
    if (foes.includes(f)) foes.splice(foes.indexOf(f), 1); if (!boss && !f.gold) dead.push({ ids: f.ids, n: f.n, t: 50 })
  } else if (r === 'lose') { music(null); bmsg('目の前が、まっくらになった……'); await wait(2) }
  await fade(1, 450); bmsg(''); B.foes.forEach(x => { if (x.a !== f.a || r === 'win') x.a.kill() }); if (r !== 'win') { f.a.dis.value = 0; f.a.g.visible = true; f.a.play('idle'); f.stun = 5; f.a.g.position.copy(f.home) }
  B.hid.forEach(p => p.visible = true); foes.forEach(x => x.a.g.visible = true); S.party.forEach(k => { if (S.hp[k] <= 0) S.hp[k] = Math.round(st(k).hp * .3) }); hero.play('idle'); followers.forEach(x => x.play('idle')); $('#cmd').innerHTML = ''; ring = null; $('#ring').hidden = true; safe = 2.5; collide(hero.g.position, .4);
  if (r === 'lose') { healAll(); hero.g.position.set(3, 0, 26); followers.forEach(x => x.g.position.set(3, 0, 27)) }
  B = null; camSnap(); state = 'field'; hudShow(); drawHud(); await fade(0, 200);
  if (r === 'lose') { music(S.stage); await say([['湊', '……はっ。自販機の前？　助かった……のか。'], ['', 'HPが全回復した。武器をきたえたり、まわりの敵をたおしてレベルを上げてから、もう一度いどもう！']]); return }
  if (boss && r === 'win') return lastSt() ? [ending, ending2, ending3][pt() - 1]() : afterBoss(); music(S.stage); save();
}
// 影の正体：たおした影の中から、人のすがたがあらわれる
let ghost = null;
const clearing = () => { const h = hero.g.position, L = props.filter(p => p.visible && p.position.distanceTo(h) < 8.5); L.forEach(p => p.visible = false); return () => L.forEach(p => p.visible = true) };
async function reveal(c, shade) { const undo = clearing();
  const h = hero.g.position, ry = hero.g.rotation.y, a = new Actor(shade ? 'adventurer' : c.who[0], { worker: 1.78, adventurer: 1.78, hooded_adventurer: 1.68 }[shade ? 'adventurer' : c.who[0]], shade ? { shade } : { look: c.who[1] });
  a.g.position.copy(h).add(V(Math.sin(ry) * 3.2, 0, Math.cos(ry) * 3.2)); a.face(h); a.shadowOn(false); if (!shade) a.mats.forEach(m => { m.transparent = true; m.opacity = .72 }); scene.add(a.g); ghost = a; a.base = shade ? 0 : .28; a.dis.value = 1; yaw = ry + Math.PI - .62; pitch = .3; dist = 5.6; lookD = 1.15; followers.forEach((f, i) => { f.g.position.copy(h).add(V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(1.2 + i * 1.15)).add(V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(1.5)).setY(0); f.face(a.g.position) }); camSnap();
  pillar(a.g.position, shade || 0xcfe6ff, 60); sfx('revive', .8, .7); tween(1.6, k => a.dis.value = 1 - k); await wait(1.1);
  onEvent = () => { onEvent = null; ghost = null; const p0 = a.g.position.clone(); sfx('level_up', .8, .8); if (shade) { tween(1.8, k => { a.g.position.lerpVectors(p0, h, k); a.g.scale.y = Math.max(.01, 1 - k) }).then(() => { a.kill(); hero.shadowOn(true); pillar(h, 0xffdf9e, 70) }) } else { pillar(p0, 0xe6f2ff, 90); tween(1.8, k => { a.dis.value = k; a.g.position.y = k * 2.6 }).then(() => a.kill()) } };
  await say(shade ? D.story.end : c.lines); onEvent?.(); onEvent = null; const i = S.stage; S.clue = Math.max(S.clue, i + 1); await wait(shade ? 2 : .8); sfx('gem', .9, .8); await banner(`${TN()}の記録 ${i % 5 + 1} / 5`, c.memo[0], 3.6, 'memo'); await wait(.5); dist = 6.2; lookD = 0; undo();
}
async function afterBoss() {
  music(S.stage); state = 'talk'; hudShow(); await reveal(D.story.clue[S.stage]); const j = { 0: 'rin', 1: 'tetsu', 5: 'tetsu', 10: 'tetsu' }[S.stage]; if (j && !S.party.includes(j)) { S.party.push(j); const s = st(j); S.hp[j] = s.hp; S.mp[j] = s.mp; addF(j, followers.length); const f = followers.at(-1); f.g.position.copy(hero.g.position).add(V(Math.sin(hero.g.rotation.y) * 2.6, 0, Math.cos(hero.g.rotation.y) * 2.6)); f.face(hero.g.position); hero.face(f.g.position); yaw = hero.g.rotation.y + Math.PI - .7; camSnap() }
  await say(D.story.after[S.stage]); sfx('level_up'); openPortal(); drawHud(); save(); await say([['', '光の柱があらわれた！　光に入ると、次の場所へ進めます。']]); stick = null; safe = 2.5; state = 'field'; hudShow(); drawHud();
}
async function ending() {
  music('title'); state = 'talk'; hudShow(); await reveal(D.story.clue[4], 0xffd27a); state = 'end'; hudShow(); await fade(1, 900); foes.forEach(f => f.a.kill()); foes = []; await setStage({ ...D.stages[0], fx: 'dust' }); hero.g.position.set(0, 0, 8); hero.g.rotation.y = Math.PI * .8; followers.forEach((f, i) => { f.g.position.set(i ? 1.3 : -1.3, 0, 8.4); f.g.rotation.y = Math.PI * .8; f.play('win') }); hero.play('idle'); endT = 0; await fade(0, 900); await wait(2); await narrate(D.story.epilogue); await banner('THE ORDINARY ONE', 'おわり', 5); S.stage = 4; S.clear = 1; save(); setJ(CLR, S);
  const p = panel(`<h2 class="min">黎明のオルディナ</h2><p>最後まで遊んでくれて、ありがとう！</p><p>クリアレベル ${S.lv}　仲間 ${S.party.map(k => D.heroes[k].full).join('、')}</p><p>写真・地面の素材：Poly Haven、ambientCG（CC0）<br>3Dモデル：Quaternius、Kenney（CC0）<br>バトル曲：cynicmusic「Battle Theme A」、効果音：Kenney（CC0）<br>声：${VCR}</p><div class="list">${btn('タイトルへ', '', '', 0, 'x')}</div>`); p.onclick = e => { if (e.target.closest('button')) { closeP(); title() } };
}
// 第二弾のエンディング：凛が帰ってくる
async function ending2() { clearing();
  music('calm'); state = 'talk'; hudShow(); const h = hero.g.position, ry = hero.g.rotation.y, rin = new Actor('hooded_adventurer', 1.68, {}), nox = followers.find(f => f.key === 'nox');
  rin.g.position.copy(h).add(V(Math.sin(ry) * 2.6, 0, Math.cos(ry) * 2.6)); rin.face(h); rin.shadowOn(false); scene.add(rin.g); ghost = rin; rin.dis.value = 1; rin.base = .5; yaw = ry + Math.PI - .62; pitch = .3; dist = 5.8; lookD = 1.15; followers.forEach((f, i) => { f.g.position.copy(h).add(V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(1.2 + i * 1.15)).add(V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(1.5)).setY(0); f.face(rin.g.position) }); camSnap(); pillar(rin.g.position, 0xfff0b0, 90); sfx('revive', .9, .7); tween(2, k => rin.dis.value = 1 - k); await wait(2);
  const back = () => { onEvent = null; const p0 = nox.g.position.clone(); sfx('level_up', .8, .8); tween(1.8, k => { nox.g.position.lerpVectors(p0, h, k); nox.g.scale.y = Math.max(.01, 1 - k) }).then(() => { nox.g.visible = false; hero.shadowOn(true); pillar(h, 0xb48cff, 60) }) };
  onEvent = () => { onEvent = back; rin.base = 0; flash('#fff4d0', .9, 1.4); sfx('level_up'); burst(rin.mid(), 0xfff0b0, 70, 7, .3); tween(3, k => { shadeM.opacity = .5 * k; setMood(1 - .1 * k, 1 - .16 * k, 1 - .26 * k, 1) }); rin.shadowOn(true); followers.forEach(f => f !== nox && f.shadowOn(true)); hero.shadowOn(false) };
  await say(D.story.p2.end); if (onEvent && onEvent !== back) onEvent(); if (onEvent) onEvent(); onEvent = null; S.clue = 10; await wait(2); sfx('gem', .9, .8); await banner('光の記録 5 / 5', D.story.clue[9].memo[0], 3.8, 'memo'); await wait(.5);
  state = 'end'; hudShow(); await fade(1, 900); foes.forEach(f => f.a.kill()); foes = []; ghost = null; lookD = 0; music('title'); await setStage(D.stages[3]); props.forEach(p => { if (p.position.length() < 34) p.visible = false }); const st4 = [hero, rin, ...followers.filter(f => f !== nox)]; st4.forEach((a, i) => { a.g.position.set([0, 1.5, -1.5][i], 0, 8 + [0, .3, .3][i]); a.g.rotation.y = Math.PI * .8; a.shadowOn(true); a.glow.value = 0 }); scene.add(rin.g); followers.push(rin); rin.play('win'); endT = 0; await fade(0, 900); await wait(2); await narrate(D.story.p2.epilogue); await banner('黎明のオルディナⅡ', 'おわり', 5); S.stage = 9; S.clear = 1; save(); setJ(CLR2, S);
  const p = panel(`<h2 class="min">黎明のオルディナⅡ　白い正午</h2><p>第二弾も、最後まで遊んでくれてありがとう！</p><p>クリアレベル ${S.lv}</p><p>写真・地面の素材：Poly Haven、ambientCG（CC0）<br>3Dモデル：Quaternius、Kenney（CC0）<br>バトル曲：cynicmusic「Battle Theme A」、効果音：Kenney（CC0）<br>声：${VCR}</p><div class="list">${btn('タイトルへ', '', '', 0, 'x')}</div>`); p.onclick = e => { if (e.target.closest('button')) { closeP(); title() } };
}
// 第三弾のエンディング：新しい年
async function ending3() {
  const undo = clearing(); music('calm'); state = 'talk'; hudShow(); const h = hero.g.position, ry = hero.g.rotation.y, c = D.story.clue[14], a = new Actor('worker', 1.82, { look: c.who[1] }), tt = followers.find(f => f.key === 'tetsu');
  a.g.position.copy(h).add(V(Math.sin(ry) * 3, 0, Math.cos(ry) * 3)); a.shadowOn(false); a.mats.forEach(m => { m.transparent = true; m.opacity = .78 }); scene.add(a.g); ghost = a; a.base = .25; a.dis.value = 1; yaw = ry + Math.PI - .62; pitch = .28; dist = 6.2; lookD = 1.15;
  const rest = followers.filter(f => f !== tt); tt.g.position.copy(h).addScaledVector(V(Math.sin(ry), 0, Math.cos(ry)), 1.2).add(V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(.2)).setY(0); rest.forEach((f, i) => { f.g.position.copy(h).add(V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(1.2 + i * 1.15)).setY(0); f.face(a.g.position) }); a.face(tt.g.position); tt.face(a.g.position); camSnap(); pillar(a.g.position, 0xffdf9e, 80); sfx('revive', .9, .7); tween(2, k => a.dis.value = 1 - k); await wait(1.8);
  const bellE = () => { onEvent = null; gong(.8); flash('#fff0d0', .8, 1.8); shake = .25; tween(4, k => setMood(1 + 1.3 * k, 1 + .85 * k, 1 + .35 * k, 1 + .9 * k, [hero, ...followers])) };
  onEvent = () => { onEvent = bellE; ghost = null; const p0 = a.g.position.clone(); pillar(p0, 0xffe9c0, 110); sfx('level_up', .7, .7); tween(2.6, k => { a.dis.value = k; a.g.position.y = k * 2.4 }).then(() => a.kill()) };
  await say(D.story.p3.end); if (onEvent && onEvent !== bellE) onEvent(); if (onEvent) onEvent(); onEvent = null; S.clue = 15; await wait(1.5); sfx('gem', .9, .8); await banner('時の記録 5 / 5', c.memo[0], 3.8, 'memo'); await wait(.4);
  state = 'end'; hudShow(); await fade(1, 900); foes.forEach(f => f.a.kill()); foes = []; ghost = null; lookD = 0; music('title'); await setStage({ ...D.stages[9], shade: .5 }); props.forEach(p => { if (p.position.length() < 26) p.visible = false }); const y = yataiModel(); y.position.set(4.9, 0, 9.4); y.rotation.y = Math.PI - .35; add(y); [hero, ...followers].forEach((q, i) => { q.g.position.set([0, -1.4, 1.35, -2.7][i], 0, 7 + [0, .2, .3, .6][i]); q.g.rotation.y = 0; q.g.scale.y = 1; q.shadowOn(q !== followers.find(f => f.key === 'nox')); q.glow.value = 0 }); endT = 0; eFlip = 1; await fade(0, 900); await wait(2); await narrate(D.story.p3.epilogue); await banner('黎明のオルディナⅢ', 'おわり', 5); S.stage = 14; S.clear = 1; save();
  const p = panel(`<h2 class="min">黎明のオルディナⅢ　鳴らない鐘</h2><p>三つの物語を、最後まで遊んでくれて、本当にありがとう！</p><p>クリアレベル ${S.lv}　仲間 湊、ノクス、凛、鉄</p><p>写真・地面の素材：Poly Haven、ambientCG（CC0）<br>3Dモデル：Quaternius、Kenney（CC0）<br>バトル曲：cynicmusic「Battle Theme A」、効果音：Kenney（CC0）<br>声：${VCR}</p><div class="list">${btn('タイトルへ', '', '', 0, 'x')}</div>`); p.onclick = e => { if (e.target.closest('button')) { closeP(); eFlip = 0; title() } };
}
let endT = 0, eFlip = 0;

// ---------- オープニングムービー（ゲームの3D画面で上映する）
let M = null; const SKIP = {};
const FOLK = [ // 町の人たち：モデル, 色, x, z, 向き(-1=奥へ 1=手前へ), 速さ
  ['worker', { Shirt: 0x2f5d8a, Pants: 0x24262e }, -2.6, -7, 1, 1.35], ['hooded_adventurer', { LightBrown: 0x7a3b52, DarkBrown: 0xc9b8a0, Brown: 0xb8a58c }, 2.4, -9, 1, 1.25], ['adventurer', { Green: 0x6b6f78, LightGreen: 0xf0ede6, Brown: 0x22252e }, -4.4, 5, -1, 1.3], ['worker', { Shirt: 0xb5473a, Pants: 0x5a5146 }, 4.3, 4, -1, 1.45],
  ['hooded_adventurer', { LightBrown: 0x3d6b57, DarkBrown: 0x2b2f3a, Brown2: 0x7f8a92 }, -1.7, -14, 1, 1.3], ['adventurer', { Green: 0x7a5a38, LightGreen: 0xcfd8e2, Brown: 0x4a4f5c }, 3.4, -15, 1, 1.35], ['worker', { Shirt: 0xe3b23c, Pants: 0x2b3042 }, -5.8, -10, 1, 1.2], ['hooded_adventurer', { LightBrown: 0x445a9a, Brown: 0x8d94a3 }, 5.7, -3, -1, 1.3]];
async function movie(part = 1) {
  const PRO = part === 3 ? D.story.p3.prologue : part === 2 ? D.story.p2.prologue : D.story.prologue.map((t, i) => [i === 6 ? 'ノクス' : '', t]); $('#logo b').textContent = part === 3 ? '黎明のオルディナⅢ' : part === 2 ? '黎明のオルディナⅡ' : '黎明のオルディナ'; $('#logo span').textContent = part === 3 ? '鳴らない鐘　―　昨日に、ごめんを言いにいこう。' : part === 2 ? '白い正午　―　だいじょうぶじゃなくても、いい。' : '世界を救うのは、勇者じゃない。ただの会社員だ。';
  state = 'movie'; hudShow(); skipAll = false; music(null); await fade(1, 400); $('#title').hidden = true; $('#mov').hidden = false; $('#mont').hidden = $('#logo').hidden = true; $('#skip').hidden = false;
  followers.forEach(f => f.kill()); followers = []; hero?.kill(); hero = null; const all = [], sub = $('#sub'), fd = $('#fade');
  M = { t: 0, cam: null, acts: all, fx: [], fov: 40 }; const G0 = [];
  const act = (id, h, o, x, z, ry = 0) => { const a = new Actor(id, h, o); a.g.position.set(x, 0, z); a.g.rotation.y = ry; scene.add(a.g); all.push(a); a.mv = 0; return a }, w = s => new Promise((y, n) => { M.wake = () => n(SKIP); if (skipAll) return n(SKIP); wait(s).then(y) });
  const text = (i, s = 0) => { sub.style.opacity = 0; wait(.35 + s).then(() => { if (M) { sub.innerHTML = esc(PRO[i][1]); sub.style.opacity = 1; speak(...PRO[i]) } }) }, hush = () => sub.style.opacity = 0, say1 = (i, s, x = .9) => Math.max(s, A.voice ? vd(...PRO[i]) + x : 0);
  PRO.forEach(l => vload(...l));
  const shot = (cam, fov = 40) => { M.t = 0; M.cam = cam; M.fov = fov }, dip = async (on, s = .3) => { fd.style.transitionDuration = s + 's'; fd.style.opacity = on ? 1 : 0; await w(s) };
  const drone = (n, d, v = .1) => A.c && [n, n + .12, n + 7, n + 12.1].forEach((m, i) => note(hz(m), A.c.currentTime + .02, d, v / (1 + i * .6), i ? 'sine' : 'sawtooth')), tick = () => A.c && note(2100, A.c.currentTime, .05, .09, 'square', 0);
  const rise = (id, h, x, z, o = {}) => { const a = act(id, h, { shade: o.c || 0xff3b30 }, x, z, o.ry || 0), p = pool(); p.position.set(x, .03, z); scene.add(p); G0.push(p); a.g.position.y = -h * 1.15; a.play('idle'); wait(o.d || 0).then(() => { if (!M) return; sfx('boss', .35, rnd(.6, .9)); tween(.7, k => p.scale.setScalar(.01 + h * 1.15 * k)); tween(o.t || 1.9, k => a.g.position.y = -h * 1.15 * (1 - k)); a.up8 = 1 }); return a };
  const montage = async list => { const mo = $('#mont'), mt = mo.firstElementChild; mo.hidden = false; for (const [id, tx, x, z] of list) { mo.style.backgroundImage = `url(img/${id}_s.jpg)`; mo.style.backgroundSize = `auto ${z}%`; mt.textContent = tx; sfx('impact', .7, .7); shot(null); M.mont = t => { mo.style.backgroundPosition = `${x + t * 1.1}% 42%`; mo.style.transform = `scale(${1 + t * .035})` }; M.mont(0); fd.style.transitionDuration = '.12s'; fd.style.opacity = 0; await w(1.75) } M.mont = null; await dip(1, .2); mo.hidden = true };
  // 第二弾のムービー
  const film2 = async () => {
    await setStage({ ...D.stages[5], shade: .5 }); props.forEach(p => { if (p.position.length() < 18) p.visible = false }); ['road', 'garage', 'hill', 'dawn'].forEach(i => { new Image().src = `img/${i}_s.jpg` });
    const clk = clockModel(11, 59); clk.position.set(-6, 0, -5); clk.rotation.y = .35; scene.add(clk); G0.push(clk); let live = 1; M.fx.push(dt => { if (live) { M.s = (M.s || 0) + dt; if (M.s > 1) { M.s -= 1; clk.sec.rotation.z -= Math.PI / 30; tick() } } });
    const folk = FOLK.map(([id, look, x, z, d, sp]) => { const a = act(id, { worker: 1.76, adventurer: 1.76, hooded_adventurer: 1.64 }[id] * rnd(.96, 1.04), { look }, x, z, d > 0 ? 0 : Math.PI); a.mv = sp; a.play('walk'); a.mx.setTime(rnd(0, 1)); return a });
    const me = M.focus = act('adventurer', 1.78, { weapon: 'umbrella' }, 0, -10), rin = act('hooded_adventurer', 1.68, { weapon: 'light' }, 1.3, -7), P = me.g.position, C0 = clk.position.clone().add(V(0, 3.7, 0)); me.mv = 1.2; me.play('walk');
    shot(t => [V(5.5 - t * .5, 2.6 - t * .12, 8 - t * .3), V(0, 1.3, -3)], 44); music('calm'); await dip(0, .9); text(0); await w(say1(0, 4.4)); hush();
    P.z = -7; shot(t => [V(1.2, 1.1 + t * .04, P.z + 5.6 - t * .3), V(0, 1.25, P.z)], 38); text(1); await w(say1(1, 4.6)); hush();
    me.mv = 0; me.play('idle'); P.set(0, 0, 0); rin.g.position.set(1.5, 0, .9); rin.face(P); me.face(rin.g.position); rin.play('win'); shot(t => [V(-.55 - t * .05, 1.5, -1.0), V(1.5, 1.42, .9)], 36); text(2); await w(say1(2, 4.6)); rin.play('idle'); hush();
    // 正午
    live = 0; clk.min.rotation.z = 0; clk.sec.rotation.z = 0; music(null); sfx('impact', 1, .6); shot(t => [C0.clone().add(V(.1, 0, 1.8 - t * .1)), C0], 36); drone(45, 8, .12); [...folk, me, rin].forEach(a => { a.mv = 0; a.ts = 0 }); text(3); tween(3.6, k => setMood(1 + .75 * k, 1 + .72 * k, 1 + .6 * k, 1 + .8 * k, all)); await w(say1(3, 4.6)); hush();
    // 影が消える
    M.focus = folk[3]; folk[3].g.position.set(.4, 0, 0); folk[1].g.position.set(-1.6, 0, -1.6); P.set(-9, 0, 2); rin.g.position.set(-9, 0, 4); shot(t => [V(3.4 - t * .2, 2.4, 4.2), V(-.4, .35, -.6)], 40); text(4); wait(1.1).then(() => { if (M) { sfx('kill', .7, .5); tween(2.2, k => shadeM.opacity = .5 * (1 - k)) } }); await w(say1(4, 4.4)); hush();
    // 笑ったまま、白くなる
    [[-2.2, 0], [1.9, -.6], [-3.9, -3.4], [3.6, -3.2], [-.2, -2.6], [1.5, -5.6], [-5.5, -6], [5.4, -5.8]].forEach(([x, z], i) => { const a = folk[i]; a.g.position.set(x, 0, z); a.g.rotation.y = 0; a.ts = 1; a.play('idle'); wait(.7 + i * .28).then(() => { if (!M) return; sfx('gem', .5, 1.3); pillar(a.g.position, 0xffffff, 30); tween(1, k => a.whiten(k)); a.ts = 0 }) }); text(5); shot(t => [V(.6 - t * .1, 1.5 + t * .12, 6.4 - t * .35), V(0, 1.2, -3)], 46); await w(say1(5, 5.4)); hush();
    // ルクス
    const lux = act('hooded_adventurer', 15, { light: 0xfff0b0 }, 0, -30); lux.halo(); lux.g.position.y = 16; P.set(-.8, 0, 2); me.g.rotation.y = Math.PI; me.ts = 1; M.focus = me; rin.g.visible = false; drone(50, 8, .1); bel && A.c && [76, 79, 83, 88].forEach((m, i) => bel(m, A.c.currentTime + .3 + i * .5, .1)); shot(t => { lux.g.position.y = Math.max(1, 16 - t * 3.4); return [V(1.2, .8, 6.6 - t * .25), V(0, 7.5 - Math.min(t, 4) * .5, -18)] }, 54); text(6, 1.2); await w(say1(6, 6, 2.2)); hush(); flash('#fff', 1, 1.2); await dip(1, .25);
    music('battle'); await montage([['road', 'まっすぐな道', 20, 230], ['garage', '地下にしみこむ光', 36, 220], ['hill', '風のやんだ丘', 62, 230], ['dawn', '終わらない朝日', 20, 230]]);
    // 影が立ちあがる
    [...folk, lux, clk].forEach(a => (a.g || a).visible = false); P.set(0, 0, 0); me.g.rotation.y = .2; me.play('idle'); setMood(.95, .9, 1, .9, all); const nox = act('adventurer', 1.8, { weapon: 'umbrella', shade: 0xb48cff }, -1.15, -.9); nox.shine.color.set(0x35244f); nox.g.rotation.y = .2; nox.g.position.y = -2.1; const pl = pool(); pl.position.set(-1.15, .03, -.9); scene.add(pl); G0.push(pl); tween(.7, k => pl.scale.setScalar(.01 + 2.2 * k)); sfx('boss', .5, .8); wait(.5).then(() => M && tween(2, k => nox.g.position.y = -2.1 * (1 - k)));
    shot(t => [V(1.7 - t * .1, 1.25, 4 - t * .12), V(-.45, 1.05, -.3)], 38); fd.style.opacity = 0; text(7, 1.3); await w(say1(7, 4.4, 2)); hush(); me.face(nox.g.position); shot(t => [V(-1.75, 1.62, -1.75 + t * .05), V(0, 1.45, 0)], 36); text(8); await w(say1(8, 4.4)); hush(); nox.face(me.g.position); shot(t => [V(.55 - t * .03, 1.5, -1.35), V(-1.15, 1.5, -.9)], 34); text(9); await w(say1(9, 5)); hush();
    // 背中あわせ
    pl.visible = false; P.set(.42, 0, 0); nox.g.position.set(-.42, 0, 0); me.g.rotation.y = .9; nox.g.rotation.y = -.9; me.play('ready'); nox.play('ready'); me.shine.emissive.set(0x6a4418); pillar(P, 0xffcf8a, 40); pillar(nox.g.position, 0x9a6bff, 40); sfx('gem', .9, .7); shot(t => { const a = -.5 + t * .4; return [V(Math.sin(a) * 4.2, 1.1, Math.cos(a) * 4.2), V(0, 1.25, 0)] }, 38); await w(2.2); me.play('atk', true, .08, 1.25); nox.play('atk', true, .08, 1.25); sfx('dash', .9); await w(.36); arc(V(.4, 1.2, .8), .5, 0xffe2a8, 1.5, .4); arc(V(-.4, 1.2, .8), -.5, 0x9a6bff, 1.5, -.4); flash('#ffffff', 1, .7); shake = .4; await w(.16);
    $('#logo').hidden = false; sfx('big_kill', 1, .6); sfx('impact', 1, .5); await w(3.6); await dip(1, .5);
  };
  // 第三弾のムービー
  const film3 = async () => {
    await setStage(D.stages[14]); props.forEach(p => { if (p.position.length() < 18) p.visible = false }); ['alley', 'park', 'waste', 'belfry'].forEach(i => { new Image().src = `img/${i}_s.jpg` });
    const clk = clockModel(23, 59); clk.position.set(-5.2, 0, -3); clk.rotation.y = .45; scene.add(clk); G0.push(clk); const yt = yataiModel(); yt.position.set(0, 0, 0); scene.add(yt); G0.push(yt); [[-3.4, 1.2], [3.2, 1.4], [-6.5, 2]].forEach(([x, z], i) => { const c = chochin(); c.position.set(x, 0, z); c.rotation.y = i === 1 ? 3.1 : 0; scene.add(c); G0.push(c) }); let live = 1, back = 0; M.fx.push(dt => { if (back) { clk.min.rotation.z += dt * 9; clk.sec.rotation.z += dt * 40 } else if (live) { M.s = (M.s || 0) + dt; if (M.s > 1) { M.s -= 1; clk.sec.rotation.z -= Math.PI / 30; tick() } } });
    const tt = M.focus = act('worker', 1.86, { weapon: 'wok' }, .1, -.95), me = act('adventurer', 1.78, { weapon: 'umbrella' }, -1.05, 1.75, Math.PI), rin = act('hooded_adventurer', 1.68, { weapon: 'light' }, 0, 1.85, Math.PI), nox = act('adventurer', 1.8, { weapon: 'umbrella', shade: 0xb48cff }, 1.1, 1.8, Math.PI), C0 = clk.position.clone().add(V(0, 3.7, 0)), tt1 = () => shot(t => [V(-.35 + t * .05, 1.72, 1.35 - t * .05), V(.1, 1.58, -.95)], 40); nox.shine.color.set(0x35244f);
    shot(t => [V(-7 + t * .35, 5.6 - t * .35, 11 - t * .55), V(-.8, 1.6, 0)], 42); music('calm'); await dip(0, 1); text(0); await w(say1(0, 4.8)); hush();
    shot(t => [V(4.6 - t * .2, 1.7, 5.4 - t * .15), V(-.2, 1.35, .4)], 40); text(1); await w(say1(1, 4.2)); hush();
    tt.play('atk', true, .1, .8); tt1(); text(2); await w(say1(2, 4.2)); hush(); tt.play('idle');
    shot(t => [C0.clone().add(V(.5, -.1, 2 - t * .1)), C0.clone().add(V(0, -.2, 0))], 38); text(3); await w(say1(3, 4.6)); hush();
    rin.g.rotation.y = .2; me.g.rotation.y = .1; nox.g.rotation.y = -.1; rin.play('win'); shot(t => [V(-.6 + t * .05, 1.5, 4.9 - t * .2), V(0, 1.4, 1.8)], 38); text(4); await w(say1(4, 2.8, .2)); hush();
    // 鳴らない鐘
    live = 0; music(null); sfx('impact', 1, .4); drone(33, 9, .15); all.forEach(a => a.ts = 0); clk.min.rotation.z = 0; clk.sec.rotation.z = 0; shot(t => [C0.clone().add(V(.1, 0, 1.75 - t * .1)), C0], 36); text(5); await w(say1(5, 3.6)); hush();
    // 世界がもどる
    back = 1; sfx('boss', .8, .6); text(6); tween(4, k => setMood(1 + 2.4 * k, 1 + 1.25 * k, 1 + .1 * k, 1 + .9 * k, all)); M.fx.push(dt => { if (back && Math.random() < .6) sparks.put(rnd(-7, 7), rnd(.5, 6), rnd(-3, 7), 0, -rnd(2, 6), 0, .8, rnd(.08, .2), 0xffc67a) }); shot(t => { const a = .5 - t * .55; return [V(Math.sin(a) * 9, 2.2 + t * .25, Math.cos(a) * 9), V(-1.2, 2, 0)] }, 46); await w(say1(6, 5.4)); hush(); flash('#fff', .8, .6); back = 0;
    all.forEach(a => a.ts = 1); tt.play('atk', true, .1, .8); tt1(); text(7); await w(say1(7, 4)); hush(); tt.play('idle');
    me.g.rotation.y = Math.PI * 1.27; rin.g.rotation.y = Math.PI; nox.g.rotation.y = Math.PI * 1.15; rin.play('idle'); shot(t => [V(-2.55, 1.62, 1.1 + t * .03), V(-.95, 1.5, 1.72)], 34); text(8); await w(say1(8, 4.2)); hush();
    // トキワ
    const tk = act('worker', 27, { time: 0x59e0d0 }, 3, -34); tk.clockRing(); tk.g.position.y = -28; drone(26, 9, .2); sfx('boss', 1, .45); shot(t => { tk.g.position.y = Math.min(-.5, -28 + t * 8.5); return [V(2.6, .9, 9 - t * .3), V(1, 7, -14)] }, 52); M.fx.push(() => { if (tk.g.position.y < -1 && tk.g.visible) shake = Math.max(shake, .1) }); text(9, 1.6); await w(say1(9, 6, 2.6)); hush(); await dip(1, .25);
    music('battle'); await montage([['alley', '昨日の商店街', 62, 210], ['park', '夕やけの公園', 20, 230], ['waste', '時のたまり場', 62, 230], ['belfry', '鳴らない鐘', 30, 220]]);
    tk.g.visible = false; yt.visible = false; tt.g.visible = false; clk.visible = false; setMood(1, 1, 1, 1, all); me.g.position.set(0, 0, 0); rin.g.position.set(1.25, 0, -.35); nox.g.position.set(-1.25, 0, -.35); M.focus = me; [me, rin, nox].forEach(a => { a.g.rotation.y = 0; a.play('ready') }); shot(t => [V(-2.1 + t * .12, 1.45, 2.7), V(-1.1, 1.45, -.3)], 38); fd.style.opacity = 0; text(10); await w(say1(10, 5)); hush();
    pillar(me.g.position, 0xffcf8a, 30); pillar(rin.g.position, 0xfff2b0, 30); pillar(nox.g.position, 0x9a6bff, 30); sfx('gem', .9, .7); shot(t => [V(-.9 + t * .5, .7, 4.6 - t * .2), V(0, 1.25, 0)], 42); await w(1.8); [me, rin, nox].forEach(a => a.play('atk', true, .08, 1.25)); sfx('dash', .9); await w(.36); arc(V(0, 1.2, .8), 0, 0xffe2a8, 1.5, .3); arc(V(1.2, 1.2, .5), .2, 0xfff2b0, 1.3, -.4); arc(V(-1.2, 1.2, .5), -.2, 0x9a6bff, 1.3, .6); flash('#ffffff', 1, .7); gong(.7); shake = .4; await w(.16);
    $('#logo').hidden = false; sfx('big_kill', 1, .6); await w(4.2); await dip(1, .5);
  };
  try {
    if (part === 3) { await film3(); throw SKIP }
    if (part === 2) { await film2(); throw SKIP }
    await setStage(D.stages[0]); props.forEach(p => { if (p.position.length() < 17) p.visible = false }); D.stages.slice(1, 5).forEach(s => { new Image().src = `img/${s.id}_s.jpg` });
    const clk = clockModel(); clk.position.set(-7, 0, -5); clk.rotation.y = .35; scene.add(clk); G0.push(clk); let live = 1;
    M.fx.push(dt => { if (live) { M.s = (M.s || 0) + dt; if (M.s > 1) { M.s -= 1; clk.sec.rotation.z -= Math.PI / 30; tick() } } });
    const folk = FOLK.map(([id, look, x, z, d, sp]) => { const a = act(id, { worker: 1.76, adventurer: 1.76, hooded_adventurer: 1.64 }[id] * rnd(.96, 1.04), { look }, x, z, d > 0 ? 0 : Math.PI); a.mv = sp; a.play('walk'); a.mx.setTime(rnd(0, 1)); return a });
    const me = M.focus = act('adventurer', 1.78, { weapon: 'umbrella' }, 0, -11); me.mv = 1.3; me.play('walk'); const P = me.g.position, C0 = clk.position.clone().add(V(0, 3.7, 0));
    // 1 時計
    shot((t) => [C0.clone().add(V(.55 + t * .1, -.1 + t * .03, 2 + t * .3)), C0.clone().add(V(t * .02, -.3, 0))], 42); music('calm'); await dip(0, .9); text(0); await w(say1(0, 4)); hush();
    // 2 朝の人ごみ（正面）
    P.z = -8; shot(t => [V(1.1 - t * .12, .95 + t * .05, P.z + 6.2 - t * .25), V(0, 1.25, P.z)], 38); text(1); await w(say1(1, 5)); hush();
    // 3 横から
    shot(t => [V(2.35, 1.5, P.z + .9 - t * .12), V(0, 1.42, P.z + .1)], 34); text(2); await w(say1(2, 4.4)); hush();
    // 4 後ろから、空へ
    shot(t => [V(-.9, 1.5 + t * .38, P.z - 4 - t * .3), V(.4, 1.6 + t * .1, P.z + 5)], 46); text(3); await w(say1(3, 4.4)); hush();
    // 5 時間が止まる
    live = 0; music(null); sfx('impact', 1, .5); drone(33, 7, .16); [...folk, me].forEach(a => { a.mv = 0; a.ts = 0 }); shot(t => [C0.clone().add(V(.1, 0, 1.75 - t * .22)), C0], 36); shake = .35; await w(1.6);
    tween(2.6, k => setMood(1 - .68 * k, 1 - .76 * k, 1 - .66 * k, 1 - .72 * k, all)); me.shadowOn(false); const f0 = folk[0], q = f0.g.position; P.set(0, 0, 3); q.set(-1.6, 0, -1); M.focus = f0;
    const s1 = rise('worker', 1.95, q.x + .75, q.z - 1.25, { d: .7, t: 2.6 }); text(4, .4); shot(t => [q.clone().add(V(2.7 - t * .1, .42 + t * .12, 3.1)), q.clone().add(V(.3, .75 + t * .1, -.6))], 40); await w(say1(4, 5.2, 1.3)); hush();
    // 6 町じゅうの影、人が消える
    const pl = [[-3.4, -4], [2.2, -3], [4.2, -6.5], [-1, -8], [-5.6, -7.5], [5.5, -.5]]; pl.forEach(([x, z], i) => rise(i % 3 === 1 ? 'skeleton' : 'worker', rnd(1.85, 2.2), x, z, { d: i * .16, t: 1.3 })); [[-2.4, .2], [2.8, -1], [-4.2, -5.2], [3.4, -8], [-.2, -5.6], [1.6, -10], [-6.6, -9], [5, -3.4]].forEach(([x, z], i) => { folk[i].g.position.set(x, 0, z) }); q.set(-2.4, 0, .2); s1.g.position.set(-1.6, 0, -1.1);
    M.focus = folk[4]; drone(29, 6, .15); text(5); shot(t => [V(5.4 - t * .9, 1.5 + t * .4, 7.6 - t * .25), V(-.4, 1.1, -3)], 46); await w(1.7); folk.forEach((a, i) => wait(i * .2).then(() => { if (!M) return; puff(a.g.position, 1.3, 14); sfx('kill', .5, .6); tween(1, k => a.dis.value = k, k => k).then(() => a.g.visible = false) })); await w(3.4); hush();
    // 7 影の王
    const king = rise('monarch', 20, 1, -27, { c: 0xffd27a, t: 3.4 }); M.focus = me; all.forEach(a => { if (a !== king && a !== me) a.g.visible = false }); G0.forEach(p => { if (p !== clk && p.position.z > -20) p.visible = false }); P.set(-.4, 0, 1); me.g.rotation.y = Math.PI; me.ts = 1; me.play('idle', true); drone(24, 7, .2); sfx('boss', 1, .5);
    shot(t => [V(1.5, .75, 6.4 - t * .3), V(-.2, 3.1 + Math.min(t, 3) * .75, -14)], 50); M.fx.push(() => { if (M.t < 3.4 && king.g.position.y < -1) { shake = Math.max(shake, .12); smoke.put(rnd(-7, 7), rnd(0, 1), -25 + rnd(-2, 3), rnd(-1, 1), rnd(1, 4), 0, 1.4, rnd(2, 4), 0x04040a, .7, 0, 1) } }); text(6, 1.7); await w(say1(6, 6, 2.6)); hush(); await dip(1, .25);
    // 8 止まった世界（写真）
    const mo = $('#mont'), mt = mo.firstElementChild; mo.hidden = false; music('battle');
    for (const [id, tx, x, z] of [['forest', '終わらない秋', 30, 250], ['lake', '凍った時間', 60, 250], ['coast', '沈まない夕日', 66, 230], ['night', '明けない夜', 14, 230]]) { mo.style.backgroundImage = `url(img/${id}_s.jpg)`; mo.style.backgroundSize = `auto ${z}%`; mt.textContent = tx; sfx('impact', .7, .7); shot(null); M.mont = t => { mo.style.backgroundPosition = `${x + t * 1.1}% 42%`; mo.style.transform = `scale(${1 + t * .035})` }; M.mont(0); fd.style.transitionDuration = '.12s'; fd.style.opacity = 0; await w(1.75) }
    M.mont = null; await dip(1, .2); mo.hidden = true;
    // 9 ただひとり
    king.g.visible = false; clk.visible = false; P.set(0, 0, 0); me.g.rotation.y = 0; setMood(.5, .42, .52, .5, all); const ws = [[-4.6, -2.4], [4.4, -2.8], [-3.6, 3.8], [4, 3.2], [0, -5.2]].map(([x, z], i) => { const a = act(i === 4 ? 'worker' : 'wolf', i === 4 ? 1.95 : 1.35, { shade: 0xff3b30 }, x, z); a.face(P); a.play('walk'); a.in = 1; return a }); setMood(.5, .42, .52, .5, all);
    M.fx.push(dt => ws.forEach(a => { if (a.in && a.g.position.length() > 3) a.g.position.addScaledVector(a.g.position.clone().normalize(), -.45 * dt); else if (a.in) { a.in = 0; a.play('idle') } }));
    shot(t => { const a = .9 - t * .26, r = 6.6 - t * .42; return [V(Math.sin(a) * r, 1.15 + t * .08, Math.cos(a) * r), V(0, 1.15, 0)] }, 42); fd.style.opacity = 0; text(7); await w(say1(7, 5.6)); hush();
    // 10 傘をかまえる
    me.play('ready'); sfx('gem', .8, .7); me.shine.emissive.set(0x6a4418); pillar(P, 0xffcf8a, 30); shot(t => [V(-1.05 + t * .06, 1.38, 2.5 - t * .16), V(.12, 1.42, 0)], 36); text(8); await w(say1(8, 3.4, .6)); hush(); me.play('atk', true, .08, 1.25); sfx('dash', .8); await w(.36); arc(V(0, 1.2, .8), 0, 0xffe2a8, 1.4, .3); flash('#fff6e0', 1, .7); shake = .4; await w(.16);
    // 11 タイトル
    $('#logo').hidden = false; sfx('big_kill', 1, .6); sfx('impact', 1, .5); await w(3.4); await dip(1, .5);
  } catch (e) { if (e !== SKIP) console.error(e) }
  fd.style.transitionDuration = ''; fd.style.opacity = 1; await new Promise(r => setTimeout(r, 350)); hushV(); const m = M; M = null; m.acts.forEach(a => a.kill()); G0.forEach(o => scene.remove(o)); $('#mov').hidden = true; $('#mont').hidden = $('#logo').hidden = true; $('#skip').hidden = true; sub.style.opacity = 0; shake = 0; cam.userData.f = 0; music(null); resize();
}

// ---------- 毎フレーム
const clock = new T.Clock(); let slow = 0, frames = 0;
function step(dt) {
  for (const t of [...timers]) { t.t -= dt; if (t.t <= 0) { timers.splice(timers.indexOf(t), 1); t.r() } }
  for (const t of [...tweens]) { t.t += dt; const k = Math.min(1, t.t / t.d); t.f(t.e(k)); if (k >= 1) { tweens.splice(tweens.indexOf(t), 1); t.r() } }
  if (state === 'field') field(dt); else if (hero && ['talk', 'menu', 'hit'].includes(state)) { if (!B) fieldCam(1 - Math.exp(-dt * 6)); foes.forEach(f => f.a.up(dt)) }
  if (hero && !B && ['talk', 'menu'].includes(state) ) { hero.play('idle'); followers.forEach(f => f.play('idle')) }
  if (hero && !B && ['talk', 'menu', 'hit'].includes(state)) gravity(dt);
  if (ghost) { ghost.up(dt); ghost.glow.value = ghost.base ? ghost.base + Math.sin(time.value * 3) * .06 : 0 }
  hero?.up(air && !B && slash <= 0 ? dt * .22 : dt); followers.forEach(f => f.up(dt));
  if (B) { const k = 1 - Math.exp(-dt * B.cs); camP.lerp(B.cp, k); camL.lerp(B.cl, k); if (state === 'battle') { B.foes.forEach(f => f.a.up(dt)); B.pet?.up(dt) } if (ring) { ring.t += dt; const [x, y] = scr(ring.u.a.mid(.55)), r = $('#ring'), q = Math.max(.25, .62 + (1 - ring.t / ring.dur) * 1.5); r.style.left = clamp(x, 80, innerWidth - 80) + 'px'; r.style.top = clamp(y, 80, innerHeight - 110) + 'px'; r.children[1].style.transform = `scale(${q})` } }
  if (M) { M.t += dt; M.fx.forEach(f => f(dt)); M.acts.forEach(a => { if (a.mv) a.g.position.z += Math.cos(a.g.rotation.y) * a.mv * dt; a.up(dt * (a.ts ?? 1)) }); if (M.mont) M.mont(M.t); if (M.cam) { const [p, l] = M.cam(M.t); camP.copy(p); camL.copy(l) } const fv = M.fov * (innerWidth < innerHeight ? 1.45 : 1); if (cam.fov !== fv) { cam.fov = fv; cam.updateProjectionMatrix() } }
  if (state === 'title' || state === 'end') { endT += dt; const a = state === 'title' ? 3.72 + Math.sin(endT * .12) * .12 : eFlip ? 3.5 - endT * .012 : 2.3 + endT * .03; const c = V(Math.sin(a) * 5.2, state === 'title' ? .9 : 1.15, Math.cos(a) * 5.2); if (hero) { camL.copy(hero.g.position).add(state === 'title' ? innerWidth < innerHeight ? V(0, .75, 0) : V(2.05, 1.5, -1.7) : V(0, 1.4, 0)); camP.copy(hero.g.position).add(c) } }
  cam.position.copy(camP); cam.lookAt(camL); if (shake > 0) { shake -= dt; cam.position.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(shake * .22)) }
  if (M?.focus) followSun(M.focus.g.position); else if (hero) followSun(B ? B.c : hero.g.position); tickFx(dt, camL);
}
function frame() { requestAnimationFrame(frame); const raw = clock.getDelta(); step(Math.min(.05, raw)); R.render(scene, cam); if (document.hidden) return; frames++; slow = slow * .97 + raw * .03; if (frames > 150 && slow > .031) { frames = 60; lowerRes(); slow = .02 } }

// ---------- タイトル
async function title() { state = 'title'; hudShow(); hushV(); near = null; lookD = 0; stick = null; await fade(1, 300); followers.forEach(f => f.kill()); followers = []; foes.forEach(f => f.a.kill()); foes = []; dead.length = 0; photos = []; chests = []; portal = null; vend = null; hero?.kill(); hero = null; await setStage(D.stages[3]); hero = mk('minato'); hero.shadowOn(!!loadS()?.clear); props.forEach(p => { if (p.position.length() < 34) p.visible = false }); hero.g.position.set(19, 0, 23); hero.g.rotation.y = .75; scene.add(hero.g); const s = loadS(); if (s?.clear && !getJ(CLR)) setJ(CLR, s); $('#bcont').hidden = !s; $('#bcont2').hidden = !loadS(2); $('#bcont3').hidden = !loadS(3); { const q = loadS(2); if (q?.clear && !getJ(CLR2)) setJ(CLR2, q) } $('#title').hidden = false; $('#tbtn').hidden = false; $('#load').hidden = $('#loadt').hidden = true; music('title'); await fade(0, 100) }
const go = async (n, part = 1) => { initAudio(); if (state !== 'title') return; state = 'load'; dead.length = 0; const f = (part - 1) * 5; if (n) { S = [fresh, fresh2, fresh3][part - 1](); healAll(); await movie(part); await enter(f) } else { S = loadS(part); await enter(clamp(S.stage, f, f + 4), !S.clear) } };
const ask = part => { if (loadS(part)) { initAudio(); const p = panel(`<h2 class="min">${['第一弾', '第二弾', '第三弾'][part - 1]}を、はじめから遊ぶ？</h2><p>${['第一弾', '第二弾', '第三弾'][part - 1]}の前の記録は、新しい記録にかわります。<br>ほかの弾の記録は消えません。</p><div class="list">${btn('つづきから遊ぶ', '', '', 0, 'c')}${btn('はじめから', '', '', 0, 'y')}${btn('やめる', '', '', 0, 'n')}</div>`); menuBack = closeP; p.onclick = e => { const i = e.target.closest('button')?.dataset.i; if (!i) return; closeP(); if (i === 'y') go(1, part); if (i === 'c') go(0, part) } } else go(1, part) };
$('#bnew').onclick = () => ask(1); $('#bnew2').onclick = () => ask(2); $('#bnew3').onclick = () => ask(3); $('#bcont3').onclick = () => go(0, 3); $('#bcont').onclick = () => go(0); $('#bcont2').onclick = () => go(0, 2);
const mv = part => async () => { initAudio(); if (state !== 'title') return; await movie(part); title() }; $('#bmov').onclick = mv(1); $('#bmov2').onclick = mv(2); $('#bmov3').onclick = mv(3); $('#bhow').onclick = () => { initAudio(); music('title'); how(closeP) };
const script = u => new Promise((y, n) => { const s = document.createElement('script'); s.src = u; s.onload = y; s.onerror = n; document.head.append(s) });
(async () => { const bar = p => $('#load i').style.width = p + '%'; try { await Promise.all([script('models.js'), script('sounds.js')]); bar(35); let n = 0; const N = Object.keys(MODELS).length; await loadModels(() => bar(35 + ++n / N * 40)); await pano('coast'); bar(95); await title(); frame() } catch (e) { console.error(e); $('#loadt').textContent = 'よみこみに失敗しました。ページを開きなおしてください。' } })();
// 動作確認用
window.G = { A, get photos() { return photos }, v: () => [!!vNow, A.c?.state, vEnd - (A.c?.currentTime || 0)], get s() { return S }, get state() { return state }, get foes() { return foes }, get B() { return B }, get hero() { return hero }, get near() { return near }, get solids() { return solids }, enter, start, step, fresh, setS: v => { S = v; healAll() }, act: () => onAct?.(), draw: () => R.render(scene, cam), action, sdash, combo, movie, fresh2, fresh3, get bell() { return bell }, yaw: v => yaw = v };
