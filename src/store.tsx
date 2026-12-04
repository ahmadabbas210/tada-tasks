import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, Category, Settings, Task } from './types';
import { defaultState, isBackup, loadState, normalize, saveState, uid } from './logic/storage';
import { completeTask, newTask, uncompleteTask, type CompletionEvents } from './logic/actions';
import { THEMES, checkAchievements, rollStreak, type Achievement } from './logic/game';
import { dayKey, daysBetween } from './logic/dates';
import { initNotifications, syncNotifications } from './native/notify';
import { chime, tap } from './native/device';

export type Celebration =
  | { kind: 'badge'; badge: Achievement }
  | { kind: 'perfect' }
  | { kind: 'level'; level: number }
  | { kind: 'freeze' };

export interface Snack {
  id: number;
  text: string;
  undo?: () => void;
}

interface Store {
  state: AppState;
  ready: boolean;
  celebrations: Celebration[];
  dismissCelebration: () => void;
  snack: Snack | null;
  showSnack: (text: string, undo?: () => void) => void;
  hideSnack: () => void;
  addTask: (partial: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleComplete: (id: string) => void;
  toggleSubtask: (taskId: string, subId: string) => void;
  snooze: (id: string, minutes?: number) => void;
  addCategory: (c: Omit<Category, 'id'>) => Category;
  deleteCategory: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  importBackup: (raw: unknown) => boolean;
  resetProgress: (everything: boolean) => void;
  openTaskId: string | null;
  setOpenTaskId: (id: string | null) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}

const clone = (s: AppState): AppState => structuredClone(s);
let notifInitDone = false;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(defaultState);
  const [ready, setReady] = useState(false);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const [snack, setSnack] = useState<Snack | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const readyRef = useRef(false);
  const queue = useRef<(() => void)[]>([]);

  /** Apply a mutation to a copy of the state; returns whatever the mutator returns. */
  const mutate = useCallback(<R,>(fn: (draft: AppState) => R): R => {
    const draft = clone(stateRef.current);
    const result = fn(draft);
    stateRef.current = draft;
    setState(draft);
    return result;
  }, []);

  const showSnack = useCallback((text: string, undo?: () => void) => {
    setSnack({ id: Date.now() + Math.random(), text, undo });
  }, []);
  const hideSnack = useCallback(() => setSnack(null), []);

  const restore = useCallback((snapshot: AppState) => {
    stateRef.current = snapshot;
    setState(snapshot);
  }, []);

  const celebrate = useCallback((ev: CompletionEvents) => {
    const list: Celebration[] = [];
    if (ev.perfectDay) list.push({ kind: 'perfect' });
    if (ev.levelUp) list.push({ kind: 'level', level: ev.levelUp });
    ev.badges.forEach((b) => list.push({ kind: 'badge', badge: b }));
    if (ev.freezeEarned) list.push({ kind: 'freeze' });
    if (list.length) setCelebrations((c) => [...c, ...list]);
  }, []);

  const doComplete = useCallback(
    (id: string, fromNotification = false) => {
      const before = stateRef.current;
      const ev = mutate((d) => completeTask(d, id));
      if (!ev) return;
      const s = stateRef.current.settings;
      tap(s.haptics, 'success');
      chime(s.sound, ev.perfectDay || ev.badges.length > 0);
      celebrate(ev);
      if (!fromNotification) {
        showSnack(`+${ev.xp} XP${ev.repeated ? ' · next one scheduled 🔁' : ' · nice! 🎉'}`, () => {
          restore(before);
          setCelebrations([]);
        });
      }
    },
    [mutate, celebrate, showSnack, restore],
  );

  const snooze = useCallback(
    (id: string, minutes = 10) => {
      mutate((d) => {
        const t = d.tasks.find((x) => x.id === id);
        if (t) t.reminderAt = new Date(Date.now() + minutes * 60000).toISOString();
      });
    },
    [mutate],
  );

