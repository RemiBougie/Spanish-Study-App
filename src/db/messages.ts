import type { SQLiteDatabase } from 'expo-sqlite';

import { HISTORY_STORE_CHAR_BUDGET } from '../constants/contextBudget';
import type { Message, MessageRole } from './types';

export async function listMessages(db: SQLiteDatabase): Promise<Message[]> {
  return db.getAllAsync<Message>(
    'SELECT id, role, content, char_len, created_at FROM messages ORDER BY created_at ASC, id ASC',
  );
}

export async function insertMessage(
  db: SQLiteDatabase,
  role: MessageRole,
  content: string,
): Promise<Message> {
  const trimmed = content.trim();
  const charLen = trimmed.length;
  const createdAt = Date.now();

  const result = await db.runAsync(
    'INSERT INTO messages (role, content, char_len, created_at) VALUES (?, ?, ?, ?)',
    role,
    trimmed,
    charLen,
    createdAt,
  );

  await purgeMessagesOverBudget(db);

  return {
    id: Number(result.lastInsertRowId),
    role,
    content: trimmed,
    char_len: charLen,
    created_at: createdAt,
  };
}

/**
 * Drop oldest messages until remaining history fits HISTORY_STORE_CHAR_BUDGET.
 * Keeps the local LLM context (and peak RAM) small.
 */
export async function purgeMessagesOverBudget(
  db: SQLiteDatabase,
  budget: number = HISTORY_STORE_CHAR_BUDGET,
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(char_len), 0) AS total FROM messages',
  );
  let total = row?.total ?? 0;
  let deleted = 0;

  while (total > budget) {
    const oldest = await db.getFirstAsync<Pick<Message, 'id' | 'char_len'>>(
      'SELECT id, char_len FROM messages ORDER BY created_at ASC, id ASC LIMIT 1',
    );
    if (!oldest) break;

    await db.runAsync('DELETE FROM messages WHERE id = ?', oldest.id);
    total -= oldest.char_len;
    deleted += 1;
  }

  return deleted;
}

export async function clearMessages(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM messages');
}
