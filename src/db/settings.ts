import type { SQLiteDatabase } from 'expo-sqlite';

import {
  DEFAULT_TUTOR_PROVIDER,
  type TutorProvider,
} from '../constants/cloud';
import type { Difficulty } from '../constants/difficulty';
import {
  DEFAULT_TUTOR_MODEL_ID,
  TUTOR_MODELS,
  type TutorModelId,
} from '../constants/models';

const DIFFICULTY_KEY = 'difficulty';
const MODEL_KEY = 'model';
const PROVIDER_KEY = 'provider';
const DEFAULT_DIFFICULTY: Difficulty = 'medium';

async function readSetting(
  db: SQLiteDatabase,
  key: string,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

async function writeSetting(
  db: SQLiteDatabase,
  key: string,
  value: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

function isDifficulty(value: string): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

function isModelId(value: string): value is TutorModelId {
  return TUTOR_MODELS.some((option) => option.id === value);
}

export async function getDifficulty(db: SQLiteDatabase): Promise<Difficulty> {
  const value = await readSetting(db, DIFFICULTY_KEY);
  return value && isDifficulty(value) ? value : DEFAULT_DIFFICULTY;
}

export async function setDifficulty(
  db: SQLiteDatabase,
  difficulty: Difficulty,
): Promise<void> {
  await writeSetting(db, DIFFICULTY_KEY, difficulty);
}

export async function getModelId(db: SQLiteDatabase): Promise<TutorModelId> {
  const value = await readSetting(db, MODEL_KEY);
  return value && isModelId(value) ? value : DEFAULT_TUTOR_MODEL_ID;
}

export async function setModelId(
  db: SQLiteDatabase,
  modelId: TutorModelId,
): Promise<void> {
  await writeSetting(db, MODEL_KEY, modelId);
}

export async function getProvider(db: SQLiteDatabase): Promise<TutorProvider> {
  const value = await readSetting(db, PROVIDER_KEY);
  return value === 'local' || value === 'cloud' ? value : DEFAULT_TUTOR_PROVIDER;
}

export async function setProvider(
  db: SQLiteDatabase,
  provider: TutorProvider,
): Promise<void> {
  await writeSetting(db, PROVIDER_KEY, provider);
}
