// نصوص دروس التجويد للتطبيق: من scripts/vo/tajweed-XX.json (نفس النص اللي بيتسجّل صوتيًّا) إلى src/data/tajweedText.json
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vo = join(root, 'scripts/vo');
const out = {};
for (const f of readdirSync(vo).filter((x) => /^tajweed-\d+\.json$/.test(x)).sort()) {
  const d = JSON.parse(readFileSync(join(vo, f), 'utf8'));
  out[d.id] = { title: d.title, parts: d.parts.map((p) => (p.ref ? { k: p.k, t: p.say, ref: p.ref } : { k: p.k, t: p.say })) };
}
writeFileSync(join(root, 'src/data/tajweedText.json'), JSON.stringify(out));
console.log('build-tajweed:', Object.keys(out).length, 'درس');
