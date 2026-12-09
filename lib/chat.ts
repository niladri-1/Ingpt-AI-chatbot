export type Role = 'user' | 'assistant';

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  isError?: boolean;
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

export interface ChatRequestMessage {
  role: Role;
  content: string;
}

export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'error'; message: string }
  | { type: 'done' };

export const CHAT_LIMITS = {
  maxMessages: 40,
  maxMessageLength: 8000,
  maxAssistantLength: 40000,
  maxTotalLength: 100000,
  maxBodyBytes: 400000,
} as const;

function limitFor(role: Role): number {
  return role === 'user' ? CHAT_LIMITS.maxMessageLength : CHAT_LIMITS.maxAssistantLength;
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildRequestMessages(messages: Message[]): ChatRequestMessage[] {
  const usable = messages
    .filter((m) => !m.isError && m.content.trim().length > 0)
    .map<ChatRequestMessage>((m) => ({
      role: m.role,
      content: m.content.slice(0, limitFor(m.role)),
    }));

  let window = usable.slice(-CHAT_LIMITS.maxMessages);
  let total = window.reduce((sum, m) => sum + m.content.length, 0);
  while (window.length > 1 && total > CHAT_LIMITS.maxTotalLength) {
    total -= window[0].content.length;
    window = window.slice(1);
  }
  while (window.length > 0 && window[0].role !== 'user') {
    window = window.slice(1);
  }
  return window;
}

export function parseChatRequest(payload: unknown): ChatRequestMessage[] | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const messages = (payload as { messages?: unknown }).messages;
  if (!Array.isArray(messages)) return null;
  if (messages.length === 0 || messages.length > CHAT_LIMITS.maxMessages) return null;

  const parsed: ChatRequestMessage[] = [];
  let total = 0;
  for (const item of messages) {
    if (typeof item !== 'object' || item === null) return null;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content !== 'string') return null;
    const trimmed = content.trim();
    if (trimmed.length === 0 || trimmed.length > limitFor(role)) return null;
    total += trimmed.length;
    if (total > CHAT_LIMITS.maxTotalLength) return null;
    parsed.push({ role, content: trimmed });
  }

  if (parsed[0].role !== 'user') return null;
  if (parsed[parsed.length - 1].role !== 'user') return null;
  return parsed;
}
