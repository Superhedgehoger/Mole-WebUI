import React from 'react';
import { View } from '../types';
import { Menu } from 'lucide-react';

interface HeaderProps {
  currentView: View;
  sidebarMode: 'expanded' | 'compact' | 'hidden';
  setSidebarMode: (mode: 'expanded' | 'compact' | 'hidden') => void;
  setMobileSidebarOpen: (open: boolean) => void;
}

const viewTitles: Record<View, string> = {
  [View.Terminal]: '系统控制台',
  [View.Dashboard]: '系统仪表盘',
  [View.Disk]: '磁盘空间分析',
  [View.History]: '审计日志',
  [View.Update]: '版本更新中心',
};

export function Header({ currentView, sidebarMode, setSidebarMode, setMobileSidebarOpen }: HeaderProps) {
  const openMobileSidebar = () => {
    if (sidebarMode === 'hidden') setSidebarMode('expanded');
    setMobileSidebarOpen(true);
  };

  return (
    <header className="bg-surface/90 backdrop-blur-xl border-b border-outline-variant flex items-center w-full px-6 h-14 shrink-0 z-30 sticky top-0">
      <div className="flex items-center gap-4">
        <button
          onClick={openMobileSidebar}
          className="md:hidden p-2 -ml-2 rounded hover:bg-surface-container text-on-surface-variant cursor-pointer"
          title="打开导航"
        >
          <Menu className="w-5 h-5" />
        </button>
        {sidebarMode === 'hidden' && (
          <button
            onClick={() => setSidebarMode('expanded')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-container-high hover:bg-surface-variant border border-outline-variant text-on-surface rounded font-body text-xs font-semibold cursor-pointer transition-all shadow-sm group"
            title="点击一键展开左侧菜单侧边栏"
          >
            <Menu className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
            <span>展开导航</span>
          </button>
        )}
        <span className="font-display text-xl font-bold text-on-surface tracking-tight">
          {viewTitles[currentView]}
        </span>
      </div>
    </header>
  );
}
