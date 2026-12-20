export interface RawChatHistoryItem {
  sender?: string;
  role?: string;
  text?: string;
  isError?: boolean;
}

export interface GeminiContentTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

/**
 * Normalizes UI chat messages into a valid Gemini multi-turn `contents` array:
 * - Drops empty messages and prior client error banners
 * - Drops any leading model greeting turns so the conversation always begins with `user`
 * - Merges consecutive same-role turns so roles strictly alternate `user` <-> `model`
 */
export function buildValidGeminiContents(
  history: RawChatHistoryItem[] | undefined | null,
  currentUserMessage: string,
  maxHistoryTurns = 10
): GeminiContentTurn[] {
  const turns: GeminiContentTurn[] = [];

  if (Array.isArray(history)) {
    for (const item of history.slice(-maxHistoryTurns)) {
      if (!item || item.isError) continue;
      const text = typeof item.text === 'string' ? item.text.trim() : '';
      if (!text) continue;

      const role: 'user' | 'model' | null =
        item.sender === 'user' || item.role === 'user'
          ? 'user'
          : item.sender === 'agent' || item.sender === 'model' || item.role === 'model'
          ? 'model'
          : null;

      if (!role) continue;

      // Gemini multi-turn contents must start with a user turn
      if (turns.length === 0 && role === 'model') continue;

      const last = turns[turns.length - 1];
      if (last && last.role === role) {
        last.parts.push({ text });
      } else {
        turns.push({ role, parts: [{ text }] });
      }
    }
  }

  const trimmedMsg = currentUserMessage.trim();
  if (trimmedMsg) {
    const last = turns[turns.length - 1];
    if (last && last.role === 'user') {
      last.parts.push({ text: trimmedMsg });
    } else {
      turns.push({ role: 'user', parts: [{ text: trimmedMsg }] });
    }
  }

  return turns;
}

/**
 * Resolves the ordered list of Gemini models to try for Ask Copilot / Ask Gemini.
 * Keeps free-tier compatible models (`gemini-4-hydrogen`, `gemini-3.1-flash-lite`) first
 * so the copilot never fails due to selecting a paid-only model on a standard key.
 */
export function resolveCopilotModelCandidates(modelTier: string | undefined): string[] {
  switch (modelTier) {
    case 'fast':
      return ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
    case 'general':
    default:
      return ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  }
}
