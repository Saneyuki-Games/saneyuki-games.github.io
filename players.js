/* いま何人あそんでいるかを数える（SANEYUKI GAMES）
   ・ゲームのページ：開いて見ている間だけ「あそんでいます」と知らせる
   ・トップページ　：ゲームごとに人数を数えて、カードに出す
   送るのはゲームの名前と、ページを開くたびに変わるでたらめな番号だけ。名前や場所などは送らない。
   新しいゲームを足すときは、ゲームの index.html の </body> のすぐ上に次の1行を入れる：
   <script src="../players.js" defer></script>
*/
(() => {
"use strict";
const URLS = window.PLAYERS_URLS || ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];
const ROOT = window.PLAYERS_ROOT || "saneyuki-games/playing/v1";
const BEAT = 25, LIFE = 70;               // 25秒ごとに知らせる。70秒とどかなければ「やめた」とみなす
if (!window.PLAYERS_ROOT && location.hostname !== "saneyuki-games.github.io") return;   // 手もとでのテストは数えない
if (!("WebSocket" in window)) return;

// ---------- 通信（MQTT 5 の必要な部分だけ） ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const u16 = n => [n >> 8 & 255, n & 255];
const str = s => { const b = enc.encode(s); return [...u16(b.length), ...b]; };
const vlen = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; };
const packet = (head, body) => new Uint8Array([head, ...vlen(body.length), ...body]);
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(6)); return [...a].map(x => x.toString(16).padStart(2, "0")).join(""); };
const publish = (topic, text) =>          // retain つき。text があれば LIFE 秒で自動で消える
  packet(0x31, [...str(topic), ...(text ? [5, 2, 0, 0, ...u16(LIFE)] : [0]), ...enc.encode(text)]);

// つなぐ。切れたら間をあけてつなぎ直す
function link(url, { will, onReady, onMessage, onDown }) {
  let ws, ping, retry, wait = 3, closed = false, ready = false;
  const send = p => { if (ws && ws.readyState === 1) ws.send(p); };
  const open = () => {
    let buf = new Uint8Array(0);
    const me = ws = new WebSocket(url, "mqtt");
    ws.binaryType = "arraybuffer";
    const giveUp = setTimeout(() => me.close(), 12000);
    ws.onopen = () => {
      const w = will ? [0, ...str(will), 0, 0] : [];
      send(packet(0x10, [...str("MQTT"), 5, will ? 0x26 : 0x02, 0, 30, 0, ...str("sgp_" + newId()), ...w]));
    };
    ws.onmessage = e => {
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length);
      all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let n = 0, m = 1, i = 1, b;
        do { if (i >= buf.length || i > 4) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
        if (buf.length < i + n) return;
        const type = buf[0] >> 4, qos = buf[0] >> 1 & 3, p = buf.subarray(i, i + n);
        buf = buf.slice(i + n);
        if (type === 2) {                                   // つながった
          if (p[1] !== 0) { me.close(); return; }
          clearTimeout(giveUp); wait = 3; ready = true;
          clearInterval(ping); ping = setInterval(() => send(new Uint8Array([0xc0, 0])), 20000);
          onReady(send);
        } else if (type === 3 && onMessage) {               // 知らせがとどいた
          let q = 2 + (p[0] << 8 | p[1]);
          const topic = dec.decode(p.subarray(2, q));
          if (qos) q += 2;
          let l = 0, k = 1, c; do { c = p[q++]; l += (c & 127) * k; k *= 128; } while (c & 128);
          onMessage(topic, dec.decode(p.subarray(q + l)));
        } else if (type === 9 && p[p.length - 1] >= 128) { me.close(); return; }
      }
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      clearTimeout(giveUp); clearInterval(ping);
      if (ready && onDown) onDown();
      ready = false;
      if (!closed) { retry = setTimeout(open, wait * 1000); wait = Math.min(wait * 2, 120); }
    };
  };
  open();
  return { send, close() { closed = true; clearTimeout(retry); clearInterval(ping); send(new Uint8Array([0xe0, 0])); ws.close(); } };
}

