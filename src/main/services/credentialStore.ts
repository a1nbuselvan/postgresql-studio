import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { ConnectionConfig } from '../../shared/types';

interface StoredConnection extends Omit<ConnectionConfig, 'password' | 'status'> {
  encryptedPassword?: string;
}

const getStorePath = () => path.join(app.getPath('userData'), 'connections.json');

function readRaw(): StoredConnection[] {
  try {
    const file = getStorePath();
    if (!fs.existsSync(file)) return [];
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeRaw(list: StoredConnection[]): void {
  const file = getStorePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 2), { encoding: 'utf8', mode: 0o600 });
}

export function listStoredConnections(): ConnectionConfig[] {
  return readRaw().map(({ encryptedPassword, ...rest }) => ({
    ...rest,
    hasPassword: Boolean(encryptedPassword),
    status: 'disconnected',
  }));
}

export function saveStoredConnection(config: ConnectionConfig): ConnectionConfig {
  const list = readRaw();
  const existing = list.find((c) => c.id === config.id);

  let encryptedPassword = existing?.encryptedPassword;
  if (typeof config.password === 'string' && config.password.length > 0) {
    if (safeStorage.isEncryptionAvailable()) {
      encryptedPassword = safeStorage.encryptString(config.password).toString('base64');
    } else {
      throw new Error(
        'OS-level credential encryption (safeStorage) is unavailable; refusing to store plaintext password.',
      );
    }
  }

  const { password: _omit, status: _omitStatus, ...safeMeta } = config;
  const record: StoredConnection = {
    ...safeMeta,
    hasPassword: Boolean(encryptedPassword),
    encryptedPassword,
  };

  const next = existing ? list.map((c) => (c.id === config.id ? record : c)) : [...list, record];
  writeRaw(next);

  return {
    ...safeMeta,
    hasPassword: Boolean(encryptedPassword),
    status: config.status ?? 'disconnected',
  };
}

export function deleteStoredConnection(id: string): void {
  const next = readRaw().filter((c) => c.id !== id);
  writeRaw(next);
}

export function resolvePassword(id: string, fallback?: string): string | undefined {
  if (typeof fallback === 'string' && fallback.length > 0) return fallback;
  const record = readRaw().find((c) => c.id === id);
  if (!record?.encryptedPassword) return undefined;
  if (!safeStorage.isEncryptionAvailable()) return undefined;
  try {
    return safeStorage.decryptString(Buffer.from(record.encryptedPassword, 'base64'));
  } catch {
    return undefined;
  }
}

export function getStoredConnectionConfig(id: string): ConnectionConfig | null {
  const record = readRaw().find((c) => c.id === id);
  if (!record) return null;
  const { encryptedPassword, ...rest } = record;
  return {
    ...rest,
    hasPassword: Boolean(encryptedPassword),
    status: 'disconnected',
  };
}
