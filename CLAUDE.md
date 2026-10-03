@AGENTS.md

# Spanish Tutor

Personal Expo (React Native + TypeScript) Spanish conversation tutor for Remi's Samsung Galaxy S21 FE. Sideload only, no Play Store. Formerly developed in Cursor (`.cursor/rules/spanish-tutor-architecture.mdc` holds the original rules; this file supersedes it).

## Stack
- Expo SDK 57, React Native 0.86, new architecture, `minSdkVersion` 33. **Development builds only**: ExecuTorch needs native code, so Expo Go cannot run the app.
- Local LLM via `react-native-executorch` + `react-native-executorch-expo-resource-fetcher`. Models are downloaded to the phone on first use.
- Persistence: `expo-sqlite` (`messages`, `vocab`, `settings` tables).
- TTS: `expo-speech` (toggle in Chat). STT is not implemented yet.
- Navigation: `@react-navigation/bottom-tabs` with Chat, Words and Settings tabs.

## Commands
- First install, phone on USB: `npx expo run:android`
- Day to day: `npx expo start --dev-client`. Rebuild natively only when native dependencies change.
- Type check: `npx tsc --noEmit`. There is no test runner or linter configured.
- Android SDK is at `/Users/remi/Library/Android/sdk`. If the build reports "SDK location not found", make sure the gitignored `android/local.properties` contains `sdk.dir=/Users/remi/Library/Android/sdk`, or export `ANDROID_HOME`.
- A device showing `unauthorized` means the USB debugging prompt needs accepting (use Developer options, not Accessibility).

## Architecture
- `App.tsx`: `SQLiteProvider` (runs `migrateDatabase`), then `TutorLlmProvider`, then the tab navigator.
- `src/llm/TutorLlmContext.tsx`: wraps `useLLM`. The selected model id is read from the `settings` table; `useLLM` runs with `preventLoad` until it is read, so the default is never loaded needlessly. Exposes `activeModel`, `selectModel`, `generate`, `isReady`, `isGenerating`, `response` and `downloadProgress`. Screens use `useTutorLlm()`, never `useLLM` directly.
- `src/constants/models.ts`: the three selectable models (default `llama-1b`; alternates `qwen25-1_5b`, `qwen3-1_7b`). Exactly one is loaded at a time.
- `src/constants/contextBudget.ts`: `HISTORY_CHAR_BUDGET` (3000 chars) and `VOCAB_INJECTION_LIMIT` (8 words).
- `src/constants/tutorPrompt.ts` and `difficulty.ts`: system prompt and the easy/medium/hard instructions.
- `src/services/promptBuilder.ts`: system prompt + difficulty + random vocab sample + stored history.
- `src/services/sanitizeReply.ts`: strips Qwen3 `<think>` blocks. Run **all** model output through `sanitizeModelReply`, including in new features.
- `src/services/translateSpanish.ts`: one-shot LLM translation used by the word bank editor.
- `src/db/*`: SQL helpers per table. `insertMessage` purges the oldest messages beyond the character budget after every insert. `settings.ts` stores `difficulty` and `model`.
- `src/screens/*`: `ChatScreen` (also has difficulty chips and the TTS toggle), `WordBankScreen` (CRUD plus Translate), `SettingsScreen` (model switcher). Colors come from `src/theme/colors.ts`.

## Product rules
- Freeform conversation tutor. No flashcards, SRS or drills unless explicitly requested.
- Editable word bank. Inject only a small random sample into the system prompt each turn, and keep history small.
- No cloud chat APIs for the tutor.
- Microphone only while the app is in use. No background listening or foreground mic service. Prefer on-device STT when available, since the default may send audio to Google.

## Gotchas
- The LLM context is tiny by design (on-device 1–2B models). Do not enlarge history or prompt blocks without checking RAM.
- `generate` is shared by Chat and Word bank translation, so guard against concurrent calls by checking `isGenerating`.
- Per `AGENTS.md`, read the v57 Expo docs before writing Expo code; APIs differ from older SDKs.
- Several files are uncommitted work in progress from Cursor (Settings tab, model switching, sanitizer). Check `git status` before assuming a clean base.
