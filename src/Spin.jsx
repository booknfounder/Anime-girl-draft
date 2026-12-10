import React, { useEffect, useRef, useState } from 'react';

export const ST = {
  ar: { mDraft: 'سحب الشخصيات', mSpin: 'عجلة الحظ', secs: 'مدة الدور (ثانية)', off: 'عند انقطاع لاعب', auto: 'تدوير تلقائي', skip: 'تخطّيه', next: 'التالي', turn: 'دور', yours: '🎯 دورك! اسحب شخصية', spin: 'اسحب', wait: 'بانتظار', left: 'ث',
    slots: ['الوجه', 'الشعر', 'الجسم', 'الصوت'], rar: ['شائع', 'غير شائع', 'نادر', 'ملحمي', 'أسطوري', 'خرافي'], hear: 'اسمع الصوت', replay: 'أعد السماع', noaudio: 'تعذّر تشغيل الصوت على هذا الجهاز',
    luck: 'نسبة الحظ', done: 'النتائج النهائية', again: 'جولة جديدة', offl: 'غير متصل', finished: 'أنهى سحباته!', best: 'الأكثر حظاً', respin: 'بدّل الشخصية (مرة)', chance: 'نسبة الظهور', pl: 'اللاعب', slotw: 'السحبة',
    assign: 'اختر مكانها حسب شكلها:', open: 'صفحة AniList', rolling: 'جارٍ السحب…', voiceNote: 'صوت مولّد أصلي' },
  en: { mDraft: 'Character Draft', mSpin: 'Lucky Spin', secs: 'Turn time (sec)', off: 'If a player disconnects', auto: 'Auto-spin', skip: 'Skip them', next: 'Next', turn: 'Turn', yours: '🎯 Your turn! Draw a character', spin: 'Draw', wait: 'Waiting for', left: 's',
    slots: ['Face', 'Hair', 'Body', 'Voice'], rar: ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'], hear: 'Hear the voice', replay: 'Hear again', noaudio: 'Could not play audio on this device',
    luck: 'Luck', done: 'Final results', again: 'New round', offl: 'offline', finished: 'finished their draws!', best: 'Luckiest', respin: 'Swap card (once)', chance: 'Drop chance', pl: 'Player', slotw: 'Draw',
    assign: 'Place her by her look:', open: 'AniList page', rolling: 'Drawing…', voiceNote: 'original synthesized voice' },
};
export const RC = ['#8a93a8', '#4cd27a', '#3aa0ff', '#b05cff', '#ffb02e', '#ff4de1'];
const WT = [40, 28, 17, 9, 4.5, 1.5];

// ---------- Audio (all synthesized in the browser: original, no real voice actors) ----------
let actx = null;
const ctx = () => { const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('noaudio'); actx = actx || new C(); if (actx.state === 'suspended') actx.resume(); return actx; };
export function voiceOf(ch) {   // a unique voice derived from the character id
  let x = (ch.id * 2654435761) >>> 0; const rnd = () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296, sc = [0, 2, 4, 5, 7, 9, 12, -3, -5];
  return { base: 190 + Math.floor(rnd() * 230), wave: ['sine', 'triangle', 'sawtooth', 'square'][Math.floor(rnd() * 4)], vib: 2 + Math.floor(rnd() * 8), rate: 1.5 + rnd() * 2.5, pat: Array.from({ length: 5 + Math.floor(rnd() * 2) }, () => sc[Math.floor(rnd() * sc.length)]) };
}
export function playVoice(v) {
  const a = ctx(), F = [[800, 1200], [500, 900], [300, 2300], [550, 1800], [350, 700]], t0 = a.currentTime + .05, step = 1 / v.rate * .7;
  const out = a.createGain(); out.gain.value = .5; out.connect(a.destination);
  v.pat.forEach((semi, k) => {
    const t = t0 + k * step, f = v.base * Math.pow(2, semi / 12), o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
    o.type = v.wave; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.03, t + step * .8);
    lfo.frequency.value = 5.5; lg.gain.value = v.vib; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + .04); g.gain.linearRampToValueAtTime(.5, t + step * .6); g.gain.linearRampToValueAtTime(0, t + step * .95);
    o.connect(g);
    F[(k * 3 + v.pat.length) % 5].forEach((fc, j) => { const b = a.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fc; b.Q.value = 6; const gg = a.createGain(); gg.gain.value = j ? .6 : 1; g.connect(b); b.connect(gg); gg.connect(out); });
    o.start(t); lfo.start(t); o.stop(t + step); lfo.stop(t + step);
  });
}
export function ding(r) {
  const a = ctx();
  for (let k = 0; k < 2 + r; k++) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + k * .09;
    o.type = r >= 4 ? 'triangle' : 'sine'; o.frequency.value = 440 * Math.pow(2, k * (r >= 3 ? 4 : 3) / 12);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .3); }
}

