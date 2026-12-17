#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "===================================================="
echo "  Building ClashScout Windows Installer (ClashScout-Setup.exe)"
echo "===================================================="

if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
  echo "[INFO] Node.js found locally. Building..."
  (cd desktop && npm install && npm run dist:win)
else
  echo "[INFO] Using electronuserland/builder:wine build container..."
  docker run --rm \
    -v "$PWD:/project" \
    -w /project/desktop \
    electronuserland/builder:wine \
    /bin/bash -c "npm install && npm run dist:win"
fi

echo ""
echo "===================================================="
echo "  SUCCESS! Windows installer created at:"
echo "  $PWD/release/ClashScout-Setup.exe"
echo "===================================================="
