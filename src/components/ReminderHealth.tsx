import { useCallback, useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { getPermissionInfo, isNative, openExactAlarmSettings, requestNotificationPermission, syncNotifications, type PermissionInfo } from '../native/notify';
import { askBatteryUnrestricted, batteryUnrestricted, openAppSettings } from '../native/system';
import { useStore } from '../store';

export function useReminderHealth() {
  const [perm, setPerm] = useState<PermissionInfo | null>(null);
  const [battery, setBattery] = useState<boolean | null>(null);
  const refresh = useCallback(async () => {
    setPerm(await getPermissionInfo());
    setBattery(await batteryUnrestricted());
  }, []);
  useEffect(() => {
    refresh();
    if (!isNative) return;
    const h = CapApp.addListener('resume', refresh);
    return () => {
      h.then((x) => x.remove());
    };
  }, [refresh]);
  return { perm, battery, refresh, setPerm };
}

function Step({ emoji, title, sub, ok, action, onAction }: { emoji: string; title: string; sub: string; ok: boolean; action: string; onAction: () => void }) {
  return (
    <div className="onb-step">
      <div className="oe">{emoji}</div>
      <div className="ot">
        {title}
        <small>{sub}</small>
      </div>
      {ok ? (
        <span className="ok-badge">✓ On</span>
      ) : !action ? null : (
        <button className="btn primary" style={{ padding: '9px 14px', fontSize: 14 }} onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function ReminderSteps() {
  const { state } = useStore();
  const { perm, battery, refresh, setPerm } = useReminderHealth();
  if (!perm) return null;

  const notifOk = perm.notifications === 'granted';
  return (
    <div>
      <Step
        emoji="🔔"
        title="Notifications"
        sub={
          perm.notifications !== 'denied'
            ? 'So reminders can pop up.'
            : isNative
              ? 'Blocked. Tap Open and turn them on.'
              : 'Blocked in this browser (site settings).'
        }
        ok={notifOk}
        action={perm.notifications === 'denied' ? (isNative ? 'Open' : '') : 'Allow'}
        onAction={async () => {
          if (perm.notifications === 'denied' && isNative) await openAppSettings();
          else {
            const p = await requestNotificationPermission();
            setPerm(p);
            if (p.notifications === 'granted') syncNotifications(state, 0);
          }
        }}
      />
      {perm.exact !== 'n/a' && (
        <Step
          emoji="⏰"
          title="Alarms & reminders"
          sub="Rings at the exact minute, even when locked."
          ok={perm.exact === 'granted'}
          action="Allow"
          onAction={async () => {
            await openExactAlarmSettings();
            refresh();
          }}
        />
      )}
      {battery !== null && (
        <Step
          emoji="🔋"
          title="Unrestricted battery"
          sub="Stops Samsung from putting Ta-da to sleep."
          ok={battery}
          action="Allow"
          onAction={async () => {
            await askBatteryUnrestricted();
            setTimeout(refresh, 800);
          }}
        />
      )}
      {!isNative && (
        <p className="muted" style={{ fontWeight: 700, fontSize: 13, margin: '4px 4px 0' }}>
          You are in a web browser, so reminders only work while this tab is open. Install the Android app for reliable reminders.
        </p>
      )}
    </div>
  );
}
