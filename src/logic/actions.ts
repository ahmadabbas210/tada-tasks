import type { AppState, Task } from '../types';
import { dayKey, daysBetween } from './dates';
import { advanceRepeating } from './recurrence';
import { XP_BY_PRIORITY, bumpStreak, checkAchievements, levelInfo, type Achievement } from './game';
import { uid } from './storage';

export interface CompletionEvents {
  xp: number;
  levelUp: number | null;
  badges: Achievement[];
  freezeEarned: boolean;
  perfectDay: boolean;
  repeated: boolean;
}

export function newTask(state: AppState, partial: Partial<Task> & { title: string }): Task {
  return {
    id: uid(),
    nid: state.nextNid++,
    notes: '',
    priority: 'medium',
    categoryId: null,
    due: null,
    hasTime: false,
    reminderAt: null,
    repeat: { kind: 'none' },
    subtasks: [],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
    xpAwarded: 0,
    ...partial,
  };
}

export function isDueToday(t: Task, today = dayKey()): boolean {
  return !!t.due && dayKey(new Date(t.due)) === today;
}

/** Mutates `s`. Marks the task done and applies XP, streak, stats and badges. */
export function completeTask(s: AppState, id: string, now = new Date()): CompletionEvents | null {
  const idx = s.tasks.findIndex((t) => t.id === id);
  if (idx < 0 || s.tasks[idx].completed) return null;
  const task = s.tasks[idx];
  const today = dayKey(now);
  const levelBefore = levelInfo(s.xp).level;
  const lastDay = s.streak.lastDay;

  const subBonus = task.subtasks.filter((x) => x.done).length * 2;
  const xp = XP_BY_PRIORITY[task.priority] + Math.min(subBonus, 20);
  s.xp += xp;

  let repeated = false;
  if (task.repeat.kind !== 'none') {
    // Keep a completed copy for history, roll the original forward.
    const done: Task = {
      ...task,
      id: uid(),
      nid: s.nextNid++,
      completed: true,
      completedAt: now.toISOString(),
      reminderAt: null,
      repeat: { kind: 'none' },
      xpAwarded: xp,
      subtasks: task.subtasks.map((x) => ({ ...x })),
    };
    const next = advanceRepeating(task, now);
    s.tasks[idx] = { ...task, ...next, subtasks: task.subtasks.map((x) => ({ ...x, done: false })) };
    s.tasks.splice(idx + 1, 0, done);
    repeated = true;
  } else {
    s.tasks[idx] = { ...task, completed: true, completedAt: now.toISOString(), xpAwarded: xp };
  }

  // stats
  const st = s.stats;
  st.totalCompleted += 1;
  st.byDay[today] = (st.byDay[today] || 0) + 1;
  const h = now.getHours();
  if (h >= 4 && h < 8) st.earlyBird += 1;
  if (h >= 22 || h < 4) st.nightOwl += 1;
  if (task.priority === 'high') st.highDone += 1;
  if (lastDay && daysBetween(lastDay, today) >= 4) st.comeback = true;

  const freezeEarned = bumpStreak(s, today);

  // perfect day: everything due today is done
  const dueToday = s.tasks.filter((t) => isDueToday(t, today));
  const perfectDay = dueToday.length > 0 && dueToday.every((t) => t.completed) && !s.tasks.some((t) => !t.completed && t.due && dayKey(new Date(t.due)) < today);
  if (perfectDay && dueToday.length >= 3 && !st.perfectDays.includes(today)) st.perfectDays.push(today);

  const levelAfter = levelInfo(s.xp).level;
  const badges = checkAchievements(s);
  return { xp, levelUp: levelAfter > levelBefore ? levelAfter : null, badges, freezeEarned, perfectDay, repeated };
}

/** Mutates `s`. Moves a completed task back to the list and takes back its XP. */
export function uncompleteTask(s: AppState, id: string): void {
  const t = s.tasks.find((x) => x.id === id);
  if (!t || !t.completed) return;
  s.xp = Math.max(0, s.xp - (t.xpAwarded || 0));
  const k = t.completedAt ? dayKey(new Date(t.completedAt)) : null;
  s.stats.totalCompleted = Math.max(0, s.stats.totalCompleted - 1);
  if (k && s.stats.byDay[k]) s.stats.byDay[k] -= 1;
  t.completed = false;
  t.completedAt = null;
  t.xpAwarded = 0;
}
