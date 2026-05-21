import type { ChatMessage, ChatSession, StoredHistory } from './types'

const STORAGE_VERSION = 1
const HISTORY_STORAGE_KEY = 'ai-chatbox:history:v1'

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

const createEmptySession = (): ChatSession => {
  const now = Date.now()

  return {
    id: newId(),
    title: '新对话',
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

function createTitle(content: string) {
  const compact = content.replace(/\s+/g, ' ').trim()

  return compact.length > 42 ? `${compact.slice(0, 42)}...` : compact
}

function formatDuration(durationMs: number) {
  const seconds = Math.max(0, durationMs) / 1000

  if (seconds < 10) {
    return `${seconds.toFixed(1)}s`
  }

  return `${Math.floor(seconds)}s`
}

function getErrorMessage(cause: unknown) {
  if (cause instanceof Error && cause.message.trim()) {
    return cause.message
  }

  if (typeof cause === 'string' && cause.trim()) {
    return cause
  }

  if (isRecord(cause)) {
    const message =
      getStringField(cause, 'message') ??
      getStringField(cause, 'error') ??
      getStringField(cause, 'errorText') ??
      getStringField(cause, 'statusText')

    if (message) {
      return message
    }

    const data = cause.data
    if (isRecord(data)) {
      const dataMessage = getStringField(data, 'message') ?? getStringField(data, 'error')

      if (dataMessage) {
        return dataMessage
      }
    }

    try {
      return JSON.stringify(cause)
    } catch {
      return 'AI 响应失败，请稍后重试。'
    }
  }

  return 'AI 响应失败，请稍后重试。'
}

function isAbortError(cause: unknown, signal?: AbortSignal) {
  if (signal?.aborted) {
    return true
  }

  if (cause instanceof DOMException && cause.name === 'AbortError') {
    return true
  }

  if (cause instanceof Error) {
    return cause.name === 'AbortError' || cause.message.includes('BodyStreamBuffer was aborted')
  }

  return typeof cause === 'string' && cause.includes('BodyStreamBuffer was aborted')
}

function getStringField(record: Record<string, unknown>, key: string) {
  const value = record[key]

  return typeof value === 'string' && value.trim() ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseHistory(value: string | null): StoredHistory | null {
  if (!value) {
    return null
  }

  try {
    const parsed = JSON.parse(value) as Partial<StoredHistory>

    if (
      parsed.version !== STORAGE_VERSION ||
      !Array.isArray(parsed.sessions) ||
      typeof parsed.activeSessionId !== 'string'
    ) {
      return null
    }

    const sessions = parsed.sessions.filter(isChatSession)

    if (!sessions.length) {
      return null
    }

    return {
      version: STORAGE_VERSION,
      activeSessionId: sessions.some((session) => session.id === parsed.activeSessionId)
        ? parsed.activeSessionId
        : sessions[0].id,
      sessions,
    }
  } catch {
    return null
  }
}

function isChatSession(value: unknown): value is ChatSession {
  const session = value as ChatSession

  return (
    typeof session?.id === 'string' &&
    typeof session.title === 'string' &&
    typeof session.createdAt === 'number' &&
    typeof session.updatedAt === 'number' &&
    Array.isArray(session.messages) &&
    session.messages.every(isChatMessage) &&
    (session.systemPrompt === undefined || typeof session.systemPrompt === 'string')
  )
}

function isChatMessage(value: unknown): value is ChatMessage {
  const message = value as ChatMessage

  return (
    typeof message?.id === 'string' &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    typeof message.createdAt === 'number' &&
    (message.status === undefined ||
      message.status === 'error' ||
      message.status === 'cancelled') &&
    (message.error === undefined || typeof message.error === 'string') &&
    (message.thinkingStartedAt === undefined || typeof message.thinkingStartedAt === 'number') &&
    (message.thinkingDurationMs === undefined || typeof message.thinkingDurationMs === 'number')
  )
}

export {
  createEmptySession,
  createTitle,
  formatDuration,
  getErrorMessage,
  HISTORY_STORAGE_KEY,
  isAbortError,
  newId,
  parseHistory,
  STORAGE_VERSION,
}
