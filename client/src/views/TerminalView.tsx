import React, { useState, useEffect, useRef } from 'react';
import { Terminal as TerminalIcon, Search, MoreVertical, Play, Square, Unlock, Lock, ShieldCheck, AlertTriangle, Sparkles, Monitor } from 'lucide-react';
import { InteractiveCleanupWizard } from '../components/InteractiveCleanupWizard';

const COMMAND_GROUPS = [
  {
    category: '✨ 安全只读 (扫描预览与排查 · 零风险不删文件)',
    items: [
      {
        id: 'clean_dry',
        cmd: 'clean',
        label: '🧹 深度清理预览排查',
        subtitle: 'mo clean --dry-run',
        description: '扫描系统缓存、Xcode残留、浏览器临时数据等，仅输出检测报告，零风险绝不删文件',
        danger: false,
        defaultArgs: ['--dry-run'],
      },
      {
        id: 'optimize_dry',
        cmd: 'optimize',
        label: '⚡ 系统加速排查预览',
        subtitle: 'mo optimize --dry-run',
        description: '扫描可优化的 DNS/字体/图标缓存与 Spotlight 索引状态，仅检查不执行修改',
        danger: false,
        defaultArgs: ['--dry-run'],
      },
      {
        id: 'purge_dry',
        cmd: 'purge',
        label: '🗑️ 开发构建产物排查',
        subtitle: 'mo purge --dry-run',
        description: '扫描所有 node_modules、target、.build 等庞大的旧项目构建目录，列出路径与大小',
        danger: false,
        defaultArgs: ['--dry-run'],
      },
      {
        id: 'installer_dry',
        cmd: 'installer',
        label: '📀 安装包残留扫描',
        subtitle: 'mo installer --dry-run',
        description: '查找系统中遗留的 .dmg、.pkg 等多余安装包，只列出检测不删除',
        danger: false,
        defaultArgs: ['--dry-run'],
      },
      {
        id: 'status_cli',
        cmd: 'status',
        label: '📊 系统实时健康报告',
        subtitle: 'mo status --json',
        description: '快速获取当前系统的硬件负载、CPU 各核心占用、内存压力与网络吞吐指标',
        danger: false,
        defaultArgs: ['--json'],
      },
      {
        id: 'analyze_cli',
        cmd: 'analyze',
        label: '🔍 家目录磁盘概况分析',
        subtitle: 'mo analyze --json',
        description: '后台快速扫描计算家目录及主要工作路径下的空间分布与大文件夹排名',
        danger: false,
        defaultArgs: ['--json'],
      },
      {
        id: 'history_cli',
        cmd: 'history',
        label: '📋 历史操作与日志档案',
        subtitle: 'mo history --json',
        description: '回溯查看过去通过 Mole 执行过的系统优化与空间深度释放历史档案',
        danger: false,
        defaultArgs: ['--json'],
      },
    ]
  },
  {
    category: '⚠️ 真实物理清理与系统修改 (深度交互或修改系统)',
    items: [
      {
        id: 'clean_run',
        cmd: 'clean',
        label: '🧹 执行深度清理 (物理删除)',
        subtitle: 'mo clean',
        description: '实际释放系统缓存、开发调试数据及应用临时垃圾文件（强烈建议先执行上方预览）',
        danger: true,
        defaultArgs: [],
      },
      {
        id: 'optimize_run',
        cmd: 'optimize',
        label: '⚡ 执行系统加速优化',
        subtitle: 'mo optimize',
        description: '物理刷新系统 DNS/字体/图标缓存，重建 Spotlight 索引与应用 launch services',
        danger: true,
        defaultArgs: [],
      },
      {
        id: 'purge_run',
        cmd: 'purge',
        label: '🗑️ 彻底清理项目构建产物',
        subtitle: 'mo purge',
        description: '正式物理删除查找到的旧 node_modules / target 目录以大幅释放磁盘空间',
        danger: true,
        defaultArgs: [],
      },
      {
        id: 'installer_run',
        cmd: 'installer',
        label: '📀 执行删除冗余安装包',
        subtitle: 'mo installer',
        description: '彻底清理查找到的 .dmg / .pkg 等系统历史遗留安装包',
        danger: true,
        defaultArgs: [],
      },
      {
        id: 'uninstall_run',
        cmd: 'uninstall',
        label: '📦 智能应用卸载交互',
        subtitle: 'mo uninstall',
        description: '启动终端交互式向导，彻底排查并清理应用及其分散在 Library 中的残留配置文件',
        danger: true,
        defaultArgs: [],
      },
    ]
  }
];

