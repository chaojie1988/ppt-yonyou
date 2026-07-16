---
name: yonyou-ppt
description: 制作固定“用友红白规范风”PPT、演示文稿、汇报材料时使用。内置独立布局生成器和用友红白企业/政务/国资汇报视觉规范,生成可离线打开、可在浏览器编辑并可导出 PPTX/PDF 的 HTML 演示。
---

# Yonyou PPT

Yonyou PPT 是固定品牌风格的独立 PPT 生成技能。使用本 skill 时,把用户需求整理成 JSON 计划,调用本地生成器输出 `index.html` 和 `assets/`,并默认锁定 `theme10` 用友红白规范风。

## Skill 目录

当前 `SKILL.md` 所在目录就是 Skill 根目录,下文记为 `<skill-root>`。

- 内置生成器: `<skill-root>/project`
- 渲染脚本: `<skill-root>/scripts/render_goal_deck.sh`
- 重点主题: `theme10` 用友红白规范风

## 风格规则

- 默认且优先使用 `theme10`。除非用户明确要求改回多主题选择,不要询问 12 套风格,也不要输出风格选择图。
- 用友风格适合企业经营汇报、政务汇报、国资项目复盘、晋升答辩、项目总结、实施方案、数据分析报告。
- 正文页标题区遵守模板基准:主标题约 `48px`,微软雅黑/雅黑体系,红色 `#D81518`,标题位于灰色横线之上,不压线;正文页标题区只放主标题,不要额外添加副标题、kicker、overline 或计数器。
- 右上角 logo、顶部灰线和底部红条属于主题结构,不要用普通内容填充覆盖。
- 布局结构沿用生成器现有页面组件;默认只填文案、数据和真实媒体路径,不要为普通生成改组件源码或自由写 HTML slide。

## 使用规则

- 运行生成器需要 Node.js 18+ 和 npm/pnpm 环境;当前 Skill 内置 `project/` 已包含运行脚本。
- 交付格式默认 HTML。只有用户明确要求 `PPTX`、`PowerPoint`、`可编辑 PPTX`、`导出 PPTX`、`PPT 格式` 时才导出 PPTX。
- 开工前只确认必要缺口:页数、素材/图片视频意图、最终格式。风格已固定为用友红白规范风,无需再问。
- 面向用户交付的 deck 默认不显示主题切换器;用户明确要求保留主题切换时,在 goal 顶层写 `preview: {"themeSwitcher": true}`。
- 同一套 PPT 中不要重复页面组件:最终 `slides[].layout` 必须唯一。1.0 封面只能使用 `theme10_page001`,正文页从 `theme10_page006` 以后选择;`theme10_page002` 至 `theme10_page005`、`theme10_page051`、`theme10_page052`、`theme10_page068` 已从技能删除。
- 面向用户交付的每页必须写具体 `layout` + `props`,不能只写 `role` 依赖默认文案。
- 禁止复用 `output/` 里已有旧 `goal.json` 或旧 HTML。每次请求都新建本次输出目录和本次 JSON 计划。
- 输出目录写在当前会话工作目录,不要写入 `<skill-root>/project/output`。
- 如果输出正文里出现与用户主题无关的默认文案,例如 AI Capital / 投融资 / SoundWave / 声浪 / Key Metrics / Roadmap / End of Report 等,必须重写 JSON 后重新渲染。

## 1.0 布局冻结

- 1.0 固定提供 218 个 `theme10` 布局:83 个原生布局和 135 个 `yonyou_ext_001` 至 `yonyou_ext_135` 迁移布局。
- 普通 PPT 生成、布局查询和 1.0 验收只使用这个冻结池,不在生成任务中临时迁移或新增布局。
- 只有用户明确要求扩展布局池时,才从原 Dashi PPT 技能迁移,新编号从 `yonyou_ext_136` 开始,并按新版本重跑全量 DOM 审计与接触表验收。
- `preview.layoutCatalog: true` 只用于全量布局目录与审计,不得用于真实业务演示稿规避单封面规则。

## 布局整改与变更清单

