import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import * as Speech from 'expo-speech';

import { HISTORY_CHAR_BUDGET } from '../constants/contextBudget';
import { insertMessage, listMessages } from '../db/messages';
import type { Message } from '../db/types';
import { buildTutorPrompt } from '../services/promptBuilder';
import { generateTutorReplyStub } from '../services/tutorStub';
import { colors } from '../theme/colors';

export function ChatScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('History capped at ~' + HISTORY_CHAR_BUDGET + ' characters');
  const [speakReplies, setSpeakReplies] = useState(false);

  const refresh = useCallback(async () => {
    setMessages(await listMessages(db));
  }, [db]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onSend = async () => {
    const text = draft.trim();
    if (!text || busy) return;

    setBusy(true);
    setDraft('');
    try {
      await insertMessage(db, 'user', text);
      await refresh();

      const prompt = await buildTutorPrompt(db);
      const vocabNote =
        prompt.vocabUsed.length > 0
          ? `Vocab in play: ${prompt.vocabUsed.map((v) => v.spanish).join(', ')}`
          : 'Word bank empty — add words to practice them in chat.';
      setStatus(vocabNote);

      const reply = await generateTutorReplyStub({
        userMessage: text,
        systemPrompt: prompt.system,
      });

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
      keyboardVerticalOffset={88}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Text style={styles.title}>Conversación</Text>
        <Text style={styles.subtitle}>{status}</Text>
        <Pressable
          onPress={() => setSpeakReplies((value) => !value)}
          style={[styles.chip, speakReplies && styles.chipActive]}
        >
          <Text style={[styles.chipText, speakReplies && styles.chipTextActive]}>
            {speakReplies ? 'TTS on' : 'TTS off'}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Write in English or Spanish. Your local tutor will reply here. History auto-trims by
            character volume so the on-device model stays small.
          </Text>
        }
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

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Say something…"
          placeholderTextColor={colors.muted}
          editable={!busy}
          multiline
        />
        <Pressable
          style={[styles.send, (!draft.trim() || busy) && styles.sendDisabled]}
          onPress={() => void onSend()}
          disabled={!draft.trim() || busy}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.sendText}>Send</Text>
          )}
        </Pressable>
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
  chip: {
    alignSelf: 'flex-start',
    marginTop: 4,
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
  sendDisabled: {
    opacity: 0.45,
  },
  sendText: {
    color: '#fff',
    fontWeight: '700',
  },
});