function stripAnsi(str) {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1B(?:\[[0-9;?]*[a-zA-Z]|\][^\a]*\a|[=><~]|[@-_])/g, '');
}

export function TerminalView() {
  const [viewMode, setViewMode] = useState<'wizard' | 'terminal'>('wizard');
  const [activeRoutine, setActiveRoutine] = useState('clean_dry');
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState([
    'Mole WebUI Kernel Terminal Ready.',
    'Please select a command from the left routine list and click [▶ 开始运行] to execute.',
  ]);
  const [stdinText, setStdinText] = useState('');
  const [autoAppendNewline, setAutoAppendNewline] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);

  // Find active item details
  const activeItem = React.useMemo(() => {
    for (const group of COMMAND_GROUPS) {
      for (const item of group.items) {
        if (item.id === activeRoutine) return item;
      }
    }
    return COMMAND_GROUPS[0].items[0];
  }, [activeRoutine]);

  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [output]);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const runCommand = (commandItem = activeItem) => {
    if (running) return;
    setRunning(true);
    setOutput([
      `[$] Executing: ${commandItem.subtitle}`,
      '────────────────────────────────────────────────────────────────────────',
    ]);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host || 'localhost:3001';
    const wsUrl = `${protocol}//${host}/ws?channel=exec`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'exec',
        command: commandItem.cmd,
        args: commandItem.defaultArgs,
      }));
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'stdout' || msg.type === 'stderr') {
          const lines = stripAnsi(msg.data).split('\n');
          setOutput((prev) => [...prev, ...lines.filter((l) => l.trim() !== '')]);
        } else if (msg.type === 'exit') {
          setOutput((prev) => [
            ...prev,
            '────────────────────────────────────────────────────────────────────────',
            `[Process exited with code ${msg.code}]`,
          ]);
          setRunning(false);
          ws.close();
        } else if (msg.type === 'error') {
          setOutput((prev) => [...prev, `[Error] ${msg.data}`]);
          setRunning(false);
          ws.close();
        }
      } catch (e) {
        setOutput((prev) => [...prev, stripAnsi(evt.data)]);
      }
    };

    ws.onerror = () => {
      setOutput((prev) => [...prev, '[WebSocket Error: Connection disconnected]']);
      setRunning(false);
    };

    ws.onclose = () => {
      setRunning(false);
    };
  };

  const stopCommand = () => {
    if (wsRef.current && running) {
      wsRef.current.send(JSON.stringify({ type: 'kill' }));
      setOutput((prev) => [...prev, '[Process termination requested by user]']);
    }
  };

  const runCleanFromWizard = () => {
    const cleanCommand = COMMAND_GROUPS
      .flatMap(group => group.items)
      .find(item => item.id === 'clean_run') || COMMAND_GROUPS[1].items[0];
    setActiveRoutine(cleanCommand.id);
    setViewMode('terminal');
    runCommand(cleanCommand);
  };

  const sendStdin = (text: string, appendNewline = true) => {
    if (!wsRef.current || !running) return;
    const payload = appendNewline ? text + '\n' : text;
    wsRef.current.send(JSON.stringify({ type: 'stdin', data: payload }));
    setOutput((prev) => [...prev, `> [发送输入: ${JSON.stringify(payload)}]`]);
  };

  const handleStdinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stdinText) return;
    sendStdin(stdinText, autoAppendNewline);
    setStdinText('');
  };

  const filteredOutput = searchQuery
    ? output.filter((line) => line.toLowerCase().includes(searchQuery.toLowerCase()))
    : output;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-surface-container-lowest">
      {/* Top Dual-Mode View Switcher Tabs */}
      <div className="px-6 py-2.5 bg-surface-container-low border-b border-outline-variant/40 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('wizard')}
            className={`px-4 py-1.5 rounded-lg font-headline font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'wizard'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-on-surface border border-outline-variant/40'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>✨ 智能可视化清理 (GUI 向导)</span>
          </button>
          <button
            onClick={() => setViewMode('terminal')}
            className={`px-4 py-1.5 rounded-lg font-headline font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'terminal'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-on-surface border border-outline-variant/40'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>🖥️ 经典终端控制台 (PTY 输出)</span>
          </button>
        </div>
        <span className="font-mono text-[11px] text-on-surface-variant/70 hidden sm:inline">
          {viewMode === 'wizard' ? 'CleanMyMac 智能勾选清理模式' : '底层 ANSI / PTY 终端例程'}
        </span>
      </div>

      {viewMode === 'wizard' ? (
        <InteractiveCleanupWizard
          onSwitchToTerminal={() => setViewMode('terminal')}
          onRunCustomClean={runCleanFromWizard}
        />
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Routine List */}
          <div className="w-80 border-r border-outline-variant/50 bg-surface-container-lowest flex flex-col shrink-0">
        <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TerminalIcon className="text-primary w-5 h-5" />
            <span className="font-headline font-bold text-on-surface">命令例程</span>
          </div>
          <span className="font-mono text-xs bg-surface-container-high px-2 py-0.5 rounded text-on-surface-variant">Mole CLI</span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {COMMAND_GROUPS.map((group, idx) => (
            <div key={idx} className="flex flex-col gap-2">
              <div className="flex items-center gap-2 mb-1">
                <div className={`w-2 h-2 rounded-full ${group.category.includes('只读') ? 'bg-primary' : 'bg-error'}`}></div>
                <span className="font-label text-xs font-bold text-on-surface-variant uppercase tracking-widest">
                  {group.category.includes('只读') ? '安全只读 (零风险)' : '物理清理 (需交互)'}
                </span>
              </div>
              
              {group.items.map((item) => {
                const isActive = activeRoutine === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setActiveRoutine(item.id)}
                    className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      isActive
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-outline-variant/70 hover:border-outline hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <span className={`font-mono text-xs font-bold ${isActive ? 'text-primary' : 'text-on-surface'}`}>
                        {item.label}
                      </span>
                      <span className={`font-label text-[10px] px-2 py-0.5 rounded border ${
                        item.danger
                          ? 'text-error bg-error-container/30 border-error/20'
                          : 'text-on-surface-variant bg-surface-container-high border-outline-variant/50'
                      }`}>
                        {item.subtitle}
                      </span>
                    </div>
                    <p className="font-body text-[11px] text-on-surface-variant/80 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      
      {/* Right Terminal Output Area */}
      <div className="flex-1 flex flex-col bg-surface-container-lowest">
        {/* Top Control Header */}
        <div className="h-14 border-b border-outline-variant/30 flex items-center px-4 justify-between bg-surface-container-low shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex gap-1.5 ml-1 mr-2">
              <div className="w-3 h-3 rounded-full bg-outline-variant"></div>
              <div className="w-3 h-3 rounded-full bg-outline-variant"></div>
              <div className="w-3 h-3 rounded-full bg-outline-variant"></div>
            </div>
            <div className="h-4 w-px bg-outline-variant/50"></div>
            <div className="bg-surface-container-highest px-3 py-1 rounded font-mono text-xs text-on-surface-variant ml-1 border border-outline-variant/50">
              <span className="text-primary">$</span> {activeItem.subtitle}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-2.5 top-1.5" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="在输出中查找..." 
                className="bg-surface-container-highest border border-outline-variant/50 rounded pl-8 pr-3 py-1 text-xs font-body focus:outline-none focus:border-primary w-44 text-on-surface placeholder:text-on-surface-variant/70"
              />
            </div>

            {!running ? (
              <button
                onClick={() => runCommand()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-body text-xs font-semibold cursor-pointer shadow-sm transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                开始运行
              </button>
            ) : (
              <button
                onClick={stopCommand}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded font-body text-xs font-semibold cursor-pointer shadow-sm transition-all animate-pulse"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                停止执行
              </button>
            )}
          </div>
        </div>
        
        {/* Terminal Screen Area */}
        <div className="flex-1 overflow-y-auto p-6 font-mono text-xs md:text-sm text-on-surface-variant bg-surface space-y-2 leading-relaxed select-text">
          {filteredOutput.map((line, idx) => (
            <div key={idx} className="whitespace-pre-wrap break-all">
              {line}
            </div>
          ))}
          <div ref={outputEndRef} />
        </div>
        
        {/* Interactive Stdin & Buttons Area */}
        <div className="border-t border-outline-variant/40 bg-surface-container-low flex flex-col shrink-0">
          {/* Stdin Text Input */}
          <form onSubmit={handleStdinSubmit} className="flex items-center gap-3 p-3 border-b border-outline-variant/30">
            <span className="font-mono text-xs text-primary font-bold pl-1">&gt; 键盘/管道输入:</span>
            <input
              type="text"
              disabled={!running}
              value={stdinText}
              onChange={(e) => setStdinText(e.target.value)}
              placeholder={running ? "在此输入交互选项或密码..." : "请先点击右上角 [开始运行] 启动任务"}
              className="flex-1 bg-surface-container-highest border border-outline-variant/60 rounded px-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary disabled:opacity-50"
            />
            <label className="flex items-center gap-1.5 text-xs text-on-surface-variant cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAppendNewline}
                onChange={(e) => setAutoAppendNewline(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-0"
              />
              自动补回车 (\n)
            </label>
            <button
              type="submit"
              disabled={!running || !stdinText}
              className="px-4 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
            >
              发送 ↵
            </button>
          </form>

          {/* Quick Exact Shortcut Key Bar (No Extra Newline) */}
          <div className="p-2.5 px-3 flex items-center justify-between flex-wrap gap-2 text-xs text-on-surface-variant">
            <span className="font-semibold text-[11px] text-on-surface-variant/80">⌨️ 精确快捷按键 (点击即发·无多余回车):</span>
            <div className="flex items-center flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('\r', false)}
                className="px-2.5 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-on-surface disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
              >
                ↵ 确认为空/回车
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin(' ', false)}
                className="px-2.5 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-on-surface disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
              >
                ␣ 空格(跳过/翻页)
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('y', false)}
                className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 rounded disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
              >
                'y' (Yes)
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('n', false)}
                className="px-2.5 py-1 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 rounded disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
              >
                'n' (No)
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('q', false)}
                className="px-2.5 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-on-surface disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
              >
                'q' (退出菜单)
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('\x1b[A', false)}
                className="px-2 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-on-surface disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
                title="向上移动光标 (菜单导航)"
              >
                ↑ 上
              </button>
              <button
                type="button"
                disabled={!running}
                onClick={() => sendStdin('\x1b[B', false)}
                className="px-2 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-on-surface disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer"
                title="向下移动光标 (菜单导航)"
              >
                ↓ 下
              </button>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={!running}
                  onClick={() => sendStdin(String(num), false)}
                  className="px-2 py-1 bg-surface-container-highest hover:bg-surface-variant border border-outline-variant rounded text-primary disabled:opacity-40 font-mono text-xs transition-colors cursor-pointer font-bold"
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )}
</div>
);
}
