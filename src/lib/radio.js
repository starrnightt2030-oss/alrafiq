// إذاعة القرآن الكريم: مشغّل واحد للتطبيق كله، يكمّل وانت بتتنقل بين الشاشات، والشاشة ماتطفيش طول ما هو شغّال.
// المحطات الأساسية مكتوبة هنا، وباقي إذاعات القرّاء (أكتر من ١٥٠) بتيجي من mp3quran.net وتتحفظ على الجهاز.
import { useEffect, useState } from 'react';
import { hold } from './awake.js';

// ملاحظة: إذاعة القاهرة ليها أكتر من رابط، ولو الأول وقع بنجرّب اللي بعده، وبعدها بندوّر عليها في دليل Radio Browser
export const FEATURED = [
  { id: 'cairo', name: 'إذاعة القرآن الكريم من القاهرة', sub: 'البث المباشر — مصر', urls: ['https://radio.xecod.com/station/quran-cairo', 'https://stream.radiojar.com/8s5u5tpdtwzuv'], find: 'القرآن الكريم من القاهرة', live: true },
  { id: 'saudi', name: 'إذاعة القرآن الكريم من السعودية', sub: 'البث المباشر — مكة المكرمة', urls: ['https://stream.radiojar.com/0tpy1h0kxtzuv'], live: true },
  { id: 'mix', name: 'تلاوات متنوعة', sub: 'لكبار القرّاء على مدار الساعة', urls: ['https://qurango.net/radio/mix', 'https://backup.qurango.net/radio/mix'] },
  { id: 'husary-mj', name: 'الحصري — مجوّد', sub: 'محمود خليل الحصري', urls: ['https://qurango.net/radio/mahmoud_khalil_alhussary_mojawwad', 'https://backup.qurango.net/radio/mahmoud_khalil_alhussary_mojawwad'] },
  { id: 'husary', name: 'الحصري — مرتّل', sub: 'محمود خليل الحصري', urls: ['https://qurango.net/radio/mahmoud_khalil_alhussary', 'https://backup.qurango.net/radio/mahmoud_khalil_alhussary'] },
  { id: 'minshawi-mj', name: 'المنشاوي — مجوّد', sub: 'محمد صديق المنشاوي', urls: ['https://qurango.net/radio/mohammed_siddiq_alminshawi_mojawwad', 'https://backup.qurango.net/radio/mohammed_siddiq_alminshawi_mojawwad'] },
  { id: 'basit-mj', name: 'عبد الباسط — مجوّد', sub: 'عبد الباسط عبد الصمد', urls: ['https://qurango.net/radio/abdulbasit_abdulsamad_mojawwad', 'https://backup.qurango.net/radio/abdulbasit_abdulsamad_mojawwad'] },
  { id: 'mustafa', name: 'مصطفى إسماعيل', sub: 'تلاوات خالدة', urls: ['https://qurango.net/radio/mustafa_ismail', 'https://backup.qurango.net/radio/mustafa_ismail'] },
  { id: 'banna-mj', name: 'محمود علي البنا — مجوّد', sub: 'محمود علي البنا', urls: ['https://qurango.net/radio/mahmoud_ali__albanna_mojawwad', 'https://backup.qurango.net/radio/mahmoud_ali__albanna_mojawwad'] },
  { id: 'tablawi', name: 'محمد محمود الطبلاوي', sub: 'تلاوات مرتّلة', urls: ['https://qurango.net/radio/mohammad_altablaway', 'https://backup.qurango.net/radio/mohammad_altablaway'] },
  { id: 'sakeenah', name: 'آيات السكينة', sub: 'تلاوات تبعث الطمأنينة', urls: ['https://qurango.net/radio/sakeenah', 'https://backup.qurango.net/radio/sakeenah'] },
  { id: 'tafseer', name: 'تفسير القرآن الكريم', sub: 'المختصر في التفسير', urls: ['https://qurango.net/radio/mukhtasartafsir', 'https://backup.qurango.net/radio/mukhtasartafsir'] },
  { id: 'roqiah', name: 'الرقية الشرعية', sub: 'آيات وأدعية الرقية', urls: ['https://qurango.net/radio/roqiah', 'https://backup.qurango.net/radio/roqiah'] },
  { id: 'baqarah', name: 'سورة البقرة', sub: 'لعدد من القرّاء', urls: ['https://qurango.net/radio/albaqarah', 'https://backup.qurango.net/radio/albaqarah'] },
];

