// باب التجويد: منهج متدرّج (وحدات ودروس)، كل درس: شرح مكتوب ومسموع، وأمثلة بصوت الحصري المعلّم،
// ثم «طبّق» (اسمع الشيخ، اقرأ والتطبيق يصحّح الكلمات، سجّل صوتك وقارنه بالشيخ)، ثم اختبار فهم يفتح الدرس اللي بعده.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Lock, CheckCircle2, Play, Pause, Square, Volume2, Mic, Circle, ChevronLeft, BookOpen, Headphones, ListChecks, Info, RotateCcw } from 'lucide-react';
import { useStore } from '../store.js';
import { useKeepAwake } from '../lib/awake.js';
import { useQuran } from '../lib/quran.js';
import { TopBar, Ring } from '../components/ui.jsx';
import { go } from '../router.js';
import { ar } from '../lib/arabic.js';
import { vibrate } from '../lib/haptics.js';
import { ayahWords } from '../lib/match.js';
import { micReady } from '../lib/listen.js';
import { startRec, stopRec } from '../lib/recorder.js';
import { playAyah, listenFor, MicCue, Word, useLevel } from './Hafiz.jsx';
import { UNITS, ORDER, TEXT, FOCUS, PRACTICE, QUIZ, unitOf, numOf } from '../data/tajweed.js';
import meta from '../data/quranMeta.json';

const SHEIKH = 'husary-m'; // الحصري المعلّم: أبطأ وأوضح للتعليم
const sname = (s) => meta.surahs[s - 1].name;
const refOf = (ref) => { const [s, a] = ref.split(':').map(Number); return { s, a }; };
const clean = (t) => t.replace(/[ \s]*[٠-٩]+\s*$/, '');
// مقارنة الكلمة المقصودة بكلمة الآية: من غير تشكيل ولا ألفات ولا همزات (الرسم العثماني بيختلف عن الإملائي)
const key = (w) => w.replace(/ٰ/g, '').replace(/[ً-ٟۖ-ࣰۭ-ࣿـ]/g, '').replace(/[اأإآٱءئؤى]/g, '').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '');

function useAyahText() {
  const { data } = useQuran();
  return useMemo(() => { if (!data) return null; const o = {}; for (const pg of data.pages) for (const x of pg) o[x.s + ':' + x.a] = clean(x.t); return o; }, [data]);
}
const unlockedOf = (done) => { const u = new Set(); ORDER.forEach((id, i) => { if (i === 0 || done[ORDER[i - 1]]) u.add(id); }); return u; };

