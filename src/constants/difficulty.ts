export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export const DIFFICULTY_INSTRUCTIONS: Record<Difficulty, string> = {
  easy: `Difficulty: EASY.
Use very simple Spanish: present tense, common everyday words, short sentences (about 1–2 per reply).
Prefer cognates and high-frequency vocabulary. Avoid idioms, subjunctive, and complex clauses.
If the learner struggles, repeat or rephrase more simply. Light English glosses are fine.`,
  medium: `Difficulty: MEDIUM.
Use natural conversational Spanish with a mix of tenses the learner should know (present, near future, simple past).
Keep replies concise. Introduce some useful everyday idioms sparingly. Correct gently without overloading.`,
  hard: `Difficulty: HARD.
Use richer vocabulary, varied sentence structure, and more complex grammar when natural (including past tenses, conditionals, and subjunctive when appropriate).
Speak mostly in Spanish; keep English minimal. Challenge the learner while remaining clear and conversational.`,
};
