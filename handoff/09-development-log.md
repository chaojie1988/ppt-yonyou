# 开发过程与记忆摘要

记录截点：2026-07-16。本文将开发过程中会话记忆、变更台账、审核产物和测试结果整理为可离线交付的摘要。它不替代 `references/layout-change-list.json`，但解释了项目为什么变成现在的样子。

## 时间线

### 2026-07-14：扩展布局与视觉基线

- 扩展布局迁移到 `yonyou-extended-layouts.js` 的组件化实现，并在运行时增加 props 归一化和兼容层。
- 用友主题布局建立统一的页眉、标题、底栏、卡片、图表和品牌色彩规则。
- 建立扩展布局分批审核证据，保留 HTML、截图、审核 JSON 和 manifest。

### 2026-07-15：1.0 布局冻结

- 从 1.0 注册表移除 7 个重复或不符合发布标准的原生布局：002、003、004、005、051、052、068。
- 冻结 218 个 active 布局：83 个 `theme10_*` 原生布局和 135 个 `yonyou_ext_*` 扩展布局。
- 全量视觉基线为 219/219 slides passed、0 failed、13 warnings。warning 作为非阻断项保留。
- 当时记录的通过结果：`npm test` 43/43，布局 override 测试 20/20。当前快照已没有 `npm test` 脚本，override 测试也已收敛为 3 个顶层用例，交付冒烟重跑为 3/3。历史 43/43 仅用于解释过往记录，不能照抄为当前验收命令。

### 2026-07-16：变更门禁与人工审阅

- 实现 `changes:yonyou` 变更台账命令和 `audit:yonyou:changed` 定向验证流程。
- 将 218 个 active 布局分为 12 个人工审阅批次：前 11 批上限 20 个，第 12 批 1 个。每批都有 HTML、goal 和 manifest；contact sheet/PPTX/批次审核报告根据实际完成进度保留。
- Batch 01-04 已 confirmed，Batch 05 为 in_progress，Batch 06-12 为 pending。Batch 05 尚无批次 contact sheet 和 PPTX。
- 人工审阅补充了自动检查无法稳定判断的问题：图标语义、单/双框结构、二分/三分信息结构、中英文标题层级。

## 关键实现决策

1. 布局选择使用 `layout:query`，不依赖旧的 `layouts` 脚本别名。查询结果包含 role、copy key、array meta、media slot、control 和 copy budget。
2. 局部修改必须先建 change，再运行定向验证。审核脚本负责把 verification 回写为 `passed` 或 `failed`。
3. 修改 `client-runtime.jsx`、共享标题/页眉/底栏、布局注册或导出器时，定向回归不足以证明无回退，必须补全量布局审核。
4. 已移除布局仍留在台账和源码历史中用于防回归，但不能重新注册进 1.0 选择器。
5. HTML 渲染通过不代表 PPTX 正确。导出器、字体、图片裁剪或文本测量改动后，必须打开 PPTX 或转图复核。

## 当前两条未闭环链路

### 链路 A：台账中的 5 个 pending

`yonyou_ext_001`、`002`、`003`、`011`、`012` 的最新 change 为 `remove-redundant-source-header/pending`。目标是移除审核页左上角重复的原主题编号、标签或英文眉题，只保留用友标准主标题。

### 链路 B：原生布局人工待办

`theme10_page080`、`083`、`086`、`089`、`092` 在台账中的最新 change 仍是较早的 `release-baseline/passed`，但人工复核发现问题尚未完整闭环。接手人需先判断当前代码是否已部分修复，需改时先登记新 change。

记忆中明确的复核顺序是：先修复第 4 组第 4/8 和 8/8 页，再检查 1/8、2/8、3/8、6/8、7/8 页的视觉效果。台账的 layout id 与复核页序应以对应 review manifest 为准，不应凭页码推测。

## 交付时的已知测试基线

| 检查 | 最近已知结果 |
| --- | --- |
| `npm test` | 历史记录曾为 43/43；当前快照无此脚本，不可直接重现 |
| `test:yonyou:layout-overrides` | 当前快照 3 passed, 0 failed（历史记录曾为 20/20） |
| 布局台账 | 218 active, 7 removed, 5 pending, 0 failed |
| 布局审核器 | 218 active, 5 disabled/unregistered, 0 issues |
| 发布基线 DOM/视觉审核 | 219 passed, 0 failed, 13 warnings |
| 当前 pending 类型 | 5 个扩展布局的重复源页眉信息移除 |

## 证据导航

- 发布基线：`evidence/layout-catalog/`
- 候选布局人工审阅：`evidence/review-batches/`
- 扩展布局迁移审核：`evidence/ext-batch*-audit/`
- PPTX 导出冒烟：`evidence/pptx-export-smoke/`
- 浏览器关键页对照：`evidence/playwright-key-screens/`
- 机器可读变更台账：`source/yonyou-ppt/references/layout-change-list.json`
