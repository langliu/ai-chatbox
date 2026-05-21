import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { streamText, type ModelMessage } from 'ai'
import { Button } from '@workspace/ui/components/button'
import {
  DEFAULT_MODEL,
  SETTINGS_STORAGE_KEY,
  defaultSettings,
  parseSettings,
  providerLabel,
  type ProviderSettings,
} from '@/lib/settings'
import { PanelLeft, Settings } from 'lucide-react'

import { ChatComposer } from '@/features/chat/chat-composer'
import { MessageList } from '@/features/chat/message-list'
import { ConversationSettingsDialog } from '@/features/chat/settings-dialog'
import { Sidebar } from '@/features/chat/sidebar'
import {
  type ChatMessage,
  type ChatSession,
  type ConversationSettingsDraft,
  type GenerateChatChunk,
  type GenerateChatInput,
  type StoredHistory,
} from '@/features/chat/types'
import {
  createEmptySession,
  createTitle,
  getErrorMessage,
  HISTORY_STORAGE_KEY,
  isAbortError,
  newId,
  parseHistory,
  STORAGE_VERSION,
} from '@/features/chat/utils'

const FIRST_RESPONSE_TIMEOUT_MS = 60_000

interface StreamCancelToken {
  cancelled: boolean
  resolve?: () => void
}

const readEnv = (name: string) =>
  (
    globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | undefined> }
    }
  ).process?.env?.[name]

const getCloudflareEnv = () => {
  const request = getRequest() as Request & {
    runtime?: {
      cloudflare?: {
        env?: Record<string, string | undefined>
      }
    }
  }

  return request.runtime?.cloudflare?.env
}

const getOpenRouterApiKey = (apiKey?: string) => {
  const trimmed = apiKey?.trim()

  if (trimmed) {
    return trimmed
  }

  return getCloudflareEnv()?.OPENROUTER_API_KEY ?? readEnv('OPENROUTER_API_KEY') ?? ''
}

const generateChatResponse = createServerFn({ method: 'POST' })
  .inputValidator((input: GenerateChatInput) => {
    if (input.provider !== 'openrouter') {
      throw new Error('此版本仅支持 OpenRouter')
    }

    const model = input.model.trim() || DEFAULT_MODEL
    const systemPrompt = input.systemPrompt?.trim()
    const messages = input.messages
      .filter((message) => message.content.trim())
      .slice(-24)
      .map((message) => ({
        role: message.role,
        content: message.content.trim(),
      }))

    if (messages.length === 0 || messages.at(-1)?.role !== 'user') {
      throw new Error('请发送一条消息')
    }

    return {
      provider: input.provider,
      model,
      apiKey: input.apiKey,
      systemPrompt,
      messages,
    }
  })
  .handler(async function* ({ data }): AsyncGenerator<GenerateChatChunk> {
    const apiKey = getOpenRouterApiKey(data.apiKey)

    if (!apiKey) {
      yield {
        error: '请在设置中配置 OpenRouter API 密钥',
        model: data.model,
      }
      return
    }

    const openrouter = createOpenRouter({
      apiKey,
      appName: 'AI Chatbox',
      appUrl: 'https://ai-chatbox.local',
    })

    const timeoutController = new AbortController()
    const timeoutId = setTimeout(() => {
      timeoutController.abort(new Error('AI 超过 60 秒未返回响应，已中断本次请求'))
    }, FIRST_RESPONSE_TIMEOUT_MS)
    let receivedFirstChunk = false

    try {
      const result = streamText({
        abortSignal: timeoutController.signal,
        model: openrouter(data.model),
        messages: [
          ...(data.systemPrompt ? [{ role: 'system' as const, content: data.systemPrompt }] : []),
          ...data.messages,
        ] satisfies ModelMessage[],
      })

      for await (const part of result.fullStream) {
        if (part.type === 'error') {
          yield {
            error: getErrorMessage(part.error),
            model: data.model,
          }
          return
        }

        if (part.type === 'abort') {
          yield {
            error: part.reason ?? 'AI 响应已中断',
            model: data.model,
          }
          return
        }

        if (part.type === 'finish' && part.finishReason === 'error') {
          yield {
            error: 'AI 供应商返回了错误结束状态',
            model: data.model,
          }
          return
        }

        if (part.type !== 'text-delta') {
          continue
        }

        if (!receivedFirstChunk) {
          receivedFirstChunk = true
          clearTimeout(timeoutId)
        }

        yield { content: part.text, model: data.model }
      }

      if (!receivedFirstChunk) {
        yield {
          error: 'AI 响应结束但没有返回任何内容，请检查模型或供应商错误。',
          model: data.model,
        }
      }
    } catch (cause) {
      if (timeoutController.signal.aborted) {
        yield {
          error: 'AI 超过 60 秒未返回响应，已中断本次请求',
          model: data.model,
        }
        return
      }

      yield {
        error: getErrorMessage(cause),
        model: data.model,
      }
    } finally {
      clearTimeout(timeoutId)
    }
  })

