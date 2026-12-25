import React from 'react';
import {
  ArrowRight,
  Plus,
  Search,
  Table2,
  Terminal,
  GitFork,
  History,
  Database,
} from 'lucide-react';
import type { ConnectionConfig, TableInfo } from '@shared/types';

interface HomeViewProps {
  connections: ConnectionConfig[];
  sampleTables: TableInfo[];
  onEnterWorkspace: (view?: 'query' | 'tables' | 'schema' | 'history') => void;
  onSelectConnectionAndEnter: (connectionId: string) => void;
  onOpenConnectModal: () => void;
  onOpenHelp: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  connections,
  sampleTables,
  onEnterWorkspace,
  onSelectConnectionAndEnter,
  onOpenConnectModal,
  onOpenHelp,
}) => {
  const isMacElectron = typeof window !== 'undefined' && window.pgStudio?.platform === 'darwin';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#08090a] text-[#f1f2f4]">
      {/* Minimal top header */}
      <header
        className={`app-drag-region flex h-[56px] shrink-0 items-center justify-between border-b border-white/[0.05] px-8 ${
          isMacElectron ? 'pl-[92px]' : ''
        }`}
      >
        <div className="app-no-drag flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#08090a]">
            <Database className="h-3.5 w-3.5 stroke-[2.2]" />
          </div>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-[#f1f2f4]">
            PostgreSQL Studio
          </span>
        </div>

        <nav className="app-no-drag hidden md:flex items-center gap-7 text-[13px] text-[#8a8f98]">
          <button
            onClick={() => onEnterWorkspace('query')}
            className="hover:text-[#f1f2f4] transition-colors cursor-pointer"
          >
            SQL Editor
          </button>
          <button
            onClick={() => onEnterWorkspace('tables')}
            className="hover:text-[#f1f2f4] transition-colors cursor-pointer"
          >
            Tables
          </button>
          <button
            onClick={() => onEnterWorkspace('schema')}
            className="hover:text-[#f1f2f4] transition-colors cursor-pointer"
          >
            ER Diagram
          </button>
          <button
            onClick={() => onEnterWorkspace('history')}
            className="hover:text-[#f1f2f4] transition-colors cursor-pointer"
          >
            History
          </button>
          <button
            onClick={onOpenHelp}
            className="hover:text-[#f1f2f4] transition-colors cursor-pointer"
          >
            Help
          </button>
        </nav>

        <div className="app-no-drag flex items-center gap-4">
          <button
            onClick={() => onEnterWorkspace('query')}
            className="hidden sm:inline text-[13px] text-[#9ea3ad] hover:text-white transition-colors cursor-pointer"
          >
            Open app
          </button>
          <button
            onClick={onOpenConnectModal}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-full bg-[#f1f2f4] px-4 text-[12.5px] font-medium text-[#08090a] hover:bg-white transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Connect
          </button>
        </div>
      </header>

      {/* Hero + Quiet Workspace Preview */}
      <main className="flex flex-1 flex-col overflow-y-auto px-8 pt-16 lg:pt-20 pb-0">
        <div className="mx-auto w-full max-w-[1140px] flex flex-col flex-1">
          {/* Calm Headline Block */}
          <div className="max-w-[700px]">
            <h1 className="text-[38px] sm:text-[50px] font-medium leading-[1.06] tracking-[-0.035em] text-[#f4f5f7]">
              The calm workspace for PostgreSQL
            </h1>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-[15px] text-[#8a8f98] max-w-[520px]">
              Connect Docker databases, browse tables cleanly, run fast SQL, and analyze query plans — with only what you need in front of you.
            </p>
            <div className="flex items-center gap-5">
              <button
                onClick={onOpenConnectModal}
                className="text-[13.5px] text-[#8a8f98] hover:text-[#f1f2f4] transition-colors cursor-pointer"
              >
                New connection
              </button>
              <button
                onClick={() => onEnterWorkspace('query')}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#f1f2f4] hover:text-white transition-colors cursor-pointer group"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          {/* Floating Rounded Preview Card (interactive jump-in!) */}
          <div className="mt-12 flex-1 min-h-[340px] rounded-t-[16px] border border-b-0 border-white/[0.08] bg-[#0e0f11] shadow-[0_-18px_80px_rgba(0,0,0,0.65)] overflow-hidden flex">
            {/* Left mini rail */}
            <div className="hidden sm:flex w-[220px] shrink-0 flex-col bg-[#0b0c0e] border-r border-white/[0.05] p-4">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[#e6e7ea]">
                  <span className="h-2 w-2 rounded-full bg-[#5a5f69]" />
                  <span>{connections[0]?.database ?? 'No database'}</span>
                </div>
                <Search className="h-3.5 w-3.5 text-[#5a5f69]" />
              </div>

              <div className="space-y-1 text-[12.5px] text-[#8a8f98]">
                <PreviewNavItem
                  icon={<Terminal className="h-3.5 w-3.5" />}
                  label="Query"
                  onClick={() => onEnterWorkspace('query')}
                />
                <PreviewNavItem
                  icon={<Table2 className="h-3.5 w-3.5" />}
                  label="Tables"
                  active
                  onClick={() => onEnterWorkspace('tables')}
                />
                <PreviewNavItem
                  icon={<GitFork className="h-3.5 w-3.5" />}
                  label="Schema"
                  onClick={() => onEnterWorkspace('schema')}
                />
                <PreviewNavItem
                  icon={<History className="h-3.5 w-3.5" />}
                  label="History"
                  onClick={() => onEnterWorkspace('history')}
                />
              </div>

              <div className="mt-8">
                <div className="px-2 mb-2 text-[11px] font-medium text-[#5a5f69]">
                  Tables
                </div>
                {sampleTables.length === 0 ? (
                  <div className="px-2 text-[12px] text-[#5a5f69]">No tables yet</div>
                ) : (
                  <div className="space-y-0.5">
                    {sampleTables.slice(0, 4).map((t) => (
                      <button
                        key={t.name}
                        onClick={() => onEnterWorkspace('tables')}
                        className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-[12.5px] text-[#9ea3ad] hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5a5f69]" />
                        <span className="truncate">{t.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right interactive preview content: Saved Connections */}
            <div className="flex flex-1 flex-col p-7 lg:p-9 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-[16px] font-medium tracking-[-0.015em] text-[#f1f2f4]">
                    Your databases
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#757a84]">
                    Select a connection to jump straight in.
                  </p>
                </div>
                <button
                  onClick={onOpenConnectModal}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-white/[0.09] bg-white/[0.03] px-3 text-[12px] font-medium text-[#d4d7dd] hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add connection
                </button>
              </div>

              {connections.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[12px] border border-dashed border-white/[0.09] bg-[#111215]/50 py-14 px-6 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-[#9ea3ad] mb-3.5">
                    <Database className="h-4.5 w-4.5" />
                  </div>
                  <div className="text-[14px] font-medium text-[#eceef2]">
                    No connections yet
                  </div>
                  <p className="mt-1.5 max-w-[340px] text-[12.5px] text-[#757a84]">
                    Add your own PostgreSQL connection (Docker or remote) to browse tables and run queries.
                  </p>
                  <button
                    onClick={onOpenConnectModal}
                    className="mt-5 inline-flex h-[32px] items-center gap-1.5 rounded-full bg-[#f1f2f4] px-4 text-[12.5px] font-medium text-[#08090a] hover:bg-white transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Connect database
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.05] rounded-[10px] border border-white/[0.07] bg-[#111215]/70">
                  {connections.map((conn) => (
                    <button
                      key={conn.id}
                      onClick={() => onSelectConnectionAndEnter(conn.id)}
                      className="group flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-white/[0.035] transition-colors cursor-pointer first:rounded-t-[10px] last:rounded-b-[10px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            conn.status === 'connected'
                              ? 'bg-[#4ade80]'
                              : conn.status === 'error'
                                ? 'bg-[#f87171]'
                                : 'bg-[#5a5f69]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-medium text-[#eceef2] group-hover:text-white">
                            {conn.name}
                          </div>
                          <div className="truncate font-mono text-[11.5px] text-[#6d727c]">
                            {conn.host}:{conn.port} / {conn.database}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <span className="hidden sm:inline text-[12px] text-[#6d727c]">
                          {conn.status === 'connected'
                            ? conn.serverVersion ?? 'Connected'
                            : conn.status === 'error'
                              ? 'Unreachable'
                              : 'Ready'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#5a5f69] group-hover:text-[#f1f2f4] group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

const PreviewNavItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}> = ({ icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
      active
        ? 'bg-white/[0.07] text-[#f1f2f4] font-medium'
        : 'text-[#8a8f98] hover:bg-white/[0.04] hover:text-[#d9dce2]'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
