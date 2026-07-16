# Yonyou PPT Skill

`yonyou-ppt` 是一套独立的用友政务/企业汇报 PPT 生成技能。它内置用友红白规范风的 HTML 演示生成器、布局查询、属性校验、媒体素材暂存、PPTX/PDF 导出和视觉审计脚本。

## 1.0 发布基线

- 版本：`1.0.0`
- 固定主题：`theme10` 用友红白规范风
- 冻结布局池：221 个（86 个原生布局 + 135 个用友化迁移布局）
- 迁移布局范围：`yonyou_ext_001` 至 `yonyou_ext_135`
- 已删除布局：`theme10_page002` 至 `theme10_page005`
- 1.0 日常生成仅使用这 221 个布局，不自动扩展布局池。

## 适用场景

- 政务汇报、国资项目复盘、企业经营分析
- 项目总结、实施方案、晋升答辩、数据分析报告
- 需要固定用友红白视觉规范、可浏览器编辑、可导出 PPTX/PDF 的演示材料

## 安装

从仓库安装：

```bash
npx skills add <your-yonyou-ppt-repo-url> --skill yonyou-ppt
```

本地开发安装：

```bash
npx skills add /path/to/yonyou-ppt --skill yonyou-ppt
```

安装后目录应包含：

```text
yonyou-ppt/
  SKILL.md
  README.md
  project/
  references/
  scripts/
```

## 使用

在 Codex 中直接说：

```text
用 yonyou-ppt 做一份 10 页的政务项目复盘 PPT，风格固定用友红白规范风。
```

默认输出 HTML 演示。只有明确要求 `PPTX`、`PowerPoint`、`导出 PPTX` 或 `PDF` 时，才会额外导出对应文件。

## 本地命令

查询可用布局：

```bash
npm --prefix project run layout:query -- --theme theme10 --role content --limit 12
```

查看布局字段契约：

```bash
npm --prefix project run inspect:layout -- --compact theme10_page010
```

渲染 goal 文件：

```bash
scripts/render_goal_deck.sh output/demo/goal.json output/demo/ppt/index.html
```

校验 HTML：

```bash
npm --prefix project run validate:swiss -- output/demo/ppt/index.html
```

导出 PPTX：

```bash
npm --prefix project run export:pptx -- output/demo/ppt output/demo.pptx
```

## 质量规则

- 固定使用用友红白浅色风格。
- 正文页标题约 `48px`，红色 `#D81518`，位于灰色横线之上。
- 标题区只放主标题，不放副标题、kicker 或 overline。
- 右上角 logo、顶部灰线、底部红条属于主题结构。
- 图表与控制面板强调色统一为用友红。
- 文本颜色必须满足基本可读性和 WCAG 对比要求。

## 布局调整与快速验证

1.0 的 221 个在用布局采用“变更清单 + 定向校验”流程。清单位于
`references/layout-change-list.json`，同目录的 `layout-change-list.md` 是可直接阅读的状态表。

修正一个布局时，先登记它的影响范围：

```bash
node project/scripts/yonyou-layout-change-list.mjs change \
  --layout yonyou_ext_001 \
  --type title-zone-fix \
  --files src/components/themes/client-runtime.jsx \
  --note "删除标题区残留"
```

然后只构建并校验这个布局：

```bash
node project/scripts/verify-yonyou-layout-changes.mjs \
  --layouts yonyou_ext_001 \
  --out output/yonyou-layout-check/yonyou_ext_001
```

该命令会运行结构校验和该布局的 DOM 视觉审计，并将结果自动写回变更清单。省略 `--layouts` 时，它会校验所有 `pending` 的在用布局。

完整的 221 页目录、全量 DOM 审计和 contact sheet 只在明确要求“全量验收”或发布时运行。

## 目录说明

```text
project/                  生成器与运行时代码
project/assets/           HTML 预览模板
project/scripts/          渲染、查询、导出、校验脚本
references/examples/      示例 goal 文件
scripts/                  skill 级辅助脚本
output/                   建议的本地输出目录，发布包不包含
```

## 开发计划

1.0 布局池已冻结。只有在用户明确要求增加布局时，才从 Dashi PPT 技能迁移新版式，新编号从 `yonyou_ext_136` 继续，并作为后续版本进入全量视觉验收。
