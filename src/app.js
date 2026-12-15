// UI for the game. All rules live in engine.js; this file draws state and saves it in localStorage.
import * as E from './engine.js';

const KEY = 'btb.v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let market, rivals, save, pick = 'musk', sel = 'SPY';

function money(v, sign = false) {
  const a = Math.abs(v), s = v < 0 ? '−' : sign ? '+' : '';
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(a >= 1e11 ? 1 : 2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${a.toFixed(2)}`;
}
const pct = (v, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(d)}%`;
const cls = v => (v >= 0 ? 'up' : 'down');
const nice = d => d === 'now' ? 'now' : new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const rivalOf = m => rivals.find(r => r.id === m.rivalId);
const active = () => save.matches[save.active];

function load() {
  try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { save = {}; }
  save.matches ||= {};
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: the game still plays */ }
}

/* ---------- setup screen ---------- */

function drawSetup() {
  const now = market.dates.length;
  $('rivals').innerHTML = rivals.map(r => {
    const w = E.rivalWorth(r, market, now);
    const [sym] = Object.keys(r.holdings);
    const share = (w - r.other) / w;
    return `<button class="rival" data-r="${r.id}" aria-pressed="${r.id === pick}">
      <span class="badge" style="background:${r.color}">${esc(r.name.split(' ').map(x => x[0]).join(''))}</span>
      <b>${esc(r.name)}</b><span>${money(w)} · ${Math.round(share * 100)}% in ${esc(sym)}</span></button>`;
  }).join('');
  const last = market.dates.length - 1;
  const opts = [['1 year ago', 252], ['6 months ago', 126], ['3 months ago', 63], ['1 month ago', 21], ['Earliest (2 years)', last]]
    .filter(([, n]) => n <= last)
    .map(([l, n]) => `<option value="${market.dates[last - n]}">${l} · ${nice(market.dates[last - n])}</option>`);
  opts.push(`<option value="random">Surprise me (a random day)</option>`);
  $('startDate').innerHTML = opts.join('');
  const live = $('modeLive').checked;
  $('startDate').disabled = live;
  const ms = Object.values(save.matches).sort((a, b) => b.createdAt - a.createdAt);
  $('matchesBox').hidden = !ms.length;
  $('matches').innerHTML = ms.map(m => {
    const r = rivalOf(m); if (!r) return '';
    const s = E.score(m, market, r);
    const state = m.finished ? (s.ahead ? 'Won' : 'Lost') : s.ahead ? 'Ahead' : 'Behind';
    return `<div class="match"><span><b>${esc(r.short)}</b> · ${m.mode === 'live' ? 'Live' : 'Time machine'} from ${nice(m.start)}<br>
      <span class="small ${cls(s.gap)}">${state} by ${money(Math.abs(s.gap))}</span></span>
      <span class="row"><button data-open="${esc(m.id)}">${m.finished ? 'See result' : 'Continue'}</button><button data-del="${esc(m.id)}" aria-label="Delete this race">Delete</button></span></div>`;
  }).join('');
}

function start() {
  const r = rivals.find(x => x.id === pick);
  const mode = $('modeLive').checked ? 'live' : 'replay';
  let startDate = $('startDate').value;
  if (startDate === 'random') startDate = market.dates[Math.floor(Math.random() * (market.dates.length - 22))];
  const m = E.newMatch(r, market, { mode, startDate });
  if (save.matches[m.id] && !save.matches[m.id].finished) { open(m.id); return; } // resume rather than overwrite
  m.log = [mode === 'live'
    ? `The race starts. You and ${r.short} both have ${money(m.startCash)}.`
    : `It's ${nice(m.start)}. You and ${r.short} both have ${money(m.startCash)}.`];
  save.matches[m.id] = m;
  open(m.id);
}

function open(id) {
  save.active = id; persist();
  $('setup').hidden = true; $('game').hidden = false;
  const m = active();
  if (m.mode === 'live') noteLiveMoves(m);
  draw();
  scrollTo({ top: 0 });
}

/* ---------- game screen ---------- */

// Live races: once per new close, say what moved since the player last looked.
function noteLiveMoves(m) {
  const last = market.dates.length - 1;
  if (m.seen === market.dates[last]) return;
  const from = m.seen ? Math.max(E.dayIndex(market, m.seen), E.dayIndex(market, m.start)) : last;
  if (m.seen && from >= 0 && from < last) narrate(m, from, last, `Since ${nice(market.dates[from])}`);
  m.seen = market.dates[last];
}

function narrate(m, a, b, when) {
  const r = rivalOf(m);
  const mv = E.rivalMoves(r, market, a, b)[0];
  const lines = [];
  if (mv) lines.push(`${when}: ${mv.sym} ${pct(mv.pct)}, so ${r.short} ${mv.dollars >= 0 ? 'gained' : 'lost'} ${money(Math.abs(mv.dollars))}.`);
  const mine = Object.entries(m.positions).map(([s, n]) => {
    const p0 = E.price(market, s, a), p1 = E.price(market, s, b);
    return { s, d: n * (p1 - p0), p: p0 ? p1 / p0 - 1 : 0 };
  }).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0];
  if (mine && Math.abs(mine.d) >= 1) lines.push(`Your ${mine.s} ${pct(mine.p)}: you ${mine.d >= 0 ? 'made' : 'lost'} ${money(Math.abs(mine.d))}.`);
  else if (!Object.keys(m.positions).length) lines.push('You were all in cash, so you stood still.');
  m.log = [...lines, ...(m.log || [])].slice(0, 30);
}

