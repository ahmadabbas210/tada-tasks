import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { useStore, type Celebration } from '../store';
import { THEMES, levelTitle } from '../logic/game';
import { useBack } from './ui';

export function fireConfetti(colors: string[], big = false) {
  const opts = { colors, disableForReducedMotion: true, zIndex: 100 };
  confetti({ ...opts, particleCount: big ? 160 : 90, spread: 80, origin: { y: 0.6 }, startVelocity: 45 });
  if (big) {
    setTimeout(() => confetti({ ...opts, particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 200);
    setTimeout(() => confetti({ ...opts, particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 350);
  }
}

function content(c: Celebration) {
  switch (c.kind) {
    case 'badge':
      return { emoji: c.badge.emoji, kicker: 'Badge unlocked!', title: c.badge.title, text: c.badge.desc };
    case 'perfect':
      return { emoji: '🌈', kicker: 'Perfect day!', title: 'All done for today!', text: 'Every task for today is checked off. Go treat yourself! 🍦' };
    case 'level': {
      const theme = THEMES.find((t) => t.unlockLevel === c.level);
      return {
        emoji: '⭐',
        kicker: 'Level up!',
        title: `Level ${c.level} · ${levelTitle(c.level)}`,
        text: theme ? `You unlocked the ${theme.emoji} ${theme.name} theme! Try it in Settings.` : 'You are on a roll. Keep it up!',
      };
    }
    case 'freeze':
      return { emoji: '🧊', kicker: 'Streak freeze', title: 'Streak protected!', text: 'Streak freezes cover days you miss, so your streak keeps going. You earn one every 7 days.' };
  }
}

export function CelebrationLayer() {
  const { celebrations, dismissCelebration, state } = useStore();
  const current = celebrations[0];
  const theme = THEMES.find((t) => t.id === state.settings.themeId) ?? THEMES[0];
  useBack(!!current, dismissCelebration);

  useEffect(() => {
    if (!current) return;
    fireConfetti([theme.a, theme.b, theme.c, '#fde047', '#ffffff'], current.kind !== 'freeze');
  }, [current, theme]);

  if (!current) return null;
  const c = content(current);
  return (
    <div className="celebrate" onClick={dismissCelebration}>
      <div className="box" onClick={(e) => e.stopPropagation()}>
        <div className="medal">{c.emoji}</div>
        <div className="kicker grad-text">{c.kicker}</div>
        <h2>{c.title}</h2>
        <p>{c.text}</p>
        <button className="btn primary block" onClick={dismissCelebration}>
          Awesome! 🎉
        </button>
      </div>
    </div>
  );
}

export function Snackbar() {
  const { snack, hideSnack } = useStore();
  useEffect(() => {
    if (!snack) return;
    const t = setTimeout(hideSnack, snack.undo ? 6000 : 2600);
    return () => clearTimeout(t);
  }, [snack, hideSnack]);
  if (!snack) return null;
  return (
    <div className="snack" key={snack.id} role="status">
      <span style={{ flex: 1 }}>{snack.text}</span>
      {snack.undo && (
        <button
          onClick={() => {
            snack.undo!();
            hideSnack();
          }}
        >
          Undo
        </button>
      )}
    </div>
  );
}

export type Tab = 'today' | 'calendar' | 'stats' | 'achievements' | 'settings';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'today', icon: '✅', label: 'Today' },
  { id: 'calendar', icon: '📅', label: 'Calendar' },
  { id: 'stats', icon: '📊', label: 'Stats' },
  { id: 'achievements', icon: '🏆', label: 'Awards' },
  { id: 'settings', icon: '⚙️', label: 'Settings' },
];

export function BottomNav({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <nav className="nav">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-label={t.label}>
          <span className="ico">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
