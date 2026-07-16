# 后续操作清单

## P0：先闭环台账中 5 个 pending 扩展布局

1. 核对 `yonyou_ext_001`、`002`、`003`、`011`、`012` 已有的重复源页眉信息移除实现。
2. 运行定向验证；不要手工直接把 change list 改成 passed。

```bash
cd source/yonyou-ppt/project
npm ci
npm run audit:yonyou:changed -- --layouts yonyou_ext_001,yonyou_ext_002,yonyou_ext_003,yonyou_ext_011,yonyou_ext_012
npm run changes:yonyou -- status
```

3. 打开命令输出的 `Preview` 路径，人工再看一次 5 页，确认只保留用友标准主标题。
4. 如果定向审核失败，查看同一输出目录的 `visual-audit.json`，修复后重跑。

## P1：闭环 5 个原生布局的人工复核项

对 `theme10_page080`、`083`、`086`、`089`、`092` 先对照证据和当前源码判断问题是否仍存在。如需修改，先运行 `changes:yonyou -- change`，再改代码和验证。

复核顺序：

1. 先修复第 4 组的第 4/8 页（`theme10_page083`）和第 8/8 页（`theme10_page092`）。
2. 再复核第 1/8、2/8、3/8、6/8、7/8 页，对应 080/083/086/089/092 的实际页序以 review manifest 为准。
3. 每个新 change 完成后运行 `audit:yonyou:changed -- --layouts <layout-id>`。

## P2：继续 Batch 05 人工审阅

当前 Batch 05 没有 contact sheet 和批次 PPTX。先从 `evidence/review-batches/batch-05/ppt/index.html` 逐页查看；完成 20 页审阅和定向修复后，再运行批次检查并生成 contact sheet。

审阅重点：

- 内容是否越界、遮挡、截断或层级错乱。
- 页面是否符合用友红白规范，而不是泛化的深色/渐变商务模板。
- 图表、图标和视觉隐喻是否与业务语义一致。
- 同类信息结构是否一致，英文是否只是辅助而非抢占主标题。
- 扩展布局 001-014 的 props 兼容是否覆盖真实输入。

发现问题后，先登记再改：

```bash
npm run changes:yonyou -- change \
  --layout <layout-id> \
  --type <change-type> \
  --files <file-a,file-b> \
  --note "<问题和修复说明>"
```

修复完成后：

```bash
npm run audit:yonyou:changed -- --layouts <layout-id>
```

## P3：完成 Batch 06-12 审阅

按 `evidence/review-batches/review-batches.json` 与各批 `manifest.json` 的顺序继续。每批 20 个布局，Batch 12 为 1 个布局。每一个具体问题仍然只用单布局快速预览；整批完成后才跑批次审核。

## P4：跑全量发布回归

台账 pending、原生人工复核项和 Batch 05-12 全部闭环后，运行：

```bash
npm run test:yonyou:layout-overrides
node scripts/audit-yonyou-layouts.mjs --theme theme10 --out output/release-layout-audit.json
```

当前 `package.json` 不定义通用 `npm test`。不要照抄历史记录中的 43/43 命令；如果后续补建全量 test runner，需同时更新交接文档。

如共享页眉、运行时、通用卡片、渲染器或导出器发生变化，再生成全量 audit deck 并运行 `audit-yonyou-visual-dom.mjs`。不要只依赖定向布局回归。

## P5：更新交接状态

- 更新 `references/layout-change-list.json`/`.md` 应由验证脚本自动完成。
- 把 Batch 05-12 的人工审阅结论写入 review note/manifest，不要覆盖原始证据。
- 同步更新 `handoff/01-current-state.md`、`handoff/current-progress.json` 和 `handoff/09-development-log.md`。

## 完成定义

- change list 为 218 active、7 removed、0 pending、0 failed。
- 080/083/086/089/092 的人工复核项已经登记、验证并留存明确结论。
- Batch 01-12 全部 confirmed，每个 active 布局都有人工结论。
- 项目测试和布局覆盖测试全部通过。
- 共享代码修改后的全量视觉审核无 error。
- 新生成的 PPTX 能打开，字体、图片、图表、页眉和底栏未回退。
