import type { AppState, Priority } from '../types';
import { addDays, dayKey, daysBetween, fromDayKey } from './dates';

/* ---------- XP & levels ---------- */

export const XP_BY_PRIORITY: Record<Priority, number> = { low: 10, medium: 20, high: 35 };

/** Total XP needed to reach `level` (level 1 = 0 XP). */
export function xpForLevel(level: number): number {
  const n = level - 1;
  return 50 * n + 25 * n * (n + 1);
}

export function levelInfo(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  return { level, into: xp - floor, needed: ceil - floor, progress: (xp - floor) / (ceil - floor) };
}

export const LEVEL_TITLES = [
  'Fresh Starter', 'Task Tamer', 'List Lover', 'Checkbox Champ', 'Focus Fox',
  'Momentum Maker', 'Productivity Pro', 'Habit Hero', 'Goal Getter', 'Time Wizard',
  'Legend of Done',
];
export const levelTitle = (level: number) => LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

/* ---------- Streaks ---------- */

/**
 * Called on app open and before every completion. If days were missed, it spends
 * streak freezes to cover them, or resets the streak if there aren't enough.
 * Returns how many freezes were spent.
 */
export function rollStreak(s: AppState, today = dayKey()): number {
  const st = s.streak;
  if (!st.lastDay || st.current === 0) return 0;
  const missed = daysBetween(st.lastDay, today) - 1;
  if (missed <= 0) return 0;
  if (st.freezes >= missed) {
    st.freezes -= missed;
    st.freezesUsed += missed;
    st.lastDay = dayKey(addDays(fromDayKey(today), -1));
    return missed;
  }
  st.current = 0;
  return 0;
}

/** Register a completion today. Returns true if a new streak freeze was earned. */
export function bumpStreak(s: AppState, today = dayKey()): boolean {
  rollStreak(s, today);
  const st = s.streak;
  if (st.lastDay === today && st.current > 0) return false;
  const yesterday = dayKey(addDays(fromDayKey(today), -1));
  st.current = st.lastDay === yesterday && st.current > 0 ? st.current + 1 : 1;
  st.lastDay = today;
  st.best = Math.max(st.best, st.current);
  if (st.current % 7 === 0 && st.freezes < 3) {
    st.freezes += 1;
    return true;
  }
  return false;
}

/** Streak as it should be displayed right now (0 if already broken). */
export function liveStreak(s: AppState): number {
  const st = s.streak;
  if (!st.lastDay) return 0;
  const gap = daysBetween(st.lastDay, dayKey());
  if (gap <= 1) return st.current;
  return gap - 1 <= st.freezes ? st.current : 0;
}

/* ---------- Achievements ---------- */

export interface Achievement {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  /** current / target used for progress bars */
  progress: (s: AppState) => [number, number];
}

const usedCategories = (s: AppState) =>
  new Set(s.tasks.filter((t) => t.categoryId).map((t) => t.categoryId)).size;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', emoji: '🌱', title: 'First Task', desc: 'Complete your very first task', progress: (s) => [s.stats.totalCompleted, 1] },
  { id: 'ten', emoji: '🔟', title: 'Getting Going', desc: 'Complete 10 tasks', progress: (s) => [s.stats.totalCompleted, 10] },
  { id: 'fifty', emoji: '🚀', title: 'Fifty Strong', desc: 'Complete 50 tasks', progress: (s) => [s.stats.totalCompleted, 50] },
  { id: 'hundred', emoji: '💯', title: 'Centurion', desc: 'Complete 100 tasks', progress: (s) => [s.stats.totalCompleted, 100] },
  { id: 'fivehundred', emoji: '👑', title: 'Task Royalty', desc: 'Complete 500 tasks', progress: (s) => [s.stats.totalCompleted, 500] },
  { id: 'streak3', emoji: '🔥', title: 'On Fire', desc: 'Reach a 3-day streak', progress: (s) => [s.streak.best, 3] },
  { id: 'streak7', emoji: '⚡', title: 'Week Warrior', desc: 'Reach a 7-day streak', progress: (s) => [s.streak.best, 7] },
  { id: 'streak30', emoji: '🌋', title: 'Unstoppable', desc: 'Reach a 30-day streak', progress: (s) => [s.streak.best, 30] },
  { id: 'earlybird', emoji: '🐦', title: 'Early Bird', desc: 'Complete a task before 8 AM', progress: (s) => [s.stats.earlyBird, 1] },
  { id: 'nightowl', emoji: '🦉', title: 'Night Owl', desc: 'Complete a task after 10 PM', progress: (s) => [s.stats.nightOwl, 1] },
  { id: 'perfect', emoji: '🌈', title: 'Perfect Day', desc: "Finish all of today's tasks (3+)", progress: (s) => [s.stats.perfectDays.length, 1] },
  { id: 'perfect7', emoji: '💎', title: 'Flawless', desc: 'Have 7 perfect days', progress: (s) => [s.stats.perfectDays.length, 7] },
  { id: 'organizer', emoji: '🗂️', title: 'Organizer', desc: 'Use 5 different categories', progress: (s) => [usedCategories(s), 5] },
  { id: 'creator', emoji: '🎨', title: 'Creator', desc: 'Make your own category', progress: (s) => [s.categories.filter((c) => !c.builtIn).length, 1] },
  { id: 'planner', emoji: '⏰', title: 'Planner', desc: 'Set reminders on 10 tasks', progress: (s) => [s.stats.remindersSet, 10] },
  { id: 'comeback', emoji: '🦸', title: 'Comeback', desc: 'Return after 3+ days away and finish a task', progress: (s) => [s.stats.comeback ? 1 : 0, 1] },
  { id: 'highfive', emoji: '🎯', title: 'Big Fish', desc: 'Complete 25 high-priority tasks', progress: (s) => [s.stats.highDone, 25] },
  { id: 'checklist', emoji: '✅', title: 'Checklist Pro', desc: 'Tick off 20 subtasks', progress: (s) => [s.stats.subtasksDone, 20] },
  { id: 'frozen', emoji: '🧊', title: 'Cool Head', desc: 'Earn a streak freeze', progress: (s) => [s.streak.freezes + s.streak.freezesUsed, 1] },
  { id: 'level5', emoji: '⭐', title: 'Rising Star', desc: 'Reach level 5', progress: (s) => [levelInfo(s.xp).level, 5] },
  { id: 'level10', emoji: '🌟', title: 'Superstar', desc: 'Reach level 10', progress: (s) => [levelInfo(s.xp).level, 10] },
];

