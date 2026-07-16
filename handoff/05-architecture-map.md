# 架构与文件地图

## 技能入口

- `source/yonyou-ppt/SKILL.md`：技能触发条件和完整工作流。
- `source/yonyou-ppt/scripts/render_goal_deck.sh`：goal 到 HTML 预览的一站式入口。
- `source/yonyou-ppt/scripts/query_layouts.sh`：布局查询入口。

## 原生与扩展布局

- `project/src/components/themes/yonyou-native-layouts.js`：`theme10_*` 原生用友布局。
- `project/src/components/themes/yonyou-extended-layouts.js`：`yonyou_ext_*` 扩展布局。
- `project/src/components/themes/client-runtime.jsx`：浏览器运行时、props 归一化与布局渲染兼容层。
- `project/src/components/themes/index.jsx`：主题组件注册和渲染入口。
- `project/src/components/themes/theme10/`：Theme 10 模板、元数据、样式和资产。

## 布局选择与 goal

- `project/scripts/layout-query.mjs`：按主题、标签、能力查询布局。
- `project/scripts/build-goal-spec.mjs`：构建 goal spec。
- `project/scripts/validate-goal-spec.mjs`：goal schema/语义校验。
- `project/scripts/validate-yonyou-layout-props.mjs`：用友布局 props 安全和兼容检查。
- `project/scripts/workflow/theme-registry.mjs`：主题/布局注册信息。

## 渲染与导出

- `project/scripts/render-goal-deck.jsx`：goal 到 HTML deck。
- `project/scripts/export-html-to-pptx.mjs`：HTML 到 PPTX 导出。
- `project/scripts/export-html-to-pptx-direct.mjs`：直接导出路径。
- `project/scripts/start-preview-server.mjs`：预览服务与端口管理。
- `project/scripts/chrome-path.mjs`：浏览器路径发现。

## 审核与变更门禁

- `project/scripts/audit-yonyou-layouts.mjs`：静态/结构布局审核。
- `project/scripts/build-yonyou-visual-audit-deck.mjs`：生成视觉审核 deck。
- `project/scripts/audit-yonyou-visual-dom.mjs`：浏览器 DOM、像素、标题区、对比度审核。
- `project/scripts/yonyou-layout-change-list.mjs`：布局变更登记与状态维护。
- `project/scripts/verify-yonyou-layout-changes.mjs`：定向渲染、审核、自动回写状态。
- `source/yonyou-ppt/references/layout-change-list.json`：机器可读台账。
- `source/yonyou-ppt/references/layout-change-list.md`：人类可读台账。

## 数据与证据流

```text
用户内容/goal.json
        |
        v
布局查询与 props 归一化
        |
        v
native / extended React layout
        |
        v
HTML deck -----> 浏览器视觉审核
        |
        +-------> PPTX 导出与二次检查

布局代码改动
        |
        v
change-list: pending
        |
        v
targeted verifier
        |
        +-------> passed / failed + report path
```

## 修改边界建议

- 单一布局问题优先改对应 layout/component，不要先动共享运行时。
- 多个布局同类问题才考虑通用 helper 或 runtime 归一化。
- 修改 `client-runtime.jsx`、主题注册、通用标题/页眉/底栏、导出脚本时，按共享行为处理并跑全量回归。
- 保留 `data-layout`、标准标题标记和 audit 所需 DOM 属性，否则自动视觉审核会失真。
