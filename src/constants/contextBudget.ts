/**
 * Soft cap on conversation history fed to the local LLM.
 * Tuned low so the on-device ~1B model stays within memory limits.
 * Measured in characters (rough proxy for tokens; ~4 chars ≈ 1 token).
 */
export const HISTORY_CHAR_BUDGET = 3000;

/** Max words injected into the tutor system prompt per turn. */
export const VOCAB_INJECTION_LIMIT = 8;