// 画面に見えている間だけ動かす
function whileVisible(start, stop) {
  let on = false;
  const set = v => { if (v !== on) { on = v; v ? start() : stop(); } };
  const check = () => set(!document.hidden);
  document.addEventListener("visibilitychange", check);
  addEventListener("pagehide", () => set(false));
  addEventListener("pageshow", check);
  check();
}

const shelf = document.getElementById("shelf");
if (!shelf) {
  // ---------- ゲームのページ ----------
  const game = window.PLAYERS_GAME || location.pathname.split("/")[1];
  if (!/^[a-z0-9-]+$/.test(game)) return;
  const topic = `${ROOT}/${game}/${newId()}`;
  let links = [], beat;
  whileVisible(() => {
    links = URLS.map(u => link(u, { will: topic, onReady: send => send(publish(topic, "1")) }));
    beat = setInterval(() => links.forEach(l => l.send(publish(topic, "1"))), BEAT * 1000);
  }, () => {
    clearInterval(beat);
    links.forEach(l => { l.send(publish(topic, "")); l.close(); });
    links = [];
  });
} else {
  // ---------- トップページ ----------
  const cards = new Map();
  shelf.querySelectorAll("a.cart").forEach(a => {
    const el = document.createElement("span");
    el.className = "now";
    a.querySelector(".label .t").before(el);   // 動画のすぐ下
    cards.set(new URL(a.href).pathname.split("/").filter(Boolean).pop(), el);
  });
  const seen = URLS.map(() => new Map()), up = URLS.map(() => false);   // seen: "ゲーム/番号" → 最後にとどいた時刻
  const wait = URLS.map(() => 0);
  let links = [], timer, paint;
  const draw = () => {
    paint = 0;
    const old = performance.now() - (LIFE + 5) * 1000, who = new Set();
    seen.forEach(m => m.forEach((t, k) => t < old ? m.delete(k) : who.add(k)));
    const n = {};
    who.forEach(k => { const g = k.split("/")[0]; n[g] = (n[g] || 0) + 1; });
    cards.forEach((el, g) => {
      const c = n[g] || 0;
      const ok = up.some(Boolean);                       // つながっていない間は、帯だけ残して人数は出さない
      el.classList.toggle("on", ok && c > 0);            // 1人以上なら赤くなる
      el.textContent = !ok ? "" : c > 999 ? "いま999人以上プレイ中" : `いま${c}人${c ? "プレイ中" : ""}`;
      el.title = "いまこのゲームをプレイしている人数";
    });
  };
  const soon = () => { paint = paint || setTimeout(draw, 300); };
  whileVisible(() => {
    links = URLS.map((u, i) => link(u, {
      onReady: send => {
        seen[i].clear();
        send(packet(0x82, [0, 1, 0, ...str(`${ROOT}/+/+`), 0]));
        // 今いる人のぶんがそろうのを待ってから出す（1つ目はすぐとどく。2つ目は次の知らせまで待つ）
        clearTimeout(wait[i]);
        wait[i] = setTimeout(() => { up[i] = true; soon(); }, i ? (BEAT + 2) * 1000 : 1200);
      },
      onMessage: (topic, text) => {
        const k = topic.slice(ROOT.length + 1), [g, id] = k.split("/");
        if (!cards.has(g) || !/^[0-9a-f]{12}$/.test(id)) return;
        if (!text) seen[i].delete(k);
        else if (seen[i].size < 5000 || seen[i].has(k)) seen[i].set(k, performance.now());
        soon();
      },
      onDown: () => { clearTimeout(wait[i]); up[i] = false; seen[i].clear(); soon(); }
    }));
    timer = setInterval(draw, 5000);
  }, () => { clearInterval(timer); wait.forEach(clearTimeout); links.forEach(l => l.close()); links = []; });
}
})();
