import { useEffect, useState } from 'react';
import type { Priority, RepeatKind, Task } from '../types';
import { useStore } from '../store';
import { Sheet } from './ui';
import { CategorySheet } from './CategorySheet';
import { addDays, atTime, dayKey, formatTime, fromDayKey, fromLocalInput, friendlyDue, pad, toLocalInput, WEEKDAYS_SHORT } from '../logic/dates';
import { uid } from '../logic/storage';
import { XP_BY_PRIORITY } from '../logic/game';

type Draft = Pick<Task, 'title' | 'notes' | 'priority' | 'categoryId' | 'due' | 'hasTime' | 'reminderAt' | 'repeat' | 'subtasks'>;

const EMPTY: Draft = {
  title: '',
  notes: '',
  priority: 'medium',
  categoryId: null,
  due: null,
  hasTime: false,
  reminderAt: null,
  repeat: { kind: 'none' },
  subtasks: [],
};

const REPEATS: { kind: RepeatKind; label: string }[] = [
  { kind: 'none', label: 'Never' },
  { kind: 'daily', label: 'Daily' },
  { kind: 'weekdays', label: 'Weekdays' },
  { kind: 'weekly', label: 'Weekly' },
  { kind: 'monthly', label: 'Monthly' },
  { kind: 'custom', label: 'Custom' },
];

export interface SheetRequest {
  taskId?: string;
  initial?: Partial<Draft>;
}

