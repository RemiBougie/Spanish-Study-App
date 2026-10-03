import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { HISTORY_CHAR_BUDGET } from '../constants/contextBudget';
import { TUTOR_MODELS, type TutorModelId } from '../constants/models';
import { useTutorLlm } from '../llm/TutorLlmContext';
import { colors } from '../theme/colors';

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const llm = useTutorLlm();
  const [switching, setSwitching] = useState(false);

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

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12), paddingBottom: 32 },
      ]}
    >
      <Text style={styles.title}>Settings</Text>

      <Text style={styles.sectionTitle}>Tutor model</Text>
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
        Conversation history is trimmed to roughly {HISTORY_CHAR_BUDGET} characters before each
        reply, and a small random sample of your word bank is injected into the prompt.
      </Text>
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
  footNote: {
    fontSize: 13,
    color: colors.muted,
  },
});
