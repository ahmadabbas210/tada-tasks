import { useRef, useState } from 'react';
import { useStore } from '../store';
import { THEMES, levelInfo } from '../logic/game';
import { Confirm, Toggle } from '../components/ui';
import { CategorySheet } from '../components/CategorySheet';
import { ReminderSteps } from '../components/ReminderHealth';
import { exportBackup, tap } from '../native/device';
import { sendTestNotification } from '../native/notify';
import type { ThemeMode } from '../types';

export function SettingsScreen() {
  const { state, setSettings, deleteCategory, importBackup, resetProgress, showSnack } = useStore();
  const s = state.settings;
  const lvl = levelInfo(state.xp).level;
  const fileRef = useRef<HTMLInputElement>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'progress' | 'all' | { cat: string }>(null);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (importBackup(raw)) showSnack('Backup restored! 🎉');
      else showSnack('That file is not a Ta-da backup 🤔');
    } catch {
      showSnack('Could not read that file 😕');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="screen">
      <div className="screen-title">
        Settings <span>⚙️</span>
      </div>

      <div className="section-label">🎨 Look &amp; feel</div>
      <div className="card">
        <span className="field-label">Mode</span>
        <div className="segments" style={{ boxShadow: 'none', background: 'var(--card2)' }}>
          {(
            [
              ['system', '📱 System'],
              ['light', '☀️ Light'],
              ['dark', '🌙 Dark'],
            ] as [ThemeMode, string][]
          ).map(([m, l]) => (
            <button key={m} className={s.mode === m ? 'on' : ''} onClick={() => setSettings({ mode: m })}>
              {l}
            </button>
          ))}
        </div>
        <span className="field-label" style={{ marginTop: 6 }}>
          Color theme
        </span>
        <div className="themes">
          {THEMES.map((t) => {
            const locked = t.unlockLevel > lvl;
            return (
              <div key={t.id}>
                <button
                  className={`theme-sw ${s.themeId === t.id ? 'on' : ''}`}
                  style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})`, width: '100%' }}
                  onClick={() => {
                    if (locked) showSnack(`🔒 Reach level ${t.unlockLevel} to unlock ${t.name}`);
                    else {
                      setSettings({ themeId: t.id });
                      tap(s.haptics);
                    }
                  }}
                  aria-label={t.name}
                >
                  {t.emoji}
                  {locked && <span className="lock">🔒 Lv {t.unlockLevel}</span>}
                </button>
                <div className="theme-name">{t.name}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="section-label">🔔 Reminders</div>
      <div className="card">
        <ReminderSteps />
        <div className="set-row">
          <span className="si">🌅</span>
          <span className="st">
            Default reminder time
            <small>Used for “Tomorrow” and due-day reminders</small>
          </span>
          <input type="time" value={s.defaultReminder} onChange={(e) => e.target.value && setSettings({ defaultReminder: e.target.value })} />
        </div>
        <div className="set-row">
          <span className="si">☀️</span>
          <span className="st">
            Daily summary
            <small>“You have 5 tasks today”</small>
          </span>
          <Toggle on={s.dailySummary} onChange={(v) => setSettings({ dailySummary: v })} label="Daily summary" />
        </div>
        {s.dailySummary && (
          <div className="set-row">
            <span className="si">🕗</span>
            <span className="st">Summary time</span>
            <input type="time" value={s.summaryTime} onChange={(e) => e.target.value && setSettings({ summaryTime: e.target.value })} />
          </div>
        )}
        <div className="set-row">
          <span className="si">🔊</span>
          <span className="st">
            Sound
            <small>Reminder sound and completion chime</small>
          </span>
          <Toggle on={s.sound} onChange={(v) => setSettings({ sound: v })} label="Sound" />
        </div>
        <div className="set-row">
          <span className="si">📳</span>
          <span className="st">Vibration</span>
          <Toggle on={s.haptics} onChange={(v) => setSettings({ haptics: v })} label="Vibration" />
        </div>
        <div className="set-row">
          <span className="si">🧪</span>
          <span className="st">
            Test reminder
            <small>Arrives in 5 seconds; try locking your phone</small>
          </span>
          <button
            className="btn"
            style={{ padding: '9px 14px', fontSize: 14 }}
            onClick={async () => {
              await sendTestNotification();
              showSnack('Test reminder coming in 5 seconds ⏳');
            }}
          >
            Send
          </button>
        </div>
      </div>

      <div className="section-label">🗂️ Categories</div>
      <div className="card">
        {state.categories.map((c) => (
          <div className="set-row" key={c.id}>
            <span className="si" style={{ background: c.color, borderRadius: 10, padding: 3 }}>
              {c.emoji}
            </span>
            <span className="st">
              {c.name}
              <small>{state.tasks.filter((t) => t.categoryId === c.id && !t.completed).length} open tasks</small>
            </span>
            {!c.builtIn && (
              <button className="muted" onClick={() => setConfirm({ cat: c.id })} aria-label={`Delete ${c.name}`}>
                🗑️
              </button>
            )}
          </div>
        ))}
        <button className="btn block" style={{ marginTop: 10 }} onClick={() => setCatOpen(true)}>
          ➕ New category
        </button>
      </div>

      <div className="section-label">💾 Backup</div>
      <div className="card">
        <p className="muted" style={{ marginTop: 0, fontWeight: 700, fontSize: 14 }}>
          Everything is stored only on this phone. Save a backup before switching phones, then restore it on the new one.
        </p>
        <div className="row">
          <button
            className="btn primary"
            style={{ flex: 1 }}
            onClick={async () => {
              try {
                const name = await exportBackup(JSON.stringify(state, null, 2));
                showSnack(`Backup ready: ${name}`);
              } catch (e) {
                console.warn(e);
                showSnack('Backup cancelled');
              }
            }}
          >
            ⬆️ Export
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
            ⬇️ Import
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json,text/plain" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
      </div>

      <div className="section-label">⚠️ Danger zone</div>
      <div className="card">
        <button className="btn danger block" onClick={() => setConfirm('progress')}>
          Reset XP, streak &amp; badges
        </button>
        <button className="btn danger block" style={{ marginTop: 10 }} onClick={() => setConfirm('all')}>
          Delete everything
        </button>
      </div>

      <p className="muted" style={{ textAlign: 'center', fontWeight: 700, fontSize: 13 }}>
        Ta-da! v1.0 · made with 💜 · works offline
      </p>

      <CategorySheet open={catOpen} onClose={() => setCatOpen(false)} />
      <Confirm
        open={confirm === 'progress'}
        title="Reset your progress?"
        text="Your XP, level, streak, stats and badges go back to zero. Your tasks stay. This can't be undone."
        confirm="Reset"
        onConfirm={() => {
          resetProgress(false);
          showSnack('Progress reset. Fresh start! 🌱');
        }}
        onClose={() => setConfirm(null)}
      />
      <Confirm
        open={confirm === 'all'}
        title="Delete everything?"
        text="All tasks, categories, progress and badges will be erased from this phone. Export a backup first if you might want them back."
        confirm="Delete all"
        onConfirm={() => {
          resetProgress(true);
          showSnack('Everything was erased');
        }}
        onClose={() => setConfirm(null)}
      />
      <Confirm
        open={typeof confirm === 'object' && confirm !== null}
        title="Delete this category?"
        text="Tasks in it are kept, they just won't have a category."
        confirm="Delete"
        onConfirm={() => confirm && typeof confirm === 'object' && deleteCategory(confirm.cat)}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