  // Initial load
  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await loadState();
      if (!alive) return;
      const today = dayKey();
      const used = rollStreak(loaded, today);
      if (used > 0) setCelebrations((c) => [...c, { kind: 'freeze' }]);
      const prevOpen = loaded.stats.lastOpenDay;
      loaded.stats.lastOpenDay = today;
      // Badge check for older saves
      const fresh = checkAchievements(loaded);
      stateRef.current = loaded;
      setState(loaded);
      setReady(true);
      readyRef.current = true;
      queue.current.splice(0).forEach((fn) => fn());
      if (fresh.length) setCelebrations((c) => [...c, ...fresh.map((b) => ({ kind: 'badge' as const, badge: b }))]);
      if (prevOpen && daysBetween(prevOpen, today) >= 3) {
        showSnack('Welcome back! 👋 Finish a task to earn the Comeback badge');
      }
    })();
    return () => {
      alive = false;
    };
  }, [showSnack]);

  // Notification listeners (registered once). Actions that arrive before the
  // saved data is loaded (app cold-started from a notification) are queued.
  const handlers = useRef({ doComplete, snooze });
  handlers.current = { doComplete, snooze };
  useEffect(() => {
    if (notifInitDone) return;
    notifInitDone = true;
    const whenReady = (fn: () => void) => (readyRef.current ? fn() : queue.current.push(fn));
    initNotifications({
      onDone: (id) => whenReady(() => handlers.current.doComplete(id, true)),
      onSnooze: (id) => whenReady(() => handlers.current.snooze(id, 10)),
      onOpen: (id) => whenReady(() => id && setOpenTaskId(id)),
    });
  }, []);

  // Persist + resync reminders whenever state changes
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => saveState(state), 150);
    syncNotifications(state);
    return () => clearTimeout(t);
  }, [state, ready]);

  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      celebrations,
      dismissCelebration: () => setCelebrations((c) => c.slice(1)),
      snack,
      showSnack,
      hideSnack,
      openTaskId,
      setOpenTaskId,
      addTask: (partial) => {
        const task = mutate((d) => {
          const t = newTask(d, partial);
          d.tasks.unshift(t);
          if (t.reminderAt) d.stats.remindersSet += 1;
          checkAchievements(d);
          return t;
        });
        tap(stateRef.current.settings.haptics);
        return task;
      },
      updateTask: (id, patch) => {
        const fresh = mutate((d) => {
          const t = d.tasks.find((x) => x.id === id);
          if (!t) return [];
          if (patch.reminderAt && patch.reminderAt !== t.reminderAt && !t.reminderAt) d.stats.remindersSet += 1;
          if (patch.subtasks) {
            const wasDone = new Set(t.subtasks.filter((x) => x.done).map((x) => x.id));
            d.stats.subtasksDone += patch.subtasks.filter((x) => x.done && !wasDone.has(x.id)).length;
          }
          Object.assign(t, patch);
          return checkAchievements(d);
        });
        if (fresh.length) setCelebrations((c) => [...c, ...fresh.map((b) => ({ kind: 'badge' as const, badge: b }))]);
      },
      deleteTask: (id) => {
        const before = stateRef.current;
        const title = before.tasks.find((t) => t.id === id)?.title ?? 'Task';
        mutate((d) => {
          d.tasks = d.tasks.filter((t) => t.id !== id);
        });
        tap(stateRef.current.settings.haptics, 'warn');
        showSnack(`Deleted “${title.length > 24 ? title.slice(0, 24) + '…' : title}”`, () => restore(before));
      },
      toggleComplete: (id) => {
        const t = stateRef.current.tasks.find((x) => x.id === id);
        if (!t) return;
        if (t.completed) {
          const before = stateRef.current;
          mutate((d) => uncompleteTask(d, id));
          showSnack('Moved back to your list', () => restore(before));
        } else doComplete(id);
      },
      toggleSubtask: (taskId, subId) => {
        const fresh = mutate((d) => {
          const t = d.tasks.find((x) => x.id === taskId);
          const sub = t?.subtasks.find((x) => x.id === subId);
          if (!sub) return [];
          sub.done = !sub.done;
          if (sub.done) d.stats.subtasksDone += 1;
          return checkAchievements(d);
        });
        tap(stateRef.current.settings.haptics);
        if (fresh.length) setCelebrations((c) => [...c, ...fresh.map((b) => ({ kind: 'badge' as const, badge: b }))]);
      },
      snooze,
      addCategory: (c) => {
        const cat = { ...c, id: uid() };
        const fresh = mutate((d) => {
          d.categories.push(cat);
          return checkAchievements(d);
        });
        if (fresh.length) setCelebrations((x) => [...x, ...fresh.map((b) => ({ kind: 'badge' as const, badge: b }))]);
        return cat;
      },
      deleteCategory: (id) =>
        mutate((d) => {
          d.categories = d.categories.filter((c) => c.id !== id);
          d.tasks.forEach((t) => {
            if (t.categoryId === id) t.categoryId = null;
          });
        }),
      setSettings: (patch) =>
        mutate((d) => {
          d.settings = { ...d.settings, ...patch };
        }),
      importBackup: (raw) => {
        if (!isBackup(raw)) return false;
        const next = normalize(raw);
        next.settings.onboarded = true;
        restore(next);
        return true;
      },
      resetProgress: (everything) => {
        if (everything) {
          const fresh = defaultState();
          fresh.settings = { ...stateRef.current.settings, themeId: 'grape' };
          restore(fresh);
          return;
        }
        mutate((d) => {
          const base = defaultState();
          d.xp = 0;
          d.streak = base.streak;
          d.stats = { ...base.stats, lastOpenDay: dayKey() };
          d.badges = {};
          const theme = THEMES.find((t) => t.id === d.settings.themeId);
          if (!theme || theme.unlockLevel > 1) d.settings.themeId = 'grape';
        });
      },
    }),
    [state, ready, celebrations, snack, openTaskId, mutate, showSnack, hideSnack, doComplete, snooze, restore],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
