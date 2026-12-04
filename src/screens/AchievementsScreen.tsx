import { useState } from 'react';
import { useStore } from '../store';
import { ACHIEVEMENTS, THEMES, levelInfo, levelTitle, type Achievement } from '../logic/game';
import { Sheet } from '../components/ui';

export function AchievementsScreen() {
  const { state } = useStore();
  const [picked, setPicked] = useState<Achievement | null>(null);
  const lvl = levelInfo(state.xp);
  const unlocked = ACHIEVEMENTS.filter((a) => state.badges[a.id]).length;
  const nextTheme = THEMES.filter((t) => t.unlockLevel > lvl.level).sort((a, b) => a.unlockLevel - b.unlockLevel)[0];

  const sorted = [...ACHIEVEMENTS].sort((a, b) => Number(!!state.badges[b.id]) - Number(!!state.badges[a.id]));

  return (
    <div className="screen">
      <div className="screen-title">
        Achievements <span>🏆</span>
      </div>

      <div className="hero">
        <div className="row">
          <div style={{ fontSize: 46 }}>⭐</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 900, fontSize: 22 }}>Level {lvl.level}</div>
            <div style={{ fontWeight: 700, opacity: 0.9 }}>{levelTitle(lvl.level)}</div>
          </div>
          <span className="pill">
            🏅 {unlocked}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="xpbar" style={{ marginTop: 14 }}>
          <div style={{ width: `${Math.max(3, lvl.progress * 100)}%` }} />
        </div>
        <div style={{ fontWeight: 800, fontSize: 13, marginTop: 6, opacity: 0.95 }}>
          {lvl.needed - lvl.into} XP to level {lvl.level + 1}
          {nextTheme && ` · ${nextTheme.emoji} ${nextTheme.name} theme unlocks at level ${nextTheme.unlockLevel}`}
        </div>
      </div>

      <div className="card" style={{ fontWeight: 700, fontSize: 14 }}>
        <div className="row" style={{ justifyContent: 'space-around', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: 22 }}>🟢</div>Low +10
          </div>
          <div>
            <div style={{ fontSize: 22 }}>🟠</div>Medium +20
          </div>
          <div>
            <div style={{ fontSize: 22 }}>🔴</div>High +35
          </div>
          <div>
            <div style={{ fontSize: 22 }}>☑️</div>Subtask +2
          </div>
        </div>
      </div>

      <div className="badges">
        {sorted.map((a) => {
          const got = !!state.badges[a.id];
          const [cur, target] = a.progress(state);
          return (
            <button key={a.id} className={`badge ${got ? '' : 'locked'}`} onClick={() => setPicked(a)}>
              <div className="be">{a.emoji}</div>
              <div className="bt">{a.title}</div>
              {!got && (
                <div className="progress">
                  <div style={{ width: `${Math.min(100, (cur / target) * 100)}%` }} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <Sheet open={!!picked} onClose={() => setPicked(null)}>
        {picked && (
          <div style={{ textAlign: 'center', paddingBottom: 8 }}>
            <div className={`badge ${state.badges[picked.id] ? '' : 'locked'}`} style={{ boxShadow: 'none', border: 0, background: 'transparent' }}>
              <div className="be" style={{ width: 96, height: 96, fontSize: 56 }}>
                {picked.emoji}
              </div>
            </div>
            <h2 style={{ marginBottom: 4 }}>{picked.title}</h2>
            <p className="muted" style={{ fontWeight: 700, marginTop: 0 }}>
              {picked.desc}
            </p>
            {state.badges[picked.id] ? (
              <p style={{ fontWeight: 800 }}>🎉 Unlocked {new Date(state.badges[picked.id]).toLocaleDateString()}</p>
            ) : (
              (() => {
                const [cur, target] = picked.progress(state);
                return (
                  <>
                    <div className="progress" style={{ height: 12, margin: '10px 20px 6px' }}>
                      <div style={{ width: `${Math.min(100, (cur / target) * 100)}%` }} />
                    </div>
                    <p style={{ fontWeight: 800 }}>
                      {Math.min(cur, target)} / {target}
                    </p>
                  </>
                );
              })()
            )}
            <button className="btn primary block" onClick={() => setPicked(null)}>
              Got it
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