export function SpinSettings({ s, st, emit }) {
  const [secs, setSecs] = useState(s.secs);
  return <div className="row sset"><label>{st.secs}<input type="number" min="10" max="90" value={secs} onChange={e => setSecs(e.target.value)} onBlur={() => emit('settings', { secs, offline: s.offline })} /></label>
    <label>{st.off}<select value={s.offline} onChange={e => emit('settings', { secs, offline: e.target.value })}><option value="auto">{st.auto}</option><option value="skip">{st.skip}</option></select></label></div>;
}
export function DraftSettings({ s, st, emit }) {
  const [v, setV] = useState(s.dsecs);
  return <div className="row sset"><label>{st.secs}<input type="number" min="8" max="60" value={v} onChange={e => setV(e.target.value)} onBlur={() => emit('settings', { dsecs: v })} /></label></div>;
}

const Img = ({ src, alt }) => <img src={src} alt={alt || ''} referrerPolicy="no-referrer" />;

function Tile({ p, i, st }) {   // a trait tile: the character's normal picture, cropped by the part it stands for
  const e = p.res.find(x => x.s === i), [m, setM] = useState('');
  if (!e) return <div className="tile empty"><small>{st.slots[i]}</small><b>?</b></div>;
  const hear = () => { try { playVoice(voiceOf(e.ch)); setM(''); } catch { setM(st.noaudio); } };
  return <div className="tile" style={{ '--rc': RC[e.ch.r] }}><div className={'tp t' + i}><Img src={e.ch.img} alt={e.ch.name} /></div><small>{st.slots[i]}</small>
    <a href={e.ch.url} target="_blank" rel="noreferrer"><b>{e.ch.name}</b></a><em>{st.rar[e.ch.r]}</em>
    {i === 3 && <button className="alt" onClick={hear}>▶ {st.hear}</button>}{m && <div className="err sm">{m}</div>}</div>;
}
function Final({ p, st, big }) {
  return <div className={'fcard' + (big ? ' big' : '')}><h3>{p.name}</h3><div className="tiles">{[0, 1, 2, 3].map(i => <Tile key={i} p={p} i={i} st={st} />)}</div>
    <div className="luck"><span>{st.luck}</span><div className="bar"><i style={{ width: p.luck + '%' }} /></div><b>{p.luck}%</b></div></div>;
}

