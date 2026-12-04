import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './notify';
import { dayKey } from '../logic/dates';

export async function tap(enabled: boolean, kind: 'light' | 'success' | 'warn' = 'light') {
  if (!enabled) return;
  try {
    if (kind === 'success') await Haptics.notification({ type: NotificationType.Success });
    else if (kind === 'warn') await Haptics.notification({ type: NotificationType.Warning });
    else await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* haptics not available */
  }
}

let ctx: AudioContext | null = null;
/** A short, cheerful two-note chime made with WebAudio (no audio files needed). */
export function chime(enabled: boolean, big = false) {
  if (!enabled) return;
  try {
    ctx = ctx || new AudioContext();
    const notes = big ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      const t = ctx!.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  } catch {
    /* audio not available */
  }
}

/** Saves a backup file. On the phone it opens the share sheet (save to Files, Drive, email...). */
export async function exportBackup(json: string): Promise<string> {
  const name = `tada-backup-${dayKey()}.json`;
  if (isNative) {
    const res = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Ta-da backup', text: 'My Ta-da tasks backup', url: res.uri, dialogTitle: 'Save your backup' });
    return name;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return name;
}
