import React, { useState, useEffect, useCallback } from 'react';
import { HardDrive, Donut, Folder, FileText, Filter, List, ListFilter, ArrowLeft } from 'lucide-react';

function fmt(bytes: number | undefined | null) {
  if (!bytes && bytes !== 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0; let b = bytes;
  while (b >= 1024 && i < units.length - 1) { b /= 1024; i++; }
  return `${b.toFixed(1)} ${units[i]}`;
}

export function DiskView() {
  const [homePath, setHomePath] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [breadcrumb, setBreadcrumb] = useState<{ name: string; path: string }[]>([]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [directoriesOnly, setDirectoriesOnly] = useState(false);
  const [sortAscending, setSortAscending] = useState(false);

  const load = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = path ? `/api/analyze?path=${encodeURIComponent(path)}` : '/api/analyze';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || '磁盘扫描失败');
      setData(json);
      if (!homePath && json.path) {
        setHomePath(json.path);
        setCurrentPath(json.path);
      }
    } catch (e: any) {
      setData(null);
      setError(e.message || '磁盘扫描失败');
    } finally {
      setLoading(false);
    }
  }, [homePath]);

  useEffect(() => {
    load(currentPath);
  }, [currentPath, load]);

  const navigateTo = (entry: any) => {
    if (!entry.is_dir) return;
    setBreadcrumb((prev) => [...prev, { name: entry.name, path: entry.path }]);
    setCurrentPath(entry.path);
  };

  const navigateToBreadcrumb = (idx: number) => {
    if (idx === -1) {
      setBreadcrumb([]);
      setCurrentPath(homePath);
      return;
    }
    const crumb = breadcrumb[idx];
    setBreadcrumb((prev) => prev.slice(0, idx + 1));
    setCurrentPath(crumb.path);
  };

  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const visibleEntries = entries
    .filter((entry: any) => !directoriesOnly || Boolean(entry.is_dir ?? entry.isDir))
    .sort((a: any, b: any) => sortAscending
      ? (a.size || 0) - (b.size || 0)
      : (b.size || 0) - (a.size || 0));

  const maxSize = visibleEntries.length > 0 ? Math.max(...visibleEntries.map((e: any) => e.size || 0), 1) : 1;
  const totalFolderSize = entries.reduce((acc: number, e: any) => acc + (e.size || 0), 0);

  // Top 5 entries for storage distribution bar
  const top5 = [...entries].sort((a: any, b: any) => (b.size || 0) - (a.size || 0)).slice(0, 5);
  const colors = ['bg-primary', 'bg-tertiary', 'bg-primary-container', 'bg-error', 'bg-secondary'];
  const dotColors = ['bg-primary', 'bg-tertiary', 'bg-primary-container', 'bg-error', 'bg-secondary'];

  return (
    <div className="p-6 md:p-8 flex-1 flex flex-col gap-6">
      {/* Path Breadcrumb Header */}
      <div className="flex items-center justify-between py-2 border-b border-outline-variant/30 flex-wrap gap-3">
        <div className="flex items-center gap-2 font-body text-sm text-on-surface-variant flex-wrap">
          <HardDrive className="text-[20px] text-primary shrink-0" />
          <span
            onClick={() => navigateToBreadcrumb(-1)}
            className="hover:text-primary cursor-pointer transition-colors font-semibold text-on-surface ml-1"
          >
            家目录 ({homePath || '正在识别…'})
          </span>
          {breadcrumb.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <span className="text-outline-variant mx-1">/</span>
              <span
                onClick={() => navigateToBreadcrumb(idx)}
                className="hover:text-primary cursor-pointer transition-colors text-on-surface"
              >
                {crumb.name}
              </span>
            </React.Fragment>
          ))}
          {loading && <span className="text-xs text-primary animate-pulse ml-2">正在后台快速扫描计算...</span>}
        </div>
        
        <div className="font-body text-sm text-on-surface-variant flex items-center gap-2">
          <span className="text-on-surface font-medium">当前目录总计:</span>
          <span className="font-semibold text-primary">{fmt(data?.total_size ?? totalFolderSize)}</span>
        </div>
      </div>

      {/* Storage Distribution Donut Bar */}
      <div className="glass-panel p-6 rounded-xl flex flex-col gap-6">
        <h3 className="font-headline text-xl text-on-surface flex items-center gap-2">
          <Donut className="text-primary w-6 h-6" />
          空间分布排查榜单 (前 5 大项占 {fmt(totalFolderSize)})
        </h3>
        <div className="relative h-6 rounded-full overflow-hidden flex w-full cursor-crosshair border border-outline-variant/30 shadow-inner bg-surface-container">
          {top5.map((entry: any, idx: number) => {
            const pct = Math.max(Math.round(((entry.size || 0) / (totalFolderSize || 1)) * 100), 5);
            return (
              <div
                key={idx}
                className={`h-full ${colors[idx % colors.length]} hover:opacity-90 transition-opacity`}
                style={{ width: `${pct}%` }}
                title={`${entry.name} (${fmt(entry.size)})`}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap gap-6 font-label text-sm text-on-surface-variant">
          {top5.map((entry: any, idx: number) => (
            <div key={idx} className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${dotColors[idx % dotColors.length]}`} />
              <span className="font-medium text-on-surface">{entry.name}</span> ({fmt(entry.size)})
            </div>
          ))}
        </div>
      </div>

      {/* Directory Contents Table */}
      <div className="flex flex-col lg:flex-row gap-6 h-full min-h-[500px]">
        <div className="glass-panel rounded-xl flex-1 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-outline-variant bg-surface-container-lowest flex justify-between items-center">
            <div className="flex items-center gap-3">
              {breadcrumb.length > 0 && (
                <button
                  onClick={() => navigateToBreadcrumb(breadcrumb.length - 2)}
                  className="p-1.5 rounded bg-surface-container hover:bg-surface-variant text-on-surface border border-outline-variant cursor-pointer flex items-center gap-1 text-xs"
                >
                  <ArrowLeft className="w-4 h-4" /> 返回上一层
                </button>
              )}
              <h3 className="font-headline text-xl text-on-surface flex items-center gap-2">
                <List className="text-primary w-6 h-6" />
                目录详情排序 (点击文件夹进入下一层)
              </h3>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setDirectoriesOnly(value => !value)}
                title={directoriesOnly ? '显示全部文件' : '只显示文件夹'}
                className={`p-1.5 rounded-md hover:bg-surface-container transition-colors border border-outline-variant cursor-pointer ${directoriesOnly ? 'text-primary bg-primary/10' : 'text-on-surface-variant'}`}
              >
                <Filter className="w-5 h-5" />
              </button>
              <button
                onClick={() => setSortAscending(value => !value)}
                title={sortAscending ? '按占用从大到小' : '按占用从小到大'}
                className="p-1.5 rounded-md hover:bg-surface-container text-on-surface-variant transition-colors border border-outline-variant cursor-pointer"
              >
                <ListFilter className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="overflow-auto flex-1">
            <table className="w-full text-left font-body text-sm">
              <thead className="sticky top-0 bg-surface-container-lowest z-10 border-b border-outline-variant text-on-surface-variant font-label text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-4 w-12 text-center">类型</th>
                  <th className="px-5 py-4 font-semibold">名称</th>
                  <th className="px-5 py-4 w-32 font-semibold">实际占用</th>
                  <th className="px-5 py-4 w-48 font-semibold">相对占比</th>
                  <th className="px-5 py-4 w-40 font-semibold text-right">属性/日期</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {!loading && error && (
                  <tr>
                    <td colSpan={5} className="px-5 py-16 text-center text-error font-body">{error}</td>
                  </tr>
                )}
                {!loading && !error && visibleEntries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-16 text-center text-on-surface-variant font-body">
                      当前目录没有可显示的项目
                    </td>
                  </tr>
                )}
                {visibleEntries.map((entry: any, idx: number) => {
                  const pct = Math.min(Math.round(((entry.size || 0) / maxSize) * 100), 100);
                  const isDir = Boolean(entry.is_dir ?? entry.isDir);
                  return (
                    <tr
                      key={idx}
                      onClick={() => navigateTo(entry)}
                      className="hover:bg-surface-container-low transition-colors cursor-pointer group"
                    >
                      <td className="px-5 py-4 text-center">
                        {isDir ? (
                          <Folder className="w-6 h-6 mx-auto text-primary fill-current group-hover:scale-110 transition-transform" />
                        ) : (
                          <FileText className="w-6 h-6 mx-auto text-on-surface-variant group-hover:text-primary transition-colors" />
                        )}
                      </td>
                      <td className="px-5 py-4 text-on-surface font-medium group-hover:text-primary transition-colors">
                        {entry.name}
                        {isDir && <span className="text-xs text-on-surface-variant/60 ml-2">(/)</span>}
                      </td>
                      <td className="px-5 py-4 text-on-surface-variant font-mono">
                        {fmt(entry.size)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct > 70 ? 'bg-error' : pct > 40 ? 'bg-amber-500' : 'bg-primary'
                            }`}
                            style={{ width: `${Math.max(pct, 3)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-5 py-4 text-on-surface-variant text-right text-xs font-mono">
                        {entry.mtime || (isDir ? '文件夹目录' : '常规文件')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
