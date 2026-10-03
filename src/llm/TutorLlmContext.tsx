import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import {
  useLLM,
  type Message as LlmMessage,
  type LLMType,
} from 'react-native-executorch';

import {
  DEFAULT_TUTOR_MODEL_ID,
  getTutorModel,
  type TutorModelId,
  type TutorModelOption,
} from '../constants/models';
import { getModelId, setModelId } from '../db/settings';

type TutorLlmContextValue = Pick<
  LLMType,
  | 'isReady'
  | 'isGenerating'
  | 'downloadProgress'
  | 'error'
  | 'response'
  | 'generate'
> & {
  activeModel: TutorModelOption;
  selectModel: (modelId: TutorModelId) => Promise<void>;
};

const TutorLlmContext = createContext<TutorLlmContextValue | null>(null);

export function TutorLlmProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  // Null until the stored choice is read, so we never load the default model
  // just to unload it a moment later.
  const [modelId, setActiveModelId] = useState<TutorModelId | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await getModelId(db);
      if (!cancelled) {
        setActiveModelId(stored);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const activeModel = getTutorModel(modelId ?? DEFAULT_TUTOR_MODEL_ID);
  const llm = useLLM({
    model: activeModel.model,
    preventLoad: modelId === null,
  });

  const selectModel = useCallback(
    async (next: TutorModelId) => {
      await setModelId(db, next);
      setActiveModelId(next);
    },
    [db],
  );

  const value = useMemo<TutorLlmContextValue>(
    () => ({
      isReady: llm.isReady,
      isGenerating: llm.isGenerating,
      downloadProgress: llm.downloadProgress,
      error: llm.error,
      response: llm.response,
      generate: llm.generate,
      activeModel,
      selectModel,
    }),
    [
      activeModel,
      llm.downloadProgress,
      llm.error,
      llm.generate,
      llm.isGenerating,
      llm.isReady,
      llm.response,
      selectModel,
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
