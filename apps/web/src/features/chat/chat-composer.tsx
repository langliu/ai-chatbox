import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import {
  formatModelLabel,
  OPENROUTER_MODELS,
  type OpenRouterModelConfig,
} from "@/lib/settings";
import {
  ArrowUp,
  Check,
  ChevronDown,
  CirclePlus,
  Database,
  Eye,
  FilePenLine,
  Globe,
  Lightbulb,
  Search,
  Send,
  Settings,
  Share2,
  SlidersHorizontal,
  Square,
  Wrench,
} from "lucide-react";

function ModelVendorMark({ model }: { model: OpenRouterModelConfig }) {
  const vendor = model.id.split("/")[0] ?? "";
  const className =
    "flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold";

  if (vendor.includes("anthropic")) {
    return <span className={`${className} text-orange-300`}>✳</span>;
  }

  if (vendor.includes("google")) {
    return <span className={`${className} text-sky-300`}>✦</span>;
  }

  if (vendor.includes("openai")) {
    return (
      <span className={`${className} border border-white/30 text-neutral-100`}>
        AI
      </span>
    );
  }

  if (vendor.includes("x-ai")) {
    return (
      <span className={`${className} border border-white/20 text-neutral-100`}>
        x
      </span>
    );
  }

  if (vendor.includes("deepseek")) {
    return <span className={`${className} text-blue-400`}>DS</span>;
  }

  if (vendor.includes("moonshot")) {
    return (
      <span className={`${className} border border-white/20 text-neutral-200`}>
        K
      </span>
    );
  }

  return (
    <span className={`${className} border border-white/20 text-neutral-300`}>
      M
    </span>
  );
}

function ModelCapabilityIcons({ model }: { model: OpenRouterModelConfig }) {
  return (
    <span className="hidden shrink-0 items-center gap-1.5 sm:inline-flex">
      {model.capabilities.includes("reasoning") ? (
        <Lightbulb className="size-3.5 text-yellow-300" />
      ) : null}
      {model.capabilities.includes("vision") ? (
        <Eye className="size-3.5 text-sky-400" />
      ) : null}
      {model.capabilities.includes("tools") ? (
        <Wrench className="size-3.5 text-teal-400" />
      ) : null}
      <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
        <Database className="size-3" />
        {model.context}
      </span>
    </span>
  );
}

