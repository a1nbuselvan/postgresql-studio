import React from 'react';
import { PanelLeft, Info, Plus, X, Terminal, Table2, Columns3, GitFork, History } from 'lucide-react';
import type { ConnectionConfig, WorkspaceTab } from '@shared/types';

interface WorkspaceHeaderProps {
  tabs: WorkspaceTab[];
  activeTab: WorkspaceTab | undefined;
  activeConnection: ConnectionConfig | null;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  onToggleSidebar: () => void;
  onToggleInspector: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewQuery: () => void;
  onOpenConnections: () => void;
}

const tabIcon = (type: WorkspaceTab['type']) => {
  switch (type) {
    case 'sql':
      return <Terminal className="h-3.5 w-3.5 text-[#8a8f98]" />;
    case 'table':
      return <Table2 className="h-3.5 w-3.5 text-[#8a8f98]" />;
    case 'structure':
      return <Columns3 className="h-3.5 w-3.5 text-[#8a8f98]" />;
    case 'er-diagram':
      return <GitFork className="h-3.5 w-3.5 text-[#8a8f98]" />;
    case 'history':
      return <History className="h-3.5 w-3.5 text-[#8a8f98]" />;
  }
};

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  tabs,
  activeTab,
  activeConnection,
  sidebarOpen,
  inspectorOpen,
  onToggleSidebar,
  onToggleInspector,
  onSelectTab,
  onCloseTab,
  onNewQuery,
  onOpenConnections,
}) => {
  const isMacElectron = typeof window !== 'undefined' && window.pgStudio?.platform === 'darwin';

  return (
    <header
      className={`app-drag-region flex h-[46px] shrink-0 items-center justify-between border-b border-white/[0.06] px-3 select-none ${
        isMacElectron && !sidebarOpen ? 'pl-[84px]' : ''
      }`}
    >
      {/* Left: sidebar toggle + quiet minimal tabs */}
      <div className="app-no-drag flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
        <button
          onClick={onToggleSidebar}
          title="Toggle sidebar (⌘B)"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#7c818c] hover:bg-white/[0.06] hover:text-[#f1f2f4] transition-colors cursor-pointer mr-1"
        >
          <PanelLeft className="h-[15px] w-[15px]" />
        </button>

        <div className="flex items-center gap-1 min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTab?.id;
            return (
              <div
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`group flex h-[30px] max-w-[180px] shrink-0 items-center gap-1.5 rounded-[7px] px-2.5 text-[12.5px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/[0.08] text-[#f4f5f7] font-medium'
                    : 'text-[#7c818c] hover:bg-white/[0.04] hover:text-[#d4d7dd]'
                }`}
              >
                {tabIcon(tab.type)}
                <span className="truncate">{tab.title}</span>
                {tabs.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 ml-0.5 rounded p-0.5 hover:bg-white/[0.1] cursor-pointer"
                    aria-label="Close tab"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            onClick={onNewQuery}
            title="New query (⌘T)"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#6d727c] hover:bg-white/[0.06] hover:text-[#f1f2f4] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Right: quiet connection pill + inspector toggle */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0 pl-2">
        <button
          onClick={onOpenConnections}
          className="hidden sm:inline-flex h-7 items-center gap-2 rounded-[7px] px-2.5 text-[12px] text-[#8a8f98] hover:bg-white/[0.05] hover:text-[#f1f2f4] transition-colors cursor-pointer"
          title="Connection settings"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              activeConnection?.status === 'connected'
                ? 'bg-[#4ade80]'
                : activeConnection?.status === 'error'
                  ? 'bg-[#f87171]'
                  : 'bg-[#5a5f69]'
            }`}
          />
          <span className="truncate max-w-[140px]">
            {activeConnection ? activeConnection.name : 'Connect'}
          </span>
        </button>

        <button
          onClick={onToggleInspector}
          title="Toggle table details (⌘I)"
          className={`flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
            inspectorOpen
              ? 'bg-white/[0.1] text-white'
              : 'text-[#7c818c] hover:bg-white/[0.06] hover:text-[#f1f2f4]'
          }`}
        >
          <Info className="h-[15px] w-[15px]" />
        </button>
      </div>
    </header>
  );
};