// ======================= صوت الدرس (الشرح المسجّل + الآيات بصوت الشيخ) =======================
let manP = null;
const loadMan = () => (manP ||= fetch(new URL('audio/tajweed/manifest.json', document.baseURI), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
function useLessonAudio(id) {
  const [parts, setParts] = useState(undefined);
  const [st, setSt] = useState({ playing: false, k: null, idx: -1 });
  const au = useRef(null), idx = useRef(-1);
  useEffect(() => { let on = true; loadMan().then((m) => on && setParts(m?.lessons?.[id]?.parts || null)); return () => { on = false; stop(); }; }, [id]); // eslint-disable-line
  function at(n) {
    if (!parts || n >= parts.length) return stop();
    idx.current = n; const p = parts[n];
    const a = au.current ||= new Audio();
    a.src = /^https?:/.test(p.f) ? p.f : new URL('audio/tajweed/' + p.f, document.baseURI).href;
    a.onended = () => at(n + 1); a.onerror = () => at(n + 1);
    const k = p.k.split('_')[0];
    setSt({ playing: true, k, idx: n, sheikh: p.k.includes('_') });
    document.getElementById('tp-' + k)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    a.play().catch(() => stop());
  }
  function stop() { try { au.current?.pause(); } catch (e) {} idx.current = -1; setSt({ playing: false, k: null, idx: -1 }); }
  return { ready: parts !== undefined, has: !!parts, ...st, active: st.idx >= 0,
    start: () => at(0), pause: () => { au.current?.pause(); setSt((s) => ({ ...s, playing: false })); }, resume: () => { au.current?.play(); setSt((s) => ({ ...s, playing: true })); }, stop, from: (k) => { const n = parts?.findIndex((p) => p.k === k); if (n >= 0) at(n); } };
}

// ======================= آية مثال: الكلمات المقصودة ملوّنة + زر الشيخ =======================
function AyahCard({ ref_, focus = [], text, hits, bad, compact }) {
  const { s, a } = refOf(ref_);
  const F = focus.map(key);
  const words = text ? ayahWords(text) : [];
  return (
    <div className="col" style={{ gap: 4, padding: compact ? '8px 10px' : '12px 14px', borderRadius: 16, background: 'color-mix(in srgb, var(--acc) 7%, var(--surf2))', border: '1px solid color-mix(in srgb, var(--acc) 30%, transparent)' }}>
      <div className="mushaf" style={{ fontFamily: "'KFGQPC Hafs', Amiri, serif", fontSize: compact ? 21 : 24, lineHeight: 2.1, textAlign: 'center' }}>
        {words.length ? words.map((w, j) => hits || bad ? <Word key={j} w={w} on={hits?.[j]} bad={bad?.[j]} show /> :
          <span key={j} style={F.includes(key(w)) ? { color: '#C2410C', background: 'rgba(234,88,12,.12)', borderRadius: 6, padding: '0 2px' } : undefined}>{w} </span>) : <span className="xs muted">جارٍ تحميل الآية…</span>}
        <span className="accent" style={{ fontSize: 17 }}>﴿{ar(a)}﴾</span>
      </div>
      <div className="xs muted center">سورة {sname(s)} — الآية {ar(a)}</div>
    </div>
  );
}
function useSheikh() {
  const run = useRef({ n: 0, cur: null });
  const [on, setOn] = useState(null);
  useEffect(() => () => { run.current.n++; try { run.current.cur?.pause(); } catch (e) {} }, []);
  const play = async (ref) => {
    const my = ++run.current.n; try { run.current.cur?.pause(); } catch (e) {}
    if (on === ref) { setOn(null); return; }
    setOn(ref); const { s, a } = refOf(ref); await playAyah(SHEIKH, s, a, run.current, my); if (run.current.n === my) setOn(null);
  };
  const stop = () => { run.current.n++; try { run.current.cur?.pause(); } catch (e) {} setOn(null); };
  return { on, play, stop };
}
const SheikhBtn = ({ sh, r, label = 'استمع للشيخ' }) => <button className="btn soft" style={{ minHeight: 42 }} onClick={() => sh.play(r)}>{sh.on === r ? <><Square size={15} /> إيقاف</> : <><Volume2 size={17} /> {label}</>}</button>;

// ======================= الصفحة الرئيسية للتجويد =======================
function Home_() {
  const t = useStore((s) => s.tajweed);
  const done = t.done || {};
  const open = unlockedOf(done);
  const n = Object.keys(done).filter((k) => ORDER.includes(k)).length;
  const next = ORDER.find((id) => !done[id]) || t.last || ORDER[0];
  return (
    <div className="screen no-nav">
      <TopBar title="التجويد" sub="تعلّم أحكام التلاوة خطوة بخطوة" fallback="/" />
      <section className="row" style={{ gap: 16, padding: 18, borderRadius: 26, background: 'var(--hero)', color: 'var(--heroText)' }}>
        <Ring size={96} value={n / ORDER.length} label={`أتممت ${n} من ${ORDER.length} درسًا`}><span className="num" style={{ fontSize: 22, color: 'var(--heroText)' }}>{ar(n)}/{ar(ORDER.length)}</span><span className="xs" style={{ opacity: .85 }}>درس</span></Ring>
        <div className="col" style={{ gap: 6, flex: 1 }}>
          <b style={{ fontSize: 17 }}>{n ? 'واصل رحلتك' : 'ابدأ رحلة التجويد'}</b>
          <span className="xs" style={{ opacity: .85, lineHeight: 1.7 }}>الدرس {ar(numOf(next))}: {TEXT[next]?.title}</span>
          <button className="btn" style={{ minHeight: 44, marginTop: 4 }} onClick={() => go('/tajweed/' + next)}><Play size={17} /> {n ? 'أكمل' : 'ابدأ الدرس الأول'}</button>
        </div>
      </section>
      {!n && <section className="card col" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8 }}><GraduationCap size={22} className="accent" /><b>كيف تتعلم هنا؟</b></div>
        {[[BookOpen, 'اقرأ واسمع الشرح', 'كل درس مكتوب ومسموع، والأمثلة بصوت الشيخ الحصري المعلّم والكلمة المقصودة ملوّنة'], [Mic, 'طبّق بصوتك', 'اقرأ الآيات والتطبيق يتأكد من كلماتك، وسجّل صوتك وقارنه بصوت الشيخ'], [ListChecks, 'اختبر فهمك', 'اجتياز الاختبار يفتح لك الدرس التالي']].map(([I, a, b]) =>
          <div key={a} className="row" style={{ gap: 10, alignItems: 'flex-start' }}><I size={18} className="accent" style={{ flexShrink: 0, marginTop: 3 }} /><span className="col" style={{ gap: 2 }}><b className="small">{a}</b><span className="xs muted" style={{ lineHeight: 1.7 }}>{b}</span></span></div>)}
      </section>}
      {UNITS.map((u, ui) => (
        <section key={u.id} className="card col" style={{ gap: 8, borderInlineStart: `4px solid ${u.c}` }}>
          <div className="col" style={{ gap: 2 }}><span className="xs" style={{ color: u.c, fontWeight: 800 }}>الوحدة {ar(ui + 1)}</span><b style={{ fontSize: 16 }}>{u.title}</b><span className="xs muted">{u.sub}</span></div>
          {u.lessons.map((id) => { const d = done[id], ok = open.has(id); return (
            <button key={id} disabled={!ok} onClick={() => go('/tajweed/' + id)} className="row" style={{ gap: 10, padding: '10px 10px', borderRadius: 14, border: '1px solid var(--line)', background: 'var(--surf2)', textAlign: 'right', opacity: ok ? 1 : .55, color: 'var(--text)' }}>
              <span style={{ width: 30, height: 30, borderRadius: 10, display: 'grid', placeItems: 'center', background: d ? '#1FA36A' : ok ? u.c : 'var(--line)', color: '#fff', fontWeight: 800, fontSize: 13, flexShrink: 0 }}>{d ? <CheckCircle2 size={17} /> : ok ? ar(numOf(id)) : <Lock size={14} />}</span>
              <span className="small" style={{ flex: 1, fontWeight: 700, lineHeight: 1.6 }}>{TEXT[id]?.title}</span>
              {d ? <span className="xs" style={{ color: '#1FA36A', fontWeight: 700 }}>{ar(Math.round(d.score * 100))}٪</span> : ok && <ChevronLeft size={18} className="muted" />}
            </button>); })}
          {u.soon && u.soon.map((t) => <div key={t} className="row xs muted" style={{ gap: 8, padding: '6px 10px' }}><Lock size={13} /> {t}</div>)}
        </section>
      ))}
      <div className="card xs muted" style={{ lineHeight: 1.9 }}><Info size={14} style={{ verticalAlign: -2 }} /> برواية حفص عن عاصم من طريق الشاطبية. التطبيق يتأكد من الكلمات التي تقرؤها، أما الغنة والمد والإخفاء والتفخيم فقارنها بأذنك مع صوت الشيخ؛ فالتجويد يؤخذ بالتلقي، ويُستحسن أن تعرض قراءتك على معلم متقن.</div>
    </div>
  );
}

