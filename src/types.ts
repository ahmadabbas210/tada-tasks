export type Priority = 'low' | 'medium' | 'high';

export type RepeatKind = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom';

export interface Repeat {
  kind: RepeatKind;
  /** 0 = Sunday ... 6 = Saturday, used by 'custom' */
  days?: number[];
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  /** numeric id used for Android notifications */
  nid: number;
  title: string;
  notes: string;
  priority: Priority;
  categoryId: string | null;
  /** ISO string. If hasTime is false only the date part matters. */
  due: string | null;
  hasTime: boolean;
  /** ISO string of when the reminder should fire */
  reminderAt: string | null;
  repeat: Repeat;
  subtasks: Subtask[];
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  xpAwarded: number;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  builtIn?: boolean;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Settings {
  mode: ThemeMode;
  themeId: string;
  defaultReminder: string; // "HH:MM"
  dailySummary: boolean;
  summaryTime: string; // "HH:MM"
  sound: boolean;
  haptics: boolean;
  onboarded: boolean;
}

export interface Streak {
  current: number;
  best: number;
  lastDay: string | null; // YYYY-MM-DD of last day with a completion
  freezes: number;
  freezesUsed: number;
}

export interface Stats {
  totalCompleted: number;
  /** YYYY-MM-DD -> count */
  byDay: Record<string, number>;
  earlyBird: number;
  nightOwl: number;
  perfectDays: string[];
  highDone: number;
  comeback: boolean;
  remindersSet: number;
  subtasksDone: number;
  lastOpenDay: string | null;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  categories: Category[];
  settings: Settings;
  xp: number;
  streak: Streak;
  stats: Stats;
  /** achievement id -> ISO unlock time */
  badges: Record<string, string>;
  nextNid: number;
}
