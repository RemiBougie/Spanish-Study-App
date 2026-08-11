# Spanish Tutor

Personal Spanish conversation tutor for Android (Samsung Galaxy S21 FE). Expo + on-device SQLite. Local LLM comes next; chat currently uses a stub reply so you can exercise history purge and the word bank.

## Prerequisites

- Node.js LTS
- Android Studio (SDK + platform tools)
- Phone on **Android 13+**

### Enable USB debugging (Samsung One UI)

You were looking at **Accessibility** debug options. USB debugging lives under system Developer options:

1. **Settings → About phone → Software information**
2. Tap **Build number** seven times until it says developer mode is on
3. Back to **Settings → Developer options** (sometimes under System)
4. Turn on **USB debugging**
5. Plug into your Mac and tap **Allow** on the phone

## Run (UI / stub tutor)

```bash
npm start
```

Then press `a` for Android emulator, or scan with Expo Go for JS-only testing of chat + word bank.

Once the on-device LLM is wired in, you will need a **development build** (`npx expo run:android`) — Expo Go cannot load ExecuTorch.

## What’s in this foundation

- **Chat** tab: messages stored in SQLite; oldest rows purged when character volume exceeds the budget
- **Words** tab: CRUD word bank; a random sample is included in the tutor prompt builder each turn
- **TTS toggle**: uses `expo-speech` (on-device synthesis when the engine supports it)
- Stub assistant reply until ExecuTorch is integrated
