import React, { useEffect, useRef, useState } from 'react';
import { 
  Zap, Settings, FileText, Wrench, Cpu, Globe, MessageSquare, Trash2, Archive,
  ChevronDown, ChevronUp, CheckSquare, Square, MinusSquare, Play, RefreshCw, ShieldCheck, Search, AlertTriangle
} from 'lucide-react';

export interface ScanItem {
  id: string;
  name: string;
  count: number;
  size: number;
  formattedSize: string;
  selected: boolean;
  desc?: string;
  path?: string;
}

export interface CategoryData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  recommended: boolean;
  selected: boolean;
  totalCount: number;
  selectedCount: number;
  totalSize: number;
  selectedSize: number;
  items: ScanItem[];
}

interface WizardProps {
  onRunCustomClean?: (selectedCategories: string[], selectedItems: ScanItem[]) => void;
  onSwitchToTerminal?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

const ICON_MAP: Record<string, React.ReactNode> = {
  Box: <Zap className="w-5 h-5 text-primary" />,
  Zap: <Zap className="w-5 h-5 text-primary" />,
  Settings: <Settings className="w-5 h-5 text-tertiary" />,
  FileText: <FileText className="w-5 h-5 text-blue-400" />,
  Wrench: <Wrench className="w-5 h-5 text-amber-400" />,
  Cpu: <Cpu className="w-5 h-5 text-purple-400" />,
  Globe: <Globe className="w-5 h-5 text-emerald-400" />,
  MessageSquare: <MessageSquare className="w-5 h-5 text-sky-400" />,
  Trash2: <Trash2 className="w-5 h-5 text-red-400" />,
  Archive: <Archive className="w-5 h-5 text-slate-400" />
};

export function InteractiveCleanupWizard({ onRunCustomClean, onSwitchToTerminal }: WizardProps) {
  const [hasScanned, setHasScanned] = useState(false);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState('正在启动 Mole 安全扫描...');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const scanGenerationRef = useRef(0);

  useEffect(() => {
    return () => {
      scanGenerationRef.current += 1;
    };
  }, []);

  const fetchScanData = async () => {
    const generation = ++scanGenerationRef.current;
    setLoading(true);
    setHasScanned(true);
    setError(null);
    setCategories([]);
    setScanMessage('正在启动 Mole 安全扫描...');
    try {
      let res = await fetch('/api/scan/clean', { method: 'POST' });
      let data = await res.json();
      if (!res.ok) throw new Error(data.error || '无法创建扫描任务');

      while (generation === scanGenerationRef.current) {
        if (data.status === 'completed') {
          const result = data.result;
          setCategories(Array.isArray(result?.categories) ? result.categories : []);
          return;
        }
        if (data.status === 'failed') {
          throw new Error(data.error || '扫描失败');
        }

        setScanMessage(data.message || 'Mole 正在安全扫描...');
        await new Promise(resolve => window.setTimeout(resolve, 1000));
        if (generation !== scanGenerationRef.current) return;

        res = await fetch(`/api/scan/clean/${encodeURIComponent(data.id)}`);
        data = await res.json();
        if (!res.ok) throw new Error(data.error || '无法读取扫描状态');
      }
    } catch (e) {
      if (generation === scanGenerationRef.current) {
        setCategories([]);
        setError(e instanceof Error ? e.message : '扫描失败');
      }
    } finally {
      if (generation === scanGenerationRef.current) setLoading(false);
    }
  };

  const toggleCategoryExpand = (catId: string) => {
    setExpandedCategories(prev => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleToggleCategory = (catId: string) => {
    setCategories(prev => prev.map(cat => {
      if (cat.id !== catId) return cat;
      const newSelected = !(cat.selectedCount > 0);
      const updatedItems = cat.items.map(item => ({ ...item, selected: newSelected }));
      const newSelectedCount = newSelected ? cat.totalCount : 0;
      const newSelectedSize = newSelected ? cat.totalSize : 0;
      return {
        ...cat,
        selected: newSelected,
        selectedCount: newSelectedCount,
        selectedSize: newSelectedSize,
        items: updatedItems
      };
    }));
  };

  const handleToggleItem = (catId: string, itemId: string) => {
    setCategories(prev => prev.map(cat => {
      if (cat.id !== catId) return cat;
      const updatedItems = cat.items.map(item => {
        if (item.id === itemId) return { ...item, selected: !item.selected };
        return item;
      });
      const selItems = updatedItems.filter(i => i.selected);
      const newSelectedCount = selItems.reduce((acc, i) => acc + (i.count || 1), 0);
      const newSelectedSize = selItems.reduce((acc, i) => acc + i.size, 0);
      return {
        ...cat,
        selected: newSelectedCount === cat.totalCount,
        selectedCount: newSelectedCount,
        selectedSize: newSelectedSize,
        items: updatedItems
      };
    }));
  };

  const handleSelectAll = () => {
    setCategories(prev => prev.map(cat => ({
      ...cat,
      selected: true,
      selectedCount: cat.totalCount,
      selectedSize: cat.totalSize,
      items: cat.items.map(i => ({ ...i, selected: true }))
    })));
  };

  const handleDeselectAll = () => {
    setCategories(prev => prev.map(cat => ({
      ...cat,
      selected: false,
      selectedCount: 0,
      selectedSize: 0,
      items: cat.items.map(i => ({ ...i, selected: false }))
    })));
  };

  const handleSelectRecommended = () => {
    setCategories(prev => prev.map(cat => {
      const rec = cat.recommended;
      return {
        ...cat,
        selected: rec,
        selectedCount: rec ? cat.totalCount : 0,
        selectedSize: rec ? cat.totalSize : 0,
        items: cat.items.map(i => ({ ...i, selected: rec }))
      };
    }));
  };

  // Global aggregate calculations
  const totalSelectedItems = categories.reduce((acc, c) => acc + c.selectedCount, 0);
  const totalSelectedBytes = categories.reduce((acc, c) => acc + c.selectedSize, 0);

  const startExecuteClean = () => {
    if (totalSelectedBytes === 0) return;

    const selectedCats = categories.filter(c => c.selectedCount > 0);
    const selectedItems = selectedCats.flatMap(c => c.items.filter(i => i.selected));

    if (onRunCustomClean) {
      onRunCustomClean(selectedCats.map(c => c.id), selectedItems);
    }
  };

  const filteredCategories = searchQuery
    ? categories.filter(cat => 
        cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cat.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cat.items.some(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : categories;

  return (
    <div className="flex-1 flex flex-col bg-surface-container-lowest overflow-hidden">
      {/* Top Header Section */}
      <div className="p-6 pb-4 border-b border-outline-variant/30 bg-surface-container-low flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-headline font-bold text-2xl text-on-surface">准备开始清理</h2>
            <span className="bg-primary/10 border border-primary/20 text-primary font-mono text-xs px-2.5 py-0.5 rounded-full font-bold">
              可视化智能引擎
            </span>
          </div>
          <p className="font-body text-xs text-on-surface-variant/80 mt-1 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>智能白名单防护模式已启用 · 不会误删个人文档与数据库</span>
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          {hasScanned && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-on-surface-variant absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="搜索清理项目..."
                  className="bg-surface-container-highest border border-outline-variant/50 rounded-lg pl-8 pr-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary w-48"
                />
              </div>
              <button
                onClick={fetchScanData}
                disabled={loading}
                className="px-3.5 py-2 bg-surface-container hover:bg-surface-variant border border-outline-variant text-on-surface rounded-lg font-body text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                重新扫描
              </button>
            </>
          )}
          {onSwitchToTerminal && (
            <button
              onClick={onSwitchToTerminal}
              className="px-3.5 py-2 bg-surface-container hover:bg-surface-variant border border-outline-variant text-on-surface-variant hover:text-primary rounded-lg font-body text-xs font-semibold transition-colors cursor-pointer"
            >
              切换至经典终端 🖥️
            </button>
          )}
        </div>
      </div>

      {/* Initial Manual Ready State (Not scanned yet) */}
      {!hasScanned ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-6 max-w-xl mx-auto">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm">
            <Zap className="w-10 h-10 text-primary" />
          </div>
          <div>
            <h3 className="font-headline font-bold text-2xl text-on-surface">准备开始全盘扫描排查</h3>
            <p className="font-body text-xs md:text-sm text-on-surface-variant/80 mt-2 leading-relaxed">
              系统将安全排查 macOS 应用临时缓存、系统日志、浏览器垃圾与旧项目构建产物。<br />
              全程受智能白名单保护，扫描后可自由勾选与预估容量，绝不自动进行删除操作。
            </p>
          </div>
          <button
            onClick={fetchScanData}
            className="px-6 py-3 bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-sm rounded-lg border border-primary/20 shadow-sm hover:shadow transition-all cursor-pointer flex items-center gap-2 active:scale-98"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>开始全面扫描排查</span>
          </button>
        </div>
      ) : loading ? (
        /* Loading Skeleton */
        <div className="flex-1 flex flex-col items-center justify-center p-12 text-on-surface-variant space-y-4">
          <RefreshCw className="w-10 h-10 text-primary animate-spin" />
          <p className="font-body text-sm font-semibold animate-pulse">{scanMessage}</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-5 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-error/10 border border-error/20 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-error" />
          </div>
          <div>
            <h3 className="font-headline font-bold text-xl text-on-surface">扫描未完成</h3>
            <p className="font-body text-sm text-on-surface-variant mt-2">{error}</p>
          </div>
          <button
            onClick={fetchScanData}
            className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-sm rounded-lg cursor-pointer"
          >
            重新扫描
          </button>
        </div>
      ) : categories.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-5 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <ShieldCheck className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h3 className="font-headline font-bold text-xl text-on-surface">当前没有检测到可清理项目</h3>
            <p className="font-body text-sm text-on-surface-variant mt-2">扫描结果为空，没有使用示例数据进行填充。</p>
          </div>
        </div>
      ) : (
        /* Main Category Checkbox List Area */
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filteredCategories.map(cat => {
            const isAllSelected = cat.selectedCount === cat.totalCount && cat.totalCount > 0;
            const isSomeSelected = cat.selectedCount > 0 && !isAllSelected;
            const isExpanded = !!expandedCategories[cat.id];

            return (
              <div
                key={cat.id}
                className={`border rounded-xl transition-all ${
                  cat.selectedCount > 0
                    ? 'bg-surface-container-low border-outline-variant'
                    : 'bg-surface-container-lowest/50 border-outline-variant/30 opacity-70'
                }`}
              >
                {/* Category Main Row */}
                <div className="p-4 flex items-center justify-between gap-4 select-none">
                  {/* Left Checkbox & Icon & Info */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat.id)}
                      className="text-primary hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
                    >
                      {isAllSelected ? (
                        <CheckSquare className="w-5 h-5 text-primary fill-primary/20" />
                      ) : isSomeSelected ? (
                        <MinusSquare className="w-5 h-5 text-primary" />
                      ) : (
                        <Square className="w-5 h-5 text-on-surface-variant/40" />
                      )}
                    </button>

                    <div className="p-2 rounded-lg bg-surface-container border border-outline-variant/50 shrink-0">
                      {ICON_MAP[cat.icon] || <Zap className="w-5 h-5 text-primary" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-headline font-bold text-sm text-on-surface">
                          {cat.name}
                        </span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant border border-outline-variant/40">
                          已选 {cat.selectedCount}/{cat.totalCount}
                        </span>
                      </div>
                      <p className="font-body text-xs text-on-surface-variant/80 truncate mt-0.5">
                        {cat.desc}
                      </p>
                    </div>
                  </div>

                  {/* Right Size & Expand Chevron */}
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right font-mono text-xs">
                      <div className="font-bold text-on-surface">
                        {formatBytes(cat.selectedSize)}
                        <span className="text-on-surface-variant/60 font-normal"> / {formatBytes(cat.totalSize)}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleCategoryExpand(cat.id)}
                      className="p-1 rounded hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
                      title="展开查看明细"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Detail Sub-Items */}
                {isExpanded && cat.items.length > 0 && (
                  <div className="border-t border-outline-variant/30 bg-surface-container-lowest/70 p-3 px-5 space-y-2 rounded-b-xl">
                    {cat.items.map(item => (
                      <div
                        key={item.id}
                        onClick={() => handleToggleItem(cat.id, item.id)}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-surface-container-low cursor-pointer text-xs font-mono transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => {}}
                            className="rounded border-outline-variant text-primary focus:ring-0 cursor-pointer"
                          />
                          <span className="text-on-surface truncate font-body">{item.name}</span>
                          <span className="text-on-surface-variant/60 text-[10px]">({item.count} 项)</span>
                        </div>
                        <span className="text-on-surface-variant font-semibold shrink-0">{item.formattedSize}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Action Footer Bar */}
      {hasScanned && !loading && !error && categories.length > 0 && (
        <div className="p-4 px-6 border-t border-outline-variant/40 bg-surface-container-low flex items-center justify-between flex-wrap gap-4 shrink-0">
          <div className="flex items-center gap-4 text-xs font-body text-on-surface-variant">
            <span>
              已选 <strong className="text-on-surface font-mono text-sm">{totalSelectedItems}</strong> 项
            </span>
            <div className="h-4 w-px bg-outline-variant/50" />
            <div className="flex items-center gap-2">
              <button
                onClick={handleSelectAll}
                className="hover:text-primary transition-colors cursor-pointer font-medium"
              >
                全选
              </button>
              <span>·</span>
              <button
                onClick={handleDeselectAll}
                className="hover:text-primary transition-colors cursor-pointer font-medium"
              >
                清空
              </button>
              <span>·</span>
              <button
                onClick={handleSelectRecommended}
                className="hover:text-primary transition-colors cursor-pointer font-medium text-primary"
              >
                推荐
              </button>
            </div>
          </div>

          <button
            onClick={startExecuteClean}
            disabled={totalSelectedBytes === 0}
            className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-xs md:text-sm border border-primary/20 rounded-lg shadow-sm hover:shadow transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 active:scale-98"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>进入安全清理 · {formatBytes(totalSelectedBytes)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
