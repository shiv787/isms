#!/usr/bin/env bash
set -euo pipefail
new="${1:?usage: $0 <new-version>}"
sed -i.bak "s/\"version\": \"[^\"]*\"/\"version\": \"$new\"/" package.json
rm -f package.json.bak
echo "Bumped to $new"