function step(n) {
  const m = active();
  const a = E.dayIndex(market, m.cursor);
  E.advance(m, market, n);
  const b = E.dayIndex(market, m.cursor);
  if (b > a) narrate(m, a, b, n === 1 ? nice(m.cursor) : `${nice(market.dates[a])} to ${nice(m.cursor)}`);
  if (m.finished) {
    const s = E.score(m, market, rivalOf(m));
    m.log.unshift(s.ahead ? `Final: you beat ${rivalOf(m).short} by ${money(s.gap)}.` : `Final: ${rivalOf(m).short} wins by ${money(-s.gap)}. Try a new start date or a different rival.`);
  }
  persist(); draw();
}

function draw() {
  const m = active(), r = rivalOf(m), s = E.score(m, market, r), i = E.nowIndex(m, market);
  $('title').textContent = `You vs ${r.name}`;
  $('youV').textContent = money(s.you);
  $('youP').innerHTML = `<span class="${cls(s.youPct)}">${pct(s.youPct, 2)}</span> since the start`;
  $('themL').textContent = r.name;
  $('themV').textContent = money(s.them);
  $('themP').innerHTML = `<span class="${cls(s.themPct)}">${pct(s.themPct, 2)}</span> since the start`;
  const tie = Math.abs(s.gap) < 1e6;
  $('gap').textContent = tie ? `Dead even with ${r.short}.` : s.ahead
    ? `${m.finished ? 'You beat' : "You're beating"} ${r.short} by ${money(s.gap)}.`
    : `${r.short} ${m.finished ? 'beat you' : "is ahead"} by ${money(-s.gap)}.`;
  // Runners: the leader sits nearer the finish; spread grows with the gap in return points.
  const spread = Math.max(-1, Math.min(1, (s.youPct - s.themPct) / 0.1));
  const prog = m.mode === 'live' ? 0.5 : (i - E.dayIndex(market, m.start)) / Math.max(1, market.dates.length - 1 - E.dayIndex(market, m.start));
  const base = 12 + prog * 62;
  $('rY').style.left = `${base + 12 + spread * 10}%`;
  $('rT').style.left = `${base + 12 - spread * 10}%`;
  $('rT').style.background = r.color; $('rT').textContent = r.name.split(' ').map(x => x[0]).join('');
  // Time
  $('timeBox').hidden = m.mode === 'live';
  $('liveNote').hidden = m.mode !== 'live';
  $('dateV').textContent = m.finished ? `${nice(m.cursor)} · race over` : nice(m.cursor);
  for (const b of ['d1', 'd5', 'd21', 'dEnd']) $(b).disabled = !!m.finished;
  if (m.mode === 'live') {
    const t = new Date(Math.max(...Object.values(market.tickers).map(x => x.lastTime || 0)) * 1000);
    $('liveNote').textContent = `Live race since ${nice(m.start)}. Prices as of ${t.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}, refreshed about every 15 minutes while US markets are open. Come back tomorrow to see the next day.`;
  }
  drawStocks(); drawHoldings(m, i); drawFeed(m); drawBoard(m); drawBadges(m, r); drawShare(m, r, s);
  $('cashV').textContent = `Cash: ${money(m.cash)}`;
  for (const b of ['buyBtn', 'sellBtn', 'mirrorBtn', 'sellAllBtn']) $(b).disabled = !!m.finished;
  drawChart();
}

