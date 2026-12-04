import { registerPlugin } from '@capacitor/core';
import { isNative } from './notify';

/** Tiny native plugin (android/app/src/main/java/.../TadaSystemPlugin.java). */
interface TadaSystemPlugin {
  isIgnoringBatteryOptimizations(): Promise<{ value: boolean }>;
  requestIgnoreBatteryOptimizations(): Promise<void>;
  openAppSettings(): Promise<void>;
}

const TadaSystem = registerPlugin<TadaSystemPlugin>('TadaSystem');

export async function batteryUnrestricted(): Promise<boolean | null> {
  if (!isNative) return null;
  try {
    return (await TadaSystem.isIgnoringBatteryOptimizations()).value;
  } catch {
    return null;
  }
}

export async function askBatteryUnrestricted(): Promise<void> {
  if (!isNative) return;
  try {
    await TadaSystem.requestIgnoreBatteryOptimizations();
  } catch {
    await openAppSettings();
  }
}

export async function openAppSettings(): Promise<void> {
  if (!isNative) return;
  try {
    await TadaSystem.openAppSettings();
  } catch (e) {
    console.warn(e);
  }
}
