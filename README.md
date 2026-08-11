# Spanish Tutor

Personal Spanish conversation tutor for Android (Samsung Galaxy S21 FE). Expo + on-device SQLite + local Llama 3.2 1B (SpinQuant) via ExecuTorch.

## Important: Expo Go will not work anymore

The local LLM needs native code. After this change you must install a **development build** on the phone with USB — not Expo Go.

## One-time Mac setup

1. Install [Android Studio](https://developer.android.com/studio)
2. Open it once and install the Android SDK + platform tools
3. Ensure `adb` works: `adb version`

## Enable USB debugging (Samsung)

You want **Developer options**, not Accessibility debug settings:

1. **Settings → About phone → Software information**
2. Tap **Build number** seven times
3. **Settings → Developer options → USB debugging** ON
4. Plug into Mac and tap **Allow**

## Install the app + model on your phone

```bash
# From the project root, with the phone plugged in:
npx expo run:android
```

What this does:

1. Generates the native Android project
2. Builds a custom app with ExecuTorch
3. Installs it on the connected S21 FE
4. Starts Metro so JS still hot-reloads

On **first open**, the app downloads **Llama 3.2 1B SpinQuant** (~hundreds of MB) to phone storage. Stay on Wi‑Fi. Later launches use the cached model offline.

## Day-to-day after the first install

```bash
npx expo start --dev-client
```

Open the installed **Spanish Tutor** app on the phone (not Expo Go). It connects to Metro.

Rebuild with `npx expo run:android` again only when native dependencies change.

## What’s included

- **Chat**: on-device LLM replies; history purged by character budget
- **Words**: editable word bank; random sample injected into the tutor prompt
- **TTS toggle**: `expo-speech` (synthesis; STT comes later)
