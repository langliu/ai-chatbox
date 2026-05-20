import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { streamText, type ModelMessage } from 'ai'
import { Streamdown } from 'streamdown'
import { Button } from '@workspace/ui/components/button'
import { Input } from '@workspace/ui/components/input'
import { Label } from '@workspace/ui/components/label'
import { Textarea } from '@workspace/ui/components/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog'
import {
  Bot,
  Check,
  ChevronDown,
  Loader2,
  MessageSquare,
  PanelLeft,
  PenLine,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'

const DEFAULT_MODEL = 'x-ai/grok-4.3'
const STORAGE_VERSION = 1
const HISTORY_STORAGE_KEY = 'ai-chatbox:history:v1'
const SETTINGS_STORAGE_KEY = 'ai-chatbox:settings:v1'

type ProviderId = 'openrouter'

interface ProviderSettings {
  provider: ProviderId
  model: string
  apiKey: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
  model?: string
}

interface ChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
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
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>
}

const defaultSettings: ProviderSettings = {
  provider: 'openrouter',
  model: DEFAULT_MODEL,
  apiKey: '',
}

const providerLabel: Record<ProviderId, string> = {
  openrouter: 'OpenRouter',
}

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
      messages,
    }
  })
  .handler(async function* ({ data }) {
    const apiKey = getOpenRouterApiKey(data.apiKey)

    if (!apiKey) {
      throw new Error('请在模型供应商设置中配置 OpenRouter API 密钥')
    }

    const openrouter = createOpenRouter({
      apiKey,
      appName: 'AI Chatbox',
      appUrl: 'https://ai-chatbox.local',
    })

    const result = streamText({
      model: openrouter(data.model),
      messages: data.messages satisfies ModelMessage[],
    })

    for await (const chunk of result.textStream) {
      yield { content: chunk, model: data.model }
    }
  })

export const Route = createFileRoute('/')({ component: ChatboxPage })

