/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { View } from './types';
import { TerminalView } from './views/TerminalView';
import { DashboardView } from './views/DashboardView';
import { DiskView } from './views/DiskView';
import { HistoryView } from './views/HistoryView';
import { UpdateView } from './views/UpdateView';

export default function App() {
  const [currentView, setCurrentView] = useState<View>(View.Terminal);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'expanded' | 'compact' | 'hidden'>(() => {
    const saved = localStorage.getItem('mole_sidebar_mode');
    if (saved === 'expanded' || saved === 'compact' || saved === 'hidden') return saved;
    return 'expanded';
  });

  const handleSetSidebarMode = (mode: 'expanded' | 'compact' | 'hidden') => {
    setSidebarMode(mode);
    localStorage.setItem('mole_sidebar_mode', mode);
  };

  const renderView = () => {
    switch (currentView) {
      case View.Terminal:
        return <TerminalView />;
      case View.Dashboard:
        return <DashboardView />;
      case View.Disk:
        return <DiskView />;
      case View.History:
        return <HistoryView />;
      case View.Update:
        return <UpdateView />;
      default:
        return null;
    }
  };

  const mainMargin =
    sidebarMode === 'hidden'
      ? 'ml-0'
      : sidebarMode === 'compact'
      ? 'md:ml-[68px]'
      : 'md:ml-[240px]';

  return (
    <div className="flex h-screen w-screen overflow-hidden antialiased">
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        sidebarMode={sidebarMode}
        setSidebarMode={handleSetSidebarMode}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
      />
      <main className={`${mainMargin} flex-1 flex flex-col h-screen relative bg-surface transition-all duration-200`}>
        <Header
          currentView={currentView}
          sidebarMode={sidebarMode}
          setSidebarMode={handleSetSidebarMode}
          setMobileSidebarOpen={setMobileSidebarOpen}
        />
        <div className="flex-1 overflow-y-auto flex flex-col bg-surface-container-lowest">
          {renderView()}
        </div>
      </main>
    </div>
  );
}
