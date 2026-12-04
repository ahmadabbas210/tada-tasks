import type { Repeat, Task } from '../types';
import { addDays, startOfDay } from './dates';

function stepOnce(d: Date, repeat: Repeat): Date {
  switch (repeat.kind) {
    case 'daily':
      return addDays(d, 1);
    case 'weekly':
      return addDays(d, 7);
    case 'monthly': {
      const r = new Date(d);
      const day = r.getDate();
      r.setDate(1);
      r.setMonth(r.getMonth() + 1);
      const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
      r.setDate(Math.min(day, last));
      return r;
    }
    case 'weekdays': {
      let r = addDays(d, 1);
      while (r.getDay() === 0 || r.getDay() === 6) r = addDays(r, 1);
      return r;
    }
    case 'custom': {
      const days = repeat.days && repeat.days.length ? repeat.days : [d.getDay()];
      let r = addDays(d, 1);
      for (let i = 0; i < 7 && !days.includes(r.getDay()); i++) r = addDays(r, 1);
      return r;
    }
    default:
      return d;
  }
}

/** Returns the next occurrence date after `from` that is not before today. */
export function nextOccurrence(from: Date, repeat: Repeat, now = new Date()): Date {
  let next = stepOnce(from, repeat);
  const today = startOfDay(now);
  let guard = 0;
  while (startOfDay(next) < today && guard++ < 1000) next = stepOnce(next, repeat);
  return next;
}

/** Produces the follow-up copy of a repeating task after it is completed. */
export function advanceRepeating(task: Task, now = new Date()): Pick<Task, 'due' | 'reminderAt'> {
  const base = task.due ? new Date(task.due) : now;
  const next = nextOccurrence(base, task.repeat, now);
  const delta = next.getTime() - base.getTime();
  let reminderAt: string | null = null;
  if (task.reminderAt) {
    let r = new Date(new Date(task.reminderAt).getTime() + delta);
    // If the shifted reminder is already past (rare), push it with the due date.
    if (r.getTime() < now.getTime() && task.due) r = new Date(next.getTime());
    reminderAt = r.toISOString();
  }
  return { due: next.toISOString(), reminderAt };
}

export function repeatLabel(r: Repeat): string {
  switch (r.kind) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return 'Weekdays';
    case 'weekly':
      return 'Every week';
    case 'monthly':
      return 'Every month';
    case 'custom': {
      const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
      return (r.days || []).slice().sort().map((d) => names[d]).join(' ') || 'Custom';
    }
    default:
      return '';
  }
}