- 20 页审核批次只用于人工连续浏览,不作为具体问题的修改预览。每个具体问题建立只挂载当前布局的单布局快速预览。
- 修改期间直接刷新现有单布局预览,不要重新复制资源、重建全部运行时或重新渲染 20 页批次。控件存在开启/关闭状态时只检查这两个状态。
- 用户确认视觉正确后才运行该布局的定向校验。每批 20 页全部确认后运行一次批次检查。
- 221 页全量审计和 PPTX 导出只在 1.0 发布验收前执行一次,日常布局修正和批次完成时都不得触发。
- 布局专属 CSS 只能写入 `<skill-root>/project/src/components/themes/yonyou-layout-overrides.css`;共享 token 和跨布局规则保留在 `client-runtime.jsx`。覆盖层在渲染后安装并保持为 `document.head` 最后一个样式节点。
- 变更清单固定在 `<skill-root>/references/layout-change-list.json`; 可读版本为同目录 `layout-change-list.md`。每条记录按布局 ID 保存变更类型、影响文件、验证状态和报告路径。
- 修改布局前先登记待验证变更,在单布局预览中反复刷新检查;用户确认后再运行快捷校验。快捷校验只生成所列布局的审计 deck,依次运行 `validate:goal-spec`、`validate:swiss`、`validate:goal-copy` 和定向 DOM 视觉审计;通过或失败会自动回写清单。

```bash
node <skill-root>/project/scripts/yonyou-layout-change-list.mjs change \
  --layout yonyou_ext_001 \
  --type title-zone-fix \
  --files src/components/themes/yonyou-layout-overrides.css \
  --note "删除标题区残留并下移内容区"

node <skill-root>/project/scripts/verify-yonyou-layout-changes.mjs \
  --layouts yonyou_ext_001 \
  --out output/yonyou-layout-check/yonyou_ext_001
```

- 一个具体问题的 `--layouts` 只传一个布局 ID。省略 `--layouts` 时,快捷校验会自动处理清单中所有 `pending` 的在用布局,仅用于已获用户视觉确认的变更。
- 1.0 全部批次完成且进入发布验收时,只运行一次全量目录、全量 DOM 审计、contact sheet 和 PPTX 导出。全量通过后,将相应记录更新为 `full-release` 基线。

## 工作流

1. 提炼用户目标: `title`、`goal`、`audience`、`owner`、页数、内容重点和最终产物格式。用户未指定页数时默认 10 页左右,不少于 8 页。
2. 固定 `themePack: "theme10"`。生成 `randomSeed`,例如 `yonyou-<日期>-<3位随机词>`,保证随机选页可复现。
3. 判断图片/视频意图:用户给素材时先 stage;无真实素材且用户未要求生图时优先选无媒体页。
4. 用 `layout:query` 选候选;对象、数组、count、图片 props 用 `inspect:layout` + `props:safe`。
5. 每页只承载一个主要信息角色。无法安全覆盖的页面优先换 layout,不要改样式字段硬凑。
6. 把 JSON 写入本次工作目录的 `output/<deck-name>/goal.json`;渲染前运行 `props:safe -- --goal ... --write` 和 `validate:goal-spec`。
7. 图表页填入自己的数据后,页内 insight/读图/结论类文案必须据新数据一并改写。
8. 运行渲染脚本输出 `output/<deck-name>/ppt/index.html`。
9. 渲染后核对素材路径,确认 `validate:swiss` 和 `validate:goal-copy` 通过。
10. 如修改了主题 CSS/组件/导出逻辑,或用户明确指出页面视觉问题,做浏览器 smoke check。
11. 按交付格式回复:HTML 给 `http://127.0.0.1:<port>/`;PPTX 调用导出后只给文件路径或下载结果。

常用命令:

```bash
npm --prefix <skill-root>/project run layout:query -- --theme theme10 --role content --limit 8
npm --prefix <skill-root>/project run inspect:layout -- --compact theme10_page010
<skill-root>/scripts/render_goal_deck.sh output/<deck-name>/goal.json output/<deck-name>/ppt/index.html
```

