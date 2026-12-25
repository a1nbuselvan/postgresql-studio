import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Container,
  Shield,
  PlugZap,
} from 'lucide-react';
import { Modal, Button, Badge } from '../../components/ui';
import { testConnectionClient } from '../../services/dbClient';
import type { ConnectionConfig, ConnectionTestResult, SslMode } from '@shared/types';

interface ConnectionManagerModalProps {
  open: boolean;
  initialEditId?: string;
  connections: ConnectionConfig[];
  onClose: () => void;
  onSaveConnection: (conn: ConnectionConfig) => Promise<ConnectionConfig | null>;
  onDeleteConnection: (id: string) => void;
  onSaveAndConnect: (conn: ConnectionConfig) => Promise<boolean>;
}

const ACCENT_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4', '#f43f5e'];

const createBlankConnection = (): ConnectionConfig => ({
  id: `conn-${Date.now()}`,
  name: 'Local Docker Postgres',
  host: 'localhost',
  port: 5432,
  database: 'postgres',
  username: 'postgres',
  password: '',
  hasPassword: false,
  sslMode: 'disable',
  color: '#3b82f6',
  environment: 'local-docker',
  status: 'disconnected',
});

export const ConnectionManagerModal: React.FC<ConnectionManagerModalProps> = ({
  open,
  initialEditId,
  connections,
  onClose,
  onSaveConnection,
  onDeleteConnection,
  onSaveAndConnect,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ConnectionConfig>(createBlankConnection);
  const [showPassword, setShowPassword] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setShowPassword(false);
    if (initialEditId) {
      const found = connections.find((c) => c.id === initialEditId);
      if (found) {
        setSelectedId(found.id);
        setDraft({ ...found, password: '' });
        return;
      }
    }
    if (connections.length > 0) {
      setSelectedId(connections[0].id);
      setDraft({ ...connections[0], password: '' });
    } else {
      setSelectedId(null);
      setDraft(createBlankConnection());
    }
  }, [open, initialEditId, connections]);

  const handleSelect = (conn: ConnectionConfig) => {
    setSelectedId(conn.id);
    setDraft({ ...conn, password: '' });
    setTestResult(null);
  };

  const handleNew = () => {
    setSelectedId(null);
    setDraft(createBlankConnection());
    setTestResult(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testConnectionClient(draft);
    setTestResult(result);
    setTesting(false);
  };

  const handleSave = async (connectAfter = false) => {
    setSaving(true);
    try {
      const updated: ConnectionConfig = {
        ...draft,
        name: draft.name.trim() || `${draft.host}:${draft.port}`,
        hasPassword: Boolean(draft.password) || draft.hasPassword,
      };
      if (connectAfter) {
        const ok = await onSaveAndConnect(updated);
        if (ok) {
          setSelectedId(updated.id);
          onClose();
        }
      } else {
        const saved = await onSaveConnection(updated);
        if (saved) setSelectedId(saved.id);
      }
    } finally {
      setSaving(false);
    }
  };

  const isExisting = selectedId !== null && connections.some((c) => c.id === selectedId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Connection Manager"
      subtitle="Configure PostgreSQL instances running in Docker via published TCP ports."
      widthClass="max-w-[780px]"
      footer={
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleTest} disabled={testing}>
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5 text-[#60a5fa]" />
              )}
              Test Connection
            </Button>
            {isExisting && (
              <Button
                variant="danger"
                onClick={() => {
                  onDeleteConnection(draft.id);
                  handleNew();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="secondary" disabled={saving} onClick={() => void handleSave(false)}>
              Save
            </Button>
            <Button variant="primary" disabled={saving} onClick={() => void handleSave(true)}>
              {saving ? 'Connecting...' : 'Save & Connect'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 min-h-[380px]">
        {/* Saved Connections List */}
        <div className="flex flex-col border-b md:border-b-0 md:border-r border-[#20242e] pb-3 md:pb-0 md:pr-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#6d7588]">
              Saved ({connections.length})
            </span>
            <button
              onClick={handleNew}
              className="flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium text-[#60a5fa] hover:bg-[#3b82f6]/12 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
          </div>

          <div className="space-y-1 flex-1 overflow-y-auto">
            {connections.map((conn) => (
              <button
                key={conn.id}
                onClick={() => handleSelect(conn)}
                className={`flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  selectedId === conn.id
                    ? 'bg-[#1f2634] border border-[#324059] text-[#eef0f5]'
                    : 'border border-transparent text-[#9aa2b2] hover:bg-[#191c24]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    conn.status === 'connected'
                      ? 'bg-[#22c55e]'
                      : conn.status === 'error'
                        ? 'bg-[#ef4444]'
                        : 'bg-[#5a6273]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium">{conn.name}</div>
                  <div className="truncate font-mono text-[10px] text-[#666e80]">
                    {conn.host}:{conn.port}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 rounded-[6px] border border-[#222733] bg-[#0f1014] p-2.5 text-[10.5px] leading-relaxed text-[#7c8496]">
            <div className="flex items-center gap-1.5 font-medium text-[#a8b1c4] mb-1">
              <Container className="h-3 w-3 text-[#60a5fa]" />
              Docker TCP Tip
            </div>
            Connect via published host ports (e.g. <span className="font-mono text-[#b8bfce]">-p 5432:5432</span>). No Docker socket required.
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
            <Field label="Connection Name">
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g. Local Docker · App"
                className={inputClass}
              />
            </Field>
            <Field label="Tag Color">
              <div className="flex h-8 items-center gap-1.5 px-1">
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, color: c })}
                    style={{ backgroundColor: c }}
                    className={`h-4 w-4 rounded-full cursor-pointer transition-transform ${
                      draft.color === c ? 'ring-2 ring-white/80 scale-110' : 'opacity-65 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-[1fr_110px] gap-3">
            <Field label="Host">
              <input
                value={draft.host}
                onChange={(e) => setDraft({ ...draft, host: e.target.value })}
                placeholder="localhost"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Port">
              <input
                type="number"
                value={draft.port}
                onChange={(e) =>
                  setDraft({ ...draft, port: parseInt(e.target.value || '5432', 10) })
                }
                placeholder="5432"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Database">
              <input
                value={draft.database}
                onChange={(e) => setDraft({ ...draft, database: e.target.value })}
                placeholder="postgres"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Docker Container (optional)">
              <input
                value={draft.dockerContainer ?? ''}
                onChange={(e) => setDraft({ ...draft, dockerContainer: e.target.value })}
                placeholder="pg-local-16"
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Username">
              <input
                value={draft.username}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                placeholder="postgres"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Password">
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={draft.password ?? ''}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  placeholder={draft.hasPassword ? '•••••••• (saved securely)' : 'Enter password'}
                  className={`${inputClass} pr-8 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#626a7c] hover:text-[#cfd4df] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="SSL Mode">
              <select
                value={draft.sslMode}
                onChange={(e) => setDraft({ ...draft, sslMode: e.target.value as SslMode })}
                className={inputClass}
              >
                <option value="disable">disable (typical local Docker)</option>
                <option value="prefer">prefer</option>
                <option value="require">require</option>
                <option value="verify-ca">verify-ca</option>
                <option value="verify-full">verify-full</option>
              </select>
            </Field>
            <Field label="Environment">
              <select
                value={draft.environment}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    environment: e.target.value as ConnectionConfig['environment'],
                  })
                }
                className={inputClass}
              >
                <option value="local-docker">Local Docker</option>
                <option value="development">Development</option>
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </select>
            </Field>
          </div>

          <div className="flex items-center gap-2 rounded-[6px] border border-[#222733] bg-[#101217] px-3 py-2 text-[11px] text-[#7c8496]">
            <Shield className="h-3.5 w-3.5 text-[#4ade80]/80 shrink-0" />
            <span>
              Passwords are never logged. In Phase 2, credentials are encrypted at rest via Electron OS <span className="font-mono text-[#aeb6c7]">safeStorage</span>.
            </span>
          </div>

          {testResult && (
            <div
              className={`animate-fade-in flex items-start gap-2.5 rounded-[7px] border px-3 py-2.5 text-[12px] ${
                testResult.success
                  ? 'border-[#22c55e]/30 bg-[#22c55e]/8 text-[#bbf7d0]'
                  : 'border-[#ef4444]/30 bg-[#ef4444]/8 text-[#fecaca]'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="h-4 w-4 text-[#4ade80] mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-[#f87171] mt-0.5 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium">
                  <span>{testResult.success ? 'Connection succeeded' : 'Connection failed'}</span>
                  {testResult.success && <Badge variant="success">{testResult.latencyMs} ms</Badge>}
                </div>
                <div className="mt-0.5 font-mono text-[11px] opacity-85 break-words">
                  {testResult.success
                    ? `${testResult.serverVersion} · db: ${testResult.database}`
                    : testResult.error}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

const inputClass =
  'h-8 w-full rounded-[6px] border border-[#272c38] bg-[#0e0f13] px-2.5 text-[12px] text-[#e6e8ed] placeholder-[#596173] focus:border-[#3b82f6]/60 focus:outline-none transition-colors';

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] font-medium text-[#8d95a8]">{label}</span>
    {children}
  </label>
);
