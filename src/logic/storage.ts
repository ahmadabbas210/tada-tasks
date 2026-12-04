import { Preferences } from '@capacitor/preferences';
import type { AppState, Category, Task } from '../types';

const KEY = 'tada-state-v1';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'personal', name: 'Personal', emoji: '🏡', color: '#8b5cf6', builtIn: true },
  { id: 'work', name: 'Work', emoji: '💼', color: '#3b82f6', builtIn: true },
  { id: 'health', name: 'Health', emoji: '💪', color: '#10b981', builtIn: true },
  { id: 'shopping', name: 'Shopping', emoji: '🛒', color: '#f59e0b', builtIn: true },
  { id: 'study', name: 'Study', emoji: '📚', color: '#ec4899', builtIn: true },
];

export function defaultState(): AppState {
  return {
    version: 1,
    tasks: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    settings: {
      mode: 'system',
      themeId: 'grape',
      defaultReminder: '09:00',
      dailySummary: true,
      summaryTime: '08:00',
      sound: true,
      haptics: true,
      onboarded: false,
    },
    xp: 0,
    streak: { current: 0, best: 0, lastDay: null, freezes: 0, freezesUsed: 0 },
    stats: {
      totalCompleted: 0,
      byDay: {},
      earlyBird: 0,
      nightOwl: 0,
      perfectDays: [],
      highDone: 0,
      comeback: false,
      remindersSet: 0,
      subtasksDone: 0,
      lastOpenDay: null,
    },
    badges: {},
    nextNid: 1,
  };
}

/** Fills in any fields missing from older saves or imported backups. */
export function normalize(raw: unknown): AppState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  const state: AppState = {
    ...base,
    ...r,
    version: 1,
    settings: { ...base.settings, ...(r.settings || {}) },
    streak: { ...base.streak, ...(r.streak || {}) },
    stats: { ...base.stats, ...(r.stats || {}) },
    badges: { ...(r.badges || {}) },
    categories: Array.isArray(r.categories) && r.categories.length ? r.categories : base.categories,
    tasks: Array.isArray(r.tasks) ? r.tasks : [],
  };
  state.tasks = state.tasks.map((t): Task => ({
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
    ...(t as Partial<Task>),
  }) as Task);
  const maxNid = state.tasks.reduce((m, t) => Math.max(m, t.nid || 0), 0);
  state.nextNid = Math.max(state.nextNid || 1, maxNid + 1);
  state.tasks.forEach((t) => {
    if (!t.nid) t.nid = state.nextNid++;
  });
  return state;
}

export function isBackup(raw: unknown): boolean {
  return !!raw && typeof raw === 'object' && Array.isArray((raw as AppState).tasks) && 'settings' in (raw as object);
}

export async function loadState(): Promise<AppState> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    return value ? normalize(JSON.parse(value)) : defaultState();
  } catch {
    return defaultState();
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    await Preferences.set({ key: KEY, value: JSON.stringify(state) });
  } catch (e) {
    console.error('Saving failed', e);
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
