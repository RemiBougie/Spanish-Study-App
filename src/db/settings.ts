import type { SQLiteDatabase } from 'expo-sqlite';

import type { Difficulty } from '../constants/difficulty';

const DIFFICULTY_KEY = 'difficulty';
const DEFAULT_DIFFICULTY: Difficulty = 'medium';

function isDifficulty(value: string): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

export async function getDifficulty(db: SQLiteDatabase): Promise<Difficulty> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    DIFFICULTY_KEY,
  );
  if (row && isDifficulty(row.value)) {
    return row.value;
  }
  return DEFAULT_DIFFICULTY;
}

export async function setDifficulty(
  db: SQLiteDatabase,
  difficulty: Difficulty,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    DIFFICULTY_KEY,
    difficulty,
  );
}
