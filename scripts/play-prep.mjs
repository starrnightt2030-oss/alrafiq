// تجهيز نسخة جوجل بلاي (بيشتغل في play.yml بعد cap sync وقبل بناء الـ AAB — مش بيتعمله commit):
// ١) شيل الصلاحيات اللي سياسة بلاي بتمنعها أو بتحتاج تبرير (التحديث الذاتي بالـ APK…) حتى لو إضافة بتضيفها
// ٢) علامة PlayStore في المتصفح الداخلي: التطبيق بيعرف منها إنه من المتجر فمايعرضش تحميل APK (وبتفضل بعد التحديث السريع)
import { readFileSync, writeFileSync } from 'node:fs';
const REMOVE = ['REQUEST_INSTALL_PACKAGES', 'USE_EXACT_ALARM', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'];
const mf = 'android/app/src/main/AndroidManifest.xml';
let m = readFileSync(mf, 'utf8');
if (!m.includes('xmlns:tools')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
for (const p of REMOVE) {
  const full = 'android.permission.' + p;
  m = m.replace(new RegExp('\\s*<uses-permission[^>]*android:name="' + full.replace(/\./g, '\\.') + '"[^>]*/>', 'g'), '');
  m = m.replace('</manifest>', '    <uses-permission android:name="' + full + '" tools:node="remove" />\n</manifest>');
}
writeFileSync(mf, m);
const cf = 'android/app/src/main/assets/capacitor.config.json';
const c = JSON.parse(readFileSync(cf, 'utf8'));
c.android = { ...(c.android || {}), appendUserAgent: 'PlayStore' };
writeFileSync(cf, JSON.stringify(c, null, 2));
console.log('play-prep: removed', REMOVE.join(', '));
