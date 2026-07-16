# 新开发人员启动提示

下面这段可以直接作为新 Codex 任务或开发交接说明：

```text
你接手的是 yonyou-ppt 技能。先完整阅读交接包 README.md、handoff/01-current-state.md、handoff/03-next-actions.md、handoff/04-build-and-test.md，以及源码中的 SKILL.md 和 references/layout-change-list.json。

当前 1.0 基线有 218 个 active 布局（83 native + 135 extension）和 7 个 removed 布局。不要恢复 removed 布局。正式变更台账的 5 个 pending 是 yonyou_ext_001、002、003、011、012，先定向验证并人工检查重复源页眉信息已移除，不要手工把台账改成 passed。

另有 5 个原生布局是人工评审待闭环：theme10_page080、083、086、089、092。它们的台账最新记录仍是较早的 release-baseline/passed，不是当前 pending。核对评审证据后，有修改时先登记 change，再修复和验证。优先闭环第 4 组第 4/8 和 8/8 页，再复核 1/8、2/8、3/8、6/8、7/8。

之后继续 review-batches/batch-05 的人工视觉审阅；该批当前没有 contact sheet 和批次 PPTX，不要误报为已完成。Batch 05 闭环后继续 Batch 06-12。发现问题先用 changes:yonyou 登记，再修改和运行 audit:yonyou:changed。修改 client-runtime、共享标题/页眉/底栏、主题注册或导出器时必须跑全量回归。

工作过程中保留用户已有改动，不要破坏证据目录，不要把 node_modules、临时 output 或凭据提交到交付物。最终完成标准是 0 pending、0 failed，Batch 01-12 全部 confirmed，layout override tests 和全量视觉审核通过。当前快照没有通用 `npm test` 脚本。
```
