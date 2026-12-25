import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Table2,
  Terminal,
  GitFork,
  History,
  Server,
  Eye,
  Plus,
  Columns3,
} from 'lucide-react';
import type { DatabaseInfo, TableInfo } from '@shared/types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  databases: DatabaseInfo[];
  onOpenTable: (db: string, schema: string, table: string, mode: 'table' | 'structure') => void;
  onNewQuery: () => void;
  onOpenErDiagram: () => void;
  onOpenHistory: () => void;
  onOpenConnections: () => void;
}

interface PaletteEntry {
  id: string;
  label: string;
  category: string;
  hint?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  databases,
  onOpenTable,
  onNewQuery,
  onOpenErDiagram,
  onOpenHistory,
  onOpenConnections,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      {
        id: 'act-new-query',
        label: 'New SQL Query Tab',
        category: 'Actions',
        hint: '⌘T',
        icon: <Terminal className="h-3.5 w-3.5 text-[#60a5fa]" />,
        action: onNewQuery,
      },
      {
        id: 'act-er',
        label: 'Open ER Diagram',
        category: 'Actions',
        icon: <GitFork className="h-3.5 w-3.5 text-[#a5b4fc]" />,
        action: onOpenErDiagram,
      },
      {
        id: 'act-history',
        label: 'Open Query History',
        category: 'Actions',
        icon: <History className="h-3.5 w-3.5 text-[#fbbf24]" />,
        action: onOpenHistory,
      },
      {
        id: 'act-conn',
        label: 'Manage Connections / New Docker Connection',
        category: 'Actions',
        icon: <Plus className="h-3.5 w-3.5 text-[#4ade80]" />,
        action: onOpenConnections,
      },
    ];

    const tableEntries: PaletteEntry[] = [];
    const addObj = (dbName: string, obj: TableInfo) => {
      tableEntries.push({
        id: `tbl-${dbName}-${obj.schema}-${obj.name}`,
        label: `${obj.schema}.${obj.name}`,
        category: obj.kind === 'view' ? 'Views' : 'Tables',
        hint: `${obj.rowCount.toLocaleString()} rows`,
        icon:
          obj.kind === 'view' ? (
            <Eye className="h-3.5 w-3.5 text-[#67e8f9]" />
          ) : (
            <Table2 className="h-3.5 w-3.5 text-[#9aa2b2]" />
          ),
        action: () => onOpenTable(dbName, obj.schema, obj.name, 'table'),
      });
      if (obj.kind === 'table') {
        tableEntries.push({
          id: `str-${dbName}-${obj.schema}-${obj.name}`,
          label: `Structure: ${obj.schema}.${obj.name}`,
          category: 'Structure',
          hint: `${obj.columns.length} cols`,
          icon: <Columns3 className="h-3.5 w-3.5 text-[#626a7c]" />,
          action: () => onOpenTable(dbName, obj.schema, obj.name, 'structure'),
        });
      }
    };

    databases.forEach((db) =>
      db.schemas.forEach((schema) => {
        schema.tables.forEach((t) => addObj(db.name, t));
        schema.views.forEach((v) => addObj(db.name, v));
      }),
    );

    const all = [...actions, ...tableEntries];
    if (!query.trim()) return all.slice(0, 14);
    const q = query.toLowerCase();
    return all
      .filter((e) => e.label.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
      .slice(0, 16);
  }, [databases, query, onNewQuery, onOpenErDiagram, onOpenHistory, onOpenConnections, onOpenTable]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, entries.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      entries[activeIndex].action();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center bg-black/60 backdrop-blur-[2px] pt-[14vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-fade-in w-full max-w-[540px] rounded-[10px] border border-[#2c3140] bg-[#14161c] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-[#20242e] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[#6d768a] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to table, view, structure, or action..."
            className="w-full bg-transparent text-[13px] text-[#e6e8ed] placeholder-[#626a7c] focus:outline-none"
          />
          <kbd className="rounded-[4px] border border-[#2a2f3b] bg-[#1a1d24] px-1.5 py-0.5 font-mono text-[10px] text-[#7c8496]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto py-1.5">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-[#6d768a]">
              <Server className="h-5 w-5 mb-2 opacity-60" />
              <span className="text-[12px]">No matching tables or commands</span>
            </div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  entry.action();
                  onClose();
                }}
                className={`flex w-full items-center justify-between px-3.5 py-2 text-left transition-colors cursor-pointer ${
                  idx === activeIndex ? 'bg-[#1f2735] text-white' : 'text-[#c9cfdc]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {entry.icon}
                  <span className="truncate text-[12.5px] font-medium">{entry.label}</span>
                  <span className="text-[10.5px] text-[#626a7c] shrink-0">{entry.category}</span>
                </div>
                {entry.hint && (
                  <span className="ml-3 font-mono text-[10.5px] text-[#70788c] shrink-0">
                    {entry.hint}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
