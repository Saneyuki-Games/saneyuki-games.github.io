/* さいふ：3つのゲームと広場で、同じコインを使う（このブラウザに保存） */
var Wallet = (() => {
  try { if (window.parent !== window && window.parent.Wallet) return window.parent.Wallet; } catch (e) {}
  const KEY = 'neonpb';
  let mem = {};
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) { return mem; } };
  const write = o => { mem = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const first = read();
  if (!first.gift) { first.gift = 1; first.coin = (first.coin || 0) + 30; write(first); } /* はじめてのプレゼント */
  return {
    ticket: '',            /* 広場でコインを入れた台の名前 */
    data: read,
    patch: p => write(Object.assign(read(), p)),
    get coin() { return read().coin || 0; },
    set coin(v) { write(Object.assign(read(), { coin: Math.max(0, Math.round(v)) })); },
    pay(id, cost) { if (this.ticket === id) { this.ticket = ''; return true; } if (this.coin < cost) return false; this.coin -= cost; return true; },
    best(id, score) { const o = read(), b = o.bests || {}; if (score > (b[id] || 0)) { b[id] = score; o.bests = b; write(o); return true; } return false; },
    getBest(id) { const o = read(); return id === 'pinball' ? o.best || 0 : (o.bests || {})[id] || 0; }
  };
})();
var goPlaza = () => { try { if (window.parent !== window && window.parent.closeGame) return window.parent.closeGame(); } catch (e) {} location.href = 'index.html'; };
