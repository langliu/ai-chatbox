export const DEFAULT_MODEL = 'x-ai/grok-4.3'
export const SETTINGS_STORAGE_KEY = 'ai-chatbox:settings:v1'

export type ProviderId = 'openrouter'

export interface ProviderSettings {
  provider: ProviderId
  model: string
  apiKey: string
}

export interface OpenRouterModelConfig {
  id: string
  label: string
  context: string
  output: string
  capabilities: Array<'reasoning' | 'vision' | 'tools'>
}

export const defaultSettings: ProviderSettings = {
  provider: 'openrouter',
  model: DEFAULT_MODEL,
  apiKey: '',
}

export const providerLabel: Record<ProviderId, string> = {
  openrouter: 'OpenRouter',
}

export const OPENROUTER_MODELS: OpenRouterModelConfig[] = [
  {
    id: 'anthropic/claude-sonnet-4.6',
    label: 'Claude Sonnet 4.6',
    context: '1.0M',
    output: '128K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'google/gemini-3-pro',
    label: 'Gemini 3 Pro',
    context: '1.1M',
    output: '66K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'google/gemini-3-flash',
    label: 'Gemini 3 Flash',
    context: '1.0M',
    output: '66K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'google/gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    context: '1.0M',
    output: '66K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'openai/gpt-5.1',
    label: 'GPT-5.1',
    context: '400K',
    output: '128K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'openai/gpt-5-chat',
    label: 'GPT-5 Chat',
    context: '128K',
    output: '16K',
    capabilities: ['vision'],
  },
  {
    id: 'openai/o4-mini',
    label: 'o4 Mini',
    context: '200K',
    output: '100K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'x-ai/grok-4.3',
    label: 'Grok 4.3',
    context: '256K',
    output: '32K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'x-ai/grok-4-fast',
    label: 'Grok 4 Fast',
    context: '2.0M',
    output: '30K',
    capabilities: ['reasoning', 'vision', 'tools'],
  },
  {
    id: 'deepseek/deepseek-chat-v3.1',
    label: 'DeepSeek V',
    context: '164K',
    output: '33K',
    capabilities: ['reasoning', 'tools'],
  },
  {
    id: 'deepseek/deepseek-r1-0528:free',
    label: 'DeepSeek R1 0528 (free)',
    context: '164K',
    output: '33K',
    capabilities: ['reasoning', 'tools'],
  },
  {
    id: 'moonshotai/kimi-k2.6',
    label: 'Kimi K2.6',
    context: '256K',
    output: '64K',
    capabilities: ['reasoning', 'tools'],
  },
]

export function parseSettings(value: string | null): ProviderSettings | null {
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

export function readSettings() {
  if (typeof window === 'undefined') {
    return defaultSettings
  }

  return parseSettings(localStorage.getItem(SETTINGS_STORAGE_KEY)) ?? defaultSettings
}

export function writeSettings(settings: ProviderSettings) {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      ...settings,
      model: settings.model.trim() || DEFAULT_MODEL,
    }),
  )
}

export function formatModelLabel(model: string) {
  return OPENROUTER_MODELS.find((item) => item.id === model)?.label ?? titleCaseModelId(model)
}

function titleCaseModelId(model: string) {
  const name = model.split('/').at(-1) ?? model

  return name
    .split('-')
    .filter(Boolean)
    .map((part) =>
      part.length <= 2 ? part.toUpperCase() : `${part[0]?.toUpperCase()}${part.slice(1)}`,
    )
    .join(' ')
}
