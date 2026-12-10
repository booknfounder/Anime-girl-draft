import React, { useEffect, useRef, useState } from 'react';

export const ST = {
  ar: { mDraft: 'سحب الشخصيات', mSpin: 'عجلة الحظ', secs: 'مدة الدور (ثانية)', off: 'عند انقطاع لاعب', auto: 'تدوير تلقائي', skip: 'تخطّيه', next: 'التالي', turn: 'دور', yours: '🎯 دورك! دوّر العجلة', spin: 'دوّر', wait: 'بانتظار', left: 'ث',
    slots: ['الوجه', 'الشعر', 'الجسم', 'الصوت'], rar: ['شائع', 'غير شائع', 'نادر', 'ملحمي', 'أسطوري', 'خرافي'], hear: 'اسمع الصوت', replay: 'أعد السماع', noaudio: 'تعذّر تشغيل الصوت على هذا الجهاز',
    luck: 'نسبة الحظ', done: 'النتائج النهائية', again: 'جولة جديدة', off: 'غير متصل', finished: 'أنهى عجلاته!', you: 'أنت', best: 'الأكثر حظاً' },
  en: { mDraft: 'Character Draft', mSpin: 'Lucky Spin', secs: 'Turn time (sec)', off: 'If a player disconnects', auto: 'Auto-spin', skip: 'Skip them', next: 'Next', turn: 'Turn', yours: '🎯 Your turn! Spin the wheel', spin: 'Spin', wait: 'Waiting for', left: 's',
    slots: ['Face', 'Hair', 'Body', 'Voice'], rar: ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'], hear: 'Hear the voice', replay: 'Hear again', noaudio: 'Could not play audio on this device',
    luck: 'Luck', done: 'Final results', again: 'New round', off: 'offline', finished: 'finished their spins!', you: 'You', best: 'Luckiest' },
};
export const RC = ['#8a93a8', '#4cd27a', '#3aa0ff', '#b05cff', '#ffb02e', '#ff4de1'];
const fill = c => (c === 'grad' ? 'url(#rb)' : c);

// ---------- Voice: synthesized in the browser (original, no real voice actors) ----------
let actx = null;
export function playVoice(v) {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('noaudio');
  actx = actx || new C(); if (actx.state === 'suspended') actx.resume();
  const F = [[800, 1200], [500, 900], [300, 2300], [550, 1800], [350, 700]], t0 = actx.currentTime + .05, step = 1 / v.rate * .7;
  const out = actx.createGain(); out.gain.value = .5; out.connect(actx.destination);
  v.pat.forEach((semi, k) => {
    const t = t0 + k * step, f = v.base * Math.pow(2, semi / 12), o = actx.createOscillator(), g = actx.createGain(), lfo = actx.createOscillator(), lg = actx.createGain();
    o.type = v.wave; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.03, t + step * .8);
    lfo.frequency.value = 5.5; lg.gain.value = v.vib; lfo.connect(lg); lg.connect(o.frequency);
    const fm = F[(k * 3 + v.pat.length) % 5];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + .04); g.gain.linearRampToValueAtTime(.5, t + step * .6); g.gain.linearRampToValueAtTime(0, t + step * .95);
    o.connect(g);
    fm.forEach((fc, j) => { const b = actx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fc; b.Q.value = 6; const gg = actx.createGain(); gg.gain.value = j ? .6 : 1; g.connect(b); b.connect(gg); gg.connect(out); });
    o.start(t); lfo.start(t); o.stop(t + step); lfo.stop(t + step);
  });
}

