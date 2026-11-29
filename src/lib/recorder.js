// تسجيل صوت القارئ عشان يسمع نفسه ويقارن بالشيخ (في التجويد). بيشتغل جوه التطبيق والمتصفح (MediaRecorder).
// بيرجع رابط للتسجيل يتشغّل بـ Audio، ومدة الصوت الفعلي (من غير السكوت في الأول والآخر) — مفيدة لقياس المد تقريبًا.
import { micReady } from './listen.js';

let cur = null;
export async function startRec() {
  await micReady();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  const done = new Promise((res) => { rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); res(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); }; });
  rec.start(250);
  cur = { rec, done, at: Date.now() };
  return cur;
}
export async function stopRec() {
  if (!cur) return null;
  const c = cur; cur = null;
  try { c.rec.stop(); } catch (e) {}
  const blob = await c.done;
  return { url: URL.createObjectURL(blob), blob, voiced: await voicedSpan(blob) };
}
export const recording = () => !!cur;

// مدة الصوت الفعلي بالثواني (أول وآخر لحظة فيها صوت أعلى من مستوى الضوضاء)
async function voicedSpan(blob) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const d = buf.getChannelData(0), win = Math.floor(buf.sampleRate * 0.02), rms = [];
    for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let j = 0; j < win; j++) s += d[i + j] * d[i + j]; rms.push(Math.sqrt(s / win)); }
    ctx.close?.();
    const peak = Math.max(...rms), th = Math.max(0.015, peak * 0.12);
    const a = rms.findIndex((x) => x > th), b = rms.length - 1 - [...rms].reverse().findIndex((x) => x > th);
    return a < 0 ? 0 : ((b - a + 1) * win) / buf.sampleRate;
  } catch (e) { return 0; }
}
