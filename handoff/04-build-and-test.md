# 构建、预览与测试

## 环境

- macOS 或 Linux
- Node.js 18+，建议继续使用当前开发环境兼容的 Node 版本
- npm
- Chrome/Chromium。审核脚本会通过 `scripts/chrome-path.mjs` 查找可用浏览器
- 可选：LibreOffice，用于 PPTX 到 PDF/图片的二次核验

## 安装依赖

```bash
cd source/yonyou-ppt/project
npm ci
```

源码快照不包含 `node_modules`，依赖由 `package-lock.json` 固定。

## 查看布局和变更状态

```bash
npm run layout:query -- --theme theme10 --limit 20
npm run changes:yonyou -- status
npm run changes:yonyou -- status --pending
```

## 渲染一个 goal deck

```bash
../scripts/render_goal_deck.sh \
  ../../../evidence/review-batches/batch-05/goal.json \
  output/handoff-batch-05/ppt/index.html
```

该脚本会校验 goal、渲染 HTML、运行 Swiss/copy 校验并启动本地预览服务。若只需离线打开，证据目录中已有 HTML。

## 定向验证已登记改动

```bash
npm run audit:yonyou:changed -- --layouts yonyou_ext_001,yonyou_ext_002,yonyou_ext_003,yonyou_ext_011,yonyou_ext_012
```

流程包含：生成实时布局审核、构建定向 deck、goal 校验、渲染、HTML/copy 校验、DOM/像素视觉审核、回写 change list。

原生布局 080/083/086/089/092 当前没有对应的最新 pending change。对它们运行本命令前，必须先按 `handoff/03-next-actions.md` 登记实际修复。

## 交接包冒烟检查

```bash
./tools/smoke-check.sh ./source/yonyou-ppt
```

该脚本会检查台账状态、布局查询、覆盖测试和发布基线。注意两个口径：台账中是 218 active + 7 removed；审核器还会报告 5 个从未进入当前发布注册的 disabled/unregistered 页（023、043、050、078、079）。

## 核心测试

```bash
npm run test:yonyou:layout-overrides
node scripts/audit-yonyou-layouts.mjs --theme theme10 --out output/layout-audit.json
```

最近已知通过基线：

- 当前 `package.json` 没有通用 `npm test`。历史记录里的 43/43 不是当前可重现命令。
- `npm run test:yonyou:layout-overrides`：当前快照 3 passed，0 failed（历史记录曾为 20/20）
- 发布台账：218 active、7 removed；审核器：218 active、5 disabled/unregistered、0 issue

## 视觉审核

已有 HTML 的定向审核示例：

```bash
node scripts/audit-yonyou-visual-dom.mjs \
  ../../../evidence/review-batches/batch-05/ppt/index.html \
  --audit ../../../evidence/layout-catalog/layout-audit.json \
  --layouts theme10_page090,theme10_page091 \
  --out output/handoff-visual-audit.json
```

## PPTX 导出

项目提供 `export:pptx` 和 `export:pdf`。以渲染输出目录为输入时，优先沿用已有 smoke 目录内的命令记录/结构；导出后必须打开 PPTX 或转成图片检查，不要只看进程退出码。

## 常见问题

- Chrome 找不到：检查 `scripts/chrome-path.mjs` 支持的路径，或安装 Chrome/Chromium。
- 本地预览端口占用：`start-preview-server.mjs` 会从默认端口开始自动扫描可用端口。
- change list 内旧报告是绝对路径：这是原开发机的来源记录，不影响新验证；新验证会记录新路径。
- `render_goal_deck.sh` 会在缺依赖时执行 `npm install`；可复现安装优先先手工运行 `npm ci`。
