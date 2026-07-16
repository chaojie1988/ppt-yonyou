# 开发历史摘要

## 阶段 1：视觉与运行时基线

- 原生 Theme 10 按用友红白规范建立统一页眉、标题、底栏、卡片、图表和页面结构。
- 建立可在浏览器预览、导出 PPTX、运行 DOM/像素审核的渲染链路。
- 引入 `layout-audit.json` 与全量 visual audit 作为发布基线。

## 阶段 2：扩展布局组件化

- 将扩展布局迁移到 `yonyou-extended-layouts.js` 的组件化实现。
- 从生成器和运行时中移除大规模 legacy HTML 依赖，加入 props 归一化和兼容层。
- 通过 4 批扩展审核证据复核扩展布局。

## 阶段 3：布局清理与 1.0 冻结

- 删除 7 个不适合进入 1.0 的原生布局注册项。
- 建立 218 active 布局的 1.0 基线和布局变更台账。
- 完成全量自动审核：219 个渲染页通过，0 failed，保留 13 个 warning 作为非阻断项。

## 阶段 4：人工审阅批次

- 把候选布局顺序化为 5 批，每批最多 20 个，生成 contact sheet、HTML、PPTX 和 manifest。
- 第 1 至第 4 批已人工审阅；第 5 批未审。
- 人工审阅发现了自动审核未能完全表达的设计问题，包括图标语义、单/双框结构、二分/三分信息结构、标题层级。

## 阶段 5：变更门禁

- 增加 `changes:yonyou` 台账命令。
- 增加 `audit:yonyou:changed`，只渲染受影响布局，执行 DOM 视觉审核并自动回写通过/失败状态。
- 增加 change-list 流程测试和文档，避免后续局部修改未经验证直接进入发布。

## 重要来源记录

更细的开发记录已整理进本交接包：

- `handoff/09-development-log.md`
- `source/yonyou-ppt/references/layout-change-list.md`

注意：源技能目录本身没有单独的 `MEMORY.md` 或 `HANDOFF.md`，不应把它们当作交付依赖。当前状态以机器可读台账和 `handoff/01-current-state.md` 为准。