// ===== قائمة الروابط المجرّبة =====
// GitHub Actions بيجرّب كل الروابط كل ٦ ساعات (scripts/check-radios.mjs) ويكتب الشغّال بس في public/radios.json،
// والتطبيق بيقرأ الملف ده من GitHub مباشرة، فلو رابط وقع أو اتغيّر، التطبيق بياخد الجديد لوحده من غير تحديث.
const LIST_URL = 'https://raw.githubusercontent.com/starrnightt2030-oss/alrafiq/main/public/radios.json';
const CACHE = 'rf-radios2';
let listP = null;
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { return null; } };
async function fetchList() {
  const r = await fetch(LIST_URL + '?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-store', signal: AbortSignal.timeout?.(10000) });
  if (!r.ok) throw new Error('list ' + r.status);
  const j = await r.json(); if (!j?.featured?.length) throw new Error('empty');
  try { localStorage.setItem(CACHE, JSON.stringify({ got: Date.now(), ...j })); } catch (e) {}
  return j;
}
// fresh: تجاهل الكاش (بنستخدمها لما الرابط يفشل)
export function radioList(fresh = false) {
  const c = readCache();
  if (!fresh && c && Date.now() - c.got < 3 * 36e5) return Promise.resolve(c);
  if (!listP || fresh) listP = fetchList().catch(async () => {
    if (c) return c;
    try { const r = await fetch(new URL('radios.json', document.baseURI)); if (r.ok) return await r.json(); } catch (e) {} // النسخة اللي جوه التطبيق
    return { featured: FEATURED, all: [] };
  }).finally(() => { setTimeout(() => { listP = null; }, 1000); });
  return listP;
}
// المحطات الأساسية بروابطها الأحدث (لو القائمة وصلت)
export async function featuredRadios() { const l = await radioList(); return FEATURED.map((f) => { const n = l.featured?.find((x) => x.id === f.id); return n?.urls?.length ? { ...f, urls: n.urls } : f; }); }
export async function allRadios() {
  const l = await radioList();
  if (l.all?.length) return l.all;
  const r = await fetch('https://mp3quran.net/api/v3/radios?language=ar'); const j = await r.json();
  return (j.radios || []).filter((x) => x.url && !/ترجمة/.test(x.name)).map((x) => ({ id: 'mq' + x.id, name: x.name.replace(/[-*]+$/g, '').trim(), urls: [x.url] }));
}

// بيدوّر على رابط شغّال للمحطة في دليل Radio Browser (آخر محاولة لو كل الروابط وقعت)
async function findStream(name) {
  for (const h of ['de1', 'nl1', 'at1']) {
    try {
      const r = await fetch(`https://${h}.api.radio-browser.info/json/stations/search?countrycode=EG&hidebroken=true&order=clickcount&reverse=true&limit=8&name=` + encodeURIComponent(name));
      const j = await r.json();
      return j.filter((x) => /(قرآن|قران|quran)/i.test(x.name)).map((x) => x.url_resolved || x.url).filter((u) => /^https:/.test(u));
    } catch (e) {}
  }
  return [];
}

// ===== المشغّل =====
let audio = null, release = null, token = 0;
let state = { station: null, status: 'idle', error: null }; // status: idle | loading | playing | paused
const subs = new Set();
const emit = (p) => { state = { ...state, ...p }; subs.forEach((f) => f(state)); };
export const radioState = () => state;

function setMedia(st) {
  try {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new window.MediaMetadata({ title: st.name, artist: 'الرفيق — إذاعة القرآن الكريم' });
    navigator.mediaSession.setActionHandler('pause', () => pause());
    navigator.mediaSession.setActionHandler('play', () => resume());
    navigator.mediaSession.setActionHandler('stop', () => stop());
  } catch (e) {}
}

async function tryUrl(url, my) {
  return new Promise((res) => {
    if (my !== token) return res(false);
    try { audio?.pause(); } catch (e) {}
    const a = new Audio(); a.preload = 'none'; audio = a;
    let settled = false;
    const done = (ok) => { if (settled) return; settled = true; clearTimeout(t); res(ok); };
    const t = setTimeout(() => done(false), 15000);
    a.onplaying = () => { if (my === token) emit({ status: 'playing', error: null }); done(true); };
    a.onpause = () => { if (my === token && state.status === 'playing' && !a.ended) emit({ status: 'paused' }); };
    // البث المباشر ممكن يقطع: نرجّعه لوحده
    a.onerror = a.onended = () => { if (!settled) return done(false); if (my === token && state.status === 'playing') setTimeout(() => { if (my === token) play(state.station); }, 2500); };
    a.src = url; a.play().catch(() => done(false));
  });
}

export async function play(st) {
  const my = ++token;
  emit({ station: st, status: 'loading', error: null });
  if (!release) release = hold();
  setMedia(st);
  const tried = new Set();
  const attempt = async (urls) => { for (const u of urls) { if (my !== token) return true; if (tried.has(u)) continue; tried.add(u); if (await tryUrl(u, my)) return true; } return false; };
  // ١) الروابط اللي معانا  ٢) أحدث روابط مجرّبة من GitHub  ٣) البحث في دليل Radio Browser
  if (await attempt(st.urls || [])) return;
  if (my !== token) return;
  try { const l = await radioList(true); const n = [...(l.featured || []), ...(l.all || [])].find((x) => x.id === st.id); if (n?.urls && (await attempt(n.urls))) { st.urls = n.urls; return; } } catch (e) {}
  if (my !== token) return;
  if (st.find) { const more = await findStream(st.find); if (await attempt(more)) return; }
  if (my !== token) return;
  emit({ status: 'idle', error: navigator.onLine === false ? 'مفيش اتصال بالإنترنت — اتصل وجرّب تاني' : 'البث ده واقف دلوقتي من مصدره — جرّب إذاعة تانية، والروابط بتتحدّث تلقائيًّا' });
  release?.(); release = null;
}
export function pause() { try { audio?.pause(); } catch (e) {} emit({ status: 'paused' }); release?.(); release = null; }
export function resume() { if (!state.station) return; play(state.station); } // البث المباشر: نرجع للحظة الحالية مش للي فات
export function stop() { token++; try { audio?.pause(); if (audio) audio.src = ''; } catch (e) {} audio = null; emit({ station: null, status: 'idle', error: null }); release?.(); release = null; }
export function setVolume(v) { if (audio) audio.volume = v; }

export function useRadio() {
  const [s, setS] = useState(state);
  useEffect(() => { subs.add(setS); setS(state); return () => subs.delete(setS); }, []);
  return s;
}
