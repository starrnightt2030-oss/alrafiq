import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useStore } from './store.js';
import { applyTheme } from './themes.js';
import { useRoute } from './router.js';
import { sound } from './lib/sound.js';
import { scheduleReminders } from './lib/notify.js';
import Splash from './components/Splash.jsx';
import AdhanOverlay from './components/AdhanOverlay.jsx';
import { useAdhanWatcher } from './lib/adhan.js';
import { resolveLocation } from './lib/prayer.js';
import { showNotification } from './lib/notify.js';
import BottomNav from './components/BottomNav.jsx';
import { MessageHost } from './components/Messages.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import { startCompanion } from './lib/companion.js';
import { setupNative, isNative } from './lib/native.js';
import Inbox from './screens/Inbox.jsx';
import Quiz from './screens/Quiz.jsx';
import Qibla from './screens/Qibla.jsx';
import Fasting from './screens/Fasting.jsx';
import Rufaqa from './screens/Rufaqa.jsx';
import Badges from './screens/Badges.jsx';
import { startRufaqaSync } from './lib/rufaqa.js';
import { startWidgetSync, handleWidgetLinks } from './lib/widget.js';
import Home from './screens/Home.jsx';
import AzkarIndex from './screens/AzkarIndex.jsx';
import AzkarReader from './screens/AzkarReader.jsx';
import Wird from './screens/Wird.jsx';
import QuranIndex from './screens/QuranIndex.jsx';
import MushafReader from './screens/MushafReader.jsx';
import Prayer from './screens/Prayer.jsx';
import Settings from './screens/Settings.jsx';
import Soon from './screens/Soon.jsx';
import Duas from './screens/Duas.jsx';
import Hifz from './screens/Hifz.jsx';
import Hafiz from './screens/Hafiz.jsx';
import Report from './screens/Report.jsx';
import Challenges from './screens/Challenges.jsx';
import { StoriesHome, StoryList } from './screens/Stories.jsx';
import StoryReader from './screens/StoryReader.jsx';
import Asmaa from './screens/Asmaa.jsx';
import Nawawi from './screens/Nawawi.jsx';
import Zakat from './screens/Zakat.jsx';
import Library from './screens/Library.jsx';
import Manasik from './screens/Manasik.jsx';
import Radio, { RadioMini } from './screens/Radio.jsx';
import Tajweed from './screens/Tajweed.jsx';
import { AZKAR } from './data/azkar.js';
import { RUQYAH } from './data/ruqyah.js';
import { HISN } from './data/hisn.js';

function Screen({ route }) {
  const [a, b, c] = route;
  switch (a) {
    case undefined: return <Home />;
    case 'azkar': return b ? <AzkarReader key={b} set={AZKAR[b]} /> : <AzkarIndex />;
    case 'hisn': return <AzkarReader key={'h' + b} set={HISN[b]} fallback="/azkar" />;
    case 'ruqyah': return <AzkarReader key="ruqyah" set={RUQYAH} fallback="/azkar" />;
    case 'duas': return <Duas />;
    case 'report': return <Report />;
    case 'challenges': return <Challenges />;
    case 'inbox': return <Inbox />;
    case 'quiz': return <Quiz />;
    case 'qibla': return <Qibla />;
    case 'fasting': return <Fasting />;
    case 'badges': return <Badges />;
    case 'rufaqa': return <Rufaqa key={route.join('/')} sub={b} arg={route[2]} />;
    case 'stories': return b ? <StoryList col={b} /> : <StoriesHome />;
    case 'story': return <StoryReader key={b} id={b} />;
    case 'wird': return <Wird key={b || 'w'} id={b} />;
    case 'quran': return b ? <MushafReader key={'m' + (route[2] || '')} page={+b} mode={route[2]} /> : <QuranIndex />;
    case 'hifz': return <Hifz />;
    case 'hafiz': return <Hafiz key={route.join('/')} sub={b} arg={route[2]} arg2={route[3]} />;
    case 'asmaa': return <Asmaa />;
    case 'nawawi': return <Nawawi key={b || 'l'} n={b} />;
    case 'zakat': return <Zakat />;
    case 'library': return <Library id={b} ch={c} />;
    case 'manasik': return <Manasik />;
    case 'radio': return <Radio />;
    case 'tajweed': return <Tajweed key={route.join('/')} id={b} sub={c} />;
    case 'prayer': return <Prayer />;
    case 'settings': return <Settings />;
    case 'soon': return <Soon id={b} />;
    default: return <Home />;
  }
}

const FULL = (r) => (r[0] === 'azkar' && r[1]) || ['hisn', 'wird', 'ruqyah', 'duas', 'report', 'challenges', 'stories', 'story', 'hifz', 'hafiz', 'inbox', 'quiz', 'qibla', 'fasting', 'rufaqa', 'badges', 'asmaa', 'nawawi', 'zakat', 'library', 'manasik', 'radio', 'tajweed'].includes(r[0]) || (r[0] === 'quran' && r[1]);

export default function App() {
  const theme = useStore((s) => s.settings.theme);
  const intro = useStore((s) => s.settings.intro);
  const route = useRoute();
  const [splash, setSplash] = useState(() => intro && !sessionStorageGet('rf-intro'));

  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => {
    useStore.getState().ensureFirstDay();
    scheduleReminders();
    const stopCompanion = startCompanion();
    const stopNative = setupNative();
    const stopRufaqa = startRufaqaSync();
    const stopWidget = startWidgetSync(); handleWidgetLinks();
    const unlock = () => { sound.unlock(); removeEventListener('pointerdown', unlock); };
    addEventListener('pointerdown', unlock);
    return () => { removeEventListener('pointerdown', unlock); stopCompanion(); stopNative(); stopRufaqa(); stopWidget(); };
  }, []);

  const [adhan, setAdhan] = useState(null);
  useEffect(() => { const f = (e) => setAdhan(e.detail); addEventListener('rf-adhan-preview', f); return () => removeEventListener('rf-adhan-preview', f); }, []);
  useAdhanWatcher((p) => { if (isNative) return; /* في أندرويد: شاشة الأذان الأصلية تظهر فوق كل حاجة */ setAdhan(p); showNotification('حان موعد أذان ' + p.name, 'حيّ على الصلاة — الرفيق'); });
  const tz = resolveLocation(useStore.getState().settings.location).tz;

  const done = () => { setSplash(false); sessionStorageSet('rf-intro', '1'); };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        <Screen route={route} />
        {!FULL(route) && <BottomNav route={route} />}
        <RadioMini route={route} above={!FULL(route)} />
        <MessageHost />
      </div>
      <AnimatePresence>{splash && <Splash onDone={done} />}</AnimatePresence>
      <UpdatePrompt ready={!splash && !adhan} />
      <AnimatePresence>{adhan && !splash && <AdhanOverlay prayer={adhan} tz={tz} autoplay={!isNative} onClose={() => setAdhan(null)} />}</AnimatePresence>
    </MotionConfig>
  );
}

function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch { return null; } }
function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch {} }