export function Spin({ s, lang, emit }) {
  const st = ST[lang], sp = s.spin, [, tick] = useState(0), off = useRef(0), seen = useRef(0), [pop, setPop] = useState(null);
  useEffect(() => { off.current = sp.now - Date.now(); }, [sp.now]);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 80); return () => clearInterval(i); }, []);
  const pid = sp.pending ? sp.pending.id : 0;
  useEffect(() => { if (pid && pid !== seen.current) { try { ding(sp.pending.r); } catch {} setPop({ ...sp.pending, k: pid }); setTimeout(() => setPop(null), 2000); } seen.current = pid; }, [pid]);
  const now = Date.now() + off.current, left = Math.max(0, Math.ceil((sp.until - now) / 1000)), cur = sp.players[sp.cur];
  const turn = sp.stage === 'turn', mine = sp.me === sp.cur && turn, ended = s.phase === 'spinend', ranked = [...sp.players].sort((a, b) => b.luck - a.luck);
  const taken = cur ? cur.res.map(x => x.s) : [];
  let ch = sp.pending, rolling = false, img = null;
  if (sp.wheel) { const el = now - sp.wheel.t0; if (el / sp.wheel.dur < .9) { rolling = true; img = sp.wheel.sh[Math.floor(el / 90) % sp.wheel.sh.length].img; } else ch = sp.wheel.ch; }
  const rc = RC[ch && !rolling ? ch.r : 0];
  return <div className="spin">
    {pop && <div className="pop" key={pop.k} style={{ '--rc': RC[pop.r] }}><small>{st.rar[pop.r]}</small><b>{pop.name}</b></div>}
    {!ended && <div className="teams pl">{sp.players.map((p, i) => <div key={i} className={'team' + (i === sp.cur ? ' on' : '')} style={{ '--c': '#b05cff' }}><h3>{p.name}{i === sp.cur ? ' 🎯' : ''}</h3><div className="cr">🍀 {p.luck}%</div><div className="mu sm">{p.res.length}/4{p.online ? '' : ' • ' + st.offl}</div></div>)}</div>}
    {!ended && cur && <>
      <div className={'turn' + (sp.me === sp.cur ? ' me' : '')} style={{ '--c': '#b05cff' }}>
        {sp.stage === 'countdown' ? <>{st.next}: <b>{cur.name}</b> <span className="big3">{left}</span></> : sp.stage === 'shown' ? <>✅ {cur.name} {st.finished}</> : <>{sp.me === sp.cur ? st.yours : st.turn + ': ' + cur.name}</>}</div>
      {turn && <div className="tbar"><i style={{ width: Math.min(100, left / sp.secs * 100) + '%' }} /><span>{left}{st.left}</span></div>}
      {turn && <>
        <div className={'card' + (rolling ? ' rolling' : '')} style={{ '--rc': rc }}>
          {img || ch ? <Img src={rolling ? img : ch.img} alt={ch && ch.name} /> : <div className="ph">🎰</div>}
          <div className="info">{rolling ? <h2>{st.rolling}</h2> : ch ? <><span className="badge">{st.rar[ch.r]}</span><h2>{ch.name}</h2><div className="anime">🎬 {ch.anime}</div>
            <div className="chips"><span>🎲 {st.chance}: {WT[ch.r]}%</span></div><a href={ch.url} target="_blank" rel="noreferrer">{st.open} ↗</a></> : <h2>?</h2>}
            <div className="price">🍀 {st.luck}: {cur.luck}%</div></div></div>
        {ch && !rolling && <div className="assign"><div className="mu center">{st.assign}</div><div className="row">{st.slots.map((x, i) => <button key={i} className="buy" disabled={!mine || taken.includes(i)} onClick={() => emit('assign', i)}>{['🙂', '💇', '🧍', '🎤'][i]} {x}</button>)}</div></div>}
        <div className="row act">
          {!ch && !rolling && <button className="buy spinbtn" disabled={!mine} onClick={() => emit('spin')}>🎰 {sp.me === sp.cur ? st.spin : st.wait + ' ' + cur.name}</button>}
          {sp.pending && sp.me === sp.cur && sp.re > 0 && <button className="alt" disabled={!mine} onClick={() => emit('respin')}>🔄 {st.respin}</button>}</div>
        <div className="emo">{['😍', '🔥', '😂', '😭', '👏', '💸'].map(e => <button key={e} className="alt" onClick={() => emit('react', e)}>{e}</button>)}</div>
        <p className="mu center">{st.pl} {sp.cur + 1}/{sp.players.length} • {st.slotw} {Math.min(4, cur.res.length + 1)}/4</p></>}
    </>}
    {ended && <div className="win">🏆 {st.best}: {ranked[0].name} ({ranked[0].luck}%)</div>}
    {ended && <h3 className="center">{st.done}</h3>}
    <div className="fgrid">{(ended ? ranked : sp.players).map((p, i) => <Final key={p.name + i} p={p} st={st} big={ended} />)}</div>
    {ended && <p className="mu center sm">{st.voiceNote}</p>}
    {ended && s.host && <button onClick={() => emit('again')}>🔄 {st.again}</button>}
  </div>;
}
