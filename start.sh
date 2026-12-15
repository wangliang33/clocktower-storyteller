#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  if [ -x /opt/homebrew/bin/node ]; then PATH="/opt/homebrew/bin:$PATH"; export PATH; fi
fi
task_node=node
if [ -x "$PWD/.local/node/bin/node" ]; then task_node="$PWD/.local/node/bin/node"; fi
if ! "$task_node" -e 'process.exit(Number(process.versions.node.split(".")[0])<20?1:0)' 2>/dev/null; then
  if ! sh ./install-node.sh; then
    printf '%s\n' '自动安装失败，可在 https://nodejs.org/ 安装 Node.js 20 以上再重试。离线版不需要安装。'
    read -r task_wait
    exit 1
  fi
  task_node="$PWD/.local/node/bin/node"
fi
"$task_node" server.mjs --open