把 `layout:query` / `inspect:layout` 的 JSON 管道给程序解析时,改用直接 node 脚本,避免 `npm run` 生命周期 banner 污染 JSON:

```bash
node <skill-root>/project/scripts/layout-query.mjs --theme theme10 --role content --limit 8
node <skill-root>/project/scripts/inspect-layout.mjs --compact theme10_page010
```

## 媒体工作流

- 媒体字段只写 `mediaSlots[].canPresetMedia: true` 的槽,按该槽 `presetProp` / `fieldPath` 写路径。
- `goal.json` 只引用 deck 内相对媒体路径,不可引用临时目录、外部绝对路径、`file://` 或远程 URL。
- 用户本地图片/视频先运行:

```bash
npm --prefix <skill-root>/project run media:stage -- <deck-output-dir-or-ppt-dir> <media-file...>
```

- 图片/视频素材每个最多使用一次;素材用完后,媒体插槽留空或改选无媒体插槽页面。

## 布局适配路线

本 skill 保留原生成器的丰富布局能力,但用审计驱动方式逐步把所有 `theme10` 布局适配到稳定的用友模板规范。

- A 类:已对齐用友标题区、logo、灰线、底部红条,可直接使用。
- B 类:普通正文布局,只需标准标题定位和隐藏额外副标题/kicker。
- C 类:特殊标题结构,例如计数器、侧边标签、多标题节点或复杂图表头部,需要单独 CSS/组件适配。
- D 类:封面、章节、海报、全图、仪表盘等特殊页面,不强行套正文标题规则,按页面角色单独验收。

日常新增或修改主题适配时,快捷校验会先运行静态审计,再只渲染被改布局。需要单独查看静态布局分类时,可运行:

```bash
node <skill-root>/project/scripts/audit-yonyou-layouts.mjs --theme theme10 --out output/yonyou-layout-audit.json
```

只有 1.0 全部批次完成并进入发布验收时,才生成一次完整视觉审计目录并跑全量 DOM 回归:

```bash
node <skill-root>/project/scripts/build-yonyou-visual-audit-deck.mjs --audit output/yonyou-layout-audit.json --out output/yonyou-p1-visual-audit/goal.json
tsx <skill-root>/project/scripts/render-goal-deck.jsx output/yonyou-p1-visual-audit/goal.json output/yonyou-p1-visual-audit/ppt/index.html
node <skill-root>/project/scripts/audit-yonyou-visual-dom.mjs output/yonyou-p1-visual-audit/ppt/index.html --audit output/yonyou-layout-audit.json --out output/yonyou-p1-visual-audit/visual-audit.json
```

日常定向与发布级全量视觉回归共同检查:

- 正文页标题顶部约 `64-66`,标题底部约 `120-123`,灰线约 `145`,标题不压线。
- 正文页标题区只有主标题,不显示副标题、kicker、overline 或计数器。
- 右上角 logo 可见,底部红条可见。
- 页面不空白,文案不重叠,不出现其他主题默认文案。

## 页面属性契约

普通生成先用 `layout:query` 输出候选摘要。需要更细契约时,再用 `inspect:layout` 看页面契约:

- `copyKeys`: 可安全改写的文案/数据字段。
- `copyBudgets`: 文案长度预算。
- `propShapes`: 对象/数组字段内部形状。
- `mediaSlots`: 图片/视频写入字段、count key、默认数量和最大数量。
- `countBindings`: 数量参数与数组字段的绑定。
- `controlKeys`: 右侧面板可操作字段,仅用户明确要求调整页面属性时使用。

## 校验

- 渲染前必须运行 `validate:goal-spec`。
- 输出后必须运行 `validate:swiss`。
- 输出后必须运行 `validate:goal-copy`。
- 浏览器内导出必须使用 `preview:start` 返回的本机 HTTP 地址;普通静态服务器只支持浏览,不支持可编辑 PPTX/PDF 导出和编辑回写。
- 布局审核期间不执行 PPTX 导出回归。主题结构或导出器变更登记为发布风险,统一纳入 1.0 发布验收前唯一一次 PPTX 导出并反渲染检查。
- 改动展示 demo 后运行 `npm run showcase:update`。