// ======================= الدرس =======================
function Lesson({ id }) {
  const L = TEXT[id]; const u = unitOf(id); const ay = useAyahText();
  const done = useStore((s) => s.tajweed.done[id]); const setLast = useStore((s) => s.tajweedLast);
  const au = useLessonAudio(id); const sh = useSheikh();
  useEffect(() => { setLast(id); }, [id]); // eslint-disable-line
  useEffect(() => { if (au.active) sh.stop(); }, [au.active]); // eslint-disable-line
  const paras = L.parts.filter((p) => p.k !== 'intro');
  return (
    <div className="screen no-nav">
      <TopBar title={`الدرس ${ar(numOf(id))}`} sub={u?.title} fallback="/tajweed" />
      <section className="col" style={{ gap: 10, padding: 18, borderRadius: 24, background: `linear-gradient(135deg, ${u?.c || 'var(--acc)'}, color-mix(in srgb, ${u?.c || 'var(--acc)'} 55%, #000))`, color: '#fff' }}>
        <b className="amiri" style={{ fontSize: 24, lineHeight: 1.5 }}>{L.title}</b>
        {done && <span className="xs" style={{ opacity: .9 }}>✓ اجتزت هذا الدرس بنسبة {ar(Math.round(done.score * 100))}٪</span>}
        {au.ready && (au.has ? <div className="row" style={{ gap: 8 }}>
          {!au.active ? <button className="btn" style={{ background: '#fff', color: '#111', minHeight: 44 }} onClick={au.start}><Headphones size={18} /> استمع للدرس كاملًا</button>
            : <><button className="btn" style={{ background: '#fff', color: '#111', minHeight: 44 }} onClick={au.playing ? au.pause : au.resume}>{au.playing ? <><Pause size={18} /> إيقاف مؤقت</> : <><Play size={18} /> متابعة</>}</button><button className="btn ghost" style={{ color: '#fff' }} onClick={au.stop}><Square size={15} /> إنهاء</button></>}
        </div> : <span className="xs" style={{ opacity: .9, lineHeight: 1.7 }}>الشرح الصوتي لهذا الدرس قريبًا إن شاء الله — اقرأ الشرح واستمع للأمثلة بصوت الشيخ.</span>)}
        {au.active && au.sheikh && <span className="xs" style={{ opacity: .95 }}>🎧 الشيخ يقرأ المثال…</span>}
      </section>
      {paras.map((p) => { const cur = au.k === p.k; const isL = p.k === 'lessons';
        return (
          <section key={p.k} id={'tp-' + p.k} className="card col" style={{ gap: 10, borderColor: cur ? 'var(--acc)' : isL ? u?.c : undefined, borderWidth: cur || isL ? 2 : undefined, transition: 'border-color .2s' }}>
            {isL && <b className="small" style={{ color: u?.c }}>✦ خلاصة الدرس</b>}
            <p style={{ margin: 0, lineHeight: 2.05, fontSize: 16 }}>{isL ? p.t.replace(/^خلاصة الدرس:\s*/, '') : p.t}</p>
            {p.ref && <>
              <AyahCard ref_={p.ref} focus={FOCUS[id + ':' + p.k]} text={ay?.[p.ref]} />
              <div className="grid2"><SheikhBtn sh={sh} r={p.ref} />{au.has && <button className="btn ghost" style={{ minHeight: 42 }} onClick={() => au.from(p.k)}><Headphones size={16} /> الشرح من هنا</button>}</div>
            </>}
          </section>); })}
      <section className="card col" style={{ gap: 10 }}>
        <b>بعد ما تفهم الدرس:</b>
        <button className="btn" style={{ minHeight: 52 }} onClick={() => go(`/tajweed/${id}/practice`)}><Mic size={19} /> طبّق بصوتك</button>
        <button className="btn soft" style={{ minHeight: 52 }} onClick={() => go(`/tajweed/${id}/quiz`)}><ListChecks size={19} /> اختبر فهمك {done ? '(أعد الاختبار)' : ''}</button>
      </section>
    </div>
  );
}

