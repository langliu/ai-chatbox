import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  DEFAULT_MODEL,
  OPENROUTER_MODELS,
  defaultSettings,
  formatModelLabel,
  readSettings,
  writeSettings,
  type OpenRouterModelConfig,
  type ProviderSettings,
} from '@/lib/settings'
import { Button } from '@workspace/ui/components/button'
import { Input } from '@workspace/ui/components/input'
import { Label } from '@workspace/ui/components/label'
import {
  ArrowUpRight,
  Bot,
  Box,
  Check,
  ChevronDown,
  CircleMinus,
  Database,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Globe2,
  Keyboard,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react'

export const Route = createFileRoute('/settings/model-providers')({
  component: ModelProvidersSettingsPage,
})

const settingsMenus: Array<{
  label: string
  icon: ComponentType<{ className?: string }>
  href?: '/settings/model-providers'
}> = [
  { label: '模型提供方', icon: Box, href: '/settings/model-providers' },
  { label: '默认模型', icon: Bot },
  { label: '联网搜索', icon: Globe2 },
  { label: '文档解析器', icon: FileText },
  { label: '对话设置', icon: MessageSquareText },
  { label: '键盘快捷键', icon: Keyboard },
  { label: '常规设置', icon: SlidersHorizontal },
]

const providers = [
  { id: 'openrouter', label: 'OpenRouter', active: true, badge: 'OR' },
  { id: 'ollama', label: 'Ollama', active: false, badge: 'OL' },
  { id: 'lm-studio', label: 'LM Studio', active: false, badge: 'LM' },
  { id: 'azure-openai', label: 'Azure OpenAI', active: false, badge: 'AZ' },
  { id: 'groq', label: 'Groq', active: false, badge: 'GQ' },
  { id: 'xai', label: 'xAI', active: false, badge: 'x1' },
  { id: 'mistral', label: 'Mistral AI', active: false, badge: 'MI' },
  { id: 'perplexity', label: 'Perplexity', active: false, badge: 'PX' },
]

type ApiKeyCheckState = 'idle' | 'saved' | 'missing'

function ModelProvidersSettingsPage() {
  const navigate = useNavigate()
  const [settings, setSettings] = useState<ProviderSettings>(defaultSettings)
  const [showApiKey, setShowApiKey] = useState(false)
  const [checkState, setCheckState] = useState<ApiKeyCheckState>('idle')

  useEffect(() => {
    setSettings(readSettings())
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void navigate({ to: '/' })
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate])

  const selectedModelLabel = useMemo(() => formatModelLabel(settings.model), [settings.model])

  const saveSettings = (next: ProviderSettings) => {
    const normalized = {
      ...next,
      model: next.model.trim() || DEFAULT_MODEL,
    }

    setSettings(normalized)
    writeSettings(normalized)
  }

  return (
    <main className='dark flex h-svh flex-col overflow-hidden bg-[#202020] text-neutral-100'>
      <header className='flex h-[72px] shrink-0 items-center justify-between border-b border-white/10 px-6 sm:px-10'>
        <h1 className='text-2xl font-semibold tracking-normal'>设置</h1>
        <div className='flex items-center gap-3 text-sm font-medium text-neutral-500'>
          <span className='hidden sm:inline'>ESC</span>
          <Button
            aria-label='关闭设置'
            className='size-11 rounded-full bg-white/8 text-neutral-300 hover:bg-white/12 hover:text-white'
            size='icon'
            type='button'
            variant='ghost'
            onClick={() => void navigate({ to: '/' })}
          >
            <X className='size-5' />
          </Button>
        </div>
      </header>

      <div className='grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[292px_298px_minmax(0,1fr)]'>
        <aside className='hidden min-h-0 border-r border-white/10 lg:flex lg:flex-col'>
          <div className='flex items-center gap-3 px-12 py-8 text-sm font-medium text-neutral-300'>
            <Sparkles className='size-5 text-neutral-200' />
            Chatbox AI
          </div>
          <nav className='flex flex-col gap-2 px-3'>
            {settingsMenus.map((item) => (
              <SettingsMenuItem
                href={item.href}
                icon={item.icon}
                isActive={item.href === '/settings/model-providers'}
                key={item.label}
                label={item.label}
              />
            ))}
          </nav>
        </aside>

        <aside className='hidden min-h-0 border-r border-white/10 lg:flex lg:flex-col'>
          <div className='flex items-center gap-3 px-7 py-6'>
            <div className='flex size-10 items-center justify-center rounded-full bg-violet-600 text-white'>
              <SlidersHorizontal className='size-5' />
            </div>
            <span className='font-medium text-neutral-200'>模型提供方</span>
          </div>

          <div className='flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-4'>
            {providers.map((provider) => (
              <button
                aria-current={provider.active ? 'page' : undefined}
                className={`flex h-20 items-center gap-3 rounded-lg px-5 text-left transition ${
                  provider.active
                    ? 'bg-sky-500/16 text-sky-300'
                    : 'cursor-not-allowed text-neutral-400 opacity-55'
                }`}
                disabled={!provider.active}
                key={provider.id}
                title={provider.active ? provider.label : '暂未支持'}
                type='button'
              >
                <ProviderBadge label={provider.badge} />
                <span className='min-w-0 flex-1 truncate text-sm font-medium'>
                  {provider.label}
                </span>
                {provider.active ? <span className='size-2 rounded-full bg-emerald-500' /> : null}
              </button>
            ))}
          </div>
        </aside>

        <section className='min-h-0 overflow-y-auto px-4 py-6 sm:px-6 lg:px-5 lg:py-5'>
          <div className='mx-auto flex max-w-5xl flex-col gap-6'>
            <div className='flex flex-wrap items-center justify-between gap-3 lg:hidden'>
              <div className='flex items-center gap-2 text-sm text-neutral-400'>
                <span>设置</span>
                <ChevronDown className='size-4 -rotate-90' />
                <span className='text-neutral-100'>模型提供方</span>
              </div>
              <ProviderBadge label='OR' />
            </div>

            <header className='flex flex-wrap items-center justify-between gap-4'>
              <div>
                <div className='flex items-center gap-2'>
                  <h2 className='text-3xl font-semibold tracking-normal text-neutral-200'>
                    OpenRouter
                  </h2>
                  <a
                    aria-label='打开 OpenRouter'
                    className='text-neutral-500 transition hover:text-neutral-200'
                    href='https://openrouter.ai/'
                    rel='noreferrer'
                    target='_blank'
                  >
                    <ArrowUpRight className='size-6' />
                  </a>
                </div>
                <p className='mt-2 text-sm text-neutral-500'>当前默认模型：{selectedModelLabel}</p>
              </div>
            </header>

            <section className='flex flex-col gap-3'>
              <Label className='text-base text-neutral-100' htmlFor='openrouter-api-key'>
                API 密钥
              </Label>
              <div className='flex flex-col gap-2 sm:flex-row'>
                <div className='relative min-w-0 flex-1'>
                  <Input
                    aria-label='OpenRouter API 密钥'
                    className='h-11 rounded-md border-white/10 bg-white/6 pr-12 text-sm text-neutral-100 placeholder:text-neutral-500 focus-visible:border-sky-400/70 focus-visible:ring-sky-400/15'
                    id='openrouter-api-key'
                    placeholder='sk-or-v1-...'
                    type={showApiKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(event) => {
                      setCheckState('idle')
                      saveSettings({ ...settings, apiKey: event.target.value })
                    }}
                  />
                  <Button
                    aria-label={showApiKey ? '隐藏 API 密钥' : '显示 API 密钥'}
                    className='absolute top-1/2 right-1 size-9 -translate-y-1/2 text-neutral-400 hover:bg-white/8 hover:text-neutral-100'
                    size='icon'
                    type='button'
                    variant='ghost'
                    onClick={() => setShowApiKey((current) => !current)}
                  >
                    {showApiKey ? <EyeOff className='size-4' /> : <Eye className='size-4' />}
                  </Button>
                </div>
                <Button
                  className='h-11 rounded-md bg-sky-600 px-6 text-white hover:bg-sky-500'
                  type='button'
                  onClick={() => setCheckState(settings.apiKey.trim() ? 'saved' : 'missing')}
                >
                  检查
                </Button>
              </div>
              {checkState !== 'idle' ? (
                <p
                  className={`text-sm ${
                    checkState === 'saved' ? 'text-emerald-400' : 'text-red-300'
                  }`}
                >
                  {checkState === 'saved' ? 'API 密钥已保存。' : '请输入 OpenRouter API 密钥。'}
                </p>
              ) : null}
            </section>

            <section className='flex min-h-0 flex-col gap-3'>
              <div className='flex items-center justify-between gap-3'>
                <h3 className='text-base font-semibold text-neutral-100'>模型</h3>
                <div className='flex items-center gap-2'>
                  <Button
                    className='h-8 rounded-md bg-sky-600/30 px-3 text-sky-200 hover:bg-sky-600/40'
                    type='button'
                    variant='ghost'
                    onClick={() => {
                      const customModel = window.prompt('输入 OpenRouter 模型 ID')

                      if (customModel?.trim()) {
                        saveSettings({ ...settings, model: customModel.trim() })
                      }
                    }}
                  >
                    <Plus className='size-4' />
                    新建
                  </Button>
                  <Button
                    className='h-8 rounded-md bg-white/8 px-3 text-neutral-300 hover:bg-white/12 hover:text-white'
                    type='button'
                    variant='ghost'
                    onClick={() => saveSettings({ ...settings, model: DEFAULT_MODEL })}
                  >
                    <RotateCcw className='size-4' />
                    重置
                  </Button>
                  <Button
                    className='h-8 rounded-md bg-white/8 px-3 text-neutral-300 hover:bg-white/12 hover:text-white'
                    type='button'
                    variant='ghost'
                    onClick={() => setCheckState('saved')}
                  >
                    <RefreshCw className='size-4' />
                    获取
                  </Button>
                </div>
              </div>

              <div className='overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]'>
                <div className='max-h-[calc(100svh-320px)] overflow-y-auto'>
                  {settings.model &&
                  !OPENROUTER_MODELS.some((model) => model.id === settings.model) ? (
                    <ModelRow
                      isSelected
                      model={{
                        id: settings.model,
                        label: formatModelLabel(settings.model),
                        context: '自定义',
                        output: '-',
                        capabilities: ['tools'],
                      }}
                      onSelect={() => saveSettings({ ...settings, model: settings.model })}
                    />
                  ) : null}
                  {OPENROUTER_MODELS.map((model) => (
                    <ModelRow
                      isSelected={settings.model === model.id}
                      key={model.id}
                      model={model}
                      onSelect={() => saveSettings({ ...settings, model: model.id })}
                    />
                  ))}
                </div>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  )
}

function SettingsMenuItem({
  href,
  icon: Icon,
  isActive,
  label,
}: {
  href?: '/settings/model-providers'
  icon: ComponentType<{ className?: string }>
  isActive: boolean
  label: string
}) {
  const className = `flex h-16 items-center gap-4 rounded-lg px-6 text-sm font-medium transition ${
    isActive
      ? 'bg-sky-500/16 text-sky-300'
      : href
        ? 'text-neutral-400 hover:bg-white/6 hover:text-neutral-100'
        : 'cursor-not-allowed text-neutral-500'
  }`

  if (href) {
    return (
      <Link className={className} to={href}>
        <Icon className='size-5 shrink-0' />
        <span className='truncate'>{label}</span>
      </Link>
    )
  }

  return (
    <button className={className} disabled type='button'>
      <Icon className='size-5 shrink-0' />
      <span className='truncate'>{label}</span>
    </button>
  )
}

function ProviderBadge({ label }: { label: string }) {
  return (
    <span className='flex size-10 shrink-0 items-center justify-center rounded-full bg-black text-xs font-bold text-white ring-1 ring-white/10'>
      {label}
    </span>
  )
}

function ModelRow({
  isSelected,
  model,
  onSelect,
}: {
  isSelected: boolean
  model: OpenRouterModelConfig
  onSelect: () => void
}) {
  return (
    <button
      aria-current={isSelected ? 'true' : undefined}
      className={`group flex min-h-[78px] w-full items-center gap-4 border-b border-white/10 px-4 text-left transition last:border-b-0 ${
        isSelected ? 'bg-white/7' : 'hover:bg-white/5'
      }`}
      type='button'
      onClick={onSelect}
    >
      <div className='min-w-0 flex-1'>
        <div className='flex items-center gap-2'>
          <p className='truncate text-base font-medium text-neutral-100'>{model.label}</p>
          {isSelected ? <Check className='size-4 shrink-0 text-emerald-400' /> : null}
        </div>
        <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-neutral-500'>
          {model.capabilities.includes('reasoning') ? (
            <span className='inline-flex items-center gap-1 text-yellow-300/80'>
              <Gauge className='size-3.5' />
              思考
            </span>
          ) : null}
          {model.capabilities.includes('vision') ? (
            <span className='inline-flex items-center gap-1 text-sky-300/80'>
              <Eye className='size-3.5' />
              视觉
            </span>
          ) : null}
          {model.capabilities.includes('tools') ? (
            <span className='inline-flex items-center gap-1 text-emerald-300/80'>
              <Wrench className='size-3.5' />
              工具
            </span>
          ) : null}
          <span className='inline-flex items-center gap-1'>
            <Database className='size-3.5' />
            {model.context}
          </span>
          <span className='inline-flex items-center gap-1'>
            <ArrowUpRight className='size-3.5' />
            {model.output}
          </span>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-3 text-neutral-500'>
        <Settings2 className='size-5 transition group-hover:text-neutral-300' />
        <CircleMinus className='size-5 text-red-400' />
      </div>
    </button>
  )
}
