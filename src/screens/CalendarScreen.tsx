import { useMemo, useState } from 'react';
import type { Task } from '../types';
import { useStore } from '../store';
import { TaskItem, PRIO_COLOR } from '../components/TaskItem';
import { Empty } from '../components/ui';
import { addDays, atTime, dayKey, friendlyDay, fromDayKey, WEEKDAYS_SHORT } from '../logic/dates';

export function CalendarScreen({ onNew }: { onNew: (initial?: Partial<Task>) => void }) {
  const { state } = useStore();
  const today = dayKey();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [sel, setSel] = useState(today);

  const byDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    for (const t of state.tasks) {
      const when = t.completed && t.completedAt ? t.due ?? t.completedAt : t.due;
      if (!when) continue;
      const k = dayKey(new Date(when));
      m.set(k, [...(m.get(k) || []), t]);
    }
    return m;
  }, [state.tasks]);

  const cells: Date[] = [];
  const start = addDays(month, -month.getDay());
  for (let i = 0; i < 42; i++) cells.push(addDays(start, i));
  // drop the last row if it is entirely next month
  const visible = cells[35].getMonth() !== month.getMonth() ? cells.slice(0, 35) : cells;

  const selTasks = (byDay.get(sel) || []).slice().sort((a, b) => Number(a.completed) - Number(b.completed));

  return (
    <div className="screen">
      <div className="screen-title">
        Calendar <span>📅</span>
      </div>
      <div className="card">
        <div className="cal-head">
          <button className="icon-btn soft" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month">
            ‹
          </button>
          <h3>{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h3>
          <button className="icon-btn soft" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month">
            ›
          </button>
        </div>
        <div className="cal-grid">
          {WEEKDAYS_SHORT.map((w) => (
            <div key={w} className="wd">
              {w[0]}
            </div>
          ))}
          {visible.map((d) => {
            const k = dayKey(d);
            const tasks = byDay.get(k) || [];
            const open = tasks.filter((t) => !t.completed);
            return (
              <button
                key={k}
                className={`cal-day ${d.getMonth() !== month.getMonth() ? 'other' : ''} ${k === today ? 'today' : ''} ${k === sel ? 'sel' : ''}`}
                onClick={() => setSel(k)}
              >
                {d.getDate()}
                <span className="dots">
                  {open.slice(0, 3).map((t) => (
                    <i key={t.id} style={{ ['--dc' as string]: PRIO_COLOR[t.priority] }} />
                  ))}
                  {open.length === 0 && tasks.length > 0 && <i style={{ ['--dc' as string]: 'var(--low)', opacity: 0.5 }} />}
                </span>
              </button>
            );
          })}
        </div>
        {(month.getMonth() !== new Date().getMonth() || sel !== today) && (
          <button
            className="chip"
            style={{ marginTop: 10 }}
            onClick={() => {
              const d = new Date();
              setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
              setSel(today);
            }}
          >
            ↩ Back to today
          </button>
        )}
      </div>

      <div className="section-label">
        {friendlyDay(sel, today)} <span className="count">{selTasks.length}</span>
        <span className="spacer" />
        <button className="chip" onClick={() => onNew({ due: atTime(fromDayKey(sel), '12:00').toISOString(), hasTime: false })}>
          ➕ Add
        </button>
      </div>
      {selTasks.length === 0 ? (
        <Empty emoji="🌸" title="A free day" text="Nothing planned. Tap Add to plan something." />
      ) : (
        selTasks.map((t, i) => <TaskItem key={t.id} task={t} index={i} />)
      )}
    </div>
  );
}
