#!/bin/bash
# 🐹 Mole WebUI — Finder 双击极速启动程序
# 在 macOS Finder 中双击此文件，即可一键启动并自动在浏览器打开控制台

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$SCRIPT_DIR/start.sh" ]; then
  bash "$SCRIPT_DIR/start.sh"
elif [ -n "${MOLE_WEBUI_DIR:-}" ] && [ -f "$MOLE_WEBUI_DIR/start.sh" ]; then
  bash "$MOLE_WEBUI_DIR/start.sh"
else
  echo "❌ 错误：无法定位到 Mole WebUI 核心脚本 start.sh"
  echo "请将此 .command 文件保留在项目根目录，或设置 MOLE_WEBUI_DIR。"
  read -n 1 -s -r -p "按任意键退出..."
  exit 1
fi
