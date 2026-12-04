import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { AppState, Task } from '../types';
import { addDays, atTime, dayKey } from '../logic/dates';

export const isNative = Capacitor.isNativePlatform();

const SUMMARY_BASE = 2_000_000_000; // ids above every task nid
const TEST_ID = SUMMARY_BASE + 99;
const MAX_TASK_REMINDERS = 300; // Android allows ~500 alarms per app

export interface NotifyHandlers {
  onDone: (taskId: string) => void;
  onSnooze: (taskId: string) => void;
  onOpen: (taskId: string | null) => void;
}

export type PermissionInfo = { notifications: 'granted' | 'denied' | 'prompt'; exact: 'granted' | 'denied' | 'n/a' };

export async function initNotifications(h: NotifyHandlers): Promise<void> {
  if (!isNative) return;
  try {
    await LocalNotifications.createChannel({
      id: 'reminders',
      name: 'Task reminders',
      description: 'Reminders for your tasks',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: 'reminders_quiet',
      name: 'Task reminders (silent)',
      description: 'Used when sound is off in Ta-da settings',
      importance: 2,
      visibility: 1,
      vibration: false,
    });
    await LocalNotifications.createChannel({
      id: 'summary',
      name: 'Daily summary',
      description: 'Morning overview of your day',
      importance: 3,
      visibility: 1,
    });
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'TASK',
          actions: [
            { id: 'done', title: '✅ Done' },
            { id: 'snooze', title: '⏰ Snooze 10 min' },
          ],
        },
      ],
    });
    await LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      const taskId: string | null = a.notification?.extra?.taskId ?? null;
      if (a.actionId === 'done' && taskId) h.onDone(taskId);
      else if (a.actionId === 'snooze' && taskId) h.onSnooze(taskId);
      else h.onOpen(taskId);
    });
  } catch (e) {
    console.warn('Notification init failed', e);
  }
}

export async function getPermissionInfo(): Promise<PermissionInfo> {
  if (!isNative) {
    const p = typeof Notification === 'undefined' ? 'denied' : Notification.permission;
    return { notifications: p === 'default' ? 'prompt' : (p as 'granted' | 'denied'), exact: 'n/a' };
  }
  const p = await LocalNotifications.checkPermissions();
  let exact: PermissionInfo['exact'] = 'n/a';
  if (Capacitor.getPlatform() === 'android') {
    try {
      const e = await LocalNotifications.checkExactNotificationSetting();
      exact = e.exact_alarm === 'granted' ? 'granted' : 'denied';
    } catch {
      exact = 'n/a';
    }
  }
  const n = p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
  return { notifications: n, exact };
}

/** Asks for notification permission (Android 13+ shows the system dialog). */
export async function requestNotificationPermission(): Promise<PermissionInfo> {
  if (!isNative) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    return getPermissionInfo();
  }
  try {
    await LocalNotifications.requestPermissions();
  } catch (e) {
    console.warn(e);
  }
  return getPermissionInfo();
}

/** Opens the Android "Alarms & reminders" screen for this app. */
export async function openExactAlarmSettings(): Promise<PermissionInfo> {
  if (isNative && Capacitor.getPlatform() === 'android') {
    try {
      await LocalNotifications.changeExactNotificationSetting();
    } catch (e) {
      console.warn(e);
    }
  }
  return getPermissionInfo();
}

function tasksDueOn(state: AppState, key: string): Task[] {
  const today = dayKey();
  return state.tasks.filter((t) => {
    if (t.completed || !t.due) return false;
    const k = dayKey(new Date(t.due));
    // overdue tasks count towards today's summary
    return key === today ? k <= key : k === key;
  });
}

