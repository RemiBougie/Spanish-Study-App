export type MessageRole = 'user' | 'assistant' | 'system';

export type Message = {
  id: number;
  role: MessageRole;
  content: string;
  char_len: number;
  created_at: number;
};

export type VocabEntry = {
  id: number;
  spanish: string;
  meaning: string;
  notes: string | null;
  created_at: number;
  updated_at: number;
};
