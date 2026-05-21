import { Streamdown } from 'streamdown'
import { Button } from '@workspace/ui/components/button'
import { Bot, Check, CircleAlert, Copy, Lightbulb, Loader2, RefreshCw } from 'lucide-react'
import type { ChatMessage } from './types'
import { formatDuration } from './utils'

function MessageList({
  copiedMessageId,
  isSending,
  messages,
  model,
  refElement,
  sendingMessageId,
  timerNow,
  onCopy,
  onRetry,
}: {
  copiedMessageId: string | null
  isSending: boolean
  messages: ChatMessage[]
  model: string
  refElement: React.RefObject<HTMLDivElement | null>
  sendingMessageId: string | null
  timerNow: number
  onCopy: (message: ChatMessage) => void
  onRetry: (messageId: string) => void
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
          messages.map((message) => {
            const isGenerating = isSending && message.id === sendingMessageId
            const hasAssistantContent = message.content.trim().length > 0
            const isCancelledAssistant =
              message.role === 'assistant' && message.status === 'cancelled'
            const isBlankAssistantFailure =
              message.role === 'assistant' &&
              !isGenerating &&
              !hasAssistantContent &&
              message.status !== 'error' &&
              message.status !== 'cancelled'
            const displayedError =
              message.status === 'error'
                ? (message.error ?? 'AI 响应失败，请稍后重试。')
                : isBlankAssistantFailure
                  ? 'AI 响应结束但没有返回任何内容，请检查模型或供应商错误。'
                  : null
            const thinkingDurationMs =
              message.thinkingDurationMs ??
              (isGenerating && message.thinkingStartedAt
                ? Math.max(0, timerNow - message.thinkingStartedAt)
                : undefined)
            const canCopy =
              message.role === 'assistant' &&
              (message.content.trim().length > 0 || Boolean(displayedError?.trim()))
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
                    <div className='mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-neutral-500'>
                      <div className='flex size-6 items-center justify-center rounded-md bg-cyan-300 text-black'>
                        <Bot className='size-3.5' />
                      </div>
                      <span className='min-w-0 truncate'>{message.model ?? model}</span>
                      {thinkingDurationMs !== undefined ? (
                        <span className='inline-flex items-center gap-1.5 text-neutral-400'>
                          <Lightbulb className='size-3.5 text-yellow-300' />
                          思考了 {formatDuration(thinkingDurationMs)}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {message.role === 'assistant' ? (
                    <div className='flex flex-col gap-3'>
                      {hasAssistantContent ? (
                        <Streamdown animated isAnimating={isGenerating}>
                          {message.content}
                        </Streamdown>
                      ) : null}
                      {displayedError ? (
                        <div className='rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2.5 text-red-100'>
                          <div className='flex items-center gap-2 text-sm font-medium'>
                            <CircleAlert className='size-4 shrink-0' />
                            <span>响应失败</span>
                          </div>
                          <p className='mt-1 text-sm leading-6 break-words text-red-200/90'>
                            {displayedError}
                          </p>
                        </div>
                      ) : null}
                      {isCancelledAssistant && !hasAssistantContent ? (
                        <div className='rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 text-neutral-300'>
                          <div className='flex items-center gap-2 text-sm font-medium'>
                            <CircleAlert className='size-4 shrink-0 text-neutral-500' />
                            <span>已中止</span>
                          </div>
                          <p className='mt-1 text-sm leading-6 text-neutral-500'>
                            本次回复已中止，可以点击下方按钮重试。
                          </p>
                        </div>
                      ) : null}
                      {isGenerating && !hasAssistantContent && message.status !== 'error' ? (
                        <div className='flex items-center gap-2 text-sm text-neutral-500'>
                          <Loader2 className='size-4 animate-spin' />
                          正在思考...
                        </div>
                      ) : null}
                      {!isGenerating &&
                      (hasAssistantContent || displayedError || isCancelledAssistant) ? (
                        <div className='flex items-center gap-1 text-neutral-500'>
                          <Button
                            aria-label='重试这条回复'
                            className='size-8 rounded-md text-neutral-500 hover:bg-neutral-900 hover:text-neutral-100'
                            disabled={isSending}
                            size='icon'
                            title='重试'
                            type='button'
                            variant='ghost'
                            onClick={() => onRetry(message.id)}
                          >
                            <RefreshCw className='size-4' />
                          </Button>
                          <Button
                            aria-label='复制这条回复'
                            className='size-8 rounded-md text-neutral-500 hover:bg-neutral-900 hover:text-neutral-100'
                            disabled={!canCopy}
                            size='icon'
                            title='复制'
                            type='button'
                            variant='ghost'
                            onClick={() => onCopy(message)}
                          >
                            {copiedMessageId === message.id ? (
                              <Check className='size-4 text-cyan-200' />
                            ) : (
                              <Copy className='size-4' />
                            )}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className='break-words whitespace-pre-wrap'>{message.content}</p>
                  )}
                </div>
              </article>
            )
          })
        )}

        {isSending && !sendingMessageId ? (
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

export { MessageList }