function ModelPicker({
  currentModel,
  models,
  query,
  onOpenSettings,
  onQueryChange,
  onSelectModel,
}: {
  currentModel: string;
  models: OpenRouterModelConfig[];
  query: string;
  onOpenSettings: () => void;
  onQueryChange: (value: string) => void;
  onSelectModel: (model: string) => void;
}) {
  return (
    <div className="absolute right-0 bottom-[4.5rem] z-30 mb-2 w-[min(400px,calc(100vw-2rem))] overflow-hidden rounded-lg border border-white/12 bg-[#2e2e2e] text-neutral-100 shadow-[0_24px_64px_rgba(0,0,0,0.42)] ring-1 ring-white/8">
      <div className="flex h-11 items-center gap-2 border-b border-white/10 px-3">
        <ChevronDown className="size-3.5 text-neutral-300" />
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black text-white">
          <Share2 className="size-3" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-neutral-200">
          OpenRouter
        </span>
        <span className="text-xs font-medium text-neutral-500">
          {OPENROUTER_MODELS.length}
        </span>
      </div>

      <div className="max-h-[min(48svh,420px)] overflow-y-auto py-1">
        {models.length > 0 ? (
          models.map((item) => (
            <button
              aria-current={item.id === currentModel ? "true" : undefined}
              className={`flex h-10 w-full items-center gap-2 px-3 text-left transition ${
                item.id === currentModel ? "bg-white/8" : "hover:bg-white/6"
              }`}
              key={item.id}
              type="button"
              onClick={() => onSelectModel(item.id)}
            >
              <ModelVendorMark model={item} />
              <span className="min-w-0 flex-1 truncate text-[15px] leading-none text-neutral-100">
                {item.label}
              </span>
              <ModelCapabilityIcons model={item} />
              {item.id === currentModel ? (
                <Check className="size-3.5 shrink-0 text-sky-300" />
              ) : null}
            </button>
          ))
        ) : (
          <p className="px-4 py-8 text-center text-sm text-neutral-500">
            未找到模型
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 bg-[#303030] p-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-500" />
          <Input
            aria-label="搜索模型"
            className="h-9 rounded-md border-transparent bg-transparent py-1.5 pr-2.5 pl-8 text-sm text-neutral-100 placeholder:text-neutral-500 focus-visible:border-white/10 focus-visible:ring-0"
            placeholder="搜索模型"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <div className="flex shrink-0 rounded-lg bg-black/30 p-1">
          <Button
            className="h-8 rounded-md bg-white/10 px-2.5 text-sm text-neutral-100 hover:bg-white/14"
            type="button"
            variant="ghost"
          >
            全部
          </Button>
          <Button
            className="h-8 rounded-md px-2.5 text-sm text-neutral-400 hover:bg-white/8 hover:text-neutral-100"
            type="button"
            variant="ghost"
          >
            收藏
          </Button>
        </div>
        <Button
          aria-label="打开模型提供方设置"
          className="size-8 rounded-md text-neutral-400 hover:bg-white/8 hover:text-neutral-100"
          size="icon"
          type="button"
          variant="ghost"
          onClick={onOpenSettings}
        >
          <Settings className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function ComposerIconButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className="size-9 rounded-lg text-neutral-300 hover:bg-black/18 hover:text-neutral-50"
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function ChatComposer({
  input,
  isSending,
  model,
  onCancel,
  onInputChange,
  onModelChange,
  onOpenConversationSettings,
  onOpenSettings,
  onSubmit,
}: {
  input: string;
  isSending: boolean;
  model: string;
  onCancel: () => void;
  onInputChange: (value: string) => void;
  onModelChange: (model: string) => void;
  onOpenConversationSettings: () => void;
  onOpenSettings: () => void;
  onSubmit: () => void;
}) {
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [modelQuery, setModelQuery] = useState("");
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const filteredModels = useMemo(() => {
    const query = modelQuery.trim().toLowerCase();

    if (!query) {
      return OPENROUTER_MODELS;
    }

    return OPENROUTER_MODELS.filter((item) =>
      `${item.label} ${item.id}`.toLowerCase().includes(query),
    );
  }, [modelQuery]);

  useEffect(() => {
    if (!isModelPickerOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        pickerRef.current &&
        !pickerRef.current.contains(event.target)
      ) {
        setIsModelPickerOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModelPickerOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModelPickerOpen]);

  return (
    <div className="relative mx-auto w-full max-w-5xl" ref={pickerRef}>
      {isModelPickerOpen ? (
        <ModelPicker
          currentModel={model}
          models={filteredModels}
          query={modelQuery}
          onOpenSettings={onOpenSettings}
          onQueryChange={setModelQuery}
          onSelectModel={(nextModel) => {
            onModelChange(nextModel);
            setIsModelPickerOpen(false);
          }}
        />
      ) : null}
      <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#2f2f2f] px-4 pt-4 pb-3 shadow-[0_18px_60px_rgba(0,0,0,0.26)] ring-1 ring-white/5 transition-colors focus-within:border-white/20 focus-within:bg-[#333333]">
        <Textarea
          aria-label="消息输入"
          className="min-h-[74px] w-full resize-none rounded-none border-0 border-transparent bg-transparent px-0 py-0 pr-14 text-base leading-7 text-neutral-100 shadow-none outline-none placeholder:text-neutral-500 focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
          placeholder="在这里输入你的问题..."
          rows={3}
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void onSubmit();
            }
          }}
        />
        <Button
          aria-label={isSending ? "中断发送" : "发送消息"}
          className="absolute top-5 right-5 size-10 rounded-full border border-white/10 bg-cyan-300 text-black shadow-sm hover:bg-cyan-200 disabled:border-neutral-200 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:opacity-80"
          disabled={!isSending && !input.trim()}
          size="icon"
          type="button"
          onClick={() => {
            if (isSending) {
              onCancel();
            } else {
              void onSubmit();
            }
          }}
        >
          {isSending ? (
            <Square className="size-4" />
          ) : (
            <Send className="size-4" />
          )}
        </Button>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/6 pt-3">
          <div className="flex items-center gap-1.5 text-neutral-300">
            <ComposerIconButton label="添加">
              <CirclePlus className="size-4.5" />
            </ComposerIconButton>
            <ComposerIconButton label="联网">
              <Globe className="size-4.5" />
            </ComposerIconButton>
            <ComposerIconButton label="编辑">
              <FilePenLine className="size-4.5" />
            </ComposerIconButton>
            <ComposerIconButton
              label="对话设置"
              onClick={onOpenConversationSettings}
            >
              <SlidersHorizontal className="size-4.5" />
            </ComposerIconButton>
          </div>

          <div className="ml-auto flex min-w-0 items-center gap-2 text-sm font-medium text-neutral-400">
            <button
              aria-expanded={isModelPickerOpen}
              aria-label="切换对话模型"
              className="flex h-8 min-w-0 items-center gap-1.5 rounded-full px-1 py-0.5 text-sm text-neutral-200 transition hover:bg-black/20"
              type="button"
              onClick={() => setIsModelPickerOpen((current) => !current)}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black text-white shadow-sm">
                <Share2 className="size-3.5" />
              </span>
              <span className="truncate">{formatModelLabel(model)}</span>
              <ChevronDown
                className={`size-4 shrink-0 text-neutral-500 transition ${
                  isModelPickerOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { ChatComposer };
