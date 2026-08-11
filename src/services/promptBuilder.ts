import type { SQLiteDatabase } from 'expo-sqlite';

import { TUTOR_SYSTEM_PROMPT } from '../constants/tutorPrompt';
import { listMessages } from '../db/messages';
import { sampleVocabForPrompt } from '../db/vocab';
import type { Message, VocabEntry } from '../db/types';

export type BuiltPrompt = {
  system: string;
  history: Message[];
  vocabUsed: VocabEntry[];
};

function formatVocabBlock(entries: VocabEntry[]): string {
  if (entries.length === 0) {
    return '';
  }

  const lines = entries.map((entry) => {
    const notes = entry.notes ? ` (${entry.notes})` : '';
    return `- ${entry.spanish}: ${entry.meaning}${notes}`;
  });

  return `\n\nWord bank to weave in when appropriate:\n${lines.join('\n')}`;
}

/**
 * Builds the tutor prompt from system instructions + vocab sample + trimmed history.
 * History is already purged in the DB; this just reads what remains.
 */
export async function buildTutorPrompt(db: SQLiteDatabase): Promise<BuiltPrompt> {
  const [history, vocabUsed] = await Promise.all([
    listMessages(db),
    sampleVocabForPrompt(db),
  ]);

  return {
    system: `${TUTOR_SYSTEM_PROMPT}${formatVocabBlock(vocabUsed)}`,
    history,
    vocabUsed,
  };
}
