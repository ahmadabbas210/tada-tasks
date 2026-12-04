import { useMemo, useState } from 'react';
import type { Priority, Task } from '../types';
import { useStore } from '../store';
import { TaskItem } from '../components/TaskItem';
import { Empty } from '../components/ui';
import { addDays, atTime, dayKey, friendlyDay } from '../logic/dates';
import { QUOTES, levelInfo, levelTitle, liveStreak, quoteOfTheDay } from '../logic/game';

type View = 'today' | 'upcoming' | 'all' | 'completed';

const PRIOS: { p: Priority; label: string; color: string }[] = [
  { p: 'high', label: '🔴 High', color: '#ef4444' },
  { p: 'medium', label: '🟠 Medium', color: '#f59e0b' },
  { p: 'low', label: '🟢 Low', color: '#22c55e' },
];

const prioRank = { high: 0, medium: 1, low: 2 };

function sortOpen(a: Task, b: Task) {
  const ad = a.due ? new Date(a.due).getTime() : Infinity;
  const bd = b.due ? new Date(b.due).getTime() : Infinity;
  if (ad !== bd) return ad - bd;
  return prioRank[a.priority] - prioRank[b.priority];
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late? 🌙';
  if (h < 12) return 'Good morning ☀️';
  if (h < 17) return 'Good afternoon 🌤️';
  if (h < 21) return 'Good evening 🌆';
  return 'Good night 🌙';
}