// ---------- Character (assembled from rolled parts) ----------
export function Chara({ face, hair, body, size = 180 }) {
  const hc = hair ? fill(hair.color) : '#555a6e', st = hair ? hair.style : 0, b = body ? body.build : 2, bw = [36, 40, 46, 44, 58][b], top = b === 3 ? 176 : 170;
  const back = [<path d="M52 100 Q50 40 100 40 Q150 40 148 100 L146 140 Q100 150 54 140Z" />, <path d="M50 95 Q50 38 100 38 Q150 38 150 95 L156 255 Q100 265 44 255Z" />,
    <g><ellipse cx="46" cy="140" rx="16" ry="62" /><ellipse cx="154" cy="140" rx="16" ry="62" /><path d="M52 100 Q50 40 100 40 Q150 40 148 100Z" /></g>,
    <g><path d="M52 100 Q50 40 100 40 Q150 40 148 100Z" /><path d="M140 70 Q185 90 170 200 Q160 130 138 100Z" /></g>,
    <g><path d="M50 95 Q50 38 100 38 Q150 38 150 95 L150 200Q100 215 50 200Z" /><circle cx="48" cy="170" r="14" /><circle cx="152" cy="170" r="14" /><circle cx="55" cy="205" r="12" /><circle cx="145" cy="205" r="12" /></g>,
    <path d="M54 98 Q52 42 100 42 Q148 42 146 98Z" />][st];
  const eye = x => { const e = face ? face.eye : '#777', sh = face ? face.shape : 0;
    if (sh === 1) return <g key={x}><ellipse cx={x} cy="100" rx="10" ry="7" fill="#fff" /><ellipse cx={x} cy="100" rx="6" ry="7" fill={e} /><path d={`M${x - 12} 90 L${x + 12} ${x < 100 ? 86 : 94}`} stroke="#333" strokeWidth="2.5" /></g>;
    if (sh === 2) return <g key={x}><ellipse cx={x} cy="101" rx="10" ry="6" fill="#fff" /><ellipse cx={x} cy="102" rx="6" ry="5" fill={e} /><path d={`M${x - 11} 98 Q${x} 93 ${x + 11} 98`} stroke="#333" strokeWidth="2.5" fill="none" /></g>;
    const big = sh >= 3; return <g key={x}><ellipse cx={x} cy="100" rx={big ? 13 : 10} ry={big ? 16 : 12} fill="#fff" /><ellipse cx={x} cy="102" rx={big ? 9 : 7} ry={big ? 13 : 10} fill={e} /><circle cx={x} cy="103" r="4" fill="#111" /><circle cx={x + 4} cy="96" r="3.5" fill="#fff" />{big && <circle cx={x - 4} cy="108" r="2" fill="#fff" />}{sh === 4 && <path d={`M${x} 94 l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z`} fill="#fff" opacity=".9" />}</g>; };
  const mk = face ? face.mark : 0;
  return <svg viewBox="0 0 200 300" width={size} height={size * 1.5} className="chara"><defs><linearGradient id="rb" x1="0" x2="1"><stop offset="0" stopColor="#ff4d6d" /><stop offset=".25" stopColor="#ffb02e" /><stop offset=".5" stopColor="#4de0a0" /><stop offset=".75" stopColor="#4da3ff" /><stop offset="1" stopColor="#d94dff" /></linearGradient></defs>
    <g fill={hc}>{back}</g>
    <path d={`M${100 - bw} 300 L${100 - bw + 6} ${top + 10} Q100 ${top - 8} ${100 + bw - 6} ${top + 10} L${100 + bw} 300Z`} fill={body ? fill(body.color) : '#444a60'} />
    <rect x="90" y="140" width="20" height="38" fill="#ffe0c4" /><ellipse cx="100" cy="98" rx="43" ry="48" fill="#ffe0c4" />
    {eye(78)}{eye(122)}<path d="M92 128 Q100 134 108 128" stroke="#8a4a4a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    {mk === 1 && <g fill="#ff7a9a" opacity=".45"><ellipse cx="66" cy="116" rx="9" ry="5" /><ellipse cx="134" cy="116" rx="9" ry="5" /></g>}
    {mk === 2 && <g fill="#b0703a">{[[68, 114], [74, 118], [64, 119], [132, 114], [126, 118], [136, 119]].map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="1.6" />)}</g>}
    {mk === 3 && <circle cx="116" cy="124" r="2" fill="#333" />}{mk === 4 && <circle cx="82" cy="118" r="2.4" fill="#4ad2ff" />}{mk === 5 && <path d="M70 114 l2 5 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5z" fill="#ffd84a" />}
    <g fill={hc}><path d="M54 100 Q52 44 100 44 Q148 44 146 100 Q138 70 118 66 Q112 80 100 78 Q88 80 82 66 Q62 70 54 100Z" /></g></svg>;
}

