import type { Message as LlmMessage } from 'react-native-executorch';

import { sanitizeModelReply } from './sanitizeReply';

const TRANSLATE_SYSTEM_PROMPT = `You translate Spanish words and short phrases into English for a learner's vocabulary notebook.
Reply with ONLY a concise English meaning or translation.
No quotes, labels, bullet points, or extra commentary.
If the input is already English, reply with a brief Spanish gloss of that English instead—still one short line only.`;

/**
 * Uses the on-device LLM to fill a word-bank meaning from Spanish text.
 */
export async function translateSpanishWithLlm(
  generate: (messages: LlmMessage[]) => Promise<string>,
  spanish: string,
): Promise<string> {
  const input = spanish.trim();
  if (!input) {
    throw new Error('Enter a Spanish word or phrase first');
  }

  const reply = sanitizeModelReply(
    await generate([
      { role: 'system', content: TRANSLATE_SYSTEM_PROMPT },
      { role: 'user', content: input },
    ]),
  ).replace(/^["'`]+|["'`]+$/g, '');

  if (!reply) {
    throw new Error('Translation came back empty');
  }

  return reply;
}