export function TasksScreen({ onNew }: { onNew: (initial?: Partial<Task>) => void }) {
  const { state, addTask, showSnack } = useStore();
  const [view, setView] = useState<View>('today');
  const [quick, setQuick] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [prioFilter, setPrioFilter] = useState<Priority | null>(null);
  const [quote, setQuote] = useState(quoteOfTheDay);
  const [showDoneToday, setShowDoneToday] = useState(true);

  const today = dayKey();
  const lvl = levelInfo(state.xp);
  const streak = liveStreak(state);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.tasks.filter((t) => {
      if (catFilter && t.categoryId !== catFilter) return false;
      if (prioFilter && t.priority !== prioFilter) return false;
      if (q && !(t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q) || t.subtasks.some((s) => s.title.toLowerCase().includes(q)))) return false;
      return true;
    });
  }, [state.tasks, query, catFilter, prioFilter]);

  const searching = query.trim().length > 0;
  const dueKey = (t: Task) => (t.due ? dayKey(new Date(t.due)) : null);

  const groups: { label: string; tasks: Task[]; tone?: 'overdue'; collapsible?: boolean }[] = [];
  if (searching) {
    const open = filtered.filter((t) => !t.completed).sort(sortOpen);
    const done = filtered.filter((t) => t.completed);
    if (open.length) groups.push({ label: 'Matching tasks', tasks: open });
    if (done.length) groups.push({ label: 'Completed', tasks: done });
  } else if (view === 'today') {
    const overdue = filtered.filter((t) => !t.completed && dueKey(t) && dueKey(t)! < today).sort(sortOpen);
    const todays = filtered.filter((t) => !t.completed && dueKey(t) === today).sort(sortOpen);
    const doneToday = filtered.filter((t) => t.completed && t.completedAt && dayKey(new Date(t.completedAt)) === today);
    if (overdue.length) groups.push({ label: 'Overdue', tasks: overdue, tone: 'overdue' });
    if (todays.length) groups.push({ label: 'Today', tasks: todays });
    if (doneToday.length) groups.push({ label: 'Done today', tasks: doneToday, collapsible: true });
  } else if (view === 'upcoming') {
    const up = filtered.filter((t) => !t.completed && dueKey(t) && dueKey(t)! > today).sort(sortOpen);
    const byDay = new Map<string, Task[]>();
    up.forEach((t) => {
      const k = dueKey(t)!;
      byDay.set(k, [...(byDay.get(k) || []), t]);
    });
    byDay.forEach((tasks, k) => groups.push({ label: friendlyDay(k, today), tasks }));
  } else if (view === 'all') {
    const open = filtered.filter((t) => !t.completed).sort(sortOpen);
    const dated = open.filter((t) => t.due);
    const someday = open.filter((t) => !t.due);
    if (dated.length) groups.push({ label: 'Scheduled', tasks: dated });
    if (someday.length) groups.push({ label: 'Anytime', tasks: someday });
  } else {
    const done = filtered
      .filter((t) => t.completed)
      .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime());
    const byDay = new Map<string, Task[]>();
    done.forEach((t) => {
      const k = t.completedAt ? dayKey(new Date(t.completedAt)) : 'Earlier';
      byDay.set(k, [...(byDay.get(k) || []), t]);
    });
    byDay.forEach((tasks, k) => groups.push({ label: k === 'Earlier' ? k : friendlyDay(k, today), tasks }));
  }

  const todayOpen = state.tasks.filter((t) => !t.completed && dueKey(t) && dueKey(t)! <= today).length;
  const todayDone = state.tasks.filter((t) => t.completed && t.completedAt && dayKey(new Date(t.completedAt)) === today).length;

  const quickAdd = () => {
    const title = quick.trim();
    if (!title) return;
    const due = view === 'today' ? atTime(new Date(), '12:00').toISOString() : view === 'upcoming' ? atTime(addDays(new Date(), 1), '12:00').toISOString() : null;
    addTask({ title, due, categoryId: catFilter, priority: prioFilter ?? 'medium' });
    setQuick('');
    if (view === 'completed') setView('all');
    showSnack(due ? `Added to ${view === 'today' ? 'today' : 'tomorrow'} ✨` : 'Added ✨');
  };

  let idx = 0;
  const emptyFor: Record<View, [string, string, string]> = {
    today: todayDone > 0 ? ['🏖️', 'All clear for today!', 'You crushed it. Enjoy the rest of your day.'] : ['🌤️', 'Nothing due today', 'Type above to add your first task, or tap +'],
    upcoming: ['🗓️', 'Nothing coming up', 'Plan ahead by giving tasks a due date.'],
    all: ['🫧', 'Your list is empty', 'Add something you want to get done.'],
    completed: ['🏁', 'No finished tasks yet', 'Complete a task and it will show up here.'],
  };

  return (
    <div className="screen">
      <div className="hero">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <h1>{greeting()}</h1>
            <div className="date">{new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          </div>
          <span className="pill" title="Daily streak">
            <span className="flame">🔥</span> {streak}
            {state.streak.freezes > 0 && <span style={{ marginLeft: 2 }}>🧊{state.streak.freezes}</span>}
          </span>
        </div>
        <div className="row" style={{ marginTop: 14, fontWeight: 800, fontSize: 14 }}>
          <span>
            ⭐ Lv {lvl.level} · {levelTitle(lvl.level)}
          </span>
          <span className="spacer" />
          <span style={{ opacity: 0.9 }}>
            {lvl.into}/{lvl.needed} XP
          </span>
        </div>
        <div className="xpbar">
          <div style={{ width: `${Math.max(3, lvl.progress * 100)}%` }} />
        </div>
        {view === 'today' && todayOpen + todayDone > 0 && (
          <div style={{ marginTop: 10, fontWeight: 800, fontSize: 14, opacity: 0.95 }}>
            {todayOpen === 0 ? '🎉 Everything done today!' : `${todayDone} done · ${todayOpen} to go`}
          </div>
        )}
      </div>

      {view === 'today' && !searching && (
        <div className="card quote" onClick={() => setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)])}>
          <span className="q-emoji">💬</span>
          <span style={{ flex: 1 }}>{quote}</span>
          <span className="muted" style={{ fontSize: 18 }} aria-label="New quote">
            🔀
          </span>
        </div>
      )}

      <div className="quickadd">
        <input
          placeholder={view === 'today' ? 'Add a task for today…' : view === 'upcoming' ? 'Add a task for tomorrow…' : 'Add a task…'}
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
          enterKeyHint="done"
        />
        <button className="icon-btn soft" onClick={() => setSearchOpen((v) => !v)} aria-label="Search and filter">
          🔍
        </button>
        <button className="icon-btn grad" onClick={quick.trim() ? quickAdd : () => onNew()} aria-label="Add task">
          {quick.trim() ? '↵' : '+'}
        </button>
      </div>

      {searchOpen && (
        <>
          <div className="search">
            <span>🔎</span>
            <input autoFocus placeholder="Search tasks, notes, subtasks…" value={query} onChange={(e) => setQuery(e.target.value)} />
            {(query || catFilter || prioFilter) && (
              <button
                className="icon-btn"
                style={{ width: 34, height: 34 }}
                onClick={() => {
                  setQuery('');
                  setCatFilter(null);
                  setPrioFilter(null);
                }}
                aria-label="Clear filters"
              >
                ✖
              </button>
            )}
          </div>
          <div className="chips">
            {PRIOS.map((p) => (
              <button
                key={p.p}
                className={`chip ${prioFilter === p.p ? 'on' : ''}`}
                style={{ ['--chip' as string]: p.color }}
                onClick={() => setPrioFilter(prioFilter === p.p ? null : p.p)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="chips">
            {state.categories.map((c) => (
              <button
                key={c.id}
                className={`chip ${catFilter === c.id ? 'on' : ''}`}
                style={{ ['--chip' as string]: c.color }}
                onClick={() => setCatFilter(catFilter === c.id ? null : c.id)}
              >
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        </>
      )}

      {!searching && (
        <div className="segments">
          {(
            [
              ['today', 'Today'],
              ['upcoming', 'Upcoming'],
              ['all', 'All'],
              ['completed', 'Done'],
            ] as [View, string][]
          ).map(([v, l]) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {l}
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 &&
        (searching ? (
          <Empty emoji="🕵️" title="No matches" text="Try a different word or clear the filters." />
        ) : (
          <Empty emoji={emptyFor[view][0]} title={emptyFor[view][1]} text={emptyFor[view][2]} />
        ))}

      {view === 'today' && !searching && groups.length > 0 && groups.every((g) => g.collapsible) && (
        <Empty emoji="🏖️" title="All clear for today!" text="You crushed it. Enjoy the rest of your day." />
      )}

      {groups.map((g) => (
        <div key={g.label}>
          <div className={`section-label ${g.tone || ''}`} onClick={g.collapsible ? () => setShowDoneToday((v) => !v) : undefined}>
            {g.tone === 'overdue' ? '⚠️ ' : ''}
            {g.label} <span className="count">{g.tasks.length}</span>
            {g.collapsible && <span style={{ marginLeft: 'auto' }}>{showDoneToday ? '▾' : '▸'}</span>}
          </div>
          {(!g.collapsible || showDoneToday) && g.tasks.map((t) => <TaskItem key={t.id} task={t} index={idx++} />)}
        </div>
      ))}

      {groups.length > 0 && view !== 'completed' && (
        <p className="muted" style={{ textAlign: 'center', fontSize: 12.5, fontWeight: 700, marginTop: 18 }}>
          👉 Swipe right to complete · 👈 swipe left to delete
        </p>
      )}
    </div>
  );
}
