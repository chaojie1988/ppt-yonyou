# 文件清单说明

## 源码快照包含

- 技能说明、参考文档、布局目录和辅助脚本。
- `project/src` 完整前端/布局源码。
- `project/scripts` 完整构建、渲染、导出、审核、测试脚本。
- `project/dist` 当前已构建运行时产物。
- `project/package.json`、`package-lock.json`、`layout-manifest.json`。
- Theme 10 及其他主题所需 assets、metadata、模板和样式。

## 有意排除

- `project/node_modules`：约 98 MB，可通过 `npm ci` 还原。
- `project/output`：技能内部临时生成目录，不是源码。
- 工作区中大量早期、重复或一次性 smoke 输出：已保留对交接最有价值的最终审核、PPTX 导出和浏览器证据。
- 开发会话数据库、缓存、日志和机器凭据：不属于技能实现，且不应转交。

## 证据目录选择原则

- `review-batches`：人工继续审阅所需的主证据，完整保留。
- `layout-catalog`：1.0 发布基线与全量布局目录。
- `ext-batch*-audit`：扩展布局迁移后的分批审核证据。
- `pptx-export-smoke`：证明导出链路曾经成功。
- `playwright-key-screens`：关键浏览器截图，便于新环境对照。

## 机器可读文件

- 根目录 `MANIFEST.txt`：相对路径和文件字节数。
- 根目录 `CHECKSUMS-SHA256.txt`：全部文件 SHA-256。
- `handoff/current-progress.json`：当前数字、pending 布局和批次状态。
- `source/yonyou-ppt/references/layout-change-list.json`：正式布局变更台账。

## 权威性顺序

1. `references/layout-change-list.json` 的最新 change 状态。
2. 本交接包 `handoff/01-current-state.md`。
3. 审核输出中的 JSON/manifest。
4. `handoff/09-development-log.md`。
5. `source/yonyou-ppt/references/layout-change-list.md`。
