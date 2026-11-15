# 🐹 Mole WebUI — Mac 系统监控与深度清理控制台

Mole WebUI 是专为 macOS 打造的一站式图形化系统运维管理控制台。它结合了底层由 Go 编写的高速文件扫描引擎与现代轻量级单页图形界面。


## 界面预览

Mole WebUI 为 [tw93/Mole](https://github.com/tw93/Mole) 提供非官方的 macOS 图形界面；下图为清理控制台，截图时未执行扫描或清理。

![Mole WebUI 清理控制台](docs/images/console.png)

---

## ⚡ 快速启动（推荐）

我们在项目内提供了多种一键便捷启动方式，让你随用随开：

### 1️⃣ 方式一：Finder 中双击运行（最省心）
将项目克隆或解压到任意目录，然后在 Finder 中双击 **`启动 Mole WebUI.command`** 即可。
> 💡 脚本会自动检测运行状态、启动后台服务并在你的默认浏览器中极速打开控制台网页 (`http://localhost:3001`)。
> 架构说明：`core/` 使用官方 [tw93/Mole](https://github.com/tw93/Mole) Git 子模块。

---

### 2️⃣ 方式二：命令行一键启动
首次获取项目：
```bash
git clone --recurse-submodules https://github.com/Superhedgehoger/Mole-WebUI.git
cd Mole-WebUI
npm install
```

启动项目：

```bash
./start.sh
# 或者使用 npm 启动
npm start
```

`start.sh` 会基于脚本自身所在目录定位项目，因此项目可以放在任意路径。

---

## 🛠️ 常用操作与停止服务

- **访问地址**：控制台启动后默认运行在 **[http://localhost:3001](http://localhost:3001)**
- **停止服务**：当你想彻底停止后台 Node.js 监听进程时，可在终端运行：
  ```bash
  pkill -f "node index.js"
  ```

---

## 📋 功能模块简介

1. **📊 实时仪表盘 (`Dashboard`)**：实时监控 macOS 健康评分、12核 CPU 负载指示、内存分布以及基于 WebSocket 双向数据流的实时网络/磁盘吞吐速率图。
2. **🔍 磁盘空间分析 (`DiskExplorer`)**：基于 Go 加速引擎毫秒级扫描并呈现 Treemap 色块占用图，**自动屏蔽云盘挂载冲突 (如坚果云、iCloud等)** 保证 0 卡顿，点击文件夹即可极速向下钻取并高亮告警大文件。
3. **🖥️ 命令控制台 (`Console`)**：可视化执行系统深度清理 (`mo clean`)、智能卸载 (`mo uninstall`) 和系统优化命令。终端日志流式实时输出，高危操作设有多重安全复选框保护。
4. **⚡ 版本更新中心 (`Update`)**：随时一键与 GitHub 官方底座 `tw93/Mole` 仓库保持同步，并自动检查维护加速引擎完整性。
