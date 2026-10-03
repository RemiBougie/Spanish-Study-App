/**
 * Soft cap on conversation history fed to the local LLM.
 * Tuned low so the on-device ~1B model stays within memory limits.
 * Measured in characters (rough proxy for tokens; ~4 chars ≈ 1 token).
 */
export const HISTORY_CHAR_BUDGET = 3000;

/**
 * Cap on history sent to Claude Haiku. Larger than the local budget for better continuity,
 * but still bounded so token costs stay low (~2,000 tokens of history per request).
 */
export const CLOUD_HISTORY_CHAR_BUDGET = 8000;

/** How much history is kept in the database; prompts then trim to the active provider's budget. */
export const HISTORY_STORE_CHAR_BUDGET = CLOUD_HISTORY_CHAR_BUDGET;

/** Max words injected into the tutor system prompt per turn. */
export const VOCAB_INJECTION_LIMIT = 8;

/** Hard cap on tokens per reply; generation is interrupted once it is reached. */
export const MAX_REPLY_TOKENS = 300;
