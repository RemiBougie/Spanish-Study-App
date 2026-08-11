import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';

import {
  deleteVocab,
  insertVocab,
  listVocab,
  updateVocab,
} from '../db/vocab';
import type { VocabEntry } from '../db/types';
import { useTutorLlm } from '../llm/TutorLlmContext';
import { translateSpanishWithLlm } from '../services/translateSpanish';
import { colors } from '../theme/colors';

type Draft = {
  id?: number;
  spanish: string;
  meaning: string;
  notes: string;
};

const emptyDraft = (): Draft => ({
  spanish: '',
  meaning: '',
  notes: '',
});

export function WordBankScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const llm = useTutorLlm();
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [editorOpen, setEditorOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [translating, setTranslating] = useState(false);

  const refresh = useCallback(async () => {
    setEntries(await listVocab(db));
  }, [db]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!editorOpen) {
      setKeyboardHeight(0);
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [editorOpen]);

  const closeEditor = () => {
    Keyboard.dismiss();
    setEditorOpen(false);
    setDraft(emptyDraft());
  };

  const openCreate = () => {
    setDraft(emptyDraft());
    setEditorOpen(true);
  };

  const openEdit = (entry: VocabEntry) => {
    setDraft({
      id: entry.id,
      spanish: entry.spanish,
      meaning: entry.meaning,
      notes: entry.notes ?? '',
    });
    setEditorOpen(true);
  };

  const onSave = async () => {
    if (!draft.spanish.trim() || !draft.meaning.trim()) {
      Alert.alert('Missing fields', 'Spanish word and meaning are required.');
      return;
    }

    if (draft.id != null) {
      await updateVocab(db, draft.id, draft.spanish, draft.meaning, draft.notes);
    } else {
      await insertVocab(db, draft.spanish, draft.meaning, draft.notes);
    }

    closeEditor();
    await refresh();
  };

  const onTranslate = async () => {
    if (!draft.spanish.trim()) {
      Alert.alert('Spanish needed', 'Type a Spanish word or phrase first.');
      return;
    }
    if (!llm.isReady) {
      Alert.alert('Model not ready', 'Wait for the on-device model to finish loading.');
      return;
    }
    if (translating || llm.isGenerating) return;

    setTranslating(true);
    Keyboard.dismiss();
    try {
      const meaning = await translateSpanishWithLlm(llm.generate, draft.spanish);
      setDraft((current) => ({ ...current, meaning }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Translation failed';
      Alert.alert('Translation failed', message);
    } finally {
      setTranslating(false);
    }
  };

  const onDelete = (entry: VocabEntry) => {
    Alert.alert('Delete word', `Remove “${entry.spanish}”?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await deleteVocab(db, entry.id);
            await refresh();
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Text style={styles.title}>Word bank</Text>
        <Text style={styles.subtitle}>
          Saved words persist. The tutor randomly pulls a few into each conversation turn.
        </Text>
        <Pressable style={styles.addButton} onPress={openCreate}>
          <Text style={styles.addButtonText}>Add word</Text>
        </Pressable>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>No words yet. Add Spanish terms you want to practice.</Text>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => openEdit(item)}>
            <View style={styles.cardBody}>
              <Text style={styles.spanish}>{item.spanish}</Text>
              <Text style={styles.meaning}>{item.meaning}</Text>
              {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
            </View>
            <Pressable onPress={() => onDelete(item)} hitSlop={8}>
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          </Pressable>
        )}
      />

      <Modal visible={editorOpen} animationType="slide" transparent onRequestClose={closeEditor}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={closeEditor} />
            <View
              style={[
                styles.modalSheet,
                {
                  marginBottom: keyboardHeight,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <Text style={styles.modalTitle}>
                {draft.id != null ? 'Edit word' : 'Add word'}
              </Text>
              <Text style={styles.hint}>
                Type Spanish, tap Translate, check the meaning, then Save.
              </Text>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
                style={styles.modalScroll}
              >
                <TextInput
                  style={styles.input}
                  value={draft.spanish}
                  onChangeText={(spanish) => setDraft((current) => ({ ...current, spanish }))}
                  placeholder="Spanish word or phrase"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  editable={!translating}
                />
                <TextInput
                  style={styles.input}
                  value={draft.meaning}
                  onChangeText={(meaning) => setDraft((current) => ({ ...current, meaning }))}
                  placeholder="Meaning / English (or tap Translate)"
                  placeholderTextColor={colors.muted}
                  editable={!translating}
                />
                <TextInput
                  style={[styles.input, styles.notesInput]}
                  value={draft.notes}
                  onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
                  placeholder="Notes (optional)"
                  placeholderTextColor={colors.muted}
                  multiline
                  editable={!translating}
                />
              </ScrollView>

              <Pressable
                style={[
                  styles.translateButton,
                  (!draft.spanish.trim() || !llm.isReady || translating || llm.isGenerating) &&
                    styles.translateButtonDisabled,
                ]}
                onPress={() => void onTranslate()}
                disabled={
                  !draft.spanish.trim() || !llm.isReady || translating || llm.isGenerating
                }
              >
                {translating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.translateButtonText}>
                    {!llm.isReady
                      ? 'Model loading…'
                      : draft.spanish.trim()
                        ? 'Translate with LLM'
                        : 'Enter Spanish to translate'}
                  </Text>
                )}
              </Pressable>

              <View style={styles.modalActions}>
                <Pressable style={styles.secondaryButton} onPress={closeEditor}>
                  <Text style={styles.secondaryButtonText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.addButton, translating && styles.translateButtonDisabled]}
                  onPress={() => void onSave()}
                  disabled={translating}
                >
                  <Text style={styles.addButtonText}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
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
  addButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  list: {
    padding: 16,
    gap: 10,
    flexGrow: 1,
  },
  empty: {
    color: colors.muted,
    marginTop: 24,
    lineHeight: 22,
    fontSize: 15,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  spanish: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
  meaning: {
    fontSize: 15,
    color: colors.ink,
  },
  notes: {
    fontSize: 13,
    color: colors.muted,
  },
  delete: {
    color: colors.danger,
    fontWeight: '600',
    fontSize: 13,
  },
  modalRoot: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: '92%',
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 8,
  },
  hint: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 18,
    marginBottom: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.background,
    marginBottom: 12,
  },
  translateButton: {
    alignSelf: 'stretch',
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    minHeight: 48,
  },
  translateButtonDisabled: {
    opacity: 0.45,
  },
  translateButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginBottom: 4,
  },
  secondaryButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryButtonText: {
    color: colors.ink,
    fontWeight: '600',
  },
});
