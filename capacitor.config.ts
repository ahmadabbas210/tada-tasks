import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.tada.tasks',
  appName: 'Ta-da!',
  webDir: 'dist',
  android: {
    backgroundColor: '#7c3aed',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: false,
      backgroundColor: '#7c3aed',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_tada',
      iconColor: '#7c3aed',
    },
  },
};

export default config;
