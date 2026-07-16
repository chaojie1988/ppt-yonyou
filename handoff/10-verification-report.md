# 交付包验证报告

验证日期：2026-07-16

## 已执行检查

- 交接包冒烟脚本成功：
  - change ledger：218 active、7 removed、5 pending、0 failed。
  - `layout:query --theme theme10`：成功返回用友布局候选。
  - `test:yonyou:layout-overrides`：3 passed、0 failed。
  - 布局审核器：218 active rows，5 disabled/unregistered，0 issues。
- 发布台账和审核器的不同口径已分开核对：
  - ledger removed：002、003、004、005、051、052、068。
  - audit disabled/unregistered：023、043、050、078、079。
- 当前 pending 已直接从 `layout-change-list.json` 复算：`yonyou_ext_001`、`002`、`003`、`011`、`012`。
- 审核批次已直接从 `review-batches.json` 复算：12 批、218 布局；Batch 01-04 confirmed，Batch 05 in_progress，Batch 06-12 pending。
- JSON 证据文件已递归解析，未发现格式错误。
- `install-snapshot.sh`、`smoke-check.sh` 和 `render_goal_deck.sh` 已通过 `bash -n`。
- 源码快照与当前安装技能以 checksum/rsync 比对；排除 `node_modules`、`project/output`、`.playwright-cli` 和 `.DS_Store` 后无差异。
- 交付目录未包含 `node_modules`、私钥、`.env` 或已知 API token。

## 明确未执行

- 未替接手人将 5 个 pending 直接改成 passed。
- 未代替人工完成 Batch 05-12 审阅。
- 未在交接阶段重跑新的全量发布视觉审核或全量 PPTX 导出，原始基线证据已保留。
- 当前 `package.json` 没有通用 `npm test`，所以没有伪造或补写该命令的通过结果。

## 交付结论

该包可用于新环境安装、定向验证和继续人工审阅。交接状态是“可继续开发”，不是“所有布局已最终发布验收”。
