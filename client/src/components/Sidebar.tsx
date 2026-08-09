import React from 'react';
import { Terminal, LayoutDashboard, HardDrive, History, RefreshCw, Info, LogOut, ChevronLeft, ChevronRight, EyeOff } from 'lucide-react';
import { View } from '../types';

interface SidebarProps {
  currentView: View;
  setCurrentView: (view: View) => void;
  sidebarMode: 'expanded' | 'compact' | 'hidden';
  setSidebarMode: (mode: 'expanded' | 'compact' | 'hidden') => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export function Sidebar({ currentView, setCurrentView, sidebarMode, setSidebarMode, mobileOpen, setMobileOpen }: SidebarProps) {
  if (sidebarMode === 'hidden') {
    return null;
  }

  const isCompact = sidebarMode === 'compact' && !mobileOpen;
  const selectView = (view: View) => {
    setCurrentView(view);
    setMobileOpen(false);
  };

  return (
    <>
    {mobileOpen && (
      <button
        aria-label="关闭导航"
        onClick={() => setMobileOpen(false)}
        className="md:hidden fixed inset-0 z-30 bg-black/20 backdrop-blur-[1px]"
      />
    )}
    <nav
      className={`${mobileOpen ? 'flex' : 'hidden'} md:flex flex-col h-screen fixed left-0 top-0 z-40 bg-surface-container-lowest/90 backdrop-blur-2xl border-r border-outline-variant/50 shadow-sm transition-all duration-200 ${
        isCompact ? 'w-[240px] md:w-[68px]' : 'w-[240px]'
      }`}
    >
      {/* Top Header Section */}
      <div className={`border-b border-outline-variant/30 ${isCompact ? 'p-3 py-4 flex flex-col items-center gap-2' : 'p-5 pb-4'}`}>
        <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between'} w-full`}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full border border-outline-variant overflow-hidden shrink-0">
              <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuCRER8CLutgoGCc10Kihc8fKzN5zXASyTIst8QdFDa1PfISDj_urOSoSRgXnHluZBu-sYWr2-7G8Yj2pSMF-IsKg2_p2FrFfkbOqNx6dr4A_a8a0OIIKewTeK7AREVuyTJl7lzEq8kHdv7qSxo3VrvjcIkdHCAgzwEKiptiibKGpNVa-4aVA61kFApV4ZfivNrA-ooewy0TpMDESEsjCsyEhTgIvJBvHCWieHiLonTkSEAcuoXwfm-Z" alt="User Avatar" className="w-full h-full object-cover" />
            </div>
            {!isCompact && (
              <div>
                <h1 className="font-headline font-bold text-base text-on-surface m-0 leading-none">Mole WebUI</h1>
                <span className="font-label text-[10px] text-on-surface-variant block mt-1 uppercase tracking-widest">Mac OS Console</span>
              </div>
            )}
          </div>

          {!isCompact && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setSidebarMode('compact')}
                className="p-1 rounded hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
                title="收起只显示图标 (68px)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSidebarMode('hidden')}
                className="p-1 rounded hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
                title="彻底隐藏导航栏 (0px 全屏视野)"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Menu List */}
      <div className="flex-1 overflow-y-auto py-3">
        <ul className="space-y-1 px-2">
          <li>
            <button
              onClick={() => selectView(View.Terminal)}
              title="命令控制台"
              className={`w-full text-left rounded-lg transition-all duration-150 flex items-center ${
                isCompact ? 'justify-center py-3' : 'px-3 py-2.5 gap-3'
              } ${
                currentView === View.Terminal
                  ? 'bg-primary/10 text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              } cursor-pointer`}
            >
              <Terminal className="w-5 h-5 shrink-0" />
              {!isCompact && <span className="font-body text-sm">命令控制台</span>}
            </button>
          </li>
          <li>
            <button
              onClick={() => selectView(View.Dashboard)}
              title="系统仪表盘"
              className={`w-full text-left rounded-lg transition-all duration-150 flex items-center ${
                isCompact ? 'justify-center py-3' : 'px-3 py-2.5 gap-3'
              } ${
                currentView === View.Dashboard
                  ? 'bg-primary/10 text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              } cursor-pointer`}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" />
              {!isCompact && <span className="font-body text-sm">系统仪表盘</span>}
            </button>
          </li>
          <li>
            <button
              onClick={() => selectView(View.Disk)}
              title="磁盘空间分析"
              className={`w-full text-left rounded-lg transition-all duration-150 flex items-center ${
                isCompact ? 'justify-center py-3' : 'px-3 py-2.5 gap-3'
              } ${
                currentView === View.Disk
                  ? 'bg-primary/10 text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              } cursor-pointer`}
            >
              <HardDrive className="w-5 h-5 shrink-0" />
              {!isCompact && <span className="font-body text-sm">磁盘空间分析</span>}
            </button>
          </li>
          <li>
            <button
              onClick={() => selectView(View.History)}
              title="操作历史"
              className={`w-full text-left rounded-lg transition-all duration-150 flex items-center ${
                isCompact ? 'justify-center py-3' : 'px-3 py-2.5 gap-3'
              } ${
                currentView === View.History
                  ? 'bg-primary/10 text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              } cursor-pointer`}
            >
              <History className="w-5 h-5 shrink-0" />
              {!isCompact && <span className="font-body text-sm">操作历史</span>}
            </button>
          </li>
          <li>
            <button
              onClick={() => selectView(View.Update)}
              title="版本更新中心"
              className={`w-full text-left rounded-lg transition-all duration-150 flex items-center ${
                isCompact ? 'justify-center py-3' : 'px-3 py-2.5 gap-3'
              } ${
                currentView === View.Update
                  ? 'bg-primary/10 text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              } cursor-pointer`}
            >
              <RefreshCw className="w-5 h-5 shrink-0" />
              {!isCompact && <span className="font-body text-sm">版本更新中心</span>}
            </button>
          </li>
        </ul>
      </div>

      {/* Footer Section */}
      <div className={`border-t border-outline-variant/30 ${isCompact ? 'p-2' : 'p-3'}`}>
        <ul className="space-y-1 mb-2">
          <li>
            <button
              title="系统信息"
              className={`w-full text-left text-on-surface-variant rounded-md flex items-center hover:bg-surface-container transition-all duration-150 cursor-pointer ${
                isCompact ? 'justify-center py-2' : 'px-3 py-1.5 gap-3'
              }`}
            >
              <Info className="w-4 h-4 shrink-0" />
              {!isCompact && <span className="font-body text-xs">系统信息</span>}
            </button>
          </li>
          <li>
            <button
              title="登出"
              className={`w-full text-left text-on-surface-variant rounded-md flex items-center hover:bg-surface-container hover:text-error transition-all duration-150 cursor-pointer group ${
                isCompact ? 'justify-center py-2' : 'px-3 py-1.5 gap-3'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0 group-hover:text-error transition-colors" />
              {!isCompact && <span className="font-body text-xs group-hover:text-error transition-colors">登出</span>}
            </button>
          </li>
        </ul>

        {/* Sidebar Collapse/Hide Control Bar */}
        <div className="pt-2 border-t border-outline-variant/20 flex items-center justify-between gap-1 text-xs">
          {isCompact ? (
            <div className="flex flex-col gap-1 w-full">
              <button
                onClick={() => setSidebarMode('expanded')}
                className="w-full py-1 rounded bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center"
                title="展开完整侧边栏"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSidebarMode('hidden')}
                className="w-full py-1 rounded bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-error transition-colors cursor-pointer flex items-center justify-center"
                title="彻底隐藏侧边栏 (0px 全屏)"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1.5 w-full">
              <button
                onClick={() => setSidebarMode('compact')}
                className="flex-1 py-1 px-2 rounded bg-surface-container hover:bg-surface-variant text-on-surface-variant transition-colors cursor-pointer flex items-center justify-center gap-1 text-[11px]"
                title="收起只显示图标 (68px)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>收起</span>
              </button>
              <button
                onClick={() => setSidebarMode('hidden')}
                className="flex-1 py-1 px-2 rounded bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-error transition-colors cursor-pointer flex items-center justify-center gap-1 text-[11px]"
                title="彻底隐藏导航栏 (全屏操作)"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>隐藏</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
    </>
  );
}
