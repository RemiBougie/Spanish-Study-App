import type { SQLiteDatabase } from 'expo-sqlite';

import { HISTORY_CHAR_BUDGET } from '../constants/contextBudget';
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

OPTIONAL WORD BANK (use one or two only if they fit naturally):
${lines.join('\n')}`;
}

/** Newest messages that fit the budget, starting on a user turn. */
function trimHistory(messages: Message[], budget: number): Message[] {
  const kept: Message[] = [];
  let total = 0;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]!;
    if (total + message.char_len > budget && kept.length > 0) break;
    kept.unshift(message);
    total += message.char_len;
  }
  while (kept.length > 1 && kept[0]!.role !== 'user') kept.shift();
  return kept;
}

/**
 * Builds the tutor prompt from system instructions + difficulty + vocab sample + trimmed history.
 * The DB keeps a generous window; `historyBudget` trims it to what the active provider should see.
 */
export async function buildTutorPrompt(
  db: SQLiteDatabase,
  historyBudget: number = HISTORY_CHAR_BUDGET,
): Promise<BuiltPrompt> {
  const [fullHistory, vocabUsed, difficulty] = await Promise.all([
    listMessages(db),
    sampleVocabForPrompt(db),
    getDifficulty(db),
  ]);

  const history = trimHistory(fullHistory, historyBudget);

  return {
    system: `${TUTOR_SYSTEM_PROMPT}\n\n${DIFFICULTY_INSTRUCTIONS[difficulty]}${formatVocabBlock(vocabUsed)}`,
    history,
    vocabUsed,
    difficulty,
  };
}
