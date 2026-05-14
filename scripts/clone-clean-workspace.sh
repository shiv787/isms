#!/usr/bin/env bash
set -euo pipefail
target="${1:?usage: $0 <target-dir>}"
git clone . "$target"
cd "$target"
rm -rf node_modules data
cp .env.example .env
echo "Clean workspace at $target. Edit .env before running."
