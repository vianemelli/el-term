import { Client, ClientChannel } from 'ssh2';
import { EventEmitter } from 'events';
import { SSHConnectionConfig, PTYOptions } from './types';

export class SSHSession extends EventEmitter {
  private client: Client;
  private shell: ClientChannel | null = null;
  private connected: boolean = false;

  public readonly config: SSHConnectionConfig;
  public readonly userId: number;
  public readonly connectedAt: Date;

  constructor(userId: number, config: SSHConnectionConfig) {
    super();
    this.userId = userId;
    this.config = config;
    this.client = new Client();
    this.connectedAt = new Date();
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, 30000);

      this.client.on('ready', () => {
        clearTimeout(timeout);
        this.connected = true;
        this.emit('ready');
        resolve();
      });

      this.client.on('error', (err) => {
        clearTimeout(timeout);
        this.connected = false;
        this.emit('error', err);
        reject(err);
      });

      this.client.on('close', () => {
        this.connected = false;
        this.emit('close');
      });

      const connectConfig: any = {
        host: this.config.host,
        port: this.config.port,
        username: this.config.username,
        readyTimeout: 30000,
      };

      if (this.config.authType === 'password') {
        connectConfig.password = this.config.credentials;
      } else {
        connectConfig.privateKey = this.config.credentials;
      }

      this.client.connect(connectConfig);
    });
  }

  async exec(command: string): Promise<{ stdout: string; stderr: string; code: number }> {
    return new Promise((resolve, reject) => {
      if (!this.connected) {
        reject(new Error('Not connected'));
        return;
      }

      this.client.exec(command, (err, stream) => {
        if (err) {
          reject(err);
          return;
        }

        let stdout = '';
        let stderr = '';

        stream.on('data', (data: Buffer) => {
          stdout += data.toString();
        });

        stream.stderr.on('data', (data: Buffer) => {
          stderr += data.toString();
        });

        stream.on('close', (code: number) => {
          resolve({ stdout, stderr, code: code || 0 });
        });

        stream.on('error', (err: Error) => {
          reject(err);
        });
      });
    });
  }

  async startShell(options: PTYOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.connected) {
        reject(new Error('Not connected'));
        return;
      }

      if (this.shell) {
        reject(new Error('Shell already started'));
        return;
      }

      const ptyOptions = {
        cols: options.cols,
        rows: options.rows,
        term: options.term || 'xterm-256color',
      };

      this.client.shell(ptyOptions, (err, stream) => {
        if (err) {
          reject(err);
          return;
        }

        this.shell = stream;

        stream.on('data', (data: Buffer) => {
          this.emit('data', data);
        });

        stream.on('close', () => {
          this.shell = null;
          this.emit('shell-close');
        });

        stream.on('error', (err: Error) => {
          this.emit('shell-error', err);
        });

        resolve();
      });
    });
  }

  writeToShell(data: string): void {
    if (this.shell) {
      this.shell.write(data);
    }
  }

  resizeShell(cols: number, rows: number): void {
    if (this.shell) {
      this.shell.setWindow(rows, cols, 0, 0);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  hasShell(): boolean {
    return this.shell !== null;
  }

  disconnect(): void {
    if (this.shell) {
      this.shell.end();
      this.shell = null;
    }
    this.client.end();
    this.connected = false;
  }
}
