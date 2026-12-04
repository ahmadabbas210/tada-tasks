# Ta-da! 🎉 A colorful to-do list for Android

A fun, offline to-do app with reminders, streaks, XP, levels, badges and confetti.
Built with React + Vite + TypeScript and wrapped as an Android app with Capacitor.

## Get the app on your phone

Every push to `main` builds a fresh APK on GitHub Actions and publishes it as the
**`latest`** release. On your phone, open this repo's **Releases → latest** and tap **Tada.apk**.

The APK is also attached to each workflow run under **Actions → Build Android APK → Artifacts**
(as a zip).

## Features

- Quick add (type + Enter), full editor with priority, category, due date/time, reminder,
  repeat (daily / weekdays / weekly / monthly / custom days), subtasks and notes
- Today, Upcoming, All, Done views, a month calendar, search and filters
- Swipe right to complete, swipe left to delete, with Undo
- Reminders that fire when the app is closed or the phone is locked, with **Done** and
  **Snooze 10 min** buttons, plus an optional morning summary. Reminders are restored after a reboot.
- XP, levels, daily streak with streak freezes, 21 badges, confetti celebrations, stats charts
- Light/dark mode and 7 color themes (some unlock as you level up)
- Export/import a JSON backup; everything is stored only on the phone

## Developing

```bash
npm install
npm run dev            # open http://localhost:5173 in a browser
npm run android        # build the web app and copy it into the Android project
npm run assets         # regenerate the icon + splash screen from scripts/make-assets.mjs
```

## Signing

Builds are signed with a fixed key stored in the repo secrets `TADA_KEYSTORE_BASE64` and
`TADA_KEYSTORE_PASSWORD`, so each new APK installs as an update without losing your data.
If those secrets are missing, the build still works but uses a temporary key.
