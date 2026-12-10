import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Spin, SpinSettings, DraftSettings, ST } from './Spin.jsx';

const T = {
  ar: { title: 'سحب فتيات الأنمي', name: 'اسمك', create: 'إنشاء غرفة خاصة', join: 'انضمام', code: 'رمز الغرفة', teams: ['الفريق الأحمر', 'الفريق الأخضر', 'الفريق الأزرق'],
    share: 'شارك الرمز مع أصدقائك', pick: 'اختر فريقك', start: 'ابدأ اللعبة', wait: 'بانتظار المضيف…', min: 'يلزم فريقان فيهما لاعبون على الأقل', auction: 'وضع المزايدة',
    loading: 'جاري جلب الشخصيات من AniList…', anilist: 'تعذّر الاتصال بـ AniList، حاول مجدداً', your: '✨ دورك الآن!', turnOf: 'الدور على', buy: 'شراء', pass: 'تمرير', bid: 'مزايدة',
    fail_room: 'الغرفة غير موجودة', fail_started: 'اللعبة بدأت بالفعل', fail_teams: 'يلزم فريقان على الأقل', card: 'بطاقة', of: 'من', open: 'صفحة AniList', age: 'العمر', fans: 'المعجبون',
    win: 'الفائز', pts: 'نقطة', syn: 'تناغم', pw: 'قوة', cash: 'رصيد', again: 'جولة جديدة', bought: 'اشترى', passed: 'مرّر', out: 'خرجت من اللعبة', bidded: 'زايد على', src: 'البيانات والصور من AniList', tiers: ['عادية', 'نادرة', 'أسطورية', 'خرافية'], none: 'لا شيء بعد', current: 'أعلى مزايدة', reroll: 'غيّر البطاقة', stage: 'المرحلة', rerolled: 'غيّر بطاقة', left: 'ث' },
  en: { title: 'Anime Girls Draft', name: 'Your name', create: 'Create private room', join: 'Join', code: 'Room code', teams: ['Red Team', 'Green Team', 'Blue Team'],
    share: 'Share this code with friends', pick: 'Pick your team', start: 'Start game', wait: 'Waiting for the host…', min: 'At least two teams need players', auction: 'Auction mode',
    loading: 'Fetching characters from AniList…', anilist: 'Could not reach AniList, try again', your: '✨ Your turn!', turnOf: 'Turn:', buy: 'Buy', pass: 'Pass', bid: 'Bid',
    fail_room: 'Room not found', fail_started: 'Game already started', fail_teams: 'Need at least two teams', card: 'Card', of: 'of', open: 'AniList page', age: 'Age', fans: 'Favourites',
    win: 'Winner', pts: 'pts', syn: 'synergy', pw: 'power', cash: 'credit', again: 'New round', bought: 'bought', passed: 'passed on', out: 'left the game', bidded: 'bid on', src: 'Data & images from AniList', tiers: ['Common', 'Rare', 'Epic', 'Legendary'], none: 'Nothing yet', current: 'Top bid', reroll: 'Reroll card', stage: 'Stage', rerolled: 'rerolled', left: 's' },
};
const TC = ['#ff4d6d', '#2fd6a0', '#4da3ff'], RC = ['#8a93a8', '#3aa0ff', '#b05cff', '#ffb02e'];
const pid = (() => { try { let p = localStorage.getItem('pid'); if (!p) { p = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pid', p); } return p; } catch { return Math.random().toString(36).slice(2); } })();
const sv = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };

export default function App() {
  const [lang, setLang] = useState(sv('lang', 'ar')); const t = T[lang];
  const [name, setName] = useState(sv('name', '')); const [code, setCode] = useState(location.hash.slice(1).toUpperCase());
  const [s, setS] = useState(null); const [msg, setMsg] = useState(''); const [fx, setFx] = useState(null); const [bid, setBid] = useState(0);
  const sock = useRef(null), last = useRef(0); const [cat, setCat] = useState(null); const stg = useRef(0); const [banner, setBanner] = useState(null); const [, tk] = useState(0); const [floats, setFl] = useState([]);
  useEffect(() => { if (s && s.phase === 'draft') { if (s.stage !== stg.current) { stg.current = s.stage; setBanner(s.stage); setTimeout(() => setBanner(null), 1800); } } else stg.current = 0; }, [s && s.stage, s && s.phase]);
  useEffect(() => { const i = setInterval(() => tk(x => x + 1), 250); return () => clearInterval(i); }, []); const st2 = ST[lang];
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('lang', lang); } catch {}
  }, [lang]);
  useEffect(() => {
    const k = io(); sock.current = k;
    k.on('state', st => {
      if (st.now) st.off = st.now - Date.now(); setS(st);
      if (st.ev && st.ev.n > last.current) { if (last.current || st.ev.n === 1) { setFx(st.ev); setTimeout(() => setFx(null), 1200); } last.current = st.ev.n; }
      if (st.code) history.replaceState(null, '', '#' + st.code);
    });
    k.on('catalog', setCat); k.on('react', r => { const id = Math.random(); setFl(f => [...f.slice(-12), { id, e: r.e, x: 10 + Math.random() * 80 }]); setTimeout(() => setFl(f => f.filter(z => z.id !== id)), 2200); }); k.on('fail', f => setMsg(f)); k.on('connect', () => { const c = sessionStorage.getItem('room'); if (c && sv('name', '')) k.emit('join', { pid, name: sv('name', ''), code: c }); });
    return () => k.close();
  }, []);
  useEffect(() => { if (s) try { sessionStorage.setItem('room', s.code); } catch {} }, [s && s.code]);
  const emit = (e, d) => sock.current.emit(e, d);
  const saveName = () => { try { localStorage.setItem('name', name); } catch {} };
  const cur = s && s.cur, mine = s && s.phase === 'draft' && s.me === s.turn;
  const minBid = cur ? (s.bid ? s.bid.amount + 1 : cur.price) : 0;
  useEffect(() => { if (cur) setBid(minBid); }, [cur && cur.id, s && s.bid && s.bid.amount]);
  const cr = s && mine ? s.teams[s.turn].credit : 0;
  return (
    <div className="app">
      <header><h1>{t.title}</h1><button className="lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'EN' : 'عربي'}</button></header>
      {banner && <div className="pop" key={banner} style={{ '--rc': '#b05cff' }}><small>{t.stage}</small><b>{banner} / {s && s.stageMax}</b></div>}
      <div className="floats">{floats.map(f => <span key={f.id} style={{ left: f.x + '%' }}>{f.e}</span>)}</div>
      {fx && <div className={'fx fx-' + fx.type} style={{ '--c': fx.team >= 0 ? TC[fx.team] : '#999' }}><span>{fx.type === 'buy' ? '💖 ' + t.bought : fx.type === 'reroll' ? '🔄 ' + t.rerolled : fx.type === 'pass' ? '⏭ ' + t.passed : fx.type === 'bid' ? '🔨 ' + t.bidded : '💨 ' + t.out}</span></div>}
      {!s && <div className="panel hero">
        <div className="orbs">{[...Array(8)].map((_, i) => <i key={i} style={{ '--i': i }} />)}</div>
        <input placeholder={t.name} value={name} maxLength={14} onChange={e => setName(e.target.value)} />
        <button disabled={!name.trim()} onClick={() => { saveName(); emit('create', { pid, name: name.trim() }); }}>🏠 {t.create}</button>
        <div className="row"><input dir="ltr" placeholder={t.code} value={code} maxLength={5} onChange={e => setCode(e.target.value.toUpperCase())} />
          <button className="alt" disabled={!name.trim() || code.length < 5} onClick={() => { saveName(); emit('join', { pid, name: name.trim(), code }); }}>🔑 {t.join}</button></div>
        {msg && <p className="err">{t['fail_' + msg] || msg}</p>}<p className="mu">{t.src}</p></div>}
      {s && s.mode !== 'spin' && <Teams s={s} t={t} />}
      {s && s.phase === 'lobby' && <div className="panel">
        <p className="mu center">{t.share}</p><div className="code">{s.code}</div>
        {s.host ? <div className="row">{['draft', 'spin'].map(m => <button key={m} className={'tb' + (s.mode === m ? ' on' : '')} style={{ '--c': '#b05cff' }} onClick={() => emit('mode', m)}>{m === 'draft' ? '💖 ' + st2.mDraft : '🎰 ' + st2.mSpin}</button>)}</div>
          : <p className="mu center">{s.mode === 'spin' ? '🎰 ' + st2.mSpin : '💖 ' + st2.mDraft}</p>}
        {s.mode === 'spin' ? <p className="mu center">👥 {s.players.map(p => p.name).join('، ')}</p>
          : <><p className="mu">{t.pick}</p><div className="row">{[0, 1, 2].map(i => <button key={i} className={'tb' + (s.me === i ? ' on' : '')} style={{ '--c': TC[i] }} onClick={() => emit('team', i)}>{t.teams[i]}</button>)}</div></>}
        {s.host && s.mode === 'spin' && <SpinSettings s={s} st={st2} emit={emit} />}
        {s.host && s.mode !== 'spin' && <DraftSettings s={s} st={st2} emit={emit} />}
        {s.host ? <>{s.mode !== 'spin' && <label className="chk"><input type="checkbox" checked={s.auction} onChange={e => emit('auction', e.target.checked)} /> {t.auction}</label>}
          <button disabled={s.loading} onClick={() => { setMsg(''); emit('start'); }}>🚀 {s.loading ? t.loading : t.start}</button></> : <p className="mu center">{t.wait}</p>}
        {s.err && <p className="err">{t.anilist}</p>}{msg === 'teams' && <p className="err">{t.min}</p>}
      </div>}
      {s && (s.phase === 'spin' || s.phase === 'spinend') && <Spin s={s} lang={lang} cat={cat} emit={emit} />}
      {s && s.phase === 'draft' && cur && <div className="stage" key={cur.id}>
        <div className={'turn' + (mine ? ' me' : '')} style={{ '--c': TC[s.turn] }}>{mine ? t.your : t.turnOf + ' ' + t.teams[s.turn]}</div>
        <div className="tbar"><i style={{ width: Math.min(100, Math.max(0, (s.until - Date.now() - (s.off || 0)) / 1000 / s.dsecs * 100)) + '%' }} /><span>{Math.max(0, Math.ceil((s.until - Date.now() - (s.off || 0)) / 1000))}{t.left}</span></div>
        <div className="card" style={{ '--rc': RC[cur.tier] }}>
          <img src={cur.img} alt={cur.name} referrerPolicy="no-referrer" />
          <div className="info"><span className="badge">{t.tiers[cur.tier]}</span><h2>{cur.name}</h2><div className="mu">{cur.native}</div>
            <div className="anime">🎬 {cur.anime}</div>
            <div className="chips"><span>{t.age}: {cur.age}</span><span>❤ {cur.fav.toLocaleString()}</span></div>
            {cur.desc && <p className="desc">{cur.desc}</p>}
            <a href={cur.url} target="_blank" rel="noreferrer">{t.open} ↗</a>
            <div className="price">💰 {s.bid ? <>{t.current}: {s.bid.amount} <small style={{ color: TC[s.bid.team] }}>({t.teams[s.bid.team]})</small></> : cur.price}</div>
          </div></div>
        <div className="row act">
          {s.auction ? <><input type="number" step="1" min={minBid} max={cr} value={bid} disabled={!mine} onChange={e => setBid(+e.target.value)} />
            <button className="buy" disabled={!mine || bid < minBid || bid > cr} onClick={() => emit('bid', bid)}>🔨 {t.bid}</button></>
            : <button className="buy" disabled={!mine || cr < cur.price} onClick={() => emit('buy')}>✅ {t.buy} ({cur.price})</button>}
          <button className="alt" disabled={!mine} onClick={() => emit('pass')}>⏭ {t.pass}</button>
          {s.me !== null && s.teams[s.me].reroll > 0 && !s.bid && <button className="alt" disabled={!mine} onClick={() => emit('reroll')}>🔄 {t.reroll}</button>}</div>
        <div className="emo">{['😍', '🔥', '😂', '😭', '👏', '💸'].map(e => <button key={e} className="alt" onClick={() => emit('react', e)}>{e}</button>)}</div>
        <p className="mu center">{t.stage} {s.stage}/{s.stageMax} • {t.card} {s.stageCards + 1}/{s.stageLimit}</p>
        <div className="log">{s.log.map((l, i) => <div key={i}>{l.k === 'out' ? '💨 ' + l.name + ' ' + t.out : <><b style={{ color: TC[l.t] }}>{t.teams[l.t]}</b> {l.k === 'buy' ? t.bought : l.k === 'pass' ? t.passed : l.k === 'reroll' ? t.rerolled : t.bidded} {l.name}{l.amt ? ' — ' + l.amt : ''}</>}</div>)}</div>
      </div>}
      {s && s.phase === 'end' && <div className="panel"><Confetti />
        <div className="win">🏆 {t.win}: <span style={{ color: TC[s.scores[0].t] }}>{t.teams[s.scores[0].t]}</span></div>
        {s.scores.map((x, i) => <div className="res" key={x.t} style={{ '--c': TC[x.t] }}><h3>#{i + 1} {t.teams[x.t]} — {x.total} {t.pts}</h3>
          <div className="mu">{t.pw} {x.base} + {t.syn} {x.syn} + {t.cash} {x.cash}</div><Roster list={s.teams[x.t].roster} big /></div>)}
        {s.host && <button onClick={() => emit('again')}>🔄 {t.again}</button>}</div>}
    </div>);
}
function Roster({ list, big }) {
  return <div className={'roster' + (big ? ' big' : '')}>{list.map(c => <a key={c.id} href={c.url} target="_blank" rel="noreferrer" title={c.name + ' — ' + c.anime} style={{ '--rc': RC[c.tier] }}><img src={c.img} alt={c.name} referrerPolicy="no-referrer" />{big && <small>{c.name}</small>}</a>)}</div>;
}
function Teams({ s, t }) {
  return <div className="teams">{[0, 1, 2].map(i => { const on = s.phase === 'draft' && s.turn === i, ps = s.players.filter(p => p.team === i).map(p => p.name).join('، ');
    return <div key={i} className={'team' + (on ? ' on' : '')} style={{ '--c': TC[i] }}><h3>{t.teams[i]}{on ? ' 🎯' : ''}</h3><div className="cr">💰 {s.teams[i].credit}{s.live && <small className="live"> ⭐{s.live[i]}</small>}</div><div className="mu sm">{ps || '—'}</div><Roster list={s.teams[i].roster} /></div>; })}</div>;
}
function Confetti() { return <div className="cf">{[...Array(40)].map((_, i) => <i key={i} style={{ left: (i * 37 % 100) + 'vw', background: ['#ff4d6d', '#ffb02e', '#2fd6a0', '#4da3ff', '#b05cff'][i % 5], animationDelay: (i % 10) / 8 + 's' }} />)}</div>; }