export const Route = createFileRoute('/')({ component: ChatboxPage })

function ChatboxPage() {
  const sendToModel = useServerFn(generateChatResponse)
  const navigate = useNavigate()
  const [sessions, setSessions] = useState<ChatSession[]>(() => [createEmptySession()])
  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id)
  const [settings, setSettings] = useState<ProviderSettings>(defaultSettings)
  const [isHydrated, setIsHydrated] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [sendingMessageId, setSendingMessageId] = useState<string | null>(null)
  const [timerNow, setTimerNow] = useState(Date.now())
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null)
  const [isConversationSettingsOpen, setIsConversationSettingsOpen] = useState(false)
  const [conversationSettingsDraft, setConversationSettingsDraft] =
    useState<ConversationSettingsDraft>({
      title: '',
      systemPrompt: '',
    })
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const copyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelRef = useRef<StreamCancelToken | null>(null)

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) ?? sessions[0],
    [activeSessionId, sessions],
  )

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) {
      return sessions
    }

    return sessions.filter((session) =>
      `${session.title} ${session.systemPrompt ?? ''} ${session.messages
        .map((message) => message.content)
        .join(' ')}`
        .toLowerCase()
        .includes(query),
    )
  }, [search, sessions])

  useEffect(() => {
    const storedSettings = parseSettings(localStorage.getItem(SETTINGS_STORAGE_KEY))
    const storedHistory = parseHistory(localStorage.getItem(HISTORY_STORAGE_KEY))

    if (storedSettings) {
      setSettings(storedSettings)
    }

    if (storedHistory) {
      setSessions(storedHistory.sessions)
      setActiveSessionId(storedHistory.activeSessionId)
    }

    setIsHydrated(true)
  }, [])

  useEffect(() => {
    if (!isHydrated) {
      return
    }

    const history: StoredHistory = {
      version: STORAGE_VERSION,
      activeSessionId: activeSession?.id ?? '',
      sessions,
    }

    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
  }, [activeSession?.id, isHydrated, sessions])

  useEffect(() => {
    if (!isHydrated) {
      return
    }

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  }, [isHydrated, settings])

  const lastMessageContent = activeSession?.messages.at(-1)?.content ?? ''

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'end' })
  }, [activeSession?.messages.length, lastMessageContent, isSending])

  useEffect(() => {
    if (!isSending || !sendingMessageId) {
      return
    }

    setTimerNow(Date.now())
    const intervalId = setInterval(() => {
      setTimerNow(Date.now())
    }, 100)

    return () => clearInterval(intervalId)
  }, [isSending, sendingMessageId])

  useEffect(() => {
    return () => {
      if (copyResetTimeoutRef.current) {
        clearTimeout(copyResetTimeoutRef.current)
      }
    }
  }, [])

  const updateSession = (sessionId: string, updater: (session: ChatSession) => ChatSession) => {
    setSessions((current) =>
      current.map((session) => (session.id === sessionId ? updater(session) : session)),
    )
  }

  const openSettings = () => {
    void navigate({ to: '/settings/model-providers' })
  }

  const openConversationSettings = () => {
    if (!activeSession) {
      return
    }

    setConversationSettingsDraft({
      title: activeSession.title,
      systemPrompt: activeSession.systemPrompt ?? '',
    })
    setIsConversationSettingsOpen(true)
  }

  const saveConversationSettings = () => {
    if (!activeSession) {
      return
    }

    const title = conversationSettingsDraft.title.trim() || '新对话'
    const systemPrompt = conversationSettingsDraft.systemPrompt.trim()

    updateSession(activeSession.id, (session) => ({
      ...session,
      title,
      systemPrompt: systemPrompt || undefined,
      updatedAt: Date.now(),
    }))
    setConversationSettingsDraft({ title, systemPrompt })
    setIsConversationSettingsOpen(false)
  }

  const startNewChat = () => {
    const session = createEmptySession()

    setSessions((current) => [session, ...current])
    setActiveSessionId(session.id)
    setInput('')
    setIsSidebarOpen(false)
  }

  const deleteSession = (sessionId: string) => {
    setSessions((current) => {
      const next = current.filter((session) => session.id !== sessionId)
      const fallback = next[0] ?? createEmptySession()

      if (!next.length) {
        setActiveSessionId(fallback.id)
        return [fallback]
      }

      if (activeSessionId === sessionId) {
        setActiveSessionId(fallback.id)
      }

      return next
    })
  }

  const streamAssistantMessage = async ({
    assistantMessage,
    nextMessages,
    promptMessages,
    sessionId,
    systemPrompt,
    title,
  }: {
    assistantMessage: ChatMessage
    nextMessages: ChatMessage[]
    promptMessages: ChatMessage[]
    sessionId: string
    systemPrompt?: string
    title?: string
  }) => {
    setIsSending(true)
    setSendingMessageId(assistantMessage.id)
    setTimerNow(Date.now())

    const cancelToken: StreamCancelToken = { cancelled: false }
    cancelRef.current = cancelToken

    updateSession(sessionId, (session) => ({
      ...session,
      title: title ?? session.title,
      updatedAt: assistantMessage.createdAt,
      messages: nextMessages,
    }))

    let receivedFirstChunk = false

    const setAssistantError = (message: string) => {
      updateSession(sessionId, (session) => ({
        ...session,
        updatedAt: Date.now(),
        messages: session.messages.map((messageItem) =>
          messageItem.id === assistantMessage.id
            ? {
                ...messageItem,
                status: 'error',
                error: message,
                thinkingDurationMs:
                  messageItem.thinkingDurationMs ??
                  Math.max(0, Date.now() - (messageItem.thinkingStartedAt ?? Date.now())),
              }
            : messageItem,
        ),
      }))
    }

    const finishCancelledMessage = () => {
      updateSession(sessionId, (session) => ({
        ...session,
        updatedAt: Date.now(),
        messages: session.messages.map((messageItem) => {
          if (messageItem.id !== assistantMessage.id) {
            return messageItem
          }

          return {
            ...messageItem,
            status: 'cancelled',
            thinkingDurationMs:
              messageItem.thinkingDurationMs ??
              Math.max(0, Date.now() - (messageItem.thinkingStartedAt ?? Date.now())),
          }
        }),
      }))
    }

    const waitForCancel = () =>
      new Promise<null>((resolve) => {
        cancelToken.resolve = () => resolve(null)
      })

    try {
      const streamPromise = sendToModel({
        data: {
          provider: settings.provider,
          model: settings.model,
          apiKey: settings.apiKey,
          systemPrompt,
          messages: promptMessages
            .filter((message) => message.status !== 'error')
            .map((message) => ({
              role: message.role,
              content: message.content,
            })),
        },
      }).catch((cause) => {
        if (cancelToken.cancelled || isAbortError(cause)) {
          return null
        }

        throw cause
      })

      const stream = await Promise.race([streamPromise, waitForCancel()])
      cancelToken.resolve = undefined

      if (!stream || cancelToken.cancelled) {
        finishCancelledMessage()
        return
      }

      const iterator = stream[Symbol.asyncIterator]()

      try {
        while (true) {
          const next = await Promise.race([
            Promise.resolve(iterator.next()).catch((cause) => {
              if (cancelToken.cancelled || isAbortError(cause)) {
                return null
              }

              throw cause
            }),
            waitForCancel(),
          ])
          cancelToken.resolve = undefined

          if (!next || next.done || cancelToken.cancelled) {
            if (cancelToken.cancelled) {
              finishCancelledMessage()
            }
            return
          }

          const chunk = next.value

          if (chunk.error) {
            setAssistantError(chunk.error)
            return
          }

          if (!chunk.content) {
            continue
          }

          const now = Date.now()

          updateSession(sessionId, (session) => ({
            ...session,
            updatedAt: now,
            messages: session.messages.map((messageItem) =>
              messageItem.id === assistantMessage.id
                ? {
                    ...messageItem,
                    content: messageItem.content + chunk.content,
                    thinkingDurationMs: receivedFirstChunk
                      ? messageItem.thinkingDurationMs
                      : Math.max(0, now - (messageItem.thinkingStartedAt ?? now)),
                  }
                : messageItem,
            ),
          }))

          receivedFirstChunk = true
        }
      } catch (streamError) {
        if (cancelToken.cancelled || isAbortError(streamError)) {
          finishCancelledMessage()
          return
        }
        setAssistantError(getErrorMessage(streamError))
      }
    } catch (cause) {
      if (cancelToken.cancelled || isAbortError(cause)) {
        finishCancelledMessage()
        return
      }
      setAssistantError(getErrorMessage(cause))
    } finally {
      if (cancelRef.current === cancelToken) {
        cancelRef.current = null
      }
      setIsSending(false)
      setSendingMessageId(null)
    }
  }

  const cancelMessage = () => {
    const cancelToken = cancelRef.current

    if (!cancelToken) {
      return
    }

    cancelToken.cancelled = true
    cancelToken.resolve?.()
  }

  const submitMessage = async () => {
    const content = input.trim()

    if (!content || !activeSession || isSending) {
      return
    }

    setInput('')

    const now = Date.now()
    const userMessage: ChatMessage = {
      id: newId(),
      role: 'user',
      content,
      createdAt: now,
    }
    const promptMessages = [...activeSession.messages, userMessage]
    const assistantMessage: ChatMessage = {
      id: newId(),
      role: 'assistant',
      content: '',
      createdAt: now,
      model: settings.model,
      thinkingStartedAt: now,
    }

    await streamAssistantMessage({
      assistantMessage,
      nextMessages: [...promptMessages, assistantMessage],
      promptMessages,
      sessionId: activeSession.id,
      systemPrompt: activeSession.systemPrompt,
      title:
        activeSession.messages.length === 0 && activeSession.title === '新对话'
          ? createTitle(content)
          : activeSession.title,
    })
  }

  const retryAssistantMessage = async (messageId: string) => {
    if (!activeSession || isSending) {
      return
    }

    const assistantIndex = activeSession.messages.findIndex((message) => message.id === messageId)

    if (assistantIndex < 0 || activeSession.messages[assistantIndex]?.role !== 'assistant') {
      return
    }

    const promptMessages = activeSession.messages.slice(0, assistantIndex)

    if (promptMessages.at(-1)?.role !== 'user') {
      return
    }

    const now = Date.now()
    const assistantMessage: ChatMessage = {
      id: newId(),
      role: 'assistant',
      content: '',
      createdAt: now,
      model: settings.model,
      thinkingStartedAt: now,
    }

    await streamAssistantMessage({
      assistantMessage,
      nextMessages: activeSession.messages.map((message, index) =>
        index === assistantIndex ? assistantMessage : message,
      ),
      promptMessages,
      sessionId: activeSession.id,
      systemPrompt: activeSession.systemPrompt,
    })
  }

  const copyAssistantMessage = async (message: ChatMessage) => {
    const text =
      message.content.trim() ||
      message.error?.trim() ||
      (message.role === 'assistant'
        ? 'AI 响应结束但没有返回任何内容，请检查模型或供应商错误。'
        : '')

    if (!text) {
      return
    }

    try {
      await navigator.clipboard.writeText(text)
      setCopiedMessageId(message.id)

      if (copyResetTimeoutRef.current) {
        clearTimeout(copyResetTimeoutRef.current)
      }

      copyResetTimeoutRef.current = setTimeout(() => {
        setCopiedMessageId(null)
      }, 1600)
    } catch (cause) {
      console.warn('复制失败，请检查浏览器剪贴板权限', cause)
    }
  }

  return (
    <main className='dark h-svh overflow-hidden bg-[#080808] text-neutral-100'>
      <div className='grid h-full grid-cols-1 lg:grid-cols-[300px_1fr]'>
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-[min(86vw,300px)] flex-col border-r border-white/10 bg-black transition-transform lg:static lg:w-auto lg:translate-x-0 ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar
            activeSessionId={activeSession?.id}
            filteredSessions={filteredSessions}
            search={search}
            sessionsCount={sessions.length}
            settings={settings}
            onClose={() => setIsSidebarOpen(false)}
            onDeleteSession={deleteSession}
            onNewChat={startNewChat}
            onOpenSettings={openSettings}
            onSearchChange={setSearch}
            onSelectSession={(id) => {
              setActiveSessionId(id)
              setIsSidebarOpen(false)
            }}
          />
        </aside>

        {isSidebarOpen ? (
          <button
            aria-label='关闭侧边栏'
            className='fixed inset-0 z-30 bg-black/60 lg:hidden'
            type='button'
            onClick={() => setIsSidebarOpen(false)}
          />
        ) : null}

        <section className='flex min-h-0 min-w-0 flex-col bg-[#101010]'>
          <header className='flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4 sm:px-5'>
            <div className='flex min-w-0 items-center gap-3'>
              <Button
                aria-label='打开侧边栏'
                className='size-9 text-neutral-300 lg:hidden'
                size='icon'
                type='button'
                variant='ghost'
                onClick={() => setIsSidebarOpen(true)}
              >
                <PanelLeft className='size-5' />
              </Button>
              <div className='min-w-0'>
                <h1 className='truncate text-sm font-semibold text-neutral-100 sm:text-base'>
                  {activeSession?.title ?? 'AI 聊天'}
                </h1>
                <p className='truncate text-xs text-neutral-500'>
                  {providerLabel[settings.provider]} · {settings.model}
                </p>
              </div>
            </div>
            <Button
              aria-label='打开设置'
              className='size-9 text-neutral-300'
              size='icon'
              type='button'
              variant='ghost'
              onClick={openSettings}
            >
              <Settings className='size-4' />
            </Button>
          </header>

          <div className='flex min-h-0 flex-1 flex-col'>
            <MessageList
              copiedMessageId={copiedMessageId}
              isSending={isSending}
              messages={activeSession?.messages ?? []}
              model={settings.model}
              refElement={messagesEndRef}
              sendingMessageId={sendingMessageId}
              timerNow={timerNow}
              onCopy={copyAssistantMessage}
              onRetry={retryAssistantMessage}
            />

            <div className='shrink-0 px-4 pb-4 sm:px-6 sm:pb-6'>
              <ChatComposer
                input={input}
                isSending={isSending}
                model={settings.model}
                onCancel={cancelMessage}
                onInputChange={setInput}
                onModelChange={(model) =>
                  setSettings((current) => ({
                    ...current,
                    model,
                  }))
                }
                onOpenConversationSettings={openConversationSettings}
                onOpenSettings={openSettings}
                onSubmit={submitMessage}
              />
            </div>
          </div>
        </section>
      </div>
      <ConversationSettingsDialog
        draft={conversationSettingsDraft}
        isOpen={isConversationSettingsOpen}
        onClose={() => setIsConversationSettingsOpen(false)}
        onDraftChange={setConversationSettingsDraft}
        onSave={saveConversationSettings}
      />
    </main>
  )
}
