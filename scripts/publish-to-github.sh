#!/usr/bin/env bash
set -euo pipefail
remote="${1:-origin}"
branch="${2:-main}"
git push "$remote" "$branch"
