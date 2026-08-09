#!/bin/bash
# 🐹 Mole WebUI 控制台 — Finder 双击快捷启动程序
# 在 macOS Finder 中双击此文件，即可一键启动控制台并在浏览器中打开

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$SCRIPT_DIR/start.sh" ]; then
  bash "$SCRIPT_DIR/start.sh"
elif [ -n "${MOLE_WEBUI_DIR:-}" ] && [ -f "$MOLE_WEBUI_DIR/start.sh" ]; then
  bash "$MOLE_WEBUI_DIR/start.sh"
else
  echo "❌ 错误：无法定位到 Mole WebUI 启动程序 start.sh"
  echo "请将此 .command 文件保留在项目根目录，或设置 MOLE_WEBUI_DIR。"
  read -n 1 -s -r -p "按任意键按键退出..."
  exit 1
fi
