import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal, Button } from '../../components/ui';
import { PG_DATA_TYPES, type ColumnDefinition, type TableInfo } from '@shared/types';

interface CreateTableModalProps {
  open: boolean;
  database: string;
  schema: string;
  onClose: () => void;
  onCreate: (table: TableInfo) => void;
}

export const CreateTableModal: React.FC<CreateTableModalProps> = ({
  open,
  database,
  schema,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [columns, setColumns] = useState<Array<{ name: string; dataType: string; nullable: boolean; isPrimaryKey: boolean; defaultValue: string }>>([
    { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true, defaultValue: 'gen_random_uuid()' },
    { name: 'name', dataType: 'text', nullable: false, isPrimaryKey: false, defaultValue: '' },
    { name: 'created_at', dataType: 'timestamptz', nullable: false, isPrimaryKey: false, defaultValue: 'now()' },
  ]);

  const handleSubmit = () => {
    const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!cleanName) return;

    const colDefs: ColumnDefinition[] = columns
      .filter((c) => c.name.trim())
      .map((c, idx) => ({
        name: c.name.trim(),
        dataType: c.dataType,
        nullable: c.isPrimaryKey ? false : c.nullable,
        defaultValue: c.defaultValue.trim() || null,
        isPrimaryKey: c.isPrimaryKey,
        isUnique: c.isPrimaryKey,
        isForeignKey: false,
        ordinalPosition: idx + 1,
      }));

    const pkCols = colDefs.filter((c) => c.isPrimaryKey).map((c) => c.name);
    const table: TableInfo = {
      name: cleanName,
      schema,
      database,
      kind: 'table',
      rowCount: 0,
      size: '8 kB',
      indexSize: pkCols.length > 0 ? '16 kB' : '0 kB',
      comment: comment.trim() || undefined,
      columns: colDefs,
      constraints:
        pkCols.length > 0
          ? [
              {
                name: `${cleanName}_pkey`,
                type: 'PRIMARY KEY',
                columns: pkCols,
                definition: `PRIMARY KEY (${pkCols.join(', ')})`,
              },
            ]
          : [],
      indexes:
        pkCols.length > 0
          ? [
              {
                name: `${cleanName}_pkey`,
                columns: pkCols,
                method: 'btree',
                isUnique: true,
                isPrimary: true,
                size: '16 kB',
                scans: 0,
                definition: `CREATE UNIQUE INDEX ${cleanName}_pkey ON ${schema}.${cleanName} USING btree (${pkCols.join(', ')})`,
              },
            ]
          : [],
      rows: [],
    };

    onCreate(table);
    setName('');
    setComment('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Create Table in ${schema}`}
      subtitle={`Database: ${database}`}
      widthClass="max-w-[680px]"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!name.trim()} onClick={handleSubmit}>
            Create Table
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#8d95a8]">Table Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. api_keys"
              className="h-8 w-full rounded-[6px] border border-[#272c38] bg-[#0e0f13] px-2.5 font-mono text-[12px] text-[#e6e8ed] focus:border-[#3b82f6] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#8d95a8]">Description (optional)</span>
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Short note about this table"
              className="h-8 w-full rounded-[6px] border border-[#272c38] bg-[#0e0f13] px-2.5 text-[12px] text-[#e6e8ed] focus:border-[#3b82f6] focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#8d95a8]">Columns</span>
            <button
              onClick={() =>
                setColumns((prev) => [
                  ...prev,
                  { name: '', dataType: 'text', nullable: true, isPrimaryKey: false, defaultValue: '' },
                ])
              }
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[#60a5fa] hover:bg-[#3b82f6]/12 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Add Column
            </button>
          </div>

          <div className="space-y-1.5">
            {columns.map((col, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_130px_130px_48px_48px_28px] gap-2 items-center">
                <input
                  value={col.name}
                  onChange={(e) =>
                    setColumns((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)),
                    )
                  }
                  placeholder="column_name"
                  className="h-7 rounded-[5px] border border-[#272c38] bg-[#0e0f13] px-2 font-mono text-[11.5px] text-[#e6e8ed] focus:border-[#3b82f6] focus:outline-none"
                />
                <select
                  value={col.dataType}
                  onChange={(e) =>
                    setColumns((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, dataType: e.target.value } : c)),
                    )
                  }
                  className="h-7 rounded-[5px] border border-[#272c38] bg-[#0e0f13] px-1.5 font-mono text-[11px] text-[#7cb0ff]"
                >
                  {PG_DATA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  value={col.defaultValue}
                  onChange={(e) =>
                    setColumns((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, defaultValue: e.target.value } : c)),
                    )
                  }
                  placeholder="Default"
                  className="h-7 rounded-[5px] border border-[#272c38] bg-[#0e0f13] px-2 font-mono text-[11px] text-[#9aa2b2]"
                />
                <label className="flex items-center justify-center gap-1 text-[10px] text-[#fbbf24]">
                  <input
                    type="checkbox"
                    checked={col.isPrimaryKey}
                    onChange={(e) =>
                      setColumns((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, isPrimaryKey: e.target.checked, nullable: e.target.checked ? false : c.nullable } : c,
                        ),
                      )
                    }
                    className="accent-[#f59e0b]"
                  />
                  PK
                </label>
                <label className="flex items-center justify-center gap-1 text-[10px] text-[#8d95a8]">
                  <input
                    type="checkbox"
                    checked={col.nullable}
                    disabled={col.isPrimaryKey}
                    onChange={(e) =>
                      setColumns((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, nullable: e.target.checked } : c)),
                      )
                    }
                    className="accent-[#3b82f6]"
                  />
                  Null
                </label>
                <button
                  onClick={() => setColumns((prev) => prev.filter((_, i) => i !== idx))}
                  disabled={columns.length <= 1}
                  className="rounded p-1 text-[#626a7c] hover:text-[#f87171] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
};
