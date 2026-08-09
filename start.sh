#!/bin/bash
# 🐹 Mole WebUI 控制台一键启动脚本

set -e

# 自动加载 PATH（兼容 macOS Finder 双击启动环境）
for p in "$HOME/.nvm/versions/node/"*/bin "/opt/homebrew/bin" "/usr/local/bin" "$HOME/.local/bin"; do
  if [ -d "$p" ]; then
    export PATH="$p:$PATH"
  fi
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "================================================="
echo "  🐹 正在启动 Mole WebUI Mac 系统管理控制台..."
echo "================================================="

# 1. 检查 Node.js 环境
if ! command -v node >/dev/null 2>&1; then
  echo "❌ 错误: 未检测到 Node.js 环境，请先安装 Node.js (v18+) 或通过 nvm 安装。"
  exit 1
fi

# 2. 确保前端产物存在
if [ ! -f "client/dist/index.html" ]; then
  echo "📦 第一次启动：正在打包构建图形界面资源..."
  if [ -x "client/node_modules/.bin/vite" ]; then
    (cd client && ./node_modules/.bin/vite build)
  else
    (cd client && npm run build)
  fi
fi

# 3. 检查并启动服务
OLD_PID=$(lsof -t -i :3001 -s TCP:LISTEN 2>/dev/null | head -n 1)
NEED_START=true

if [ -n "$OLD_PID" ]; then
  # 如果用户传入 -f / --force / restart 参数，或者访问主页返回 500 (即遇到文件夹重命名后旧进程寻找 Mole-GUI 报错 ENOENT)
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/ || echo "000")
  if [ "$1" = "-f" ] || [ "$1" = "--force" ] || [ "$1" = "restart" ] || [ "$HTTP_CODE" = "500" ] || [ "$HTTP_CODE" = "404" ]; then
    echo "🔄 检测到后台服务路径已变动或需要重启 (PID: $OLD_PID, HTTP 状态: $HTTP_CODE)，正在重启服务..."
    kill -9 "$OLD_PID" 2>/dev/null || pkill -f "node index.js" 2>/dev/null || true
    sleep 1
  else
    echo "✨ Mole 后台引擎已在运行中 (监听端口 3001, PID: $OLD_PID)"
    NEED_START=false
  fi
fi

if [ "$NEED_START" = true ]; then
  echo "🚀 启动后台控制台服务 (端口 3001)..."
  (cd server && nohup node index.js > /tmp/mole-server.log 2>&1 &)
  sleep 1.5
fi

# 4. 打开默认浏览器
URL="http://localhost:3001"
echo "🌐 正在用默认浏览器打开控制台: $URL"
if command -v open >/dev/null 2>&1; then
  open "$URL"
fi

echo ""
echo "✅ 控制台启动成功！你可以直接关闭此终端窗口。"
echo "💡 想要停止后台服务时，可以在终端输入: pkill -f \"node index.js\""
echo "================================================="
