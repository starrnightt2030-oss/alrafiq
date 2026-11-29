// الشاشة ماتطفيش: وأنت بتسمع القصص أو بتحفظ أو بتسمع الإذاعة أو بتقرأ في المصحف.
// على أندرويد: إضافة keep-awake (FLAG_KEEP_SCREEN_ON)، وفي المتصفح: Screen Wake Lock API.
// عدّاد طلبات: الشاشة تفضل منوّرة طول ما فيه أي شاشة محتاجاها، وترجع طبيعية لما كلهم يخلصوا.
import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { useStore } from '../store.js';

const native = Capacitor.isNativePlatform();
let count = 0, lock = null;

async function on() {
  try {
    if (native) await KeepAwake.keepAwake();
    else if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener?.('release', () => { lock = null; }); }
  } catch (e) { console.warn('keep-awake', e); }
}
async function off() {
  try {
    if (native) await KeepAwake.allowSleep();
    else if (lock) { const l = lock; lock = null; await l.release(); }
  } catch (e) { console.warn('keep-awake', e); }
}
// قفل الشاشة في المتصفح بيتلغي لما الصفحة تختفي، فبنرجّعه لما ترجع
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!native && count > 0 && document.visibilityState === 'visible') on(); });

export function hold() {
  if (useStore.getState().settings.keepAwake === false) return () => {};
  if (count++ === 0) on();
  let done = false;
  return () => { if (done) return; done = true; if (--count === 0) off(); };
}

// استخدام: useKeepAwake(true) جوه أي شاشة
export function useKeepAwake(active = true) {
  const enabled = useStore((s) => s.settings.keepAwake !== false);
  useEffect(() => (active && enabled ? hold() : undefined), [active, enabled]);
}
