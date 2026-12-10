const express = require('express'), http = require('http'), path = require('path');
const { Server } = require('socket.io');
const { CAT, W, pick } = require('./catalog');
const app = express(), srv = http.createServer(app), io = new Server(srv);
const PORT = process.env.PORT || 3000, CAP = 4, START = 30;

// ---------- AniList ----------
const Q = `query($p:Int){Page(page:$p,perPage:50){characters(sort:FAVOURITES_DESC){id name{full native} image{large} gender age description(asHtml:false) siteUrl favourites media(type:ANIME,perPage:1,sort:POPULARITY_DESC){nodes{title{romaji english} isAdult}}}}}`;
const cache = new Map(); // page -> {t, list}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchPage(p, tries = 4) {
  const c = cache.get(p);
  if (c && Date.now() - c.t < 36e5) return c.list;
  for (let i = 0; i < tries; i++) {
    const r = await fetch('https://graphql.anilist.co', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: Q, variables: { p } }) });
    if (r.status === 429) { await sleep((+r.headers.get('retry-after') || 5) * 1000); continue; }
    if (!r.ok) { await sleep(800); continue; }
    const list = ((await r.json()).data.Page.characters || []).map(clean).filter(Boolean);
    cache.set(p, { t: Date.now(), list });
    return list;
  }
  throw new Error('AniList unavailable');
}
function clean(c) {
  if (c.gender !== 'Female') return null;
  const nums = (String(c.age || '').match(/\d+/g) || []).map(Number);
  if (!nums.length || Math.min(...nums) < 18) return null;           // adults only, age must be known
  const m = c.media && c.media.nodes && c.media.nodes[0];
  if (!m || m.isAdult) return null;                                   // no adult-rated series
  if (!c.image || !c.image.large || /default/i.test(c.image.large)) return null;
  const desc = (c.description || '').replace(/~!.*?!~/gs, '').replace(/<[^>]+>/g, ' ')
    .replace(/[_*`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const price = Math.min(10, Math.max(1, Math.round(Math.sqrt(c.favourites || 0) / 22)));
  return { id: c.id, name: c.name.full, native: c.name.native || '', img: c.image.large, age: String(c.age),
    anime: m.title.english || m.title.romaji, url: c.siteUrl, fav: c.favourites || 0, desc, price,
    tier: price >= 7 ? 3 : price >= 4 ? 2 : price >= 2 ? 1 : 0 };
}
async function buildPool() {
  const pages = [...Array(40).keys()].map(i => i + 1).sort(() => Math.random() - .5).slice(0, 6);
  const got = await Promise.allSettled(pages.map(p => fetchPage(p)));   // pages fetched in parallel = faster start
  const all = got.flatMap(g => (g.status === 'fulfilled' ? g.value : []));
  if (!all.length) throw new Error('AniList unavailable');
  const seen = new Set();
  return all.filter(c => !seen.has(c.id) && seen.add(c.id)).sort(() => Math.random() - .5);
}

// ---------- Game ----------
const rooms = new Map();
const act = (r, t) => Object.values(r.players).some(p => p.team === t);
const STAGE_CARDS = 6;   // a stage ends when every team bought 1 card, or after 6 cards
const done = (r, t) => !act(r, t) || r.teams[t].roster.length >= CAP;
const full = (r, t) => done(r, t) || r.teams[t].roster.length >= r.stage;   // done for the current stage
const ev = (r, type, team, ch) => (r.ev = { n: (r.ev ? r.ev.n : 0) + 1, type, team, name: ch && ch.name });
function nextChar(r) {
  r.idx++; r.passed = []; r.bid = null; r.stageCards++;
  if ([0, 1, 2].every(t => full(r, t)) || r.stageCards >= STAGE_CARDS) { r.stage++; r.stageCards = 0; }
  if (r.idx >= r.pool.length || r.stage > CAP || [0, 1, 2].every(t => done(r, t))) { r.phase = 'end'; return; }
  r.start = (r.start + 1) % 3; let t = r.start;
  for (let i = 0; i < 3 && full(r, t); i++) t = (t + 1) % 3;
  r.turn = t;
}
function award(r, t, amount) {
  const ch = r.pool[r.idx]; r.teams[t].credit -= amount; r.teams[t].roster.push(ch);
  ev(r, 'buy', t, ch); r.log.unshift({ k: 'buy', t, name: ch.name, amt: amount }); nextChar(r);
}
function advance(r) {
  const cands = [0, 1, 2].filter(t => !full(r, t) && !r.passed.includes(t) && !(r.bid && r.bid.team === t));
  if (!cands.length) {
    if (r.bid) return award(r, r.bid.team, r.bid.amount);
    r.log.unshift({ k: 'out', name: r.pool[r.idx].name }); ev(r, 'out', -1, r.pool[r.idx]); return nextChar(r);
  }
  for (let i = 1; i <= 3; i++) { const t = (r.turn + i) % 3; if (cands.includes(t)) { r.turn = t; return; } }
}
function score(r, t) {
  const R = r.teams[t].roster, m = {}; R.forEach(c => m[c.anime] = (m[c.anime] || 0) + 1);
  const base = R.reduce((a, c) => a + Math.round(Math.sqrt(c.fav) / 2), 0);
  const syn = Object.values(m).reduce((a, n) => a + (n > 1 ? (n - 1) * 30 : 0), 0);
  const cash = Math.floor(r.teams[t].credit / 20);
  return { base, syn, cash, total: base + syn + cash };
}

// ---------- Lucky Spin (real AniList characters; players assign each one to Face/Hair/Body/Voice) ----------
const online = (r, pid) => [...r.sockets.values()].includes(pid);
const later = (r, ms, fn) => { const g = r.gen; setTimeout(() => { if (r.gen === g && r.phase === 'spin') { fn(); push(r); } }, ms); };
const small = c => ({ id: c.id, name: c.name, anime: c.anime, img: c.img, url: c.url, r: c.r });
const LUCK = res => res.length ? Math.round(res.reduce((a, x) => a + x.ch.r, 0) / res.length / 5 * 100) : 0;
function bucket(r) {   // rarity from popularity rank: top 1.5% Mythic, next 4.5% Legendary, 9% Epic, 17% Rare, 28% Uncommon, rest Common
  const p = r.pool.slice().sort((a, b) => b.fav - a.fav), n = p.length, cut = [.015, .06, .15, .32, .60];
  p.forEach((c, i) => { const f = i / n; c.r = f < cut[0] ? 5 : f < cut[1] ? 4 : f < cut[2] ? 3 : f < cut[3] ? 2 : f < cut[4] ? 1 : 0; });
}
function pickChar(r) {   // decided on the server: weighted rarity, then a random unused character of that rarity
  const s = r.spin; let x = Math.random() * 100, rr = 0; for (; rr < 5; rr++) if ((x -= W[rr]) < 0) break;
  for (let q = rr; q >= 0; q--) { const c = r.pool.filter(ch => ch.r === q && !s.used.has(ch.id)); if (c.length) { const ch = c[Math.floor(Math.random() * c.length)]; s.used.add(ch.id); return ch; } }
  const ch = r.pool.find(c => !s.used.has(c.id)) || r.pool[0]; s.used.add(ch.id); return ch;
}
function spinView(r, pid) {
  const s = r.spin; if (!s) return null;
  return { now: Date.now(), stage: s.stage, until: s.until, cur: s.pi, secs: r.secs, me: s.order.indexOf(pid), re: s.re[pid] || 0,
    pending: s.pending && small(s.pending), wheel: s.wheel && { t0: s.wheel.t0, dur: s.wheel.dur, sh: s.wheel.sh, ch: small(s.wheel.ch) },
    players: s.order.map(id => ({ name: r.players[id].name, online: online(r, id), res: s.results[id].map(x => ({ s: x.s, ch: small(x.ch) })), luck: LUCK(s.results[id]) })) };
}
function startSpin(r) {
  r.phase = 'spin'; r.gen++;
  const order = Object.keys(r.players);
  r.spin = { order, pi: 0, stage: 'countdown', until: 0, wheel: null, pending: null, auto: false, expired: false, used: new Set(),
    re: Object.fromEntries(order.map(i => [i, 1])), results: Object.fromEntries(order.map(i => [i, []])) };
  spinNext(r);
}
function spinNext(r) {
  const s = r.spin; r.gen++;
  if (s.pi >= s.order.length) { r.phase = 'spinend'; s.stage = 'done'; s.wheel = null; s.pending = null; return; }
  s.stage = 'countdown'; s.wheel = null; s.pending = null; s.auto = false; s.expired = false; s.until = Date.now() + 3000;
  later(r, 3000, () => beginTurn(r));
}
function beginTurn(r) {
  const s = r.spin, pid = s.order[s.pi]; s.stage = 'turn'; s.until = Date.now() + r.secs * 1000;
  if (!online(r, pid)) {
    if (r.offline === 'skip') { s.pi++; return spinNext(r); }
    s.auto = true; later(r, 1200, () => doSpin(r));
  }
  later(r, r.secs * 1000, () => { s.expired = true; if (s.pending) assignAuto(r); else doSpin(r); });   // time is up -> automatic
}
function doSpin(r) {
  const s = r.spin; if (!s || s.stage !== 'turn' || s.wheel || s.pending || s.results[s.order[s.pi]].length >= 4) return;
  const sh = Array.from({ length: 14 }, () => ({ img: r.pool[Math.floor(Math.random() * r.pool.length)].img }));
  s.wheel = { ch: pickChar(r), sh, t0: Date.now(), dur: 2800 };
  later(r, 3100, () => reveal(r));
}
function reveal(r) {
  const s = r.spin; s.pending = s.wheel.ch; s.wheel = null;
  if (s.auto || s.expired) later(r, 900, () => assignAuto(r));
}
function place(r, slot) {
  const s = r.spin, pid = s.order[s.pi], res = s.results[pid];
  if (s.stage !== 'turn' || !s.pending || ![0, 1, 2, 3].includes(slot) || res.some(x => x.s === slot)) return false;
  res.push({ s: slot, ch: s.pending }); s.pending = null;
  if (res.length >= 4) { s.stage = 'shown'; later(r, 3500, () => { s.pi++; spinNext(r); }); }
  else if (s.auto || s.expired) later(r, 700, () => doSpin(r));
  return true;
}
function assignAuto(r) {
  const s = r.spin; if (!s.pending) return;
  const used = s.results[s.order[s.pi]].map(x => x.s); place(r, [0, 1, 2, 3].find(x => !used.includes(x)));
}

const sig = r => r.phase + r.idx + ':' + r.turn + ':' + r.passed.length + ':' + (r.bid ? r.bid.amount : 0) + ':' + (r.pool && r.pool[r.idx] ? r.pool[r.idx].id : '');
function passTurn(r) {
  r.passed.push(r.turn); r.log.unshift({ k: 'pass', t: r.turn, name: r.pool[r.idx].name }); ev(r, 'pass', r.turn, r.pool[r.idx]); advance(r);
}
function arm(r) {   // per-turn timer: when time runs out the current team is auto-passed
  clearTimeout(r.tm);
  if (r.phase !== 'draft') { r.until = 0; return; }
  r.until = Date.now() + r.dsecs * 1000; const g = sig(r);
  r.tm = setTimeout(() => { if (r.phase === 'draft' && sig(r) === g) { passTurn(r); arm(r); push(r); } }, r.dsecs * 1000 + 150);
}
function view(r, pid) {
  const me = r.players[pid];
  return { code: r.code, host: r.host === pid, phase: r.phase, auction: r.auction, me: me ? me.team : null,
    players: Object.values(r.players).map(p => ({ name: p.name, team: p.team })),
    teams: r.teams, turn: r.turn, cur: r.phase === 'draft' ? r.pool[r.idx] : null, idx: r.idx, total: r.pool ? r.pool.length : 0,
    bid: r.bid, passed: r.passed, log: r.log.slice(0, 8), ev: r.ev, cap: CAP, loading: r.loading, err: r.err, stage: r.stage, stageMax: CAP, stageCards: r.stageCards, stageLimit: STAGE_CARDS, now: Date.now(), until: r.until || 0, dsecs: r.dsecs, live: r.phase === 'draft' ? [0, 1, 2].map(t => score(r, t).total) : null, mode: r.mode, secs: r.secs, offline: r.offline, spin: spinView(r, pid),
    scores: r.phase === 'end' ? [0, 1, 2].map(t => (act(r, t) ? { t, ...score(r, t) } : null)).filter(Boolean).sort((a, b) => b.total - a.total) : null };
}
const push = r => { for (const [sid, pid] of r.sockets) io.to(sid).emit('state', view(r, pid)); };

io.on('connection', sock => {
  let r = null, pid = null; sock.emit('catalog', CAT);
  const bind = (room, id) => { r = room; pid = id; r.sockets.set(sock.id, id); sock.join(r.code); };
  const run = fn => { if (!r || !r.players[pid]) return; const g = sig(r); fn(); if (r.phase === 'draft' ? sig(r) !== g : r.phase !== 'spin') arm(r); push(r); };
  const mine = () => r.phase === 'draft' && r.players[pid].team === r.turn;
  sock.on('create', ({ pid: id, name }) => {
    let code; do code = Math.random().toString(36).slice(2, 7).toUpperCase(); while (rooms.has(code));
    const room = { code, host: id, phase: 'lobby', auction: false, mode: 'draft', secs: 30, dsecs: 15, offline: 'auto', gen: 0, players: { [id]: { name: String(name).slice(0, 14), team: 0 } },
      teams: [0, 1, 2].map(() => ({ credit: START, roster: [], reroll: 1 })), sockets: new Map(), log: [], passed: [], bid: null, idx: 0, start: 0, turn: 0 };
    rooms.set(code, room); bind(room, id); push(room);
  });
  sock.on('join', ({ pid: id, name, code }) => {
    const room = rooms.get(String(code).toUpperCase());
    if (!room) return sock.emit('fail', 'room');
    if (!room.players[id]) {
      if (room.phase !== 'lobby') return sock.emit('fail', 'started');
      room.players[id] = { name: String(name).slice(0, 14), team: Object.keys(room.players).length % 3 };
    }
    bind(room, id); push(room);
  });
  sock.on('team', t => run(() => { if (r.phase === 'lobby' && [0, 1, 2].includes(t)) r.players[pid].team = t; }));
  sock.on('mode', m => run(() => { if (r.host === pid && r.phase === 'lobby' && (m === 'draft' || m === 'spin')) r.mode = m; }));
  sock.on('settings', o => run(() => { if (r.host !== pid || r.phase !== 'lobby') return;
    if (o.dsecs !== undefined) { r.dsecs = Math.min(60, Math.max(8, Math.floor(+o.dsecs) || 15)); return; }
    r.secs = Math.min(90, Math.max(10, Math.floor(+o.secs) || 30)); r.offline = o.offline === 'skip' ? 'skip' : 'auto'; }));
  sock.on('spin', () => { if (!r || r.phase !== 'spin') return; const q = r.spin; if (q.order[q.pi] !== pid) return; doSpin(r); push(r); });
  sock.on('assign', k => { if (!r || r.phase !== 'spin') return; const q = r.spin; if (q.order[q.pi] !== pid) return; place(r, k); push(r); });
  sock.on('respin', () => { if (!r || r.phase !== 'spin') return; const q = r.spin;   // one re-roll per player: swap the card just drawn
    if (q.order[q.pi] !== pid || q.stage !== 'turn' || q.wheel || !q.pending || !(q.re[pid] > 0)) return;
    q.re[pid]--; q.pending = null; doSpin(r); push(r); });
  sock.on('auction', v => run(() => { if (r.host === pid && r.phase === 'lobby') r.auction = !!v; }));
  sock.on('start', async () => {
    if (!r || r.host !== pid || r.phase !== 'lobby' || r.loading) return;
    if (r.mode === 'spin') {
      r.loading = true; r.err = null; push(r);
      try { r.pool = await buildPool(); if (r.pool.length < 12) throw new Error('few'); }
      catch (e) { r.loading = false; r.err = 'anilist'; return push(r); }
      r.loading = false; bucket(r); startSpin(r); return push(r);
    }
    if ([0, 1, 2].filter(t => act(r, t)).length < 2) { sock.emit('fail', 'teams'); return; }
    r.loading = true; r.err = null; push(r);
    try { r.pool = await buildPool(); if (r.pool.length < 15) throw new Error('few'); }
    catch (e) { r.loading = false; r.err = 'anilist'; return push(r); }
    r.loading = false; r.phase = 'draft'; r.idx = 0; r.stage = 1; r.stageCards = 0; r.passed = []; r.bid = null; r.log = [];
    r.start = [0, 1, 2].find(t => act(r, t)); r.turn = r.start; arm(r); push(r);
  });
  sock.on('buy', () => run(() => {
    if (r.auction || !mine()) return;
    const c = r.pool[r.idx], T = r.teams[r.turn];
    if (T.credit >= c.price && T.roster.length < CAP) award(r, r.turn, c.price);
  }));
  sock.on('bid', amount => run(() => {
    if (!r.auction || !mine()) return;
    const c = r.pool[r.idx], T = r.teams[r.turn], min = r.bid ? r.bid.amount + 1 : c.price;
    amount = Math.floor(+amount);
    if (!(amount >= min) || amount > T.credit || T.roster.length >= CAP) return;
    r.bid = { team: r.turn, amount }; r.log.unshift({ k: 'bid', t: r.turn, name: c.name, amt: amount }); ev(r, 'bid', r.turn, c);
    advance(r);   // a team that passed stays out for this card
  }));
  sock.on('pass', () => run(() => {
    if (!mine()) return;
    passTurn(r);
  }));
  sock.on('reroll', () => run(() => {
    if (!mine() || r.bid) return; const T = r.teams[r.turn]; if (!(T.reroll > 0)) return;
    const rest = r.pool.length - r.idx - 1; if (rest < 1) return;
    const j = r.idx + 1 + Math.floor(Math.random() * rest); [r.pool[r.idx], r.pool[j]] = [r.pool[j], r.pool[r.idx]];
    T.reroll--; r.passed = []; r.log.unshift({ k: 'reroll', t: r.turn, name: r.pool[r.idx].name }); ev(r, 'reroll', r.turn, r.pool[r.idx]);
  }));
  let lastR = 0;
  sock.on('react', e => { if (!r || !r.players[pid] || Date.now() - lastR < 400 || !['😍', '🔥', '😂', '😭', '👏', '💸'].includes(e)) return; lastR = Date.now(); io.to(r.code).emit('react', { e, t: r.players[pid].team }); });
  sock.on('again', () => run(() => {
    if (r.host !== pid || (r.phase !== 'end' && r.phase !== 'spinend')) return;
    r.gen++; r.spin = null; clearTimeout(r.tm); r.until = 0;
    r.phase = 'lobby'; r.teams = [0, 1, 2].map(() => ({ credit: START, roster: [], reroll: 1 })); r.log = []; r.ev = null;
  }));
  sock.on('disconnect', () => { if (!r) return; r.sockets.delete(sock.id);
    if (r.phase === 'spin' && r.spin.stage === 'turn' && r.spin.order[r.spin.pi] === pid && !online(r, pid)) {
      if (r.offline === 'skip') { r.spin.pi++; spinNext(r); } else { r.spin.auto = true; if (r.spin.pending) assignAuto(r); else doSpin(r); }
      push(r); } });
});
setInterval(() => { for (const [c, r] of rooms) if (!r.sockets.size && !r.touched) r.touched = Date.now(); else if (r.sockets.size) r.touched = 0;
  for (const [c, r] of rooms) if (r.touched && Date.now() - r.touched > 36e5) rooms.delete(c); }, 6e4);

app.get('/health', (q, s) => s.send('ok'));
app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (q, s) => s.sendFile(path.join(__dirname, 'dist', 'index.html')));
srv.listen(PORT, '0.0.0.0', () => console.log('Listening on', PORT));
