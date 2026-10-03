/**
 * Qwen3 is a hybrid reasoning model, so its chat template can emit a
 * `<think>...</think>` block before the actual answer. Those tokens should never
 * reach the chat bubbles or the TTS engine. Emojis are stripped too: the small models
 * tend to spam them and TTS reads them aloud.
 */
export function sanitizeModelReply(raw: string): string {
  let text = raw;

  // An unclosed block means generation stopped mid-reasoning; there is no answer yet.
  const lastOpen = text.lastIndexOf('<think>');
  if (lastOpen !== -1 && text.indexOf('</think>', lastOpen) === -1) {
    text = text.slice(0, lastOpen);
  }

  const closingTag = '</think>';
  const lastClose = text.lastIndexOf(closingTag);
  if (lastClose !== -1) {
    text = text.slice(lastClose + closingTag.length);
  }

  return text
    .replace(/<\/?think>/g, '')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '')
    .trim();
}
