import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import * as Speech from 'expo-speech';

import {
  DIFFICULTY_OPTIONS,
  type Difficulty,
} from '../constants/difficulty';
import { insertMessage, listMessages } from '../db/messages';
import { getDifficulty, setDifficulty } from '../db/settings';
import type { Message } from '../db/types';
import { useTutorLlm, type LlmMessage } from '../llm/TutorLlmContext';
import { buildTutorPrompt } from '../services/promptBuilder';
import { sanitizeModelReply } from '../services/sanitizeReply';
import { colors } from '../theme/colors';

export function ChatScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const llm = useTutorLlm();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyboardLift, setKeyboardLift] = useState(0);
  const [difficulty, setDifficultyState] = useState<Difficulty>('medium');
  const [status, setStatus] = useState(
    'Ready',
  );
  const [speakReplies, setSpeakReplies] = useState(false);
  const stopRequested = useRef(false);

  const refresh = useCallback(async () => {
    setMessages(await listMessages(db));
  }, [db]);

  // Also reloads after history is cleared from Settings.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    void (async () => {
      setDifficultyState(await getDifficulty(db));
    })();
  }, [db]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (event) => {
      // Lift the composer above the keyboard; tab bar already occupies part of that space.
      setKeyboardLift(Math.max(0, event.endCoordinates.height - tabBarHeight));
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardLift(0);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [tabBarHeight]);

  useEffect(() => {
    if (llm.error) {
      setStatus(llm.error.message);
      return;
    }
    if (llm.provider === 'cloud') {
      setStatus(
        llm.isReady
          ? `${llm.activeLabel} ready`
          : 'Add your Anthropic API key in Settings to chat with Claude',
      );
      return;
    }
    if (!llm.isReady) {
      const pct = Math.round((llm.downloadProgress || 0) * 100);
      setStatus(
        pct > 0 && pct < 100
          ? `Downloading ${llm.activeLabel}… ${pct}%`
          : `Preparing ${llm.activeLabel}…`,
      );
      return;
    }
    setStatus(`${llm.activeLabel} ready on-device`);
  }, [llm.activeLabel, llm.downloadProgress, llm.error, llm.isReady, llm.provider]);

  const modelBusy = busy || llm.isGenerating || !llm.isReady;

  const listFooter = useMemo(() => {
    const streaming = sanitizeModelReply(llm.response);
    if (!llm.isGenerating || !streaming) return null;
    return (
      <View style={[styles.bubble, styles.assistantBubble]}>
        <Text style={[styles.bubbleText, styles.assistantBubbleText]}>{streaming}</Text>
      </View>
    );
  }, [llm.isGenerating, llm.response]);

  const onChangeDifficulty = async (next: Difficulty) => {
    setDifficultyState(next);
    await setDifficulty(db, next);
  };

  const onStop = () => {
    stopRequested.current = true;
    llm.interrupt();
  };

  const onSend = async () => {
    const text = draft.trim();
    if (!text || modelBusy || !llm.isReady) return;

    stopRequested.current = false;
    setBusy(true);
    setDraft('');
    Keyboard.dismiss();
    try {
      await insertMessage(db, 'user', text);
      await refresh();

      const prompt = await buildTutorPrompt(db, llm.historyBudget);
      const vocabNote =
        prompt.vocabUsed.length > 0
          ? `Vocab in play: ${prompt.vocabUsed.map((v) => v.spanish).join(', ')}`
          : 'Word bank empty — add words to practice them in chat.';
      setStatus(`${vocabNote} · ${prompt.difficulty}`);

      const llmMessages: LlmMessage[] = [
        { role: 'system', content: prompt.system },
        ...prompt.history
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .map((message) => ({
            role: message.role as 'user' | 'assistant',
            content: message.content,
          })),
      ];

      const reply = sanitizeModelReply(await llm.generate(llmMessages));
      if (!reply) {
        if (stopRequested.current) {
          setStatus('Stopped');
          return;
        }
        throw new Error('Model returned an empty reply');
      }
      await insertMessage(db, 'assistant', reply);
      await refresh();

      if (speakReplies) {
        Speech.stop();
        Speech.speak(reply, { language: 'es-ES' });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong';
      setStatus(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={tabBarHeight}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Text style={styles.title}>Conversación</Text>
        <Text style={styles.subtitle}>{status}</Text>
        {llm.provider === 'local' && !llm.isReady && !llm.error ? (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(4, Math.round((llm.downloadProgress || 0) * 100))}%` },
              ]}
            />
          </View>
        ) : null}
        <View style={styles.chipRow}>
          {DIFFICULTY_OPTIONS.map((option) => {
            const active = difficulty === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => void onChangeDifficulty(option.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setSpeakReplies((value) => !value)}
            style={[styles.chip, speakReplies && styles.chipActive]}
          >
            <Text style={[styles.chipText, speakReplies && styles.chipTextActive]}>
              {speakReplies ? 'TTS on' : 'TTS off'}
            </Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        ListEmptyComponent={
          <Text style={styles.empty}>
            Write in English or Spanish. Choose the on-device model or Claude Haiku in Settings.
            History auto-trims by character volume.
          </Text>
        }
        ListFooterComponent={listFooter}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === 'user' ? styles.userBubble : styles.assistantBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                item.role === 'user' ? styles.userBubbleText : styles.assistantBubbleText,
              ]}
            >
              {item.content}
            </Text>
          </View>
        )}
      />

      <View
        style={[
          styles.composer,
          {
            paddingBottom: Math.max(insets.bottom, 12) + keyboardLift,
          },
        ]}
      >
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder={
            llm.isReady
              ? 'Say something…'
              : llm.provider === 'cloud'
                ? 'Add an API key in Settings…'
                : 'Waiting for model…'
          }
          placeholderTextColor={colors.muted}
          editable={!modelBusy}
          multiline
        />
        {llm.isGenerating ? (
          <Pressable style={[styles.send, styles.stop]} onPress={onStop}>
            <Text style={styles.sendText}>Stop</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.send, (!draft.trim() || modelBusy) && styles.sendDisabled]}
            onPress={() => void onSend()}
            disabled={!draft.trim() || modelBusy}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.sendText}>Send</Text>}
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 18,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.border,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.accent,
  },
  list: {
    padding: 16,
    gap: 10,
    flexGrow: 1,
  },
  empty: {
    color: colors.muted,
    lineHeight: 22,
    fontSize: 15,
    marginTop: 24,
  },
  bubble: {
    maxWidth: '88%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    marginBottom: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.userBubble,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.assistantBubble,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userBubbleText: {
    color: '#fff',
  },
  assistantBubbleText: {
    color: colors.ink,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.background,
    color: colors.ink,
    fontSize: 16,
  },
  send: {
    minWidth: 72,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
  },
  stop: {
    backgroundColor: colors.danger,
  },
  sendDisabled: {
    opacity: 0.45,
  },
  sendText: {
    color: '#fff',
    fontWeight: '700',
  },
});
