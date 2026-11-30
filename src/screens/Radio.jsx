// شاشة الإذاعة: إذاعة القرآن الكريم من القاهرة والسعودية، وإذاعات كبار القرّاء، وكل إذاعات mp3quran مع بحث
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Radio as RadioIcon, Play, Pause, Square, Search, Loader2, Star } from 'lucide-react';
import { TopBar } from '../components/ui.jsx';
import { FEATURED, featuredRadios, allRadios, play, pause, stop, useRadio } from '../lib/radio.js';
import { useStore } from '../store.js';

const strip = (x) => x.replace(/[ً-ٰٟۖ-ۭ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

function Row({ st, cur, fav, onFav }) {
  const on = cur.station?.id === st.id, loading = on && cur.status === 'loading', playing = on && cur.status === 'playing';
  return (
    <div className="card row" style={{ padding: '10px 12px', gap: 10, borderColor: on ? 'var(--acc)' : undefined, borderWidth: on ? 2 : undefined }}>
      <button className="icon-btn" aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'} onClick={() => (playing ? pause() : play(st))}
        style={{ background: on ? 'var(--acc)' : 'var(--surf2)', color: on ? 'var(--onAcc)' : 'var(--text)', flexShrink: 0 }}>
        {loading ? <Loader2 size={20} className="spin" /> : playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" style={{ marginRight: -2 }} />}
      </button>
      <div className="col" style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <b className="small" style={{ lineHeight: 1.5 }}>{st.name}</b>
        {st.sub && <span className="xs muted">{st.sub}</span>}
      </div>
      {st.live && <span className="xs" style={{ padding: '2px 8px', borderRadius: 999, background: '#DC262622', color: '#DC2626', fontWeight: 700 }}>● مباشر</span>}
      <button className="icon-btn" aria-label={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'} onClick={onFav} style={{ width: 36, height: 36 }}><Star size={17} fill={fav ? 'currentColor' : 'none'} className={fav ? 'accent' : 'muted'} /></button>
    </div>
  );
}

export default function Radio() {
  const cur = useRadio();
  const favs = useStore((s) => s.settings.radioFavs) || [];
  const setSetting = useStore((s) => s.setSetting);
  const [tab, setTab] = useState('main'), [all, setAll] = useState(null), [err, setErr] = useState(false), [q, setQ] = useState('');
  const [main, setMain] = useState(FEATURED);
  useEffect(() => { featuredRadios().then(setMain).catch(() => {}); }, []);
  useEffect(() => { if (tab !== 'all' || all) return; allRadios().then(setAll).catch(() => setErr(true)); }, [tab]);
  const togFav = (st) => setSetting('radioFavs', favs.some((f) => f.id === st.id) ? favs.filter((f) => f.id !== st.id) : [...favs, { id: st.id, name: st.name, sub: st.sub, urls: st.urls, live: st.live, find: st.find }]);
  const list = useMemo(() => {
    if (tab === 'main') return main;
    if (tab === 'fav') return favs;
    const k = strip(q.trim()); return (all || []).filter((x) => !k || strip(x.name).includes(k));
  }, [tab, all, q, favs, main]);
  const isFav = (st) => favs.some((f) => f.id === st.id);
  const playing = cur.status === 'playing' || cur.status === 'loading';
  return (
    <div className="screen no-nav">
      <TopBar title="إذاعة القرآن الكريم" sub="بث مباشر على مدار الساعة" fallback="/" />
      <section className="col" style={{ gap: 12, padding: 18, borderRadius: 26, background: 'var(--hero)', color: 'var(--heroText)', alignItems: 'center', textAlign: 'center' }}>
        <motion.span animate={cur.status === 'playing' ? { scale: [1, 1.08, 1] } : {}} transition={{ repeat: Infinity, duration: 1.6 }}
          style={{ width: 74, height: 74, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.14)' }}><RadioIcon size={36} /></motion.span>
        <b style={{ fontSize: 18, lineHeight: 1.6 }}>{cur.station ? cur.station.name : 'اختر إذاعة للاستماع'}</b>
        <span className="xs" style={{ opacity: .85 }}>{cur.status === 'loading' ? 'جارٍ الاتصال بالبث…' : cur.status === 'playing' ? 'يُذاع الآن — الشاشة هتفضل منوّرة' : cur.status === 'paused' ? 'متوقف مؤقتًا' : cur.error || 'الإذاعة تكمل وانت بتتنقل في التطبيق'}</span>
        {cur.station && <div className="row" style={{ gap: 10 }}>
          <button className="btn" style={{ minWidth: 120 }} onClick={() => (playing ? pause() : play(cur.station))}>{playing ? <><Pause size={18} /> إيقاف مؤقت</> : <><Play size={18} /> تشغيل</>}</button>
          <button className="btn ghost" style={{ color: 'var(--heroText)' }} onClick={stop}><Square size={16} /> إغلاق</button>
        </div>}
      </section>
      {cur.error && cur.station && <div className="card small" style={{ color: '#C2410C', borderColor: '#E0507A' }}>{cur.error}</div>}
      <div className="row" style={{ gap: 6 }}>{[['main', 'الإذاعات الرئيسية'], ['all', 'كل القرّاء'], ['fav', 'المفضلة']].map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} style={{ flex: 1, minHeight: 42 }} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'all' && <label className="card row" style={{ padding: '0 14px', minHeight: 46 }}><Search size={18} className="muted" aria-hidden="true" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم القارئ أو الإذاعة" style={{ flex: 1, border: 0, outline: 0, background: 'transparent', minHeight: 44 }} /></label>}
      {tab === 'all' && !all && <div className="card center small muted">{err ? 'تعذّر تحميل القائمة — تأكد من الإنترنت' : 'جارٍ تحميل الإذاعات…'}</div>}
      {tab === 'fav' && !favs.length && <div className="card center small muted" style={{ lineHeight: 1.9 }}>اضغط ☆ جنب أي إذاعة عشان تضيفها هنا.</div>}
      {list.map((st) => <Row key={st.id} st={st} cur={cur} fav={isFav(st)} onFav={() => togFav(st)} />)}
      <div className="xs muted center" style={{ lineHeight: 1.8 }}>إذاعات القرّاء من موقع mp3quran.net</div>
    </div>
  );
}

// شريط صغير بيظهر في باقي الشاشات طول ما الإذاعة شغّالة
export function RadioMini({ route, above }) {
  const cur = useRadio();
  if (!cur.station || route[0] === 'radio') return null;
  const playing = cur.status === 'playing' || cur.status === 'loading';
  return (
    <div className={'radio-mini' + (above ? ' above' : '')} role="region" aria-label="الإذاعة">
      <a href="#/radio" className="row" style={{ flex: 1, minWidth: 0, gap: 8, color: 'inherit', textDecoration: 'none' }}>
        <RadioIcon size={18} className="accent" aria-hidden="true" />
        <span className="small" style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cur.station.name}</span>
      </a>
      <button className="icon-btn" style={{ width: 38, height: 38 }} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'} onClick={() => (playing ? pause() : play(cur.station))}>{cur.status === 'loading' ? <Loader2 size={18} className="spin" /> : playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
      <button className="icon-btn" style={{ width: 38, height: 38 }} aria-label="إغلاق الإذاعة" onClick={stop}><Square size={15} /></button>
    </div>
  );
}
