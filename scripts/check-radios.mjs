// يجرّب كل روابط الإذاعات فعليًّا (بيحمّل أول جزء من البث ويتأكد إنه صوت) ويكتب public/radios.json بالروابط الشغّالة بس.
// بيشتغل يوميًّا على GitHub Actions (radios.yml)، والتطبيق بيقرأ الملف ده من GitHub مباشرة، فالروابط بتتحدّث لوحدها من غير تحديث للتطبيق.
// المصادر: روابط معروفة للمحطات الأساسية + دليل Radio Browser (بيتحدّث باستمرار) + كل إذاعات mp3quran.net.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'public/radios.json');
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36';

// المحطات الأساسية: روابط مرشّحة + كلمات بحث في Radio Browser (لو الروابط المعروفة وقعت بنلاقي البديل)
const FEATURED = [
  { id: 'cairo', name: 'إذاعة القرآن الكريم من القاهرة', sub: 'البث المباشر — مصر', live: true,
    urls: ['https://stream.radiojar.com/8s5u5tpdtwzuv', 'https://n12.radiojar.com/8s5u5tpdtwzuv', 'https://n10.radiojar.com/8s5u5tpdtwzuv', 'https://n09.radiojar.com/8s5u5tpdtwzuv', 'https://n06.radiojar.com/8s5u5tpdtwzuv'],
    search: [{ country: 'EG', name: 'القرآن الكريم' }, { country: 'EG', name: 'Quran' }, { country: 'EG', name: 'القران' }], match: /(القاهر|cairo|مصر|egypt)/i, avoid: /(سعود|saudi|kuwait|كويت|mp3quran|حصري|منشاوي)/i,
    extra: ['https://radio.xecod.com/station/quran-cairo'] },
  { id: 'saudi', name: 'إذاعة القرآن الكريم من السعودية', sub: 'البث المباشر — مكة المكرمة', live: true,
    urls: ['https://stream.radiojar.com/0tpy1h0kxtzuv', 'https://n0a.radiojar.com/0tpy1h0kxtzuv', 'https://n07.radiojar.com/0tpy1h0kxtzuv'],
    search: [{ country: 'SA', name: 'القرآن الكريم' }, { country: 'SA', name: 'Quran' }], match: /(قرآن|قران|quran)/i, avoid: /(ترتيل|trtel)/i },
  { id: 'mix', name: 'تلاوات متنوعة', sub: 'لكبار القرّاء على مدار الساعة', mq: 'mix' },
  { id: 'husary-mj', name: 'الحصري — مجوّد', sub: 'محمود خليل الحصري', mq: 'mahmoud_khalil_alhussary_mojawwad' },
  { id: 'husary', name: 'الحصري — مرتّل', sub: 'محمود خليل الحصري', mq: 'mahmoud_khalil_alhussary' },
  { id: 'minshawi-mj', name: 'المنشاوي — مجوّد', sub: 'محمد صديق المنشاوي', mq: 'mohammed_siddiq_alminshawi_mojawwad' },
  { id: 'minshawi', name: 'المنشاوي — مرتّل', sub: 'محمد صديق المنشاوي', mq: 'mohammed_siddiq_alminshawi' },
  { id: 'basit-mj', name: 'عبد الباسط — مجوّد', sub: 'عبد الباسط عبد الصمد', mq: 'abdulbasit_abdulsamad_mojawwad' },
  { id: 'basit', name: 'عبد الباسط — مرتّل', sub: 'عبد الباسط عبد الصمد', mq: 'abdulbasit_abdulsamad' },
  { id: 'mustafa', name: 'مصطفى إسماعيل', sub: 'تلاوات خالدة', mq: 'mustafa_ismail' },
  { id: 'banna-mj', name: 'محمود علي البنا — مجوّد', sub: 'محمود علي البنا', mq: 'mahmoud_ali__albanna_mojawwad' },
  { id: 'tablawi', name: 'محمد محمود الطبلاوي', sub: 'تلاوات مرتّلة', mq: 'mohammad_altablaway' },
  { id: 'sakeenah', name: 'آيات السكينة', sub: 'تلاوات تبعث الطمأنينة', mq: 'sakeenah' },
  { id: 'tafseer', name: 'تفسير القرآن الكريم', sub: 'المختصر في التفسير', mq: 'mukhtasartafsir' },
  { id: 'roqiah', name: 'الرقية الشرعية', sub: 'آيات وأدعية الرقية', mq: 'roqiah' },
  { id: 'baqarah', name: 'سورة البقرة', sub: 'لعدد من القرّاء', mq: 'albaqarah' },
];
const MQ_HOSTS = ['https://backup.qurango.net/radio/', 'https://qurango.net/radio/'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJSON(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) {}
    await sleep(1500);
  }
  return null;
}