// ======================= التطبيق العملي =======================
function PracticeAyah({ r, text, id, level }) {
  const sh = useSheikh();
  const [phase, setPhase] = useState(null), [heard, setHeard] = useState(''), [hits, setHits] = useState(null), [res, setRes] = useState(null);
  const [rec, setRec] = useState(null), [mine, setMine] = useState(null), [err, setErr] = useState(null);
  const run = useRef({ n: 0, ear: null, skip: null });
  const myAu = useRef(null);
  useEffect(() => () => { run.current.n++; run.current.ear?.stop(); try { myAu.current?.pause(); } catch (e) {} if (rec) stopRec(); }, []); // eslint-disable-line
  const words = text ? ayahWords(text) : [];
  const read = async () => {
    if (phase) { run.current.skip?.(); return; }
    sh.stop(); setRes(null); setErr(null);
    if ((await micReady()) !== 'ok') { setErr('المايك غير متاح — اسمح للتطبيق باستخدامه'); return; }
    const my = ++run.current.n;
    const x = await listenFor({ words, my, alive: (m) => run.current.n === m, rounds: 3, maxAlts: level.maxAlts, setPhase, setHeard, setHit: setHits, holder: run.current });
    if (!x) return;
    const bad = x.hit.map((h) => !h); setRes({ acc: x.acc, bad, said: x.said });
    vibrate(x.acc >= 1 ? [20] : [30, 60, 30]);
  };
  const toggleRec = async () => {
    setErr(null);
    if (rec) { setRec(null); const m = await stopRec(); setMine(m); return; }
    try { sh.stop(); await startRec(); setRec(Date.now()); setMine(null); } catch (e) { setErr('تعذّر التسجيل — اسمح للتطبيق باستخدام المايك'); }
  };
  const playMine = () => { if (!mine) return; try { myAu.current?.pause(); } catch (e) {} const a = new Audio(mine.url); myAu.current = a; sh.stop(); a.play().catch(() => {}); };
  return (
    <section className="card col" style={{ gap: 10 }}>
      <AyahCard ref_={r} text={text} focus={Object.entries(FOCUS).filter(([k]) => k.startsWith(id + ':')).flatMap(([, v]) => v)} hits={res ? hits : null} bad={res?.bad} compact />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 6 }}>
        <SheikhBtn sh={sh} r={r} label="الشيخ" />
        <button className="btn" style={{ minHeight: 42 }} onClick={read}>{phase ? <><Square size={15} /> إيقاف</> : <><Mic size={17} /> اقرأ</>}</button>
        <button className="btn soft" style={{ minHeight: 42, color: rec ? '#DC2626' : undefined }} onClick={toggleRec}>{rec ? <><Square size={15} /> أوقف</> : <><Circle size={15} fill="#DC2626" color="#DC2626" /> سجّل</>}</button>
      </div>
      {phase && <MicCue phase={phase} heard={heard} hint="اقرأ الآية بالتجويد كما سمعتها من الشيخ" />}
      {res && <div className="small center" style={{ fontWeight: 700, color: res.acc >= 1 ? '#1FA36A' : '#C2410C', lineHeight: 1.8 }}>
        {!res.said ? 'لم أسمعك — اقرأ بصوت أوضح' : res.acc >= 1 ? 'كلماتك صحيحة ✓ — الآن قارن الغنة والمدود بصوت الشيخ' : `راجع الكلمات المعلّمة بالأحمر (${ar(res.bad.filter(Boolean).length)}) — استمع للشيخ وأعد`}
      </div>}
      {rec && <div className="xs center" style={{ color: '#DC2626', fontWeight: 700 }}>● جارٍ التسجيل… اقرأ الآية ثم اضغط «أوقف»</div>}
      {mine && <div className="col" style={{ gap: 6 }}>
        <div className="grid2"><button className="btn ghost" style={{ minHeight: 42 }} onClick={playMine}><Play size={16} /> اسمع نفسك</button><SheikhBtn sh={sh} r={r} label="ثم الشيخ" /></div>
        {mine.voiced > 0 && <div className="xs muted center">مدة قراءتك: {ar(mine.voiced.toFixed(1))} ثانية — قارنها بإيقاع الشيخ، وانتبه للغنة والمدود.</div>}
      </div>}
      {err && <div className="xs center" style={{ color: '#C2410C' }}>{err}</div>}
    </section>
  );
}
function Practice({ id }) {
  const ay = useAyahText(); const mem = useStore((s) => s.mem); const level = useLevel(mem.prefs);
  const list = PRACTICE[id] || [];
  return (
    <div className="screen no-nav">
      <TopBar title="طبّق بصوتك" sub={`الدرس ${ar(numOf(id))}: ${TEXT[id].title}`} fallback={'/tajweed/' + id} />
      <div className="card small" style={{ lineHeight: 1.9 }}>
        لكل آية: <b>استمع للشيخ</b> أولًا وركّز على الكلمات الملوّنة، ثم <b>اقرأ</b> والتطبيق يتأكد من كلماتك، ثم <b>سجّل</b> صوتك واسمعه بجانب صوت الشيخ لتقارن الغنة والمد والمخارج بأذنك.
      </div>
      {list.map((r) => <PracticeAyah key={r} r={r} id={id} text={ay?.[r]} level={level} />)}
      <button className="btn" style={{ minHeight: 52 }} onClick={() => go(`/tajweed/${id}/quiz`)}><ListChecks size={19} /> انتقل لاختبار الفهم</button>
    </div>
  );
}

