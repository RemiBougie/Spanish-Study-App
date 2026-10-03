import {
  LLAMA3_2_1B_SPINQUANT,
  QWEN2_5_1_5B_QUANTIZED,
  QWEN3_1_7B_QUANTIZED,
  type LLMModel,
} from 'react-native-executorch';

export type TutorModelId = 'llama-1b' | 'qwen25-1_5b' | 'qwen3-1_7b';

export type TutorModelOption = {
  id: TutorModelId;
  label: string;
  /** Approximate .pte download size, from Software Mansion's model-size benchmarks. */
  downloadSize: string;
  /** Estimated peak RAM; only the Llama figure is published, the rest are extrapolated. */
  memory: string;
  tradeoff: string;
  model: LLMModel;
};

export const DEFAULT_TUTOR_MODEL_ID: TutorModelId = 'llama-1b';

export const TUTOR_MODELS: TutorModelOption[] = [
  {
    id: 'llama-1b',
    label: 'Llama 3.2 1B SpinQuant',
    downloadSize: '~1.1 GB',
    memory: '~1.9 GB',
    tradeoff: 'Fastest replies, weakest Spanish grammar.',
    model: LLAMA3_2_1B_SPINQUANT,
  },
  {
    id: 'qwen25-1_5b',
    label: 'Qwen2.5 1.5B quantized',
    downloadSize: '~1.1 GB',
    memory: '~1.8-2.1 GB est.',
    tradeoff: 'Better multilingual Spanish, slightly slower.',
    model: QWEN2_5_1_5B_QUANTIZED,
  },
  {
    id: 'qwen3-1_7b',
    label: 'Qwen3 1.7B quantized',
    downloadSize: '~1.2 GB',
    memory: '~2.0-2.3 GB est.',
    tradeoff: 'Strongest of the three, slowest; may emit reasoning text.',
    model: QWEN3_1_7B_QUANTIZED,
  },
];

export function getTutorModel(id: TutorModelId): TutorModelOption {
  return TUTOR_MODELS.find((option) => option.id === id) ?? TUTOR_MODELS[0]!;
}
