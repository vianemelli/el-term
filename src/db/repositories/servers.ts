import { getDb, saveDb } from '../index';
import { encrypt, decrypt } from '../../crypto';

export interface Server {
  id: number;
  user_id: number;
  name: string;
  host: string;
  port: number;
  username: string;
  auth_type: 'password' | 'key';
  credentials: string;
  created_at: string;
}

export interface ServerInput {
  user_id: number;
  name: string;
  host: string;
  port?: number;
  username: string;
  auth_type: 'password' | 'key';
  credentials: string;
}

function rowToServer(row: any[]): Server {
  return {
    id: row[0],
    user_id: row[1],
    name: row[2],
    host: row[3],
    port: row[4],
    username: row[5],
    auth_type: row[6] as 'password' | 'key',
    credentials: row[7],
    created_at: row[8],
  };
}

export function createServer(input: ServerInput): Server {
  const db = getDb();
  const encryptedCredentials = encrypt(input.credentials);

  db.run(
    `INSERT INTO servers (user_id, name, host, port, username, auth_type, credentials)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.user_id,
      input.name,
      input.host,
      input.port || 22,
      input.username,
      input.auth_type,
      encryptedCredentials,
    ]
  );

  saveDb();

  // Get the last inserted row
  const result = db.exec('SELECT last_insert_rowid()');
  const lastId = result[0]?.values[0]?.[0] as number;

  return getServerById(lastId)!;
}

export function getServerById(id: number): Server | undefined {
  const db = getDb();
  const result = db.exec('SELECT * FROM servers WHERE id = ?', [id]);

  if (result.length === 0 || result[0].values.length === 0) {
    return undefined;
  }

  return rowToServer(result[0].values[0]);
}

export function getServerByName(userId: number, name: string): Server | undefined {
  const db = getDb();
  const result = db.exec('SELECT * FROM servers WHERE user_id = ? AND name = ?', [userId, name]);

  if (result.length === 0 || result[0].values.length === 0) {
    return undefined;
  }

  return rowToServer(result[0].values[0]);
}

export function getServersByUserId(userId: number): Server[] {
  const db = getDb();
  const result = db.exec('SELECT * FROM servers WHERE user_id = ? ORDER BY name', [userId]);

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map(rowToServer);
}

export function deleteServer(userId: number, name: string): boolean {
  const db = getDb();

  // Check if exists first
  const existing = getServerByName(userId, name);
  if (!existing) {
    return false;
  }

  db.run('DELETE FROM servers WHERE user_id = ? AND name = ?', [userId, name]);
  saveDb();

  return true;
}

export function getDecryptedCredentials(server: Server): string {
  return decrypt(server.credentials);
}

export function parseServerAddress(address: string): { username: string; host: string; port: number } | null {
  // Format: user@host or user@host:port
  const match = address.match(/^([^@]+)@([^:]+)(?::(\d+))?$/);
  if (!match) {
    return null;
  }

  return {
    username: match[1],
    host: match[2],
    port: match[3] ? parseInt(match[3], 10) : 22,
  };
}
