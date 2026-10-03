import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
  CLOUD_MODEL_LABEL,
  DEFAULT_TUTOR_PROVIDER,
  type TutorProvider,
} from '../constants/cloud';
import {
  CLOUD_HISTORY_CHAR_BUDGET,
  HISTORY_CHAR_BUDGET,
  MAX_REPLY_TOKENS,
} from '../constants/contextBudget';
import {
  DEFAULT_TUTOR_MODEL_ID,
  getTutorModel,
  type TutorModelId,
  type TutorModelOption,
} from '../constants/models';
import { getModelId, getProvider, setModelId, setProvider } from '../db/settings';
import { deleteApiKey, getApiKey, saveApiKey } from '../services/apiKey';
import { streamClaudeReply } from '../services/anthropic';

type TutorLlmContextValue = Pick<
  LLMType,
  'downloadProgress' | 'error' | 'response' | 'generate' | 'interrupt'
> & {
  isReady: boolean;
  isGenerating: boolean;
  /** Which backend answers: the on-device model or Claude Haiku. */
  provider: TutorProvider;
  /** Display name of whatever is answering right now. */
  activeLabel: string;
  /** Max characters of history to send with each request for the active provider. */
  historyBudget: number;
  /** The selected on-device model (kept even while the cloud provider is active). */
  activeModel: TutorModelOption;
  selectModel: (modelId: TutorModelId) => Promise<void>;
  selectProvider: (provider: TutorProvider) => Promise<void>;
  hasApiKey: boolean;
  setApiKey: (key: string) => Promise<void>;
  removeApiKey: () => Promise<void>;
};

const TutorLlmContext = createContext<TutorLlmContextValue | null>(null);

export function TutorLlmProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  // Null until the stored choices are read, so we never load a model
  // just to unload it a moment later.
  const [modelId, setActiveModelId] = useState<TutorModelId | null>(null);
  const [providerState, setProviderState] = useState<TutorProvider | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [cloudResponse, setCloudResponse] = useState('');
  const [cloudGenerating, setCloudGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const apiKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [storedModel, storedProvider, storedKey] = await Promise.all([
        getModelId(db),
        getProvider(db),
        getApiKey().catch(() => null),
      ]);
      if (!cancelled) {
        apiKeyRef.current = storedKey;
        setHasApiKey(Boolean(storedKey));
        setActiveModelId(storedModel);
        setProviderState(storedProvider);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const provider = providerState ?? DEFAULT_TUTOR_PROVIDER;

  // Declared before useLLM so its cleanup runs first: the library throws if the model is
  // deleted (model switch, provider remount, Fast Refresh) while a reply is still generating.
  const interruptRef = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      try {
        interruptRef.current?.();
      } catch {
        // Not loaded or not generating; nothing to interrupt.
      }
    },
    [modelId, providerState],
  );

  const activeModel = getTutorModel(modelId ?? DEFAULT_TUTOR_MODEL_ID);
  const llm = useLLM({
    model: activeModel.model,
    // The on-device model is not loaded at all while the cloud provider is selected.
    preventLoad: modelId === null || providerState !== 'local',
  });

  interruptRef.current = llm.interrupt;
  // The library has no max-tokens option, so cut generation off at the cap ourselves.
  const {
    isGenerating: localGenerating,
    response: localResponse,
    getGeneratedTokenCount,
    interrupt: interruptLocalModel,
  } = llm;
  useEffect(() => {
    if (localGenerating && getGeneratedTokenCount() >= MAX_REPLY_TOKENS) {
      interruptLocalModel();
    }
  }, [localGenerating, localResponse, getGeneratedTokenCount, interruptLocalModel]);

  const selectModel = useCallback(
    async (next: TutorModelId) => {
      await setModelId(db, next);
      setActiveModelId(next);
    },
    [db],
  );

  const selectProvider = useCallback(
    async (next: TutorProvider) => {
      await setProvider(db, next);
      setProviderState(next);
    },
    [db],
  );

  const setApiKey = useCallback(async (key: string) => {
    const trimmed = key.trim();
    await saveApiKey(trimmed);
    apiKeyRef.current = trimmed;
    setHasApiKey(trimmed.length > 0);
  }, []);

  const removeApiKey = useCallback(async () => {
    await deleteApiKey();
    apiKeyRef.current = null;
    setHasApiKey(false);
  }, []);

  const localGenerate = llm.generate;
  const generate = useCallback(
    async (messages: LlmMessage[]): Promise<string> => {
      if (provider === 'local') {
        // Qwen3 soft switch: skip the <think> phase so the token cap isn't spent on reasoning.
        if (activeModel.id !== 'qwen3-1_7b') {
          return localGenerate(messages);
        }
        const first = messages[0];
        return localGenerate(
          first?.role === 'system'
            ? [{ ...first, content: `${first.content}\n\n/no_think` }, ...messages.slice(1)]
            : messages,
        );
      }

      const apiKey = apiKeyRef.current;
      if (!apiKey) {
        throw new Error('Add your Anthropic API key in Settings first.');
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setCloudResponse('');
      setCloudGenerating(true);
      try {
        return await streamClaudeReply({
          apiKey,
          system: messages
            .filter((message) => message.role === 'system')
            .map((message) => message.content)
            .join('\n\n'),
          messages: messages.flatMap((message) =>
            message.role === 'user' || message.role === 'assistant'
              ? [{ role: message.role, content: message.content }]
              : [],
          ),
          onText: setCloudResponse,
          signal: controller.signal,
        });
      } finally {
        abortRef.current = null;
        setCloudGenerating(false);
      }
    },
    [activeModel.id, localGenerate, provider],
  );

  const localInterrupt = llm.interrupt;
  const interrupt = useCallback(() => {
    if (provider === 'cloud') {
      abortRef.current?.abort();
    } else {
      localInterrupt();
    }
  }, [localInterrupt, provider]);

  const cloud = provider === 'cloud';
  const value = useMemo<TutorLlmContextValue>(
    () => ({
      isReady: cloud ? hasApiKey : llm.isReady,
      isGenerating: cloud ? cloudGenerating : llm.isGenerating,
      downloadProgress: cloud ? 0 : llm.downloadProgress,
      error: cloud ? null : llm.error,
      response: cloud ? cloudResponse : llm.response,
      generate,
      interrupt,
      provider,
      activeLabel: cloud ? CLOUD_MODEL_LABEL : activeModel.label,
      historyBudget: cloud ? CLOUD_HISTORY_CHAR_BUDGET : HISTORY_CHAR_BUDGET,
      activeModel,
      selectModel,
      selectProvider,
      hasApiKey,
      setApiKey,
      removeApiKey,
    }),
    [
      activeModel,
      cloud,
      cloudGenerating,
      cloudResponse,
      generate,
      hasApiKey,
      interrupt,
      llm.downloadProgress,
      llm.error,
      llm.isGenerating,
      llm.isReady,
      llm.response,
      provider,
      removeApiKey,
      selectModel,
      selectProvider,
      setApiKey,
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
