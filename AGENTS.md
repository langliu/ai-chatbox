# 项目开发规范

## 组件开发

1. **优先使用 shadcn/ui 组件**: 开发页面 UI 时，必须优先查找和使用 shadcn/ui 组件库中的现有组件。
2. **自定义样式仅作补充**: 只有当 shadcn/ui 组件无法满足功能需求时，才可以使用 Tailwind CSS 编写自定义样式。
3. **缺少组件时自动安装**: 如果需要的 shadcn/ui 组件尚未安装，使用以下命令自动添加：
   ```bash
   bun x shadcn@latest add <component-name> -c packages/ui
   ```
   shadcn 组件安装在 `packages/ui/src/components` 目录下，导入时使用：
   ```tsx
   import { ComponentName } from '@workspace/ui/components/component-name'
   ```
4. **优先使用 lucide 图标**: 本项目的图标库是 lucide-react，需要图标时优先从 lucide 选取。

## 技术栈

- 框架: React 19 + TanStack Start
- 样式: Tailwind CSS v4
- 组件库: shadcn/ui (base-nova style)
- 图标: lucide-react
- 构建: Vite + Nitro (Cloudflare Workers)
- 数据库: Drizzle ORM + Cloudflare D1
