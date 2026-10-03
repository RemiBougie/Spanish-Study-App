/**
 * Qwen3 is a hybrid reasoning model, so its chat template can emit a
 * `<think>...</think>` block before the actual answer. Those tokens should never
 * reach the chat bubbles or the TTS engine.
 */
export function sanitizeModelReply(raw: string): string {
  let text = raw;

  const closingTag = '</think>';
  const lastClose = text.lastIndexOf(closingTag);
  if (lastClose !== -1) {
    text = text.slice(lastClose + closingTag.length);
  }

  return text.replace(/<\/?think>/g, '').trim();
}
