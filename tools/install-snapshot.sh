#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACKAGE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SOURCE="$PACKAGE_ROOT/source/yonyou-ppt"
TARGET="${1:-${CODEX_HOME:-$HOME/.codex}/skills/yonyou-ppt}"

if [[ ! -f "$SOURCE/SKILL.md" ]]; then
  echo "Source snapshot not found: $SOURCE" >&2
  exit 2
fi

if [[ -e "$TARGET" ]]; then
  echo "Target already exists: $TARGET" >&2
  echo "Move or back up the existing target, then run this script again." >&2
  exit 3
fi

mkdir -p "$(dirname "$TARGET")"
cp -R "$SOURCE" "$TARGET"

cd "$TARGET/project"
npm ci

echo "Installed yonyou-ppt snapshot at: $TARGET"
echo "Next: $PACKAGE_ROOT/tools/smoke-check.sh $TARGET"
