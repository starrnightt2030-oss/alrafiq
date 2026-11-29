// يضيف دروس التجويد المسجّلة صوتيًّا لملف public/audio/tajweed/manifest.json:
// مقدمة ← فقرات ← تمهيد «استمع إلى…» ثم الآية بصوت الحصري المعلّم ← الخلاصة
// الفقرات من scripts/vo/tajweed-XX.json، والملفات الصوتية في public/audio/tajweed/tajweed-XX/<k>.mp3
// الاستخدام: node scripts/tajweed-manifest.mjs tajweed-01 tajweed-02 ...
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public/audio/tajweed'), mp = join(dir, 'manifest.json');
const man = existsSync(mp) ? JSON.parse(readFileSync(mp, 'utf8')) : { reciter: 'Husary_Muallim_128kbps', lessons: {} };
const pad = (n) => String(n).padStart(3, '0');
const ayat = (ref) => { const [s, r] = ref.split(':'); const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => `https://everyayah.com/data/${man.reciter}/${pad(s)}${pad(a + k)}.mp3`); };
for (const id of process.argv.slice(2)) {
  const vo = JSON.parse(readFileSync(join(root, 'scripts/vo', id + '.json'), 'utf8'));
  const parts = []; const missing = [];
  for (const p of vo.parts) {
    if (existsSync(join(dir, id, p.k + '.mp3'))) parts.push({ k: p.k, f: `${id}/${p.k}.mp3` }); else missing.push(p.k);
    if (p.ref) ayat(p.ref).forEach((u, n) => parts.push({ k: `${p.k}_${n + 1}`, ref: p.ref, f: u }));
  }
  if (missing.length) { console.log(id, 'ناقص:', missing.join(' '), '— الدرس ماتضافش'); continue; }
  man.lessons[id] = { title: vo.title, parts };
  console.log(id, parts.length, 'جزء');
}
writeFileSync(mp, JSON.stringify(man));