function drawStocks() {
  const m = active(), i = E.nowIndex(m, market), q = $('search').value.trim().toLowerCase();
  $('stocks').innerHTML = Object.entries(market.tickers)
    .filter(([s, t]) => !q || s.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
    .map(([s, t]) => {
      const p = E.price(market, s, i), p0 = E.price(market, s, i - 1);
      const ch = p && p0 ? p / p0 - 1 : null;
      return `<button class="stock" data-s="${esc(s)}" aria-pressed="${s === sel}"><span><b>${esc(s)}</b><small>${esc(t.name)}</small></span>
        <span>${p ? '$' + p.toFixed(2) : 'not listed yet'}</span><span class="${ch == null ? 'muted' : cls(ch)}">${ch == null ? '' : pct(ch)}</span></button>`;
    }).join('') || '<p class="muted small" style="padding:8px 12px">No stock matches that.</p>';
}

function drawHoldings(m, i) {
  const rows = Object.entries(m.positions).map(([s, n]) => {
    const buys = m.trades.filter(t => t.sym === s && t.side === 'buy');
    const avg = buys.reduce((a, t) => a + t.shares * t.price, 0) / buys.reduce((a, t) => a + t.shares, 0);
    const p = E.price(market, s, i);
    return `<tr><td><b>${esc(s)}</b></td><td>${money(n * p)}</td><td class="${cls(p / avg - 1)}">${pct(p / avg - 1)}</td></tr>`;
  });
  rows.push(`<tr><td>Cash</td><td>${money(m.cash)}</td><td></td></tr>`);
  $('hold').innerHTML = rows.join('');
}

function drawFeed(m) {
  $('feed').innerHTML = (m.log || []).slice(0, 8).map(l => `<li>${esc(l)}</li>`).join('');
}

function drawBoard(m) {
  const si = E.dayIndex(market, m.start), i = E.nowIndex(m, market);
  const mine = E.worth(m, market, i) / m.startCash - 1;
  const rows = [{ name: 'You', p: mine, color: 'var(--ink)' }, ...rivals.map(r => ({
    name: r.short, color: r.color,
    p: E.rivalWorth(r, market, i) / (m.mode === 'live' && r.id === m.rivalId ? m.startCash : E.rivalWorth(r, market, si)) - 1,
  }))].sort((a, b) => b.p - a.p);
  const max = Math.max(0.01, ...rows.map(x => Math.abs(x.p)));
  $('board').innerHTML = rows.map(x => {
    const w = Math.abs(x.p) / max * 50;
    const pos = x.p >= 0 ? `left:50%;width:${w}%` : `left:${50 - w}%;width:${w}%`;
    const beat = x.name !== 'You' && mine > x.p;
    return `<div class="bar"><span>${x.name === 'You' ? '<b>You</b>' : esc(x.name) + (beat ? ' <span class="up">beaten</span>' : '')}</span>
      <span class="t"><i style="position:absolute;${pos};background:${x.color}"></i></span><span class="${cls(x.p)}">${pct(x.p)}</span></div>`;
  }).join('');
}

function drawBadges(m, r) {
  const got = E.achievements(m, market, r);
  $('badges').innerHTML = got.length
    ? got.map(a => `<span class="medal" title="${esc(a.how)}"><b>★</b> ${esc(a.title)}</span>`).join('')
    : '<span class="muted small">Make your first trade to earn one.</span>';
}

function drawShare(m, r, s) {
  const days = s.days === 1 ? '1 trading day' : `${s.days} trading days`;
  const where = m.mode === 'live' ? 'in a live race' : `in a time-machine race from ${nice(m.start)}`;
  const top = Object.entries(m.positions).sort((a, b) => b[1] * E.price(market, b[0], E.nowIndex(m, market)) - a[1] * E.price(market, a[0], E.nowIndex(m, market)))[0];
  const tally = `${m.finished ? 'After' : ''} ${days}${m.finished ? '' : ' in'}: me ${pct(s.youPct)}, ${r.short} ${pct(s.themPct)}.`.trim();
  const head = m.finished
    ? (s.ahead ? `I beat ${r.name} by ${money(s.gap)} ${where}.` : `${r.name} beat me by ${money(-s.gap)} ${where}. Rematch soon.`)
    : (s.ahead ? `I'm beating ${r.name} by ${money(s.gap)} ${where}.` : `${r.name} is ahead of me by ${money(-s.gap)} ${where}. Not done yet.`);
  $('share').value = `${head} ${tally}`
    + (top ? ` My biggest bet: ${top[0]}.` : '') + ' #BeatTheBillionaire';
}

let ro;
function drawChart() {
  const svg = $('chart'), m = active(), r = rivalOf(m);
  const W = svg.clientWidth || 600, H = svg.clientHeight || 280, L = 64, R = 12, T = 14, B = 28;
  const pts = E.series(m, market, r);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (pts.length < 2) {
    svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--soft)" font-size="15">The chart starts after the first ${m.mode === 'live' ? 'trading day' : 'step'}.</text>`;
    return;
  }
  const vals = pts.flatMap(p => [p.you, p.rival]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.08 || hi * 0.01; lo -= pad; hi += pad;
  const x = k => L + (k / (pts.length - 1)) * (W - L - R);
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = f => pts.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
  const ticks = [0, 0.5, 1].map(t => lo + pad + t * (hi - lo - 2 * pad));
  const lastP = pts.at(-1);
  const lab = (v, col, txt) => `<text x="${W - R}" y="${y(v) - 6}" text-anchor="end" fill="${col}" font-size="13" font-weight="600">${esc(txt)}</text>`;
  const ahead = lastP.you >= lastP.rival;
  svg.innerHTML = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>
      <text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" fill="var(--soft)" font-size="13">${money(v)}</text>`).join('')
    + `<text x="${L}" y="${H - 6}" fill="var(--soft)" font-size="13">${esc(nice(pts[0].date))}</text>
       <text x="${W - R}" y="${H - 6}" text-anchor="end" fill="var(--soft)" font-size="13">${esc(nice(lastP.date))}</text>
       <path d="${path(p => p.rival)}" fill="none" stroke="${r.color}" stroke-width="2.5"/>
       <path d="${path(p => p.you)}" fill="none" stroke="var(--ink)" stroke-width="3"/>
       ${lab(ahead ? lastP.you : lastP.rival, ahead ? 'var(--ink)' : r.color, ahead ? 'You' : r.short)}
       <text x="${W - R}" y="${y(ahead ? lastP.rival : lastP.you) + 18}" text-anchor="end" fill="${ahead ? r.color : 'var(--ink)'}" font-size="13" font-weight="600">${esc(ahead ? r.short : 'You')}</text>`;
}

/* ---------- trading ---------- */

function amount(side) {
  const m = active(), v = $('amt').value.trim().replace(/[$,\s]/g, '').toUpperCase();
  const held = (m.positions[sel] || 0) * E.price(market, sel, E.nowIndex(m, market));
  const pm = v.match(/^([\d.]+)%$/);
  if (pm) return (side === 'buy' ? m.cash : held) * Math.min(100, +pm[1]) / 100;
  const mm = v.match(/^([\d.]+)([KMBT]?)$/);
  if (!mm) return NaN;
  return +mm[1] * ({ '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[mm[2]]);
}

function doTrade(side) {
  const m = active();
  try {
    const t = E.trade(m, market, sel, side, amount(side));
    say(`${side === 'buy' ? 'Bought' : 'Sold'} ${money(t.shares * t.price)} of ${t.sym} at $${t.price.toFixed(2)}.`);
    m.log.unshift(`You ${side === 'buy' ? 'bought' : 'sold'} ${money(t.shares * t.price)} of ${t.sym}.`);
    persist(); draw();
  } catch (e) { say(e.message, true); }
}
function say(t, bad) { $('msg').textContent = t; $('msg').className = `msg ${bad ? 'down' : ''}`; }

/* ---------- boot ---------- */

function bind() {
  $('rivals').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    pick = b.dataset.r; drawSetup();
  });
  for (const el of [$('modeLive'), $('modeReplay')]) el.addEventListener('change', drawSetup);
  $('startBtn').addEventListener('click', start);
  $('matches').addEventListener('click', e => {
    const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
    if (o) open(o.dataset.open);
    if (d) {
      if (d.dataset.confirm) { delete save.matches[d.dataset.del]; persist(); drawSetup(); }
      else { d.dataset.confirm = '1'; d.textContent = 'Delete for good?'; }
    }
  });
  $('backBtn').addEventListener('click', () => { $('game').hidden = true; $('setup').hidden = false; drawSetup(); });
  $('d1').addEventListener('click', () => step(1));
  $('d5').addEventListener('click', () => step(5));
  $('d21').addEventListener('click', () => step(21));
  $('dEnd').addEventListener('click', () => step(1e6));
  $('stocks').addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    sel = b.dataset.s; drawStocks(); say('');
  });
  $('search').addEventListener('input', drawStocks);
  document.querySelector('.chips').addEventListener('click', e => {
    const b = e.target.closest('[data-pct]'); if (b) $('amt').value = `${b.dataset.pct}%`;
  });
  $('buyBtn').addEventListener('click', () => doTrade('buy'));
  $('sellBtn').addEventListener('click', () => doTrade('sell'));
  $('mirrorBtn').addEventListener('click', () => {
    const m = active(), r = rivalOf(m);
    E.mirror(m, market, r);
    m.log.unshift(`You copied ${r.short}'s bet. Now you move exactly like them: a tie. To win, you'll have to disagree with them.`);
    say(`Copied ${r.short}: same stock, same share, the rest kept as cash.`);
    persist(); draw();
  });
  $('sellAllBtn').addEventListener('click', () => { const m = active(); E.sellAll(m, market); m.log.unshift('You sold everything. All cash now.'); persist(); draw(); });
  $('copyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('share').value); $('copyMsg').textContent = 'Copied.'; }
    catch { $('share').select(); $('copyMsg').textContent = 'Select the text and copy it.'; }
  });
  ro = new ResizeObserver(() => { if (!$('game').hidden) drawChart(); });
  ro.observe($('chart'));
}

async function boot() {
  const data = globalThis.GAME_DATA || {
    market: await (await fetch('data/market.json')).json(),
    rivals: await (await fetch('data/rivals.json')).json(),
  };
  market = data.market; rivals = data.rivals.rivals;
  load();
  $('dataNote').textContent = `Prices: ${market.source}, ${nice(market.dates[0])} to ${nice(market.dates.at(-1))}. ` +
    `Rival fortunes are modeled as their public stock at the real price plus a fixed estimate for private stakes; they will differ from published lists. ${data.rivals.note}`;
  bind();
  window.claude?.hot?.snapshot?.(() => save);
  if (save.active && save.matches[save.active]) open(save.active); else drawSetup();
}

boot().catch(e => { document.querySelector('main').insertAdjacentHTML('afterbegin', `<p class="band down">Could not load the market data: ${esc(e.message)}</p>`); });