export function TaskSheet({ request, onClose }: { request: SheetRequest | null; onClose: () => void }) {
  const { state, addTask, updateTask, deleteTask, toggleComplete, showSnack } = useStore();
  const existing = request?.taskId ? state.tasks.find((t) => t.id === request.taskId) : undefined;
  const [d, setD] = useState<Draft>(EMPTY);
  const [newSub, setNewSub] = useState('');
  const [catOpen, setCatOpen] = useState(false);
  const [customReminder, setCustomReminder] = useState(false);

  useEffect(() => {
    if (!request) return;
    const base = existing
      ? { ...existing, subtasks: existing.subtasks.map((s) => ({ ...s })) }
      : { ...EMPTY, ...request.initial };
    setD(base);
    setNewSub('');
    setCustomReminder(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const s = state.settings;

  const dueDate = d.due ? dayKey(new Date(d.due)) : '';
  const dueTime = d.due && d.hasTime ? `${pad(new Date(d.due).getHours())}:${pad(new Date(d.due).getMinutes())}` : '';

  const setDueDate = (key: string) => {
    if (!key) return set({ due: null, hasTime: false });
    const day = fromDayKey(key);
    const at = d.hasTime && dueTime ? atTime(day, dueTime) : atTime(day, '12:00');
    set({ due: at.toISOString() });
  };
  const setDueTime = (hhmm: string) => {
    const day = d.due ? new Date(d.due) : new Date();
    if (!hhmm) return set({ hasTime: false, due: atTime(day, '12:00').toISOString() });
    set({ due: atTime(day, hhmm).toISOString(), hasTime: true });
  };

  const now = new Date();
  const presets: { label: string; at: Date }[] = [
    { label: '⚡ In 10 min', at: new Date(now.getTime() + 10 * 60000) },
    { label: '⏱️ In 1 hour', at: new Date(now.getTime() + 60 * 60000) },
    ...(now.getHours() < 20 ? [{ label: '🌙 Tonight 8 PM', at: atTime(now, '20:00') }] : []),
    { label: `🌅 Tomorrow ${formatTime(atTime(now, s.defaultReminder))}`, at: atTime(addDays(now, 1), s.defaultReminder) },
  ];
  if (d.due) {
    const due = new Date(d.due);
    const onDue = d.hasTime ? due : atTime(due, s.defaultReminder);
    if (onDue > now) presets.push({ label: d.hasTime ? '📅 At due time' : `📅 Due day ${formatTime(onDue)}`, at: onDue });
    if (d.hasTime) {
      const before = new Date(due.getTime() - 30 * 60000);
      if (before > now) presets.push({ label: '⏳ 30 min before', at: before });
    }
  }

  const save = () => {
    const title = d.title.trim();
    if (!title) {
      showSnack('Give your task a name first ✏️');
      return;
    }
    const payload = { ...d, title, subtasks: d.subtasks.filter((x) => x.title.trim()) };
    if (payload.repeat.kind !== 'none' && !payload.due) payload.due = atTime(new Date(), '12:00').toISOString();
    if (existing) updateTask(existing.id, payload);
    else {
      addTask(payload);
      showSnack(`Added! Worth ${XP_BY_PRIORITY[payload.priority]} XP ✨`);
    }
    onClose();
  };

  const addSub = () => {
    const t = newSub.trim();
    if (!t) return;
    set({ subtasks: [...d.subtasks, { id: uid(), title: t, done: false }] });
    setNewSub('');
  };

  const prio: { p: Priority; label: string; color: string }[] = [
    { p: 'low', label: 'Low', color: 'var(--low)' },
    { p: 'medium', label: 'Medium', color: 'var(--medium)' },
    { p: 'high', label: 'High 🔥', color: 'var(--high)' },
  ];

  return (
    <>
      <Sheet open={!!request} onClose={onClose}>
        <h2>{existing ? 'Edit task' : 'New task ✨'}</h2>

        <div className="field">
          <input
            className="input title-input"
            placeholder="What do you want to do?"
            value={d.title}
            autoFocus={!existing}
            onChange={(e) => set({ title: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </div>

        <div className="field">
          <span className="field-label">Priority</span>
          <div className="prio-row">
            {prio.map((p) => (
              <button key={p.p} className={d.priority === p.p ? 'on' : ''} style={{ ['--pc' as string]: p.color }} onClick={() => set({ priority: p.p })}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Category</span>
          <div className="chips">
            <button className={`chip ${!d.categoryId ? 'on' : ''}`} onClick={() => set({ categoryId: null })}>
              None
            </button>
            {state.categories.map((c) => (
              <button
                key={c.id}
                className={`chip ${d.categoryId === c.id ? 'on' : ''}`}
                style={{ ['--chip' as string]: c.color }}
                onClick={() => set({ categoryId: c.id })}
              >
                {c.emoji} {c.name}
              </button>
            ))}
            <button className="chip" onClick={() => setCatOpen(true)}>
              ➕ New
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label">Due</span>
          <div className="row">
            <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={{ flex: 1.3 }} />
            <input className="input" type="time" value={dueTime} disabled={!d.due} onChange={(e) => setDueTime(e.target.value)} style={{ flex: 1 }} />
          </div>
          <div className="chips" style={{ marginTop: 8 }}>
            {[
              ['Today', 0],
              ['Tomorrow', 1],
              ['Next week', 7],
            ].map(([l, n]) => (
              <button key={l} className={`chip ${dueDate === dayKey(addDays(now, n as number)) ? 'on' : ''}`} onClick={() => setDueDate(dayKey(addDays(now, n as number)))}>
                {l}
              </button>
            ))}
            {d.due && (
              <button className="chip" onClick={() => set({ due: null, hasTime: false })}>
                ✖ Clear
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Reminder {d.reminderAt && <span style={{ textTransform: 'none', color: 'var(--a)' }}>· {friendlyDue(d.reminderAt, true)}</span>}</span>
          <div className="chips wrap">
            {presets.map((p) => (
              <button
                key={p.label}
                className={`chip ${d.reminderAt && Math.abs(new Date(d.reminderAt).getTime() - p.at.getTime()) < 60000 ? 'on' : ''}`}
                onClick={() => {
                  set({ reminderAt: p.at.toISOString() });
                  setCustomReminder(false);
                }}
              >
                {p.label}
              </button>
            ))}
            <button className={`chip ${customReminder ? 'on' : ''}`} onClick={() => setCustomReminder(true)}>
              🛠️ Custom
            </button>
            {d.reminderAt && (
              <button className="chip" onClick={() => set({ reminderAt: null })}>
                🔕 None
              </button>
            )}
          </div>
          {customReminder && (
            <input
              className="input"
              type="datetime-local"
              value={toLocalInput(d.reminderAt)}
              onChange={(e) => set({ reminderAt: fromLocalInput(e.target.value) })}
              style={{ marginTop: 6 }}
            />
          )}
        </div>

        <div className="field">
          <span className="field-label">Repeat</span>
          <div className="chips wrap">
            {REPEATS.map((r) => (
              <button
                key={r.kind}
                className={`chip ${d.repeat.kind === r.kind ? 'on' : ''}`}
                onClick={() => set({ repeat: { kind: r.kind, days: r.kind === 'custom' ? d.repeat.days || [new Date().getDay()] : undefined } })}
              >
                {r.label}
              </button>
            ))}
          </div>
          {d.repeat.kind === 'custom' && (
            <div className="days-row">
              {WEEKDAYS_SHORT.map((w, i) => {
                const on = d.repeat.days?.includes(i);
                return (
                  <button
                    key={w}
                    className={on ? 'on' : ''}
                    onClick={() => {
                      const days = new Set(d.repeat.days || []);
                      if (on) days.delete(i);
                      else days.add(i);
                      set({ repeat: { kind: 'custom', days: [...days].sort() } });
                    }}
                  >
                    {w[0]}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="field">
          <span className="field-label">
            Subtasks {d.subtasks.length > 0 && `· ${d.subtasks.filter((x) => x.done).length}/${d.subtasks.length}`}
          </span>
          {d.subtasks.map((st) => (
            <div key={st.id} className={`subtask ${st.done ? 'done' : ''}`}>
              <button
                className={`mini-check ${st.done ? 'on' : ''}`}
                onClick={() => set({ subtasks: d.subtasks.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)) })}
              >
                {st.done ? '✓' : ''}
              </button>
              <input
                className="s-title"
                style={{ border: 0, background: 'transparent', outline: 0, minWidth: 0 }}
                value={st.title}
                onChange={(e) => set({ subtasks: d.subtasks.map((x) => (x.id === st.id ? { ...x, title: e.target.value } : x)) })}
              />
              <button className="muted" onClick={() => set({ subtasks: d.subtasks.filter((x) => x.id !== st.id) })} aria-label="Remove subtask">
                ✖
              </button>
            </div>
          ))}
          <div className="row" style={{ marginTop: 8 }}>
            <input
              className="input"
              placeholder="Add a step…"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addSub()}
            />
            <button className="icon-btn grad" onClick={addSub} aria-label="Add subtask">
              +
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label">Notes</span>
          <textarea className="input" placeholder="Anything else to remember?" value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
        </div>

        <div className="sheet-actions">
          {existing && (
            <button
              className="btn danger"
              aria-label="Delete task"
              onClick={() => {
                onClose();
                deleteTask(existing.id);
              }}
            >
              🗑️
            </button>
          )}
          {existing && !existing.completed && (
            <button
              className="btn"
              onClick={() => {
                updateTask(existing.id, { ...d, title: d.title.trim() || existing.title });
                onClose();
                setTimeout(() => toggleComplete(existing.id), 150);
              }}
            >
              ✅ Done
            </button>
          )}
          <button className="btn primary" onClick={save}>
            {existing ? 'Save' : 'Add task'}
          </button>
        </div>
      </Sheet>
      <CategorySheet
        open={catOpen}
        onClose={() => setCatOpen(false)}
        onCreated={(id) => {
          set({ categoryId: id });
        }}
      />
    </>
  );
}
