import { fetch } from 'expo/fetch';

import { CLOUD_MODEL_ID } from '../constants/cloud';
import { MAX_REPLY_TOKENS } from '../constants/contextBudget';

type ChatTurn = { role: 'user' | 'assistant'; content: string };

const MESSAGES_URL = 'https://api.anthropic.com/v1/messages';

/**
 * Streams a Claude reply from the Messages API. `onText` receives the full text so far.
 * Aborting via `signal` resolves with whatever was generated before the abort.
 */
export async function streamClaudeReply({
  apiKey,
  system,
  messages,
  onText,
  signal,
}: {
  apiKey: string;
  system: string;
  messages: ChatTurn[];
  onText: (textSoFar: string) => void;
  signal: AbortSignal;
}): Promise<string> {
  let text = '';

  try {
    const response = await fetch(MESSAGES_URL, {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: CLOUD_MODEL_ID,
        max_tokens: MAX_REPLY_TOKENS,
        temperature: 0.7,
        stream: true,
        system,
        messages,
      }),
    });

    if (!response.ok) {
      throw new Error(await describeHttpError(response.status, await response.text()));
    }
    if (!response.body) {
      throw new Error('Claude returned no response body');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const event = JSON.parse(line.slice(5).trim());
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
          text += event.delta.text;
          onText(text);
        } else if (event.type === 'error') {
          throw new Error(event.error?.message ?? 'Claude returned an error');
        }
      }
    }
  } catch (error) {
    if (signal.aborted) return text;
    throw error;
  }

  return text;
}

async function describeHttpError(status: number, body: string): Promise<string> {
  let detail = '';
  try {
    detail = JSON.parse(body)?.error?.message ?? '';
  } catch {
    // Body was not JSON; fall back to the status code.
  }
  if (status === 401) return 'Claude rejected the API key. Check it in Settings.';
  if (status === 429) return 'Claude rate limit reached. Try again in a moment.';
  return `Claude request failed (${status})${detail ? `: ${detail}` : ''}`;
}
