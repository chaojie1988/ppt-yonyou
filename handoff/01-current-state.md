# 当前开发状态

状态截点：2026-07-16

## 已完成

- 1.0 发布基线已建立：218 个 active 布局，基线全量视觉审核为 219/219 slides passed、0 failed、13 warnings。
- active 布局构成：83 个 `theme10_*` 原生布局，135 个 `yonyou_ext_*` 扩展布局。
- 7 个不合格/重复原生布局已从 1.0 注册表移除：`theme10_page002`、`003`、`004`、`005`、`051`、`052`、`068`。
- 扩展布局组件化迁移、props 兼容层、运行时兼容、导出与视觉审核工具已落地。
- 已增加布局变更台账和目标化验证流程：改布局后登记，验证命令自动生成定向 deck、DOM 视觉审核并回写状态。
- 218 个 active 布局已生成 12 个审阅批次。第 1 至第 4 批已 confirmed，共 77 个布局；第 5 批正在进行；第 6 至第 12 批为 pending。
- 2026-07-15 历史记录中曾出现过“`npm test` 43/43”和 override 20/20，但当前快照没有 `npm test` 脚本，不能当作可重现的当前命令。当前可重现的 override 测试为 3/3。发布台账为 218 active + 7 removed，审核器另报告 5 个 disabled/unregistered 页。

## 正式变更台账尚未闭环

以下 5 个扩展布局已登记代码改动，但最新验证状态为 `pending`：

| 布局 | 当前问题/改动 | 下一步 |
| --- | --- | --- |
| `yonyou_ext_001` | 移除审核页左上角重复的原主题编号/标签/英文眉题 | 运行定向验证 |
| `yonyou_ext_002` | 同上 | 运行定向验证 |
| `yonyou_ext_003` | 同上 | 运行定向验证 |
| `yonyou_ext_011` | 同上 | 运行定向验证 |
| `yonyou_ext_012` | 同上 | 运行定向验证 |

台账现状：218 active、7 removed、5 pending、0 failed。

## 人工视觉评审尚未闭环

下列原生布局的台账最新状态仍是较早的 `release-baseline/passed`，但后续人工评审又发现了需要复核的问题。它们是待办，但尚未登记为最新 `pending` change：

| 布局 | 人工评审问题 | 接手处理 |
| --- | --- | --- |
| `theme10_page080` | 图标资源/图形语义需复核 | 先登记 change，再修复并定向验证 |
| `theme10_page083` | 同心环外框应为单框 | 先登记 change，再修复并定向验证 |
| `theme10_page086` | 策略交集应为三分结构 | 先登记 change，再修复并定向验证 |
| `theme10_page089` | 标题层级与中英文位置需复核 | 先登记 change，再修复并定向验证 |
| `theme10_page092` | 左上大标题、页面中上中文与其下英文的层级需复核 | 先登记 change，再修复并定向验证 |

不要直接对这 5 个布局运行 `audit:yonyou:changed`：如果没有新 change，脚本不能将人工待办正确闭环到最新台账记录。

## 审阅批次进度

| 批次 | 候选位置 | 布局数 | 状态 | 结论摘要 |
| --- | --- | ---: | --- | --- |
| Batch 01 | 1-20 | 20 | 已审阅 | 无新增问题 |
| Batch 02 | 21-40 | 20 | 已审阅 | 无新增问题 |
| Batch 03 | 41-60，中间跳过已移除项 | 18 | 已审阅 | 无新增问题 |
| Batch 04 | 62-80 | 19 | 已审阅 | 发现 080/083/086/089 的人工复核项 |
| Batch 05 | 81-100 | 20 | 进行中 | 6 个原生布局 + 14 个扩展布局；5 个扩展布局在台账 pending |
| Batch 06 | 101-120 | 20 | pending | 待审阅 |
| Batch 07 | 121-140 | 20 | pending | 待审阅 |
| Batch 08 | 141-160 | 20 | pending | 待审阅 |
| Batch 09 | 161-180 | 20 | pending | 待审阅 |
| Batch 10 | 181-200 | 20 | pending | 待审阅 |
| Batch 11 | 201-220 | 20 | pending | 待审阅 |
| Batch 12 | 221 | 1 | pending | 待审阅 |

注意："已审阅"表示完成视觉判读，不等于所有发现都已经提交代码并通过定向回归。

## Batch 05 内容

Batch 05 包含 `theme10_page090` 至 `theme10_page095`，以及 `yonyou_ext_001` 至 `yonyou_ext_014`。当前入口文件：

- `evidence/review-batches/batch-05/README.md`
- `evidence/review-batches/batch-05/goal.json`
- `evidence/review-batches/batch-05/manifest.json`
- `evidence/review-batches/batch-05/layout-ids.txt`
- `evidence/review-batches/batch-05/ppt/index.html`

Batch 05 尚无批次 contact sheet 和批次 PPTX，这正是其 `in_progress` 状态的一部分。不要在交接时将这两项写成已完成。

## 当前验收口径

一个布局只有同时满足以下条件才算闭环：

1. 视觉问题已在源码中修复。
2. 对该布局运行 `npm run audit:yonyou:changed -- --layouts <layout-id>` 成功。
3. `references/layout-change-list.json` 中最新 change 的 verification 变为 `passed`。
4. 关键共享代码发生变化时，再跑全量布局审核与项目测试。
5. 人工复核项必须先建 change，否则自动台账不能表示其真实闭环状态。