/** Unlocks any newly earned badges, returns them. */
export function checkAchievements(s: AppState): Achievement[] {
  const fresh: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (s.badges[a.id]) continue;
    const [cur, target] = a.progress(s);
    if (cur >= target) {
      s.badges[a.id] = new Date().toISOString();
      fresh.push(a);
    }
  }
  return fresh;
}

/* ---------- Themes ---------- */

export interface Theme {
  id: string;
  name: string;
  emoji: string;
  unlockLevel: number;
  a: string; // gradient start / primary
  b: string; // gradient end
  c: string; // accent
}

export const THEMES: Theme[] = [
  { id: 'grape', name: 'Grape Soda', emoji: '🍇', unlockLevel: 1, a: '#7c3aed', b: '#ec4899', c: '#f59e0b' },
  { id: 'ocean', name: 'Ocean Breeze', emoji: '🌊', unlockLevel: 1, a: '#2563eb', b: '#06b6d4', c: '#f97316' },
  { id: 'mint', name: 'Mint Fresh', emoji: '🌿', unlockLevel: 1, a: '#059669', b: '#22d3ee', c: '#f43f5e' },
  { id: 'candy', name: 'Cotton Candy', emoji: '🍭', unlockLevel: 3, a: '#ec4899', b: '#f97316', c: '#8b5cf6' },
  { id: 'sunshine', name: 'Sunshine', emoji: '🌞', unlockLevel: 5, a: '#f59e0b', b: '#ef4444', c: '#0ea5e9' },
  { id: 'galaxy', name: 'Galaxy', emoji: '🌌', unlockLevel: 8, a: '#4f46e5', b: '#c026d3', c: '#22d3ee' },
  { id: 'aurora', name: 'Aurora', emoji: '🦄', unlockLevel: 12, a: '#10b981', b: '#8b5cf6', c: '#f472b6' },
];

/* ---------- Quotes (original lines) ---------- */

export const QUOTES = [
  'Small steps every day add up to big wins.',
  'Done is better than perfect. Tick it off!',
  'You don’t have to do it all. Just do the next thing.',
  'Future you will say thank you for today.',
  'One task at a time is still moving forward.',
  'Start where you are. Use what you have.',
  'Progress, not perfection.',
  'A little effort now saves a lot of stress later.',
  'Make today so good that yesterday gets jealous.',
  'Your only competition is who you were yesterday.',
  'Momentum loves a first step.',
  'Big dreams, tiny tasks, daily wins.',
  'Focus on the next five minutes.',
  'Checking boxes is a superpower.',
  'Be proud of how far you’ve come.',
  'Every checkmark is a high five to yourself.',
  'Plan it, do it, celebrate it.',
  'Slow progress is still progress.',
  'You’ve got this — one tap at a time.',
  'Clear list, clear mind.',
];

export function quoteOfTheDay(): string {
  const k = dayKey();
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return QUOTES[h % QUOTES.length];
}
