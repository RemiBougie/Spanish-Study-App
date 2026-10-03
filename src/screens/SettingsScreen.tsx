import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';

import { CLOUD_MODEL_LABEL, type TutorProvider } from '../constants/cloud';
import { CLOUD_HISTORY_CHAR_BUDGET, HISTORY_CHAR_BUDGET } from '../constants/contextBudget';
import { TUTOR_MODELS, type TutorModelId } from '../constants/models';
import { clearMessages } from '../db/messages';
import { useTutorLlm } from '../llm/TutorLlmContext';
import { colors } from '../theme/colors';

export function SettingsScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const llm = useTutorLlm();
  const [switching, setSwitching] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');

  const downloadPct = Math.round((llm.downloadProgress || 0) * 100);
  const busy = switching || llm.isGenerating;

  const applyModel = async (modelId: TutorModelId) => {
    setSwitching(true);
    try {
      await llm.selectModel(modelId);
    } finally {
      setSwitching(false);
    }
  };

  const onSelectProvider = (provider: TutorProvider) => {
    if (provider === llm.provider || busy) return;
    void llm.selectProvider(provider);
  };

  const onSaveKey = async () => {
    if (!keyDraft.trim()) return;
    await llm.setApiKey(keyDraft);
    setKeyDraft('');
  };

  const onRemoveKey = () => {
    Alert.alert('Remove API key?', 'Claude Haiku will stop working until you add a key again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void llm.removeApiKey() },
    ]);
  };

  const onSelect = (modelId: TutorModelId, label: string) => {
    if (modelId === llm.activeModel.id || busy) return;

    Alert.alert(
      'Switch model?',
      `${label} will be loaded and ${llm.activeModel.label} will be unloaded. The first switch downloads the model over Wi-Fi and can take several minutes.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Switch', onPress: () => void applyModel(modelId) },
      ],
    );
  };

  const onClearHistory = () => {
    Alert.alert(
      'Clear chat history?',
      'All saved conversation messages will be deleted. Your word bank and settings are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            void clearMessages(db);
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12), paddingBottom: 32 },
      ]}
    >
      <Text style={styles.title}>Settings</Text>

      <Text style={styles.sectionTitle}>Tutor provider</Text>
      <Pressable
        onPress={() => onSelectProvider('local')}
        disabled={busy}
        style={[styles.card, llm.provider === 'local' && styles.cardActive, busy && styles.cardDisabled]}
      >
        <Text style={[styles.cardTitle, llm.provider === 'local' && styles.cardTitleActive]}>
          On-device model
        </Text>
        <Text style={styles.cardMeta}>Private and offline. Weaker Spanish.</Text>
      </Pressable>
      <Pressable
        onPress={() => onSelectProvider('cloud')}
        disabled={busy}
        style={[styles.card, llm.provider === 'cloud' && styles.cardActive, busy && styles.cardDisabled]}
      >
        <Text style={[styles.cardTitle, llm.provider === 'cloud' && styles.cardTitleActive]}>
          {CLOUD_MODEL_LABEL}
        </Text>
        <Text style={styles.cardMeta}>
          Much better Spanish. Needs internet; your messages and word-bank words are sent to
          Anthropic.
        </Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Anthropic API key</Text>
      <Text style={styles.sectionNote}>
        {llm.hasApiKey
          ? 'A key is saved in this phone’s secure storage.'
          : 'Paste a key from console.anthropic.com. It is stored in secure storage on this phone only.'}
      </Text>
      <TextInput
        style={styles.input}
        value={keyDraft}
        onChangeText={setKeyDraft}
        placeholder={llm.hasApiKey ? 'Replace saved key' : 'sk-ant-…'}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <View style={styles.keyActions}>
        <Pressable
          onPress={() => void onSaveKey()}
          disabled={!keyDraft.trim()}
          style={[styles.saveButton, !keyDraft.trim() && styles.cardDisabled]}
        >
          <Text style={styles.saveButtonText}>Save key</Text>
        </Pressable>
        {llm.hasApiKey ? (
          <Pressable onPress={onRemoveKey} style={styles.dangerButton}>
            <Text style={styles.dangerButtonText}>Remove key</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>On-device model</Text>
      <Text style={styles.sectionNote}>
        Only the selected model is kept in memory. Downloads are cached on this phone, so
        switching back later is instant.
      </Text>

      {TUTOR_MODELS.map((option) => {
        const active = option.id === llm.activeModel.id;
        return (
          <Pressable
            key={option.id}
            onPress={() => onSelect(option.id, option.label)}
            disabled={busy}
            style={[styles.card, active && styles.cardActive, busy && styles.cardDisabled]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, active && styles.cardTitleActive]}>
                {option.label}
              </Text>
              {active ? (
                llm.isReady ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                ) : (
                  <ActivityIndicator size="small" color={colors.accent} />
                )
              ) : null}
            </View>
            <Text style={styles.cardMeta}>
              Download {option.downloadSize} · RAM {option.memory}
            </Text>
            <Text style={styles.cardMeta}>{option.tradeoff}</Text>
            {active ? (
              <Text style={styles.cardStatus}>
                {llm.error
                  ? llm.error.message
                  : llm.isReady
                    ? 'Loaded and ready'
                    : downloadPct > 0 && downloadPct < 100
                      ? `Downloading… ${downloadPct}%`
                      : 'Loading into memory…'}
              </Text>
            ) : null}
          </Pressable>
        );
      })}

      {llm.isGenerating ? (
        <Text style={styles.footNote}>Finish the current reply before switching models.</Text>
      ) : null}

      <Text style={styles.sectionTitle}>Context</Text>
      <Text style={styles.sectionNote}>
        Conversation history is trimmed to roughly{' '}
        {llm.provider === 'cloud' ? CLOUD_HISTORY_CHAR_BUDGET : HISTORY_CHAR_BUDGET} characters
        before each reply, and a small random sample of your word bank is injected into the prompt.
      </Text>
      <Pressable
        onPress={onClearHistory}
        disabled={llm.isGenerating}
        style={[styles.dangerButton, llm.isGenerating && styles.cardDisabled]}
      >
        <Text style={styles.dangerButtonText}>Clear chat history</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 20,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.ink,
  },
  sectionTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  sectionNote: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  card: {
    padding: 14,
    borderRadius: 14,
    gap: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  cardTitleActive: {
    color: colors.accent,
  },
  cardMeta: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  cardStatus: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  dangerButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  dangerButtonText: {
    color: colors.danger,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  keyActions: {
    flexDirection: 'row',
    gap: 10,
  },
  saveButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  footNote: {
    fontSize: 13,
    color: colors.muted,
  },
});
