/**
 * Stub tutor reply until the on-device LLM (react-native-executorch) is wired in.
 * Echoes enough structure that chat + prompt building can be tested end-to-end.
 */
export async function generateTutorReplyStub(args: {
  userMessage: string;
  systemPrompt: string;
}): Promise<string> {
  const { userMessage } = args;
  await new Promise((resolve) => setTimeout(resolve, 350));

  return [
    '(Stub tutor — local LLM not connected yet.)',
    `Heard: “${userMessage.trim()}”`,
    'When the on-device model is ready, replies will be generated fully offline.',
  ].join('\n');
}