// تجربة رابط: لازم يرد 200، والنوع صوت، والرابط النهائي https (التطبيق مش بيشغّل http)، ويوصل منه ٢٤ كيلوبايت فعلًا خلال ١٢ ثانية
const tested = new Map();
async function probe(url) {
  if (tested.has(url)) return tested.get(url);
  const p = (async () => {
    if (!/^https:/.test(url)) return { ok: false, why: 'http' };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Icy-MetaData': '0' }, signal: ctl.signal, redirect: 'follow' });
      const type = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok) return { ok: false, why: 'HTTP ' + r.status };
      // التطبيق (من 1.39.1) بيسمح بـ http لـ radiojar بس (network_security_config) — أي http تاني مرفوض
      const http = !/^https:/.test(r.url);
      if (http && !/^http:\/\/[^/]*radiojar\.com\//.test(r.url)) return { ok: false, why: 'redirects to http' };
      if (!/audio|mpeg|aac|ogg|octet-stream/.test(type) || /mpegurl|x-scpls|html|json/.test(type)) return { ok: false, why: 'type ' + type };
      const rd = r.body.getReader(); let n = 0;
      while (n < 24000) { const { done, value } = await rd.read(); if (done) break; n += value.length; }
      try { ctl.abort(); } catch (e) {}
      return n >= 24000 ? { ok: true, url, final: r.url, type, http } : { ok: false, why: 'only ' + n + ' bytes' };
    } catch (e) { return { ok: false, why: e.name === 'AbortError' ? 'timeout' : e.message }; } finally { clearTimeout(t); }
  })();
  tested.set(url, p); return p;
}
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

async function radioBrowser(q) {
  const hosts = ['de1', 'nl1', 'at1', 'fi1'];
  for (const h of hosts) {
    const j = await getJSON(`https://${h}.api.radio-browser.info/json/stations/search?countrycode=${q.country}&name=${encodeURIComponent(q.name)}&hidebroken=true&order=clickcount&reverse=true&limit=25`);
    if (j) return j;
  }
  return [];
}

const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
const log = [];
// ===== المحطات الأساسية =====
const featured = [];
for (const f of FEATURED) {
  let cands = f.mq ? MQ_HOSTS.map((h) => h + f.mq) : [...f.urls, ...(f.extra || [])]; const src = {};
  if (f.search) for (const q of f.search) for (const s of await radioBrowser(q)) {
    if (f.match && !f.match.test(s.name)) continue; if (f.avoid && f.avoid.test(s.name)) continue;
    for (const u of [s.url_resolved, s.url]) if (u && !cands.includes(u)) { cands.push(u); src[u] = s.name + ' [' + s.homepage + ']'; }
  }
  const prevOk = prev?.featured?.find((x) => x.id === f.id)?.urls || [];
  cands = [...new Set(cands)];
  const res = await pool(cands, 6, probe);
  const ok = [...cands.filter((_, i) => res[i].ok && !res[i].http), ...cands.filter((_, i) => res[i].ok && res[i].http)];
  log.push(`${f.id}: ${ok.length}/${cands.length} شغّال`);
  if (f.search) cands.forEach((u, i) => log.push(`   ${res[i].ok ? '✓' : '✗'} ${u} ${src[u] || '(معروف)'} ${res[i].ok ? res[i].type + ' → ' + res[i].final : res[i].why}`));
  if (!ok.length && prevOk.length) { log.push(`  ${f.id}: مفيش رابط شغّال النهارده — هنسيب الروابط القديمة`); }
  featured.push({ id: f.id, name: f.name, sub: f.sub, live: !!f.live, urls: ok.length ? ok.slice(0, 5) : prevOk, ok: ok.length > 0 });
}
// ===== كل إذاعات mp3quran =====
const api = await getJSON('https://mp3quran.net/api/v3/radios?language=ar');
let all = [];
if (api?.radios?.length) {
  const list = api.radios.filter((x) => x.url && !/ترجمة/.test(x.name));
  const res = await pool(list, 10, async (x) => { const r = await probe(x.url); if (r.ok) return r; const alt = x.url.replace('backup.qurango.net', 'qurango.net'); return alt !== x.url ? probe(alt) : r; });
  all = list.map((x, i) => res[i].ok ? { id: 'mq' + x.id, name: x.name.replace(/[-*]+$/g, '').replace(/^\*+|\*+$/g, '').trim(), urls: [res[i].url] } : null).filter(Boolean);
  log.push(`mp3quran: ${all.length}/${list.length} شغّال`);
} else { all = prev?.all || []; log.push('mp3quran: الـ API ماردّش — هنسيب القائمة القديمة'); }

const out = { at: new Date().toISOString(), featured, all };
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(log.join('\n'));
const bad = featured.filter((f) => !f.ok).map((f) => f.id);
if (bad.length) console.log('::warning::محطات من غير رابط شغّال: ' + bad.join(', '));
