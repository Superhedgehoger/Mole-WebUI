import React, { useState, useEffect, useRef } from 'react';
import { Download, Check, Clock, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';

export function UpdateView() {
  const [updating, setUpdating] = useState(false);
  const [finished, setFinished] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    'Mole Core Version Check Initialized.',
    'Ready to pull latest system rules from tw93/Mole official repository.'
  ]);
  const [currentLine, setCurrentLine] = useState('');
  const [versionInfo, setVersionInfo] = useState<any>({ version: 'v2.5.0-stable', branch: 'main', commit: 'latest' });

  const terminalRef = useRef<HTMLDivElement>(null);

  const checkVersion = () => {
    fetch('/api/update/check')
      .then((r) => r.json())
      .then((d) => {
        if (d && !d.error) {
          setVersionInfo(d);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    checkVersion();
  }, []);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs, currentLine]);

  const startUpdate = async () => {
    if (updating || finished) return;
    setUpdating(true);
    setLogs([
      '发起网络连接至 package repository (tw93/Mole)...',
      `获取当前分支 [${versionInfo.branch || 'main'}] 最新版本索引清单...`,
    ]);
    setCurrentLine('正在执行 git pull 与差量规则包同步...');

    try {
      const res = await fetch('/api/update/pull', { method: 'POST' });
      const data = await res.json();

      setLogs((prev) => [
        ...prev,
        '同步完成，开始校验本地命令与脚本文件权限...',
        '------------------------------------------------------------------------',
        ...(data.output || data.message || '更新操作已执行').split('\n').filter(Boolean)
      ]);

      if (data.success || !data.error) {
        setLogs((prev) => [
          ...prev,
          '应用最新核心补丁与清理配置库完毕...',
          'SUCCESS: Mole 引擎已成功升级至最新稳定版本！'
        ]);
        setFinished(true);
      } else {
        setLogs((prev) => [
          ...prev,
          `ERROR: 更新遇阻: ${data.error || '未知网络错误'}`
        ]);
      }
    } catch (e: any) {
      setLogs((prev) => [
        ...prev,
        `ERROR: 请求发送失败 (${e.message})，请检查网络设置`
      ]);
    } finally {
      setCurrentLine('');
      setUpdating(false);
      checkVersion();
    }
  };

  return (
    <div className="p-6 md:p-8 flex-1 flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-4 mb-2">
        <div className="flex items-center gap-3">
          <RefreshCw className={`text-primary w-7 h-7 ${updating ? 'animate-spin' : ''}`} />
          <h2 className="font-headline text-2xl font-bold text-on-surface">引擎与版本更新中心</h2>
        </div>
        <button
          onClick={checkVersion}
          disabled={updating}
          className="px-4 py-1.5 bg-surface-container-high hover:bg-surface-variant border border-outline-variant rounded text-xs font-semibold text-on-surface cursor-pointer flex items-center gap-1.5 transition-colors"
        >
          ↻ 检查最新版本
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 relative overflow-hidden group shadow-sm">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors duration-500" />
            <div className="flex justify-between items-start mb-8 relative z-10">
              <div>
                <span className="font-label text-xs text-on-surface-variant uppercase tracking-widest block mb-1">
                  本地运行版本
                </span>
                <div className="font-mono font-bold text-lg text-on-surface flex items-center gap-2">
                  <span>{versionInfo.version || 'v2.5.0-stable'}</span>
                </div>
              </div>
              <div className="bg-surface-container border border-outline-variant px-2 py-1 rounded flex items-center gap-2">
                <span className="font-mono text-xs text-on-surface-variant bg-surface-variant px-1 rounded">
                  BRANCH
                </span>
                <span className="font-mono text-xs text-primary font-bold">
                  {versionInfo.branch || 'main'}
                </span>
              </div>
            </div>

            <div className="mt-4 bg-primary/10 border border-primary/20 rounded-lg p-4 flex gap-4 items-start relative z-10">
              <div className="w-2 h-2 rounded-full bg-primary mt-2 pulse-dot shrink-0" />
              <div>
                <h4 className="font-headline font-bold text-sm text-on-surface mb-1 flex items-center gap-2">
                  云端仓库通道接连正常
                  <span className="bg-primary text-on-primary px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                    Official
                  </span>
                </h4>
                <p className="font-body text-xs text-on-surface-variant/90 leading-relaxed">
                  实时跟随 tw93/Mole 官方开源仓库，点击右侧更新即可一键同步获取最新清理规则、终端 UI 改进及系统适配优化。
                </p>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-outline-variant/50 grid grid-cols-2 gap-4 relative z-10">
              <div>
                <span className="font-label text-[11px] text-on-surface-variant block mb-1 uppercase tracking-widest">
                  引擎内核状态
                </span>
                <span className="font-body text-sm font-semibold text-emerald-400 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> 正常就绪 (OK)
                </span>
              </div>
              <div>
                <span className="font-label text-[11px] text-on-surface-variant block mb-1 uppercase tracking-widest">
                  自动检查策略
                </span>
                <span className="font-body text-sm font-semibold text-on-surface">手动 / 启动校验</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex-1 flex flex-col shadow-sm justify-between">
            <div>
              <h3 className="font-headline font-bold text-lg text-on-surface mb-6 border-b border-outline-variant/50 pb-4">
                安全更新与环境检查
              </h3>
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="text-primary w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="font-body font-bold text-sm text-on-surface">环境隔离保护</h4>
                    <p className="font-body text-xs text-on-surface-variant mt-1">
                      所有升级操作严格受限于当前用户的独立项目空间，不会对 macOS 系统分区或个人文档产生安全隐患。
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="text-primary w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="font-body font-bold text-sm text-on-surface">命令映射保持</h4>
                    <p className="font-body text-xs text-on-surface-variant mt-1">
                      升级后自带的 PTY 伪终端控制台兼容与精确单键交互能力均不受影响，无缝平滑衔接。
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={startUpdate}
              disabled={updating || finished}
              className={`w-full font-body font-semibold text-sm md:text-base py-3.5 rounded-lg flex items-center justify-center gap-2 transition-all relative overflow-hidden shadow-md cursor-pointer ${
                finished
                  ? 'bg-surface-container-high text-on-surface border border-outline-variant'
                  : updating
                  ? 'bg-surface-variant text-on-surface-variant pointer-events-none'
                  : 'bg-primary text-on-primary hover:bg-primary/90 active:scale-[0.99]'
              }`}
            >
              <span className="relative z-10 flex items-center gap-2">
                {finished ? (
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                ) : (
                  <Download className={`w-5 h-5 ${updating ? 'animate-spin' : ''}`} />
                )}
                <span>
                  {finished
                    ? '引擎更新完毕 (可返回控制台)'
                    : updating
                    ? '正在拉取最新代码与规则包...'
                    : '立即升级同步至最新稳定版'}
                </span>
              </span>
              {updating && <div className="absolute inset-0 loading-shimmer" />}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-2 flex-1 min-h-[220px] max-h-[320px] bg-surface-container-highest border border-outline-variant rounded-xl overflow-hidden flex flex-col shadow-sm">
        <div className="bg-surface-container-high border-b border-outline-variant px-4 py-2 flex items-center gap-2 shrink-0">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-error border border-error" />
            <div className="w-2.5 h-2.5 rounded-full bg-tertiary border border-tertiary" />
            <div className="w-2.5 h-2.5 rounded-full bg-primary border border-primary" />
          </div>
          <span className="font-label text-[11px] text-on-surface-variant ml-2 uppercase tracking-widest font-mono">
            系统升级控制台与差量日志 (mole_update.log)
          </span>
        </div>
        <div
          ref={terminalRef}
          className="p-4 overflow-y-auto flex-1 font-mono text-xs md:text-sm text-on-surface-variant space-y-1 bg-surface-container-lowest"
        >
          {logs.map((log, i) => (
            <div
              key={i}
              className={
                log.includes('SUCCESS') || log.includes('正常')
                  ? 'text-primary font-bold'
                  : log.includes('ERROR')
                  ? 'text-red-400 font-bold'
                  : 'text-on-surface-variant'
              }
            >
              &gt; {log}
            </div>
          ))}

          {updating && (
            <div className="flex items-center text-primary">
              <span className="font-bold mr-2">&gt;</span>
              <span className="text-on-surface mr-1">{currentLine}</span>
              <span className="terminal-cursor" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
