// إذاعة القرآن الكريم: مشغّل واحد للتطبيق كله، يكمّل وانت بتتنقل بين الشاشات، والشاشة ماتطفيش طول ما هو شغّال.
// المحطات الأساسية مكتوبة هنا، وباقي إذاعات القرّاء (أكتر من ١٥٠) بتيجي من mp3quran.net وتتحفظ على الجهاز.
import { useEffect, useState } from 'react';
import { hold } from './awake.js';

// ملاحظة: إذاعة القاهرة ليها أكتر من رابط، ولو الأول وقع بنجرّب اللي بعده، وبعدها بندوّر عليها في دليل Radio Browser
export const FEATURED = [
  { id: 'cairo', name: 'إذاعة القرآن الكريم من القاهرة', sub: 'البث المباشر — مصر', urls: ['https://stream.radiojar.com/8s5u5tpdtwzuv', 'https://n12.radiojar.com/8s5u5tpdtwzuv'], find: 'القرآن الكريم من القاهرة', live: true },
  { id: 'saudi', name: 'إذاعة القرآن الكريم من السعودية', sub: 'البث المباشر — مكة المكرمة', urls: ['https://stream.radiojar.com/0tpy1h0kxtzuv'], live: true },
  { id: 'mix', name: 'تلاوات متنوعة', sub: 'لكبار القرّاء على مدار الساعة', urls: ['https://backup.qurango.net/radio/mix'] },
  { id: 'husary-mj', name: 'الحصري — مجوّد', sub: 'محمود خليل الحصري', urls: ['https://backup.qurango.net/radio/mahmoud_khalil_alhussary_mojawwad'] },
  { id: 'husary', name: 'الحصري — مرتّل', sub: 'محمود خليل الحصري', urls: ['https://backup.qurango.net/radio/mahmoud_khalil_alhussary'] },
  { id: 'minshawi-mj', name: 'المنشاوي — مجوّد', sub: 'محمد صديق المنشاوي', urls: ['https://backup.qurango.net/radio/mohammed_siddiq_alminshawi_mojawwad'] },
  { id: 'basit-mj', name: 'عبد الباسط — مجوّد', sub: 'عبد الباسط عبد الصمد', urls: ['https://backup.qurango.net/radio/abdulbasit_abdulsamad_mojawwad'] },
  { id: 'mustafa', name: 'مصطفى إسماعيل', sub: 'تلاوات خالدة', urls: ['https://backup.qurango.net/radio/mustafa_ismail'] },
  { id: 'banna-mj', name: 'محمود علي البنا — مجوّد', sub: 'محمود علي البنا', urls: ['https://backup.qurango.net/radio/mahmoud_ali__albanna_mojawwad'] },
  { id: 'tablawi', name: 'محمد محمود الطبلاوي', sub: 'تلاوات مرتّلة', urls: ['https://backup.qurango.net/radio/mohammad_altablaway'] },
  { id: 'sakeenah', name: 'آيات السكينة', sub: 'تلاوات تبعث الطمأنينة', urls: ['https://backup.qurango.net/radio/sakeenah'] },
  { id: 'tafseer', name: 'تفسير القرآن الكريم', sub: 'المختصر في التفسير', urls: ['https://backup.qurango.net/radio/mukhtasartafsir'] },
  { id: 'roqiah', name: 'الرقية الشرعية', sub: 'آيات وأدعية الرقية', urls: ['https://backup.qurango.net/radio/roqiah'] },
  { id: 'baqarah', name: 'سورة البقرة', sub: 'لعدد من القرّاء', urls: ['https://backup.qurango.net/radio/albaqarah'] },
];

// ===== كل الإذاعات من mp3quran.net (بتتحفظ يوم على الجهاز) =====
const CACHE = 'rf-radios';
export async function allRadios() {
  try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && Date.now() - c.at < 864e5 && c.list?.length) return c.list; } catch (e) {}
  const r = await fetch('https://mp3quran.net/api/v3/radios?language=ar');
  const j = await r.json();
  const list = (j.radios || []).filter((x) => x.url && !/ترجمة/.test(x.name)).map((x) => ({ id: 'mq' + x.id, name: x.name.replace(/[-*]+$/g, '').replace(/^\*+|\*+$/g, '').trim(), urls: [x.url] }));
  try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), list })); } catch (e) {}
  return list;
}

// بيدوّر على رابط شغّال للمحطة في دليل Radio Browser (لو روابطها المعروفة وقعت)
async function findStream(name) {
  try {
    const r = await fetch('https://de1.api.radio-browser.info/json/stations/search?countrycode=EG&hidebroken=true&order=clickcount&reverse=true&limit=5&name=' + encodeURIComponent(name));
    const j = await r.json();
    return j.map((x) => x.url_resolved || x.url).filter((u) => /^https:/.test(u));
  } catch (e) { return []; }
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
  const urls = [...st.urls];
  for (let i = 0; i < urls.length; i++) {
    if (await tryUrl(urls[i], my)) return;
    if (my !== token) return;
    if (i === urls.length - 1 && st.find && !st._found) { st._found = true; const more = (await findStream(st.find)).filter((u) => !urls.includes(u)); urls.push(...more); }
  }
  if (my !== token) return;
  emit({ status: 'idle', error: 'البث غير متاح الآن — تأكد من الإنترنت أو جرّب إذاعة أخرى' });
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