export function buildNotifications(state: AppState, now = new Date()): LocalNotificationSchema[] {
  const out: LocalNotificationSchema[] = [];
  const channelId = state.settings.sound ? 'reminders' : 'reminders_quiet';
  const reminders = state.tasks
    .filter((t) => !t.completed && t.reminderAt && new Date(t.reminderAt).getTime() > now.getTime())
    .sort((a, b) => new Date(a.reminderAt!).getTime() - new Date(b.reminderAt!).getTime())
    .slice(0, MAX_TASK_REMINDERS);

  for (const t of reminders) {
    const cat = state.categories.find((c) => c.id === t.categoryId);
    const open = t.subtasks.filter((s) => !s.done).length;
    const bits = [
      cat ? `${cat.emoji} ${cat.name}` : null,
      t.priority === 'high' ? '🔴 High priority' : null,
      open ? `${open} subtask${open > 1 ? 's' : ''} left` : null,
    ].filter(Boolean);
    out.push({
      id: t.nid,
      title: `⏰ ${t.title}`,
      body: t.notes ? t.notes.slice(0, 120) : bits.join(' · ') || 'Tap to open Ta-da',
      largeBody: t.notes || undefined,
      channelId,
      actionTypeId: 'TASK',
      extra: { taskId: t.id, kind: 'task' },
      smallIcon: 'ic_stat_tada',
      iconColor: '#7c3aed',
      schedule: { at: new Date(t.reminderAt!), allowWhileIdle: true },
      autoCancel: true,
    });
  }

  if (state.settings.dailySummary) {
    for (let i = 0; i < 7; i++) {
      const day = addDays(now, i);
      const at = atTime(day, state.settings.summaryTime);
      if (at.getTime() <= now.getTime()) continue;
      const due = tasksDueOn(state, dayKey(day));
      if (i > 0) {
        // Overdue tasks will also be due that morning
        const overdue = state.tasks.filter((t) => !t.completed && t.due && dayKey(new Date(t.due)) < dayKey(now));
        due.push(...overdue);
      }
      const n = due.length;
      if (n === 0) continue;
      const high = due.filter((t) => t.priority === 'high').length;
      out.push({
        id: SUMMARY_BASE + i,
        title: `☀️ Good morning! You have ${n} task${n === 1 ? '' : 's'} today`,
        body: high ? `${high} high priority — you've got this! 💪` : due.slice(0, 3).map((t) => t.title).join(', '),
        inboxList: due.slice(0, 6).map((t) => `• ${t.title}`),
        channelId: 'summary',
        extra: { kind: 'summary' },
        smallIcon: 'ic_stat_tada',
        iconColor: '#7c3aed',
        schedule: { at, allowWhileIdle: true },
      });
    }
  }
  return out;
}

/* ---------- web fallback (for testing in a browser) ---------- */
let webTimers: number[] = [];
function scheduleWeb(list: LocalNotificationSchema[]) {
  webTimers.forEach((t) => clearTimeout(t));
  webTimers = [];
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  for (const n of list) {
    const ms = new Date(n.schedule!.at!).getTime() - Date.now();
    if (ms > 0 && ms < 24 * 3600 * 1000) {
      webTimers.push(window.setTimeout(() => new Notification(n.title, { body: n.body }), ms));
    }
  }
}

let syncTimer: number | undefined;
let syncing: Promise<void> = Promise.resolve();

/** Cancels every pending notification and schedules fresh ones from the state. */
export function syncNotifications(state: AppState, delay = 400): void {
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    syncing = syncing.then(() => doSync(state)).catch((e) => console.warn('sync failed', e));
  }, delay);
}

async function doSync(state: AppState) {
  const list = buildNotifications(state);
  if (!isNative) {
    scheduleWeb(list);
    return;
  }
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') return;
  const pending = (await LocalNotifications.getPending()).notifications.filter((n) => n.id !== TEST_ID);
  if (pending.length) {
    await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  }
  if (list.length) {
    // Never block scheduling on the exact-alarm setting: fall back to inexact if needed.
    await LocalNotifications.schedule({ notifications: list });
  }
}

export async function sendTestNotification(): Promise<void> {
  const at = new Date(Date.now() + 5000);
  if (!isNative) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setTimeout(() => new Notification('🎉 Ta-da test', { body: 'Reminders are working!' }), 5000);
    }
    return;
  }
  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_ID,
        title: '🎉 Ta-da test',
        body: 'Reminders are working! You can lock your phone and they will still arrive.',
        channelId: 'reminders',
        smallIcon: 'ic_stat_tada',
        iconColor: '#7c3aed',
        schedule: { at, allowWhileIdle: true },
      },
    ],
  });
}
