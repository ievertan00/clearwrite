# ClearWrite for Android

[简体中文](README.zh.md)

The Android app has its **own mobile-first interface** (`apps/mobile`). It is not a scaled-down copy of the desktop Web client: the layout system, components, navigation and screens were built independently for one-handed phone use. Its **colour palette follows the desktop ClearWrite Design System** — cool slate canvas, white cards, obsidian primary actions and brand green, plus a dark variant derived from the same hues (`apps/mobile/src/styles.css`). No desktop CSS or components are imported. Only colour values and the Local Runtime HTTP API are shared, so learning records and model settings stay identical to the desktop workspace.

This is a **development companion**, not a standalone or production-distributed Android app. A WebView shell (`apps/android`) loads the mobile build from `http://127.0.0.1:5173/mobile/` through ADB reverse. The device-side port is fixed; the host Runtime port may be random. The computer must be running ClearWrite while the app is in use. Do not expose the Runtime to LAN to connect the APK.

## What's in the app

- **Today** — due-review count, quick starts, 7-day activity, recent records and connection status.
- **Write** — Refine (correction / more natural / why / remember, save to Handbook, follow-up into Ask) and Express (two-way Chinese ↔ English), with paste, share, copy, read-aloud and auto-saved drafts.
- **Ask** — multi-turn usage questions, saved notes, read/delete, language choice.
- **Words** — lookup, saved-word library with filters and history, and the full four-rating spaced-review session.
- **Practice** — sentence production with difficulty/style/context filters, progressive hints, evaluation and reference answers. Open Practice log from Practice or My learning to browse saved entries, share an individual entry, or export Markdown through Android's document picker (up to 8 MB).
- **My learning** — overview and growth metrics, Handbook with filters, saved Coach reports and explanations (read and export Markdown), saved notes.
- **Settings** — language, theme, haptics, model profiles, Markdown paths and runtime status.

Mobile-only behaviour: five-destination bottom bar with a raised Ask action, full-screen focus modes, bottom sheets, pull-to-refresh, offline cache of the last learning state, drafts that survive a WebView reload, safe-area/inset handling, bottom bar hiding while the keyboard is open, Android Back navigation, system dark-mode sync, native haptics, clipboard, system TTS with a Runtime TTS fallback, screen-on control, and a **Share to ClearWrite** (`ACTION_SEND text/plain`) entry that opens text directly in the composer. A native connection panel with **Retry** appears when the Local Runtime is unreachable.

## Build and run

Use PowerShell 7, JDK 17, Android SDK Platform 36, Build Tools 36.0.0 and Platform Tools. Set `ANDROID_HOME` to the SDK directory and make `adb` available on PATH. The app supports Android 8.0 and newer.

From the repository root, with the project's normal `.env` configured:

```powershell
npm ci
npm run android:build
npm run client:build
npm run web:start
```

`npm run client:build` builds **both** clients: desktop into `apps/web/dist/` and mobile into `apps/web/dist/mobile/`. Running only `web:build` is not enough — it clears `dist/` and the phone would get no `/mobile/` build. Keep the runtime bound to `127.0.0.1` and note the port on the `Ready on` line.

Connect a phone with USB debugging enabled, approve the computer on the phone, or start an emulator. In a second terminal:

```powershell
adb devices -l
adb install -r apps\android\build\ClearWrite-debug.apk
npm run android:connect
```

The command discovers the current Runtime port from its database lock, verifies health and the mobile build, then sets ADB reverse. For several devices, use `npm run android:connect -- --serial DEVICE_SERIAL` (and `adb -s DEVICE_SERIAL install ...`). After a Runtime restart or USB reconnect, rerun the command and tap **Retry**. Port `5173` on Android is fixed; no host-port rebuild is needed.

### Wireless debugging over Wi-Fi

Wireless debugging with a pairing code requires Android 11 or newer. Connect the phone and computer to the same Wi-Fi network and keep the Local Runtime running on the computer.

1. On the phone, open **Developer options → Wireless debugging** and turn it on. If this computer is already listed under **Paired devices**, skip to step 3.
2. Tap **Pair device with pairing code** and leave the dialog open. Replace `PHONE_IP` and `PAIRING_PORT` with the values from the dialog, then enter the six-digit code at the PowerShell prompt. Type the address as one argument, with no space after the colon.

   ```powershell
   adb pair PHONE_IP:PAIRING_PORT
   ```

3. Run `adb devices -l`. If the phone already shows `device`, continue to step 4. Otherwise, use the connection address on the **Wireless debugging** main screen. If that screen only shows an IP address, run `adb mdns services` and use the address on the phone's `_adb-tls-connect._tcp` line. The `_adb-tls-pairing._tcp` line is for `adb pair`.

   ```powershell
   adb connect PHONE_IP:CONNECTION_PORT
   adb devices -l
   ```

4. Once the phone shows `device`, install the APK and set up ADB reverse from the repository root. If multiple devices are listed, use the `-s` and `--serial` options above with the device identifier from `adb devices -l`.

   ```powershell
   adb install -r apps\android\build\ClearWrite-debug.apk
   npm run android:connect
   ```

Open **ClearWrite** on the phone. If `adb install` reports `no devices/emulators found`, return to step 3 and confirm the phone is connected. If neither the main screen nor `adb mdns services` shows a connection port, confirm both devices are on the same Wi-Fi, toggle wireless debugging on the phone, and check again. You can use the USB steps above if the port still does not appear. After a wireless reconnect, rerun `npm run android:connect` and tap **Retry** if needed. [Android wireless debugging guide](https://developer.android.com/tools/adb#connect-to-a-device-over-wi-fi)

### UI development without rebuilding

Terminal 1 starts the Local Runtime (API on `IGT_DEV_API_PORT`, default `18964`) and the desktop Vite server:

```powershell
npm run web:dev
```

Terminal 2 starts the mobile Vite server (default port `5174`, API proxied to `18964`):

```powershell
npm run mobile:dev
```

Then forward to the mobile Vite port instead of the runtime port:

```powershell
adb reverse tcp:5173 tcp:5174
```

Use `IGT_MOBILE_PORT` / `IGT_DEV_API_PORT` in `.env` to change those ports. Frontend edits hot-reload; Android shell edits still require `npm run android:build` and reinstalling the APK.

### Checks

```powershell
npm run mobile:typecheck
npm run test:mobile-app
```

`test:mobile-app` verifies `/mobile/` static routing, renders all 12 screens at 320/360/390/430 px (no horizontal overflow, ≥44 px navigation targets, WCAG 2.5.8 target minimum, 16 px text fields), and checks dark mode, safe-area insets, keyboard handling, Back navigation, draft persistence and the share bridge. It uses synthetic API payloads only — no database and no model calls.

## Device checks

Confirm the app opens **Today**, then use the bottom bar to visit Write, Ask, Words and Practice, and the top-right avatar for My learning and Settings. Check that Android Back returns to the previous screen, the bottom bar hides while the soft keyboard is open, system dark mode changes the theme, and **Share → ClearWrite** from another app lands in the Write composer. With the app closed, remove forwarding with `adb reverse --remove tcp:5173`, reopen the app to see the connection panel, then run `npm run android:connect` and tap **Retry**. The APK uses a local debug signing key kept in the ignored build directory.
