import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useStore } from './store';
import type { Task } from './types';
import { THEMES } from './logic/game';
import { isNative, requestNotificationPermission, syncNotifications } from './native/notify';
import { BottomNav, CelebrationLayer, Snackbar, type Tab } from './components/Overlays';
import { TaskSheet, type SheetRequest } from './components/TaskSheet';
import { Sheet, handleBack } from './components/ui';
import { ReminderSteps } from './components/ReminderHealth';
import { TasksScreen } from './screens/TasksScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { StatsScreen } from './screens/StatsScreen';
import { AchievementsScreen } from './screens/AchievementsScreen';
import { SettingsScreen } from './screens/SettingsScreen';

function useSystemDark() {
  const [dark, setDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const fn = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return dark;
}

export default function App() {
  const { state, ready, openTaskId, setOpenTaskId, setSettings } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [sheet, setSheet] = useState<SheetRequest | null>(null);
  const [, setTick] = useState(0);
  const [onbKey, setOnbKey] = useState(0);
  const systemDark = useSystemDark();
  const s = state.settings;
  const dark = s.mode === 'dark' || (s.mode === 'system' && systemDark);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const stateRef = useRef(state);
  stateRef.current = state;

  // Theme
  useEffect(() => {
    const t = THEMES.find((x) => x.id === s.themeId) ?? THEMES[0];
    const root = document.documentElement;
    root.style.setProperty('--a', t.a);
    root.style.setProperty('--b', t.b);
    root.style.setProperty('--c', t.c);
    root.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#100c1c' : '#f6f3ff');
    if (isNative) {
      StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
    }
  }, [s.themeId, dark]);

  // Splash + first-launch permission request
  useEffect(() => {
    if (!ready) return;
    if (isNative) SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => {});
    if (!stateRef.current.settings.onboarded) {
      const t = setTimeout(async () => {
        await requestNotificationPermission();
        setOnbKey((k) => k + 1);
        syncNotifications(stateRef.current, 0);
      }, 700);
      return () => clearTimeout(t);
    }
  }, [ready]);

  // Android back button + resume
  useEffect(() => {
    if (!isNative) return;
    const back = CapApp.addListener('backButton', () => {
      if (handleBack()) return;
      if (tabRef.current !== 'today') setTab('today');
      else CapApp.minimizeApp();
    });
    const resume = CapApp.addListener('resume', () => {
      setTick((x) => x + 1); // re-render so "today" is correct after midnight
      syncNotifications(stateRef.current, 0);
    });
    return () => {
      back.then((h) => h.remove());
      resume.then((h) => h.remove());
    };
  }, []);

  // Opening a task from a notification tap
  useEffect(() => {
    if (openTaskId) {
      setSheet({ taskId: openTaskId });
      setOpenTaskId(null);
    }
  }, [openTaskId, setOpenTaskId]);

  const onNew = (initial?: Partial<Task>) => setSheet({ initial });

  if (!ready) return <div className="app" />;

  return (
    <div className="app">
      {tab === 'today' && <TasksScreen onNew={onNew} />}
      {tab === 'calendar' && <CalendarScreen onNew={onNew} />}
      {tab === 'stats' && <StatsScreen />}
      {tab === 'achievements' && <AchievementsScreen />}
      {tab === 'settings' && <SettingsScreen />}

      {(tab === 'today' || tab === 'calendar') && (
        <button className="fab" onClick={() => onNew()} aria-label="New task">
          +
        </button>
      )}
      <BottomNav tab={tab} setTab={setTab} />
      <Snackbar />
      <TaskSheet request={sheet} onClose={() => setSheet(null)} />

      <Sheet open={!s.onboarded} onClose={() => setSettings({ onboarded: true })}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 64 }}>🎉</div>
          <h2 style={{ marginBottom: 4 }}>
            Welcome to <span className="grad-text">Ta-da!</span>
          </h2>
          <p className="muted" style={{ fontWeight: 700, marginTop: 0 }}>
            Add tasks, get reminders, earn XP and badges. Let's set up reminders so they always arrive on time.
          </p>
        </div>
        <ReminderSteps key={onbKey} />
        <button className="btn primary block" style={{ marginTop: 8 }} onClick={() => setSettings({ onboarded: true })}>
          Let's go! 🚀
        </button>
      </Sheet>

      <CelebrationLayer />
    </div>
  );
}
