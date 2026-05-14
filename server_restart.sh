#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bash ./stop.sh
sleep 1
nohup bash ./start.sh > server.log 2>&1 &
echo "Restarted, pid=$!"
