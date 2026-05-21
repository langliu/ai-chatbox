import { Button } from '@workspace/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog'
import { Input } from '@workspace/ui/components/input'
import { Label } from '@workspace/ui/components/label'
import { Textarea } from '@workspace/ui/components/textarea'
import { X } from 'lucide-react'
import type { ConversationSettingsDraft } from './types'

function ConversationSettingsDialog({
  draft,
  isOpen,
  onClose,
  onDraftChange,
  onSave,
}: {
  draft: ConversationSettingsDraft
  isOpen: boolean
  onClose: () => void
  onDraftChange: (draft: ConversationSettingsDraft) => void
  onSave: () => void
}) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className='w-[min(720px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#202020] p-0 text-neutral-100 shadow-2xl'
        showCloseButton={false}
      >
        <DialogHeader className='border-b border-white/10 px-6 py-5'>
          <div className='flex items-start justify-between gap-4'>
            <div>
              <DialogTitle className='text-xl font-semibold tracking-normal'>对话设置</DialogTitle>
              <DialogDescription className='mt-1 text-sm text-neutral-500'>
                调整当前会话的标题和系统提示词。
              </DialogDescription>
            </div>
            <Button
              aria-label='关闭对话设置'
              className='size-9 text-neutral-400 hover:bg-white/8 hover:text-neutral-100'
              size='icon'
              type='button'
              variant='ghost'
              onClick={onClose}
            >
              <X className='size-5' />
            </Button>
          </div>
        </DialogHeader>

        <div className='flex flex-col gap-5 px-6 py-5'>
          <div className='flex flex-col gap-2'>
            <Label className='text-sm font-semibold text-neutral-100' htmlFor='conversation-title'>
              名称
            </Label>
            <Input
              aria-label='当前会话名称'
              className='h-11 rounded-md border-white/10 bg-white/6 text-base text-neutral-100 placeholder:text-neutral-500 focus-visible:border-sky-500 focus-visible:ring-sky-500/20'
              id='conversation-title'
              value={draft.title}
              onChange={(event) => onDraftChange({ ...draft, title: event.target.value })}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label className='text-sm font-semibold text-neutral-100' htmlFor='conversation-system'>
              系统提示词（角色设定）
            </Label>
            <Textarea
              aria-label='当前会话系统提示词'
              className='min-h-32 resize-y rounded-md border-white/10 bg-white/6 text-base leading-6 text-neutral-100 placeholder:text-neutral-500 focus-visible:border-sky-500 focus-visible:ring-sky-500/20'
              id='conversation-system'
              placeholder='不设置系统提示词'
              value={draft.systemPrompt}
              onChange={(event) => onDraftChange({ ...draft, systemPrompt: event.target.value })}
            />
            <p className='text-xs leading-5 text-neutral-500'>
              留空时不会向模型发送系统提示词，仅使用普通对话上下文。
            </p>
          </div>
        </div>

        <div className='flex justify-end gap-3 border-t border-white/10 bg-[#1b1b1b] px-6 py-4'>
          <Button
            className='h-10 rounded-md bg-white/8 px-5 text-neutral-300 hover:bg-white/12 hover:text-white'
            type='button'
            variant='ghost'
            onClick={onClose}
          >
            取消
          </Button>
          <Button
            className='h-10 rounded-md bg-sky-600 px-5 text-white hover:bg-sky-500'
            type='button'
            onClick={onSave}
          >
            保存
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export { ConversationSettingsDialog }
