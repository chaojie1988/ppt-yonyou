# Yonyou PPT 技能开发与交接

这是 `yonyou-ppt` Codex 技能的开发仓库与 2026-07-16 交接快照。

## 目录

- `source/yonyou-ppt/`：可安装、可继续开发的技能源码。
- `handoff/`：开发进度、历史、架构、风险、测试方法和接手指南。
- `tools/`：快照安装与冒烟检查脚本。
- `MANIFEST.txt` / `CHECKSUMS-SHA256.txt`：完整交接包的文件清单与 SHA-256 校验值。

## 接手顺序

1. 阅读 `handoff/01-current-state.md`。
2. 阅读 `handoff/03-next-actions.md`。
3. 按 `handoff/04-build-and-test.md` 安装依赖并运行校验。
4. 继续开发前阅读 `handoff/06-risks-and-decisions.md` 和 `handoff/09-development-log.md`。

## 本地开发

```bash
cd source/yonyou-ppt/project
npm ci
npm run changes:yonyou -- status
npm run test:yonyou:layout-overrides
```

安装这份快照到 Codex 技能目录：

```bash
./tools/install-snapshot.sh
./tools/smoke-check.sh "$HOME/.codex/skills/yonyou-ppt"
```

## 完整审核证据

仓库不直接收录大体积的渲染结果、PPTX 和截图证据，以避免 Git 历史持续膨胀。完整的 2026-07-16 交接包在 [handoff-2026-07-16 Release](https://github.com/chaojie1988/ppt-yonyou/releases/tag/handoff-2026-07-16) 中提供，其文件应与仓库中的清单和校验值一致。
