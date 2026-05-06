#!/usr/bin/env bash
#
# Build a Chrome Web Store-ready zip of the extension.
#
# Output: dist/claude-rtl-fix-<version>.zip
#
# The zip contains the extension files at its root (no parent folder), which
# is what the Web Store dashboard expects. Dev-only files (tools/, build
# script, dotfiles, etc.) are excluded.

set -euo pipefail

cd "$(dirname "$0")"

VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
DIST_DIR="dist"
ZIP_NAME="claude-rtl-fix-${VERSION}.zip"
ZIP_PATH="${DIST_DIR}/${ZIP_NAME}"

mkdir -p "$DIST_DIR"
rm -f "$ZIP_PATH"

# Files that ship to the store. Listed explicitly so we never accidentally
# include something from the working tree (.git, node_modules, screenshots,
# privacy.html — privacy is hosted, not bundled, etc.).
FILES=(
  "manifest.json"
  "content.js"
  "styles.css"
  "popup.html"
  "popup.css"
  "popup.js"
  "icons/icon16.png"
  "icons/icon32.png"
  "icons/icon48.png"
  "icons/icon128.png"
  "LICENSE"
)

# Verify every required file exists before zipping.
for f in "${FILES[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "error: missing required file: $f" >&2
    exit 1
  fi
done

zip -X "$ZIP_PATH" "${FILES[@]}" >/dev/null

echo "Built: $ZIP_PATH"
echo "  version: $VERSION"
echo "  size:    $(du -h "$ZIP_PATH" | cut -f1)"
echo "  files:   ${#FILES[@]}"
echo
echo "Next: upload at https://chrome.google.com/webstore/devconsole/"