function ChatboxPage() {
  const sendToModel = useServerFn(generateChatResponse)
  const [sessions, setSessions] = useState<ChatSession[]>(() => [createEmptySession()])
  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id)
  const [settings, setSettings] = useState<ProviderSettings>(defaultSettings)
  const [settingsDraft, setSettingsDraft] = useState<ProviderSettings>(defaultSettings)
  const [isHydrated, setIsHydrated] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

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
      `${session.title} ${session.messages.map((message) => message.content).join(' ')}`
        .toLowerCase()
        .includes(query),
    )
  }, [search, sessions])

  useEffect(() => {
    const storedSettings = parseSettings(localStorage.getItem(SETTINGS_STORAGE_KEY))
    const storedHistory = parseHistory(localStorage.getItem(HISTORY_STORAGE_KEY))

    if (storedSettings) {
      setSettings(storedSettings)
      setSettingsDraft(storedSettings)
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

  const updateSession = (sessionId: string, updater: (session: ChatSession) => ChatSession) => {
    setSessions((current) =>
      current.map((session) => (session.id === sessionId ? updater(session) : session)),
    )
  }

  const startNewChat = () => {
    const session = createEmptySession()

    setSessions((current) => [session, ...current])
    setActiveSessionId(session.id)
    setInput('')
    setError(null)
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

  const submitMessage = async () => {
    const content = input.trim()

    if (!content || !activeSession || isSending) {
      return
    }

    setError(null)
    setIsSending(true)
    setInput('')

    const now = Date.now()
    const userMessage: ChatMessage = {
      id: newId(),
      role: 'user',
      content,
      createdAt: now,
    }
    const nextMessages = [...activeSession.messages, userMessage]

    updateSession(activeSession.id, (session) => ({
      ...session,
      title: session.messages.length === 0 ? createTitle(content) : session.title,
      updatedAt: now,
      messages: nextMessages,
    }))

    const assistantId = newId()

    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: now,
      model: settings.model,
    }

    updateSession(activeSession.id, (session) => ({
      ...session,
      updatedAt: now,
      messages: [...nextMessages, assistantMessage],
    }))

    try {
      const stream = await sendToModel({
        data: {
          provider: settings.provider,
          model: settings.model,
          apiKey: settings.apiKey,
          messages: nextMessages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        },
      })

      for await (const chunk of stream) {
        updateSession(activeSession.id, (session) => ({
          ...session,
          updatedAt: Date.now(),
          messages: session.messages.map((message) =>
            message.id === assistantId
              ? { ...message, content: message.content + chunk.content }
              : message,
          ),
        }))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '发送消息失败')
    } finally {
      setIsSending(false)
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
            onOpenSettings={() => {
              setSettingsDraft(settings)
              setIsSettingsOpen(true)
            }}
            onSearchChange={setSearch}
            onSelectSession={(id) => {
              setActiveSessionId(id)
              setError(null)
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
              aria-label='打开模型供应商设置'
              className='size-9 text-neutral-300'
              size='icon'
              type='button'
              variant='ghost'
              onClick={() => {
                setSettingsDraft(settings)
                setIsSettingsOpen(true)
              }}
            >
              <Settings className='size-4' />
            </Button>
          </header>

          <div className='flex min-h-0 flex-1 flex-col'>
            <MessageList
              isSending={isSending}
              messages={activeSession?.messages ?? []}
              model={settings.model}
              refElement={messagesEndRef}
            />

            <div className='shrink-0 px-4 pb-4 sm:px-6 sm:pb-6'>
              <ChatComposer
                error={error}
                input={input}
                isSending={isSending}
                onInputChange={setInput}
                onSubmit={submitMessage}
              />
            </div>
          </div>
        </section>
      </div>

      {isSettingsOpen ? (
        <SettingsDialog
          draft={settingsDraft}
          onClose={() => setIsSettingsOpen(false)}
          onDraftChange={setSettingsDraft}
          onSave={() => {
            const next = {
              ...settingsDraft,
              model: settingsDraft.model.trim() || DEFAULT_MODEL,
            }

            setSettings(next)
            setSettingsDraft(next)
            setIsSettingsOpen(false)
          }}
        />
      ) : null}
    </main>
  )
}

function Sidebar({
  activeSessionId,
  filteredSessions,
  search,
  sessionsCount,
  settings,
  onClose,
  onDeleteSession,
  onNewChat,
  onOpenSettings,
  onSearchChange,
  onSelectSession,
}: {
  activeSessionId?: string
  filteredSessions: ChatSession[]
  search: string
  sessionsCount: number
  settings: ProviderSettings
  onClose: () => void
  onDeleteSession: (sessionId: string) => void
  onNewChat: () => void
  onOpenSettings: () => void
  onSearchChange: (value: string) => void
  onSelectSession: (sessionId: string) => void
}) {
  return (
    <>
      <div className='flex h-14 shrink-0 items-center justify-between px-4'>
        <div className='flex min-w-0 items-center gap-2'>
          <div className='flex size-8 items-center justify-center rounded-lg bg-cyan-400 text-black'>
            <Sparkles className='size-4' />
          </div>
          <div className='min-w-0'>
            <p className='truncate text-sm font-semibold'>AI 聊天</p>
            <p className='truncate text-xs text-neutral-500'>{providerLabel[settings.provider]}</p>
          </div>
        </div>
        <Button
          aria-label='关闭侧边栏'
          className='size-8 text-neutral-400 lg:hidden'
          size='icon'
          type='button'
          variant='ghost'
          onClick={onClose}
        >
          <X className='size-4' />
        </Button>
      </div>

      <div className='flex shrink-0 flex-col gap-3 px-3 pb-3'>
        <Button
          className='h-10 justify-start gap-2 rounded-md bg-neutral-900 text-neutral-100 hover:bg-neutral-800'
          type='button'
          variant='ghost'
          onClick={onNewChat}
        >
          <PenLine className='size-4' />
          开始新对话
        </Button>
        <Label className='relative block'>
          <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500' />
          <Input
            aria-label='搜索对话'
            className='h-10 w-full rounded-md border border-white/10 bg-neutral-950 py-2 pr-3 pl-9 text-sm text-neutral-100 placeholder:text-neutral-600 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/15'
            placeholder='搜索对话'
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </Label>
      </div>

      <div className='flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3'>
        <div className='flex items-center justify-between px-2 py-1 text-xs font-medium text-neutral-500'>
          <span>对话列表</span>
          <span>{sessionsCount}</span>
        </div>

        {filteredSessions.map((session) => (
          <div className='group/session relative' key={session.id}>
            <button
              className={`flex h-12 w-full min-w-0 items-center gap-3 rounded-md px-3 text-left transition ${
                session.id === activeSessionId
                  ? 'bg-neutral-900 text-neutral-100'
                  : 'text-neutral-400 hover:bg-neutral-950 hover:text-neutral-100'
              }`}
              type='button'
              onClick={() => onSelectSession(session.id)}
            >
              <MessageSquare className='size-4 shrink-0' />
              <span className='min-w-0 flex-1 truncate text-sm'>{session.title}</span>
            </button>
            <Button
              aria-label={`删除 ${session.title}`}
              className='absolute top-1/2 right-1 size-8 -translate-y-1/2 text-neutral-500 opacity-0 group-hover/session:opacity-100 focus-visible:opacity-100'
              size='icon'
              type='button'
              variant='ghost'
              onClick={() => onDeleteSession(session.id)}
            >
              <Trash2 className='size-4' />
            </Button>
          </div>
        ))}

        {filteredSessions.length === 0 ? (
          <p className='px-3 py-8 text-center text-sm text-neutral-500'>未找到对话</p>
        ) : null}
      </div>

      <div className='shrink-0 border-t border-white/10 p-3'>
        <Button
          className='h-11 w-full justify-between rounded-md text-neutral-300 hover:bg-neutral-900 hover:text-neutral-100'
          type='button'
          variant='ghost'
          onClick={onOpenSettings}
        >
          <span className='flex min-w-0 items-center gap-2'>
            <Settings className='size-4 shrink-0' />
              <span className='truncate'>模型供应商</span>
          </span>
          <ChevronDown className='size-4 shrink-0 text-neutral-500' />
        </Button>
      </div>
    </>
  )
}

function MessageList({
  isSending,
  messages,
  model,
  refElement,
}: {
  isSending: boolean
  messages: ChatMessage[]
  model: string
  refElement: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <div className='min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6'>
      <div className='mx-auto flex w-full max-w-4xl flex-col gap-6'>
        {messages.length === 0 ? (
          <div className='flex min-h-[55vh] flex-col items-center justify-center text-center'>
            <div className='mb-5 flex size-14 items-center justify-center rounded-2xl bg-cyan-300 text-black shadow-[0_0_40px_rgba(103,232,249,0.2)]'>
              <Bot className='size-7' />
            </div>
            <h2 className='text-2xl font-semibold tracking-normal text-neutral-50'>AI 聊天</h2>
            <p className='mt-2 max-w-md text-sm leading-6 text-neutral-500'>
              开始与 {model} 对话。聊天记录保存在本地浏览器中，可从侧边栏继续。
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            const isLastAssistant = isSending && message.role === 'assistant' && index === messages.length - 1
            return (
            <article
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              key={message.id}
            >
              <div
                className={`max-w-[min(760px,88%)] rounded-2xl px-4 py-3 text-sm leading-6 ${
                  message.role === 'user'
                    ? 'bg-neutral-800 text-neutral-50'
                    : 'bg-transparent px-0 text-neutral-200'
                }`}
              >
                {message.role === 'assistant' ? (
                  <div className='mb-2 flex items-center gap-2 text-xs font-medium text-neutral-500'>
                    <div className='flex size-6 items-center justify-center rounded-md bg-cyan-300 text-black'>
                      <Bot className='size-3.5' />
                    </div>
                    <span>{message.model ?? model}</span>
                  </div>
                ) : null}
                {message.role === 'assistant' ? (
                  <Streamdown animated isAnimating={isLastAssistant}>
                    {message.content}
                  </Streamdown>
                ) : (
                  <p className='break-words whitespace-pre-wrap'>{message.content}</p>
                )}
              </div>
            </article>
          )})
        )}

        {isSending ? (
          <div className='flex items-center gap-2 text-sm text-neutral-500'>
            <Loader2 className='size-4 animate-spin' />
            思考中...
          </div>
        ) : null}
        <div ref={refElement} />
      </div>
    </div>
  )
}

function ChatComposer({
  error,
  input,
  isSending,
  onInputChange,
  onSubmit,
}: {
  error: string | null
  input: string
  isSending: boolean
  onInputChange: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <div className='mx-auto w-full max-w-4xl'>
      {error ? (
        <p className='mb-3 rounded-md border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-200'>
          {error}
        </p>
      ) : null}

      <div className='rounded-2xl border border-white/10 bg-[#1d1d1d] p-3 shadow-2xl shadow-black/20'>
        <Textarea
          aria-label='消息输入'
          className='min-h-20 w-full resize-none rounded-none border-0 bg-transparent px-1 text-base leading-6 text-neutral-100 outline-none placeholder:text-neutral-600'
          placeholder='提问、搜索或头脑风暴...'
          rows={3}
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void onSubmit()
            }
          }}
        />
        <div className='flex items-center justify-between pt-2'>
          <div className='text-xs text-neutral-600'>Enter 发送 · Shift+Enter 换行</div>
          <Button
            aria-label='发送消息'
            className='size-10 rounded-xl bg-cyan-300 text-black hover:bg-cyan-200'
            disabled={isSending || !input.trim()}
            size='icon'
            type='button'
            onClick={() => void onSubmit()}
          >
            {isSending ? <Loader2 className='size-4 animate-spin' /> : <Send className='size-4' />}
          </Button>
        </div>
      </div>
    </div>
  )
}

