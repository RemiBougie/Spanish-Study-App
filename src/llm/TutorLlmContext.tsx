import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import {
  LLAMA3_2_1B_SPINQUANT,
  useLLM,
  type Message as LlmMessage,
  type LLMType,
} from 'react-native-executorch';

type TutorLlmContextValue = Pick<
  LLMType,
  | 'isReady'
  | 'isGenerating'
  | 'downloadProgress'
  | 'error'
  | 'response'
  | 'generate'
>;

const TutorLlmContext = createContext<TutorLlmContextValue | null>(null);

export function TutorLlmProvider({ children }: { children: ReactNode }) {
  const llm = useLLM({ model: LLAMA3_2_1B_SPINQUANT });

  const value = useMemo<TutorLlmContextValue>(
    () => ({
      isReady: llm.isReady,
      isGenerating: llm.isGenerating,
      downloadProgress: llm.downloadProgress,
      error: llm.error,
      response: llm.response,
      generate: llm.generate,
    }),
    [
      llm.downloadProgress,
      llm.error,
      llm.generate,
      llm.isGenerating,
      llm.isReady,
      llm.response,
    ],
  );

  return (
    <TutorLlmContext.Provider value={value}>{children}</TutorLlmContext.Provider>
  );
}

export function useTutorLlm(): TutorLlmContextValue {
  const value = useContext(TutorLlmContext);
  if (!value) {
    throw new Error('useTutorLlm must be used within TutorLlmProvider');
  }
  return value;
}

export type { LlmMessage };
