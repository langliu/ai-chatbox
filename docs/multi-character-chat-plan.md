# 多角色与群聊功能实施计划

## 目标

支持用户创建多个 AI 角色，每个角色可以配置名称、头像、性格、背景、说话风格、系统提示词和默认模型。会话可以选择单角色对话，也可以选择多个角色参与群聊。

## 当前现状

- `ChatMessage.role` 只有 `user | assistant`，不能区分不同 AI 角色。
- `ChatSession` 只有一个 `systemPrompt`，没有角色列表和当前角色概念。
- AI 请求默认使用全局模型设置，所有回复都来自同一个助手身份。
- 发送链路要求最后一条消息必须是 `user`，不适合多个 assistant 角色连续发言。
- `isSending`、取消、重试、错误展示都是单请求状态，群聊时需要细化到当前生成角色。

## 数据结构规划

### Character

```ts
interface Character {
  id: string
  name: string
  avatar?: string
  personality?: string
  background?: string
  speakingStyle?: string
  systemPrompt?: string
  model?: string
}
```

### ChatMessage

```ts
interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  speakerId?: string
  speakerName?: string
  speakerAvatar?: string
  content: string
  createdAt: number
  model?: string
  status?: 'error' | 'cancelled'
  error?: string
  thinkingStartedAt?: number
  thinkingDurationMs?: number
}
```

### ChatSession

```ts
interface ChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
  systemPrompt?: string
  characters: Character[]
  activeCharacterId?: string
  chatMode: 'single' | 'group'
}
```

## 实施清单

### 1. 数据结构升级

- [ ] 新增 `Character` 类型。
- [ ] 给 `ChatMessage` 增加 `speakerId`、`speakerName`、`speakerAvatar`。
- [ ] 给 `ChatSession` 增加 `characters`、`activeCharacterId`、`chatMode`。
- [ ] 将本地历史版本从 `v1` 升级到 `v2`。
- [ ] 老会话自动补一个默认角色。
- [ ] 老消息没有 `speakerId` 时按默认助手展示。

### 2. 角色提示词拼装

- [ ] 新增 `buildCharacterSystemPrompt(character, sessionPrompt)`。
- [ ] 将角色名称、性格、背景、说话风格拼入当前角色 system prompt。
- [ ] 保留会话级 `systemPrompt`，作为全局规则叠加到角色提示词。
- [ ] 控制角色资料长度，避免占用过多上下文。

### 3. 单角色对话 MVP

- [ ] 会话设置中增加当前角色配置。
- [ ] 支持编辑角色名称、性格、背景、说话风格。
- [ ] 发送 AI 请求时使用当前角色身份。
- [ ] AI 回复消息显示角色名称和头像。
- [ ] 重试时使用原消息所属角色重新生成。

### 4. 角色管理 UI

- [ ] 新增角色管理弹窗或设置页。
- [ ] 支持新增角色。
- [ ] 支持编辑角色资料。
- [ ] 支持删除角色。
- [ ] 支持为角色选择默认模型。
- [ ] 删除角色时处理已有消息展示，避免历史消息丢失角色名。

### 5. 输入框角色切换

- [ ] 在输入框附近增加当前回复角色选择器。
- [ ] 支持手动指定“让哪个角色回复”。
- [ ] 发送后只生成该角色的一条回复。
- [ ] 角色选择器支持搜索。

### 6. 多角色会话模式

- [ ] `chatMode` 支持 `single | group`。
- [ ] 群聊会话支持选择多个参与角色。
- [ ] 消息列表按角色展示头像、名称、模型和思考时间。
- [ ] 会话设置中支持切换单聊和群聊。

### 7. 群聊轮流回复

- [ ] 用户发言后按角色顺序逐个生成回复。
- [ ] 每个角色独立记录生成状态。
- [ ] 每个角色独立处理错误、取消、重试。
- [ ] 中止时只中止当前正在生成的角色，已生成内容保留。
- [ ] 限制单轮最多回复角色数量，避免上下文和成本失控。

### 8. 自动选人发言

- [ ] 新增轻量决策步骤，根据上下文判断下一个发言角色。
- [ ] 支持最大连续发言数，例如 1 到 3 条。
- [ ] 需要明确停止条件，避免无限生成。
- [ ] 决策失败时回退到手动选择或轮流回复。

### 9. 存储和兼容性

- [ ] 完成 localStorage 历史迁移。
- [ ] 校验旧数据、异常数据和缺字段数据。
- [ ] 默认角色配置需要稳定可复现。
- [ ] 保持旧对话可继续发送、重试、复制和中止。

### 10. 体验打磨

- [ ] 角色头像默认使用首字母或固定图标。
- [ ] 群聊消息布局保持紧凑。
- [ ] 错误、复制、重试、中止都按角色维度展示。
- [ ] 角色切换和模型切换避免互相抢占输入框空间。
- [ ] 群聊模式增加清晰的当前生成角色提示。

## 推荐实施顺序

第一阶段先实现 1 到 3：

1. 升级数据结构和历史迁移。
2. 实现角色 system prompt 拼装。
3. 完成单角色对话 MVP。

第二阶段实现 4 到 6：

1. 增加角色管理 UI。
2. 增加输入框角色切换。
3. 支持一个会话选择多个角色。

第三阶段实现 7 到 10：

1. 支持群聊轮流回复。
2. 支持自动选人发言。
3. 完善存储兼容性和交互细节。

## 主要风险

- 角色 prompt 过长会快速消耗上下文。
- 多角色连续发言会明显增加请求次数和成本。
- 自动选人发言容易出现不可控循环，需要强停止条件。
- 重试历史消息时必须只替换目标消息，不能删除后续消息。
- 不同角色使用不同模型时，错误、中止和状态展示需要按消息隔离。

## MVP 验收标准

- 可以在会话里编辑一个角色的名称、性格、背景和说话风格。
- AI 回复会按照角色设定生成。
- 消息列表能显示角色名称。
- 旧对话能自动迁移并继续使用。
- 复制、重试、中止、错误展示保持可用。
