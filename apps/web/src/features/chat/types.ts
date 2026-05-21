import type { ProviderId } from '@/lib/settings'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
  model?: string
  status?: 'error' | 'cancelled'
  error?: string
  thinkingStartedAt?: number
  thinkingDurationMs?: number
}

interface ChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
  systemPrompt?: string
}

interface StoredHistory {
  version: number
  activeSessionId: string
  sessions: ChatSession[]
}

interface GenerateChatInput {
  provider: ProviderId
  model: string
  apiKey?: string
  systemPrompt?: string
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>
}

interface GenerateChatChunk {
  content?: string
  error?: string
  model: string
}

interface ConversationSettingsDraft {
  title: string
  systemPrompt: string
}

export type {
  ChatMessage,
  ChatSession,
  ConversationSettingsDraft,
  GenerateChatChunk,
  GenerateChatInput,
  ProviderId,
  StoredHistory,
}
