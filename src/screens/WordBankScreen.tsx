import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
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
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [editorOpen, setEditorOpen] = useState(false);

  const refresh = useCallback(async () => {
    setEntries(await listVocab(db));
  }, [db]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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

    setEditorOpen(false);
    setDraft(emptyDraft());
    await refresh();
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

      <Modal visible={editorOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.modalTitle}>{draft.id != null ? 'Edit word' : 'Add word'}</Text>
            <TextInput
              style={styles.input}
              value={draft.spanish}
              onChangeText={(spanish) => setDraft((current) => ({ ...current, spanish }))}
              placeholder="Spanish"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              value={draft.meaning}
              onChangeText={(meaning) => setDraft((current) => ({ ...current, meaning }))}
              placeholder="Meaning / English"
              placeholderTextColor={colors.muted}
            />
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={draft.notes}
              onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
              placeholder="Notes (optional)"
              placeholderTextColor={colors.muted}
              multiline
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => {
                  setEditorOpen(false);
                  setDraft(emptyDraft());
                }}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.addButton} onPress={() => void onSave()}>
                <Text style={styles.addButtonText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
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
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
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
  },
  notesInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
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