function Wheel({ items, wheel, now }) {
  const n = items.length, seg = 360 / n, R = 100, pt = a => [R * Math.sin(a * Math.PI / 180), -R * Math.cos(a * Math.PI / 180)];
  let rot = 0;
  if (wheel) { const p = Math.min(1, Math.max(0, (now - wheel.t0) / wheel.dur)); rot = (1 - Math.pow(1 - p, 3)) * (1800 - (wheel.i + .5) * seg); }
  return <div className="wheelbox"><div className="ptr">▼</div><svg viewBox="-108 -108 216 216" className="wheel"><g transform={`rotate(${rot})`}>
    {items.map((it, i) => { const [x1, y1] = pt(i * seg), [x2, y2] = pt((i + 1) * seg), m = pt((i + .5) * seg).map(v => v * .7);
      return <g key={i}><path d={`M0 0 L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}Z`} fill={RC[it.r]} opacity={i % 2 ? .75 : .95} stroke="#0d0a1f" strokeWidth="1.5" />
        <text x={m[0]} y={m[1]} fontSize="11" textAnchor="middle" dominantBaseline="middle" fill="#111" transform={`rotate(${(i + .5) * seg} ${m[0]} ${m[1]})`}>{it.r >= 4 ? '★' : it.r >= 2 ? '✦' : '•'}</text></g>; })}</g>
    <circle r="14" fill="#0d0a1f" stroke="#fff" strokeWidth="2" /></svg></div>;
}

function parts(cat, res) { const o = {}; ['face', 'hair', 'body', 'voice'].forEach((k, s) => { const r = res.find(x => x.s === s); if (r) o[k] = { ...cat[s][r.i], r: cat[s][r.i].r, idx: r.i }; }); return o; }

function Card({ cat, p, lang, st, big }) {
  const [msg, setMsg] = useState(''), [n, setN] = useState(0), P = parts(cat, p.res), nm = it => it[lang];
  const hear = () => { try { playVoice(P.voice); setMsg(''); setN(n + 1); } catch { setMsg(st.noaudio); } };
  return <div className={'fcard' + (big ? ' big' : '')}><h3>{p.name}</h3>
    <Chara face={P.face} hair={P.hair} body={P.body} size={big ? 150 : 110} />
    <div className="parts">{['face', 'hair', 'body', 'voice'].map((k, i) => P[k] ? <div key={k} className={'part r' + P[k].r} style={{ '--rc': RC[P[k].r] }}><small>{st.slots[i]}</small><b>{nm(P[k])}</b><em>{st.rar[P[k].r]}</em></div> : <div key={k} className="part empty"><small>{st.slots[i]}</small><b>?</b></div>)}</div>
    {P.voice && <button className="alt" onClick={hear}>{n ? '🔁 ' + st.replay : '▶ ' + st.hear}</button>}{msg && <div className="err sm">{msg}</div>}
    <div className="luck"><span>{st.luck}</span><div className="bar"><i style={{ width: p.luck + '%' }} /></div><b>{p.luck}%</b></div></div>;
}

export function DraftSettings({ s, st, emit }) {
  const [v, setV] = useState(s.dsecs);
  return <div className="row sset"><label>{st.secs}<input type="number" min="8" max="60" value={v} onChange={e => setV(e.target.value)} onBlur={() => emit('settings', { dsecs: v })} /></label></div>;
}