// ======================= اختبار الفهم =======================
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
function Quiz({ id }) {
  const qs = useMemo(() => shuffle(QUIZ[id] || []).map(([q, c, ...w]) => ({ q, c, opts: shuffle([c, ...w]) })), [id]);
  const [i, setI] = useState(0), [pick, setPick] = useState(null), [score, setScore] = useState(0), [fin, setFin] = useState(false);
  const markDone = useStore((s) => s.tajweedDone);
  const PASS = 0.75;
  const q = qs[i];
  const choose = (o) => { if (pick) return; setPick(o); const ok = o === q.c; if (ok) setScore((x) => x + 1); vibrate(ok ? [15] : [30, 50, 30]); };
  const next = () => { if (i + 1 < qs.length) { setI(i + 1); setPick(null); return; } const sc = score / qs.length; if (sc >= PASS) markDone(id, sc); setFin(true); };
  const idx = ORDER.indexOf(id), nextId = ORDER[idx + 1];
  if (fin) { const sc = score / qs.length, ok = sc >= PASS; return (
    <div className="screen no-nav">
      <TopBar title="نتيجة الاختبار" sub={TEXT[id].title} fallback={'/tajweed/' + id} />
      <motion.section initial={{ scale: .95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card col" style={{ gap: 12, alignItems: 'center', textAlign: 'center', borderColor: ok ? '#1FA36A' : '#E2A92B', borderWidth: 2 }}>
        <Ring size={110} value={sc} label={`النتيجة ${Math.round(sc * 100)}٪`}><span className="num" style={{ fontSize: 26 }}>{ar(Math.round(sc * 100))}٪</span></Ring>
        <b style={{ fontSize: 18 }}>{ok ? 'أحسنت! اجتزت الدرس' : 'قريب جدًا — راجع الدرس وحاول مرة أخرى'}</b>
        <span className="small muted">{ar(score)} من {ar(qs.length)} إجابات صحيحة{ok ? ' • +٣٠ نقطة' : ` • تحتاج ${ar(Math.ceil(PASS * qs.length))} للاجتياز`}</span>
      </motion.section>
      {ok && nextId && <button className="btn" style={{ minHeight: 54 }} onClick={() => go('/tajweed/' + nextId)}>الدرس التالي: {TEXT[nextId].title}</button>}
      {ok && !nextId && <div className="card small center" style={{ lineHeight: 1.9 }}>أتممت منهج التجويد كاملًا 🎉 — داوم على المراجعة، واعرض قراءتك على معلم متقن.</div>}
      <div className="grid2"><button className="btn soft" onClick={() => { setI(0); setPick(null); setScore(0); setFin(false); }}><RotateCcw size={16} /> أعد الاختبار</button><button className="btn ghost" onClick={() => go(ok ? '/tajweed' : '/tajweed/' + id)}>{ok ? 'كل الدروس' : 'راجع الدرس'}</button></div>
    </div>); }
  return (
    <div className="screen no-nav">
      <TopBar title="اختبر فهمك" sub={TEXT[id].title} fallback={'/tajweed/' + id} />
      <div className="row" style={{ gap: 4 }}>{qs.map((_, k) => <span key={k} style={{ flex: 1, height: 6, borderRadius: 3, background: k < i ? 'var(--acc)' : k === i ? '#E2A92B' : 'var(--line)' }} />)}</div>
      <section className="card col" style={{ gap: 12 }}>
        <span className="xs muted">السؤال {ar(i + 1)} من {ar(qs.length)}</span>
        <b style={{ fontSize: 17, lineHeight: 1.8 }}>{q.q}</b>
        {q.opts.map((o) => { const st = !pick ? null : o === q.c ? 'ok' : o === pick ? 'bad' : null; return (
          <button key={o} onClick={() => choose(o)} className="row" style={{ gap: 8, padding: '12px 14px', borderRadius: 14, textAlign: 'right', border: '2px solid ' + (st === 'ok' ? '#1FA36A' : st === 'bad' ? '#DC2626' : 'var(--line)'), background: st === 'ok' ? 'rgba(31,163,106,.12)' : st === 'bad' ? 'rgba(220,38,38,.1)' : 'var(--surf2)', color: 'var(--text)', lineHeight: 1.7 }}>
            <span style={{ flex: 1 }}>{o}</span>{st === 'ok' && <CheckCircle2 size={18} color="#1FA36A" />}
          </button>); })}
        {pick && <button className="btn" style={{ minHeight: 48 }} onClick={next}>{i + 1 < qs.length ? 'السؤال التالي' : 'النتيجة'}</button>}
      </section>
    </div>
  );
}

export default function Tajweed({ id, sub }) {
  useKeepAwake(true); // الشاشة ماتطفيش وانت بتسمع الدرس أو بتطبّق
  const done = useStore((s) => s.tajweed.done);
  if (!id || !TEXT[id]) return <Home_ />;
  if (!unlockedOf(done).has(id)) return <div className="screen no-nav"><TopBar title="التجويد" fallback="/tajweed" /><div className="card center small" style={{ lineHeight: 1.9 }}><Lock size={20} /><br />أتمم الدرس السابق واجتز اختباره أولًا ليُفتح هذا الدرس.</div></div>;
  if (sub === 'quiz') return <Quiz key={id} id={id} />;
  if (sub === 'practice') return <Practice key={id} id={id} />;
  return <Lesson key={id} id={id} />;
}
