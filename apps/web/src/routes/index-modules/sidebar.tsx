import { Button } from '@workspace/ui/components/button'
import { Input } from '@workspace/ui/components/input'
import { Label } from '@workspace/ui/components/label'
import { providerLabel, type ProviderSettings } from '@/lib/settings'
import {
  ChevronDown,
  MessageSquare,
  PenLine,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import type { ChatSession } from './types'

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
            <span className='truncate'>设置</span>
          </span>
          <ChevronDown className='size-4 shrink-0 text-neutral-500' />
        </Button>
      </div>
    </>
  )
}

export { Sidebar }
