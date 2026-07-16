#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACKAGE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SKILL_ROOT="$(cd "${1:-$PACKAGE_ROOT/source/yonyou-ppt}" && pwd)"
PROJECT_ROOT="$SKILL_ROOT/project"

if [[ ! -f "$SKILL_ROOT/SKILL.md" || ! -f "$PROJECT_ROOT/package.json" ]]; then
  echo "Invalid yonyou-ppt skill root: $SKILL_ROOT" >&2
  exit 2
fi

cd "$PROJECT_ROOT"
if [[ ! -d node_modules ]]; then
  npm ci
fi

npm run changes:yonyou -- status
npm run layout:query -- --theme theme10 --limit 5
npm run test:yonyou:layout-overrides

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/yonyou-ppt-handoff.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT
node scripts/audit-yonyou-layouts.mjs --theme theme10 --out "$TMP_DIR/layout-audit.json"

node -e '
const fs = require("fs");
const report = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const ledger = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const active = Number(report.summary?.layoutCount || 0);
const disabled = Array.isArray(report.disabledLayouts) ? report.disabledLayouts.length : 0;
const rows = Array.isArray(ledger.layouts) ? ledger.layouts : [];
const ledgerActive = rows.filter((row) => row.availability === "active").length;
const removed = rows.filter((row) => row.availability === "removed").length;
if (active !== 218) {
  console.error(`Expected the audit to find 218 active layouts, got ${active}.`);
  process.exit(1);
}
if (ledgerActive !== 218 || removed !== 7) {
  console.error(`Expected the ledger to contain 218 active and 7 removed layouts, got ${ledgerActive} active and ${removed} removed.`);
  process.exit(1);
}
if (disabled !== 5) {
  console.error(`Expected 5 additional disabled/unregistered theme10 layouts in the audit, got ${disabled}.`);
  process.exit(1);
}
console.log(`Smoke check passed: ${active} active, ${removed} removed in the ledger, and ${disabled} additional disabled/unregistered theme10 layouts.`);
' "$TMP_DIR/layout-audit.json" "$SKILL_ROOT/references/layout-change-list.json"
