# Spanish Tutor

Personal Spanish conversation tutor for Android (Samsung Galaxy S21 FE). Expo + on-device SQLite + a switchable local LLM (Llama 3.2 1B SpinQuant, Qwen2.5 1.5B, or Qwen3 1.7B) via ExecuTorch.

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

On **first open**, the app downloads **Llama 3.2 1B SpinQuant** (~1.1 GB) to phone storage. Stay on Wi‑Fi. Later launches use the cached model offline.

The **Settings** tab switches between three models — Llama 3.2 1B SpinQuant, Qwen2.5 1.5B quantized, and Qwen3 1.7B quantized. Only the selected one is loaded in RAM; the others stay on disk once downloaded, so switching back is instant.

## Optional: Claude Haiku

In **Settings**, paste an Anthropic API key (from console.anthropic.com) and choose **Claude Haiku 4.5** as the provider. The key is stored in secure storage on the phone. Requires internet; messages are sent to Anthropic. After adding `expo-secure-store` you must rebuild once with `npx expo run:android`.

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
