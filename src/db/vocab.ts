import type { SQLiteDatabase } from 'expo-sqlite';

import { VOCAB_INJECTION_LIMIT } from '../constants/contextBudget';
import type { VocabEntry } from './types';

export async function listVocab(db: SQLiteDatabase): Promise<VocabEntry[]> {
  return db.getAllAsync<VocabEntry>(
    `SELECT id, spanish, meaning, notes, created_at, updated_at
     FROM vocab
     ORDER BY updated_at DESC, id DESC`,
  );
}

export async function insertVocab(
  db: SQLiteDatabase,
  spanish: string,
  meaning: string,
  notes?: string,
): Promise<VocabEntry> {
  const now = Date.now();
  const result = await db.runAsync(
    'INSERT INTO vocab (spanish, meaning, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    spanish.trim(),
    meaning.trim(),
    notes?.trim() || null,
    now,
    now,
  );

  return {
    id: Number(result.lastInsertRowId),
    spanish: spanish.trim(),
    meaning: meaning.trim(),
    notes: notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };
}

export async function updateVocab(
  db: SQLiteDatabase,
  id: number,
  spanish: string,
  meaning: string,
  notes?: string,
): Promise<void> {
  await db.runAsync(
    'UPDATE vocab SET spanish = ?, meaning = ?, notes = ?, updated_at = ? WHERE id = ?',
    spanish.trim(),
    meaning.trim(),
    notes?.trim() || null,
    Date.now(),
    id,
  );
}

export async function deleteVocab(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM vocab WHERE id = ?', id);
}

/** Random sample of word-bank entries for tutor prompt injection. */
export async function sampleVocabForPrompt(
  db: SQLiteDatabase,
  limit: number = VOCAB_INJECTION_LIMIT,
): Promise<VocabEntry[]> {
  return db.getAllAsync<VocabEntry>(
    `SELECT id, spanish, meaning, notes, created_at, updated_at
     FROM vocab
     ORDER BY RANDOM()
     LIMIT ?`,
    limit,
  );
}
