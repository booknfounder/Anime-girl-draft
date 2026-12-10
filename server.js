const express = require('express'), http = require('http'), path = require('path');
const { Server } = require('socket.io');
const app = express(), srv = http.createServer(app), io = new Server(srv);
const PORT = process.env.PORT || 3000, CAP = 5, START = 1000;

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
  const price = Math.min(400, Math.max(40, Math.round(Math.sqrt(c.favourites || 0) * 1.6)));
  return { id: c.id, name: c.name.full, native: c.name.native || '', img: c.image.large, age: String(c.age),
    anime: m.title.english || m.title.romaji, url: c.siteUrl, fav: c.favourites || 0, desc, price,
    tier: price >= 250 ? 3 : price >= 150 ? 2 : price >= 90 ? 1 : 0 };
}
async function buildPool() {
  const pages = [...Array(40).keys()].map(i => i + 1).sort(() => Math.random() - .5).slice(0, 6);
  let all = [];
  for (const p of pages) { all = all.concat(await fetchPage(p)); await sleep(700); }
  const seen = new Set();
  return all.filter(c => !seen.has(c.id) && seen.add(c.id)).sort(() => Math.random() - .5);
}

// ---------- Game ----------
const rooms = new Map();
const act = (r, t) => Object.values(r.players).some(p => p.team === t);
const full = (r, t) => !act(r, t) || r.teams[t].roster.length >= CAP;
const ev = (r, type, team, ch) => (r.ev = { n: (r.ev ? r.ev.n : 0) + 1, type, team, name: ch && ch.name });
function nextChar(r) {
  r.idx++; r.passed = []; r.bid = null;
  if (r.idx >= r.pool.length || [0, 1, 2].every(t => full(r, t))) { r.phase = 'end'; return; }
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
function view(r, pid) {
  const me = r.players[pid];
  return { code: r.code, host: r.host === pid, phase: r.phase, auction: r.auction, me: me ? me.team : null,
    players: Object.values(r.players).map(p => ({ name: p.name, team: p.team })),
    teams: r.teams, turn: r.turn, cur: r.phase === 'draft' ? r.pool[r.idx] : null, idx: r.idx, total: r.pool ? r.pool.length : 0,
    bid: r.bid, passed: r.passed, log: r.log.slice(0, 8), ev: r.ev, cap: CAP, loading: r.loading, err: r.err,
    scores: r.phase === 'end' ? [0, 1, 2].map(t => (act(r, t) ? { t, ...score(r, t) } : null)).filter(Boolean).sort((a, b) => b.total - a.total) : null };
}
const push = r => { for (const [sid, pid] of r.sockets) io.to(sid).emit('state', view(r, pid)); };

io.on('connection', sock => {
  let r = null, pid = null;
  const bind = (room, id) => { r = room; pid = id; r.sockets.set(sock.id, id); sock.join(r.code); };
  const run = fn => { if (!r || !r.players[pid]) return; fn(); push(r); };
  const mine = () => r.phase === 'draft' && r.players[pid].team === r.turn;
  sock.on('create', ({ pid: id, name }) => {
    let code; do code = Math.random().toString(36).slice(2, 7).toUpperCase(); while (rooms.has(code));
    const room = { code, host: id, phase: 'lobby', auction: false, players: { [id]: { name: String(name).slice(0, 14), team: 0 } },
      teams: [0, 1, 2].map(() => ({ credit: START, roster: [] })), sockets: new Map(), log: [], passed: [], bid: null, idx: 0, start: 0, turn: 0 };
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
  sock.on('auction', v => run(() => { if (r.host === pid && r.phase === 'lobby') r.auction = !!v; }));
  sock.on('start', async () => {
    if (!r || r.host !== pid || r.phase !== 'lobby' || r.loading) return;
    if ([0, 1, 2].filter(t => act(r, t)).length < 2) { sock.emit('fail', 'teams'); return; }
    r.loading = true; r.err = null; push(r);
    try { r.pool = await buildPool(); if (r.pool.length < 15) throw new Error('few'); }
    catch (e) { r.loading = false; r.err = 'anilist'; return push(r); }
    r.loading = false; r.phase = 'draft'; r.idx = 0; r.passed = []; r.bid = null; r.log = [];
    r.start = [0, 1, 2].find(t => act(r, t)); r.turn = r.start; push(r);
  });
  sock.on('buy', () => run(() => {
    if (r.auction || !mine()) return;
    const c = r.pool[r.idx], T = r.teams[r.turn];
    if (T.credit >= c.price && T.roster.length < CAP) award(r, r.turn, c.price);
  }));
  sock.on('bid', amount => run(() => {
    if (!r.auction || !mine()) return;
    const c = r.pool[r.idx], T = r.teams[r.turn], min = r.bid ? r.bid.amount + 10 : c.price;
    amount = Math.floor(+amount);
    if (!(amount >= min) || amount > T.credit || T.roster.length >= CAP) return;
    r.bid = { team: r.turn, amount }; r.log.unshift({ k: 'bid', t: r.turn, name: c.name, amt: amount }); ev(r, 'bid', r.turn, c);
    r.passed = []; advance(r);
  }));
  sock.on('pass', () => run(() => {
    if (!mine()) return;
    r.passed.push(r.turn); r.log.unshift({ k: 'pass', t: r.turn, name: r.pool[r.idx].name }); ev(r, 'pass', r.turn, r.pool[r.idx]); advance(r);
  }));
  sock.on('again', () => run(() => {
    if (r.host !== pid || r.phase !== 'end') return;
    r.phase = 'lobby'; r.teams = [0, 1, 2].map(() => ({ credit: START, roster: [] })); r.log = []; r.ev = null;
  }));
  sock.on('disconnect', () => { if (r) r.sockets.delete(sock.id); });
});
setInterval(() => { for (const [c, r] of rooms) if (!r.sockets.size && !r.touched) r.touched = Date.now(); else if (r.sockets.size) r.touched = 0;
  for (const [c, r] of rooms) if (r.touched && Date.now() - r.touched > 36e5) rooms.delete(c); }, 6e4);

app.get('/health', (q, s) => s.send('ok'));
app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (q, s) => s.sendFile(path.join(__dirname, 'dist', 'index.html')));
srv.listen(PORT, '0.0.0.0', () => console.log('Listening on', PORT));
