import React, { useState, useEffect } from 'react';
import { Download, Terminal, Settings2, Trash2, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';

function timeAgo(ts: string | number | undefined) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return `${Math.max(Math.round(diff), 1)} 秒前`;
  if (diff < 3600) return `${Math.round(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.round(diff / 3600)} 小时前`;
  return `${Math.round(diff / 86400)} 天前`;
}

export function HistoryView() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  const loadHistory = () => {
    setLoading(true);
    setError(null);
    fetch('/api/history')
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || '读取审计日志失败');
        return data;
      })
      .then((d) => {
        setEntries(Array.isArray(d) ? d : []);
      })
      .catch((e) => {
        setEntries([]);
        setError(e instanceof Error ? e.message : '读取审计日志失败');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleExport = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(entries, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', `mole_history_${new Date().toISOString().slice(0, 10)}.json`);
    dlAnchorElem.click();
  };

  const filteredEntries = entries.filter((e) => {
    if (filterType === 'all') return true;
    const cmd = (e.command || e.action || e.type || '').toLowerCase();
    return cmd.includes(filterType);
  });

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full">
      <div className="flex justify-between items-end mb-12 border-b border-outline-variant pb-6 flex-wrap gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold text-on-surface mb-3 tracking-tight">审计日志</h2>
          <p className="font-body text-base text-on-surface-variant">系统级事务与 Mole CLI 执行日志记录档案。</p>
        </div>
        <div className="flex gap-3 items-center">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="glass-panel px-3 py-2 rounded text-sm font-medium text-on-surface border border-outline-variant bg-surface-container focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">全部操作记录</option>
            <option value="clean">深度清理 (clean)</option>
            <option value="optimize">系统加速 (optimize)</option>
            <option value="uninstall">应用卸载 (uninstall)</option>
          </select>
          <button
            onClick={loadHistory}
            disabled={loading}
            className="glass-panel px-4 py-2 rounded flex items-center gap-2 hover:bg-surface-container-low transition-colors text-sm font-medium text-on-surface cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-[18px] h-[18px] text-primary ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            onClick={handleExport}
            disabled={entries.length === 0}
            className="glass-panel px-4 py-2 rounded flex items-center gap-2 hover:bg-surface-container-low transition-colors text-sm font-medium text-on-surface cursor-pointer"
          >
            <Download className="w-[18px] h-[18px] text-on-surface-variant" />
            导出
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-8 relative">
        <div className="flex items-center gap-2 mb-8 border-b border-outline-variant pb-4 -mx-8 px-8 -mt-4 bg-surface-container-low rounded-t-xl justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-error"></div>
            <div className="w-3 h-3 rounded-full bg-secondary"></div>
            <div className="w-3 h-3 rounded-full bg-primary"></div>
            <span className="font-mono text-xs text-on-surface-variant ml-3 uppercase tracking-widest">~/.gemini/antigravity/history.log</span>
          </div>
          <span className="font-label text-xs text-on-surface-variant">共 {filteredEntries.length} 条记录</span>
        </div>

        <div className="relative pl-4 pt-2">
          {!loading && error && (
            <div className="flex items-center justify-center gap-2 py-14 text-error font-body text-sm">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
            </div>
          )}
          {!loading && !error && filteredEntries.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-14 text-on-surface-variant font-body text-sm">
              <CheckCircle className="w-5 h-5 text-primary" />
              <span>{entries.length === 0 ? '暂时没有 Mole 操作记录' : '当前筛选条件下没有记录'}</span>
            </div>
          )}
          {filteredEntries.map((item, idx) => {
            const cmd = (item.command || item.action || item.type || '执行命令').toLowerCase();
            const isClean = cmd.includes('clean') || cmd.includes('purge') || cmd.includes('uninstall');
            const isOpt = cmd.includes('optimize');
            const statusStr = item.status || '执行完成 (0)';
            
            return (
              <div key={item.id || idx} className="relative flex gap-8 pb-12 group last:pb-2">
                {idx !== filteredEntries.length - 1 && (
                  <div className="absolute left-6 top-12 bottom-0 w-px bg-outline-variant"></div>
                )}
                <div
                  className={`relative z-10 w-12 h-12 rounded-full bg-surface flex items-center justify-center shrink-0 border ${
                    isClean ? 'border-red-500 text-red-500' : isOpt ? 'border-primary text-primary' : 'border-secondary text-secondary'
                  }`}
                >
                  {isClean ? <Trash2 className="w-5 h-5" /> : isOpt ? <Terminal className="w-5 h-5" /> : <Settings2 className="w-5 h-5" />}
                </div>
                
                <div className="flex-1 bg-surface-container-lowest border border-outline-variant rounded-lg p-6 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-label text-xs px-2.5 py-1 rounded-full uppercase tracking-wider font-bold ${
                          isClean
                            ? 'bg-red-500/15 text-red-400 border border-red-500/20'
                            : isOpt
                            ? 'bg-primary/10 text-primary border border-primary/20'
                            : 'bg-secondary/10 text-secondary border border-secondary/20'
                        }`}
                      >
                        {isClean ? '清理释放' : isOpt ? '加速调优' : '规则配置'}
                      </span>
                      <h3 className="font-display text-lg font-bold text-on-surface">
                        {item.action || item.command || 'Mole 任务操作'}
                      </h3>
                    </div>
                    <span className="font-body text-sm text-on-surface-variant font-mono">
                      {timeAgo(item.timestamp)}
                    </span>
                  </div>
                  
                  <div className="font-mono text-sm text-on-surface bg-surface-container-low p-4 rounded border border-outline-variant flex flex-col gap-2">
                    <div>
                      <span className="text-primary font-bold">$</span> {item.command || `mo ${item.action || ''}`}
                    </div>
                    <div className="text-primary font-medium mt-1 flex items-center gap-1.5 text-xs">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      状态: {statusStr}
                    </div>
                    {item.details && (
                      <div className="text-on-surface-variant text-xs mt-1 border-t border-outline-variant/30 pt-2 font-body">
                        {item.details}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