function SettingsDialog({
  draft,
  onClose,
  onDraftChange,
  onSave,
}: {
  draft: ProviderSettings
  onClose: () => void
  onDraftChange: (settings: ProviderSettings) => void
  onSave: () => void
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className='w-full max-w-lg rounded-2xl border border-white/10 bg-[#151515] p-5 text-neutral-100 shadow-2xl sm:max-w-lg'
        showCloseButton={false}
      >
        <DialogHeader>
          <div className='flex items-start justify-between gap-4'>
            <div>
              <DialogTitle>模型供应商</DialogTitle>
              <DialogDescription className='mt-1'>
                配置新的回复使用的模型供应商。
              </DialogDescription>
            </div>
            <Button
              aria-label='关闭设置'
              size='icon'
              type='button'
              variant='ghost'
              onClick={onClose}
            >
              <X className='size-4' />
            </Button>
          </div>
        </DialogHeader>

        <div className='mt-5 flex flex-col gap-4'>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='provider-id'>供应商</Label>
            <Select
              value={draft.provider}
              onValueChange={(value) =>
                onDraftChange({
                  ...draft,
                  provider: value as ProviderId,
                })
              }
            >
              <SelectTrigger className='h-11 w-full rounded-md border border-white/10 bg-neutral-950 text-sm text-neutral-100'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='openrouter'>OpenRouter</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-col gap-2'>
            <Label htmlFor='provider-model'>模型</Label>
            <Input
              aria-label='模型'
              className='h-11 rounded-md border border-white/10 bg-neutral-950 text-sm text-neutral-100 placeholder:text-neutral-600 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/15'
              id='provider-model'
              placeholder={DEFAULT_MODEL}
              value={draft.model}
              onChange={(event) => onDraftChange({ ...draft, model: event.target.value })}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label htmlFor='provider-api-key'>OpenRouter API 密钥</Label>
            <Input
              aria-label='OpenRouter API 密钥'
              className='h-11 rounded-md border border-white/10 bg-neutral-950 text-sm text-neutral-100 placeholder:text-neutral-600 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/15'
              id='provider-api-key'
              placeholder='sk-or-v1-...'
              type='password'
              value={draft.apiKey}
              onChange={(event) => onDraftChange({ ...draft, apiKey: event.target.value })}
            />
            <span className='text-xs leading-5 text-neutral-500'>
              仅在服务器端已配置 OPENROUTER_API_KEY 时可留空。
            </span>
          </div>
        </div>

        <div className='mt-6 flex justify-end gap-2'>
          <Button type='button' variant='ghost' onClick={onClose}>
            取消
          </Button>
          <Button
            className='gap-2 bg-cyan-300 text-black hover:bg-cyan-200'
            type='button'
            onClick={onSave}
          >
            <Check className='size-4' />
            保存
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function createTitle(content: string) {
  const compact = content.replace(/\s+/g, ' ').trim()

  return compact.length > 42 ? `${compact.slice(0, 42)}...` : compact
}

function parseSettings(value: string | null): ProviderSettings | null {
  if (!value) {
    return null
  }

  try {
    const parsed = JSON.parse(value) as Partial<ProviderSettings>

    if (parsed.provider !== 'openrouter') {
      return null
    }

    return {
      provider: 'openrouter',
      model: typeof parsed.model === 'string' ? parsed.model : DEFAULT_MODEL,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    }
  } catch {
    return null
  }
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
    session.messages.every(isChatMessage)
  )
}

function isChatMessage(value: unknown): value is ChatMessage {
  const message = value as ChatMessage

  return (
    typeof message?.id === 'string' &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    typeof message.createdAt === 'number'
  )
}
