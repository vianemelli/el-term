export interface SSHConnectionConfig {
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'key';
  credentials: string; // password or private key
}

export interface SSHSessionInfo {
  userId: number;
  host: string;
  port: number;
  username: string;
  connectedAt: Date;
}

export interface PTYOptions {
  cols: number;
  rows: number;
  term?: string;
}
