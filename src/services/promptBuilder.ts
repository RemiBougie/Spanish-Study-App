import type { SQLiteDatabase } from 'expo-sqlite';

import { DIFFICULTY_INSTRUCTIONS } from '../constants/difficulty';
import { TUTOR_SYSTEM_PROMPT } from '../constants/tutorPrompt';
import { listMessages } from '../db/messages';
import { getDifficulty } from '../db/settings';
import { sampleVocabForPrompt } from '../db/vocab';
import type { Message, VocabEntry } from '../db/types';
import type { Difficulty } from '../constants/difficulty';

export type BuiltPrompt = {
  system: string;
  history: Message[];
  vocabUsed: VocabEntry[];
  difficulty: Difficulty;
};

function formatVocabBlock(entries: VocabEntry[]): string {
  if (entries.length === 0) {
    return '';
  }

  const lines = entries.map((entry) => {
    const notes = entry.notes ? ` (${entry.notes})` : '';
    return `- ${entry.spanish} = ${entry.meaning}${notes}`;
  });

  return `

REQUIRED WORD BANK FOR THIS REPLY (use at least 1–2 items below in natural Spanish sentences):
${lines.join('\n')}`;
}

/**
 * Builds the tutor prompt from system instructions + difficulty + vocab sample + trimmed history.
 * History is already purged in the DB; this just reads what remains.
 */
export async function buildTutorPrompt(db: SQLiteDatabase): Promise<BuiltPrompt> {
  const [history, vocabUsed, difficulty] = await Promise.all([
    listMessages(db),
    sampleVocabForPrompt(db),
    getDifficulty(db),
  ]);

  return {
    system: `${TUTOR_SYSTEM_PROMPT}\n\n${DIFFICULTY_INSTRUCTIONS[difficulty]}${formatVocabBlock(vocabUsed)}`,
    history,
    vocabUsed,
    difficulty,
  };
}
