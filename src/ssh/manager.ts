import { SSHSession } from './session';
import { SSHConnectionConfig, SSHSessionInfo } from './types';

class SSHManager {
  private sessions: Map<number, SSHSession> = new Map();

  async connect(userId: number, config: SSHConnectionConfig): Promise<SSHSession> {
    // Disconnect existing session if any
    await this.disconnect(userId);

    const session = new SSHSession(userId, config);
    await session.connect();

    this.sessions.set(userId, session);

    session.on('close', () => {
      this.sessions.delete(userId);
    });

    return session;
  }

  getSession(userId: number): SSHSession | undefined {
    return this.sessions.get(userId);
  }

  hasSession(userId: number): boolean {
    const session = this.sessions.get(userId);
    return session !== undefined && session.isConnected();
  }

  async disconnect(userId: number): Promise<boolean> {
    const session = this.sessions.get(userId);
    if (session) {
      session.disconnect();
      this.sessions.delete(userId);
      return true;
    }
    return false;
  }

  getSessionInfo(userId: number): SSHSessionInfo | undefined {
    const session = this.sessions.get(userId);
    if (!session || !session.isConnected()) {
      return undefined;
    }

    return {
      userId: session.userId,
      host: session.config.host,
      port: session.config.port,
      username: session.config.username,
      connectedAt: session.connectedAt,
    };
  }

  getAllSessions(): SSHSessionInfo[] {
    const infos: SSHSessionInfo[] = [];
    for (const session of this.sessions.values()) {
      if (session.isConnected()) {
        infos.push({
          userId: session.userId,
          host: session.config.host,
          port: session.config.port,
          username: session.config.username,
          connectedAt: session.connectedAt,
        });
      }
    }
    return infos;
  }

  disconnectAll(): void {
    for (const session of this.sessions.values()) {
      session.disconnect();
    }
    this.sessions.clear();
  }
}

export const sshManager = new SSHManager();