export function SpinSettings({ s, st, emit }) {
  const [secs, setSecs] = useState(s.secs);
  return <div className="row sset"><label>{st.secs}<input type="number" min="10" max="90" value={secs} onChange={e => setSecs(e.target.value)} onBlur={() => emit('settings', { secs, offline: s.offline })} /></label>
    <label>{st.off}<select value={s.offline} onChange={e => emit('settings', { secs, offline: e.target.value })}><option value="auto">{st.auto}</option><option value="skip">{st.skip}</option></select></label></div>;
}

export function Spin({ s, lang, cat, emit }) {
  const st = ST[lang], sp = s.spin, [, tick] = useState(0), off = useRef(0), cnt = useRef(null), [pop, setPop] = useState(null);
  useEffect(() => { off.current = sp.now - Date.now(); }, [sp.now]);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 80); return () => clearInterval(i); }, []);
  const total = sp.players.reduce((a, p) => a + p.res.length, 0);
  useEffect(() => { if (cnt.current !== null && total > cnt.current) { const cp = sp.players.find(p => p.res.length && true); const who = sp.players[sp.cur] || sp.players[0]; const r = who.res[who.res.length - 1]; if (r) { setPop({ ...cat[r.s][r.i], s: r.s, k: total }); setTimeout(() => setPop(null), 2200); } } cnt.current = total; }, [total]);
  if (!cat) return <div className="panel center">…</div>;
  const now = Date.now() + off.current, left = Math.max(0, Math.ceil((sp.until - now) / 1000)), cur = sp.players[sp.cur], mine = sp.me === sp.cur && sp.stage === 'turn' && !sp.wheel;
  const ended = s.phase === 'spinend', ranked = [...sp.players].sort((a, b) => b.luck - a.luck);
  return <div className="spin">
    {pop && <div className={'pop r' + pop.r} key={pop.k} style={{ '--rc': RC[pop.r] }}><small>{st.slots[pop.s]} • {st.rar[pop.r]}</small><b>{pop[lang]}</b></div>}
    {!ended && cur && <>
      <div className={'turn' + (sp.me === sp.cur ? ' me' : '')} style={{ '--c': '#b05cff' }}>
        {sp.stage === 'countdown' ? <>{st.next}: <b>{cur.name}</b> <span className="big3">{left}</span></> : sp.stage === 'shown' ? <>✅ {cur.name} {st.finished}</> : <>{sp.me === sp.cur ? st.yours : st.turn + ': ' + cur.name}{!cur.online && ' (' + st.off + ')'}</>}</div>
      {sp.stage === 'turn' && <div className="tbar"><i style={{ width: Math.min(100, left / sp.secs * 100) + '%' }} /><span>{left}{st.left}</span></div>}
      {(sp.stage === 'turn' || sp.stage === 'countdown') && <div className="slotsrow">{st.slots.map((x, i) => <span key={i} className={i === sp.slot && sp.stage === 'turn' ? 'on' : i < sp.slot ? 'done' : ''}>{x}</span>)}</div>}
      {sp.stage === 'turn' && <><Wheel items={cat[sp.wheel ? sp.wheel.slot : sp.slot]} wheel={sp.wheel} now={now} />
        <button className="buy spinbtn" disabled={!mine} onClick={() => emit('spin')}>🎰 {sp.me === sp.cur ? st.spin : st.wait + ' ' + cur.name} — {st.slots[sp.wheel ? sp.wheel.slot : sp.slot]}</button></>}
    </>}
    {ended && <div className="win">🏆 {st.best}: {ranked[0].name} ({ranked[0].luck}%)</div>}
    {ended && <h3 className="center">{st.done}</h3>}
    <div className="fgrid">{(ended ? ranked : sp.players).map((p, i) => <Card key={p.name + i} cat={cat} p={p} lang={lang} st={st} big={ended} />)}</div>
    {ended && s.host && <button onClick={() => emit('again')}>🔄 {st.again}</button>}
  </div>;
}
