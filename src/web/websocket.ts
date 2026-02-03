import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import crypto from 'crypto';
import { sshManager } from '../ssh/manager';
import { SSHSession } from '../ssh/session';
import { getServerByName, getDecryptedCredentials, parseServerAddress } from '../db/repositories/servers';
import { config } from '../config';

interface WSMessage {
  type: string;
  [key: string]: any;
}

interface AuthenticatedSocket extends WebSocket {
  userId?: number;
  isAuthenticated?: boolean;
}

export function createWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws: AuthenticatedSocket) => {
    console.log('WebSocket client connected');

    ws.on('message', async (data) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());
        await handleMessage(ws, message);
      } catch (error) {
        console.error('WebSocket message error:', error);
        sendError(ws, 'Invalid message format');
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return wss;
}

async function handleMessage(ws: AuthenticatedSocket, message: WSMessage): Promise<void> {
  switch (message.type) {
    case 'auth':
      await handleAuth(ws, message);
      break;

    case 'connect':
      await handleConnect(ws, message);
      break;

    case 'input':
      handleInput(ws, message);
      break;

    case 'resize':
      handleResize(ws, message);
      break;

    case 'disconnect':
      handleDisconnect(ws);
      break;

    default:
      sendError(ws, `Unknown message type: ${message.type}`);
  }
}

async function handleAuth(ws: AuthenticatedSocket, message: WSMessage): Promise<void> {
  const { initData } = message;

  if (!initData) {
    if (config.dev.bypassWebappAuth) {
      ws.userId = config.dev.bypassWebappUserId;
      ws.isAuthenticated = true;

      const existingSession = sshManager.getSessionInfo(ws.userId);

      ws.send(JSON.stringify({
        type: 'auth_success',
        hasSession: !!existingSession,
        sessionInfo: existingSession,
      }));
      return;
    }

    sendError(ws, 'Missing initData');
    return;
  }

  // Validate Telegram initData
  const userId = validateInitData(initData);
  if (!userId) {
    sendError(ws, 'Invalid initData');
    return;
  }

  ws.userId = userId;
  ws.isAuthenticated = true;

  // Check for existing session
  const existingSession = sshManager.getSessionInfo(userId);

  ws.send(JSON.stringify({
    type: 'auth_success',
    hasSession: !!existingSession,
    sessionInfo: existingSession,
  }));
}

async function handleConnect(ws: AuthenticatedSocket, message: WSMessage): Promise<void> {
  if (!ws.isAuthenticated || !ws.userId) {
    sendError(ws, 'Not authenticated');
    return;
  }

  const { serverName, host, port, username, password, cols, rows } = message;

  let session: SSHSession;

  try {
    // If serverName is provided, use saved server
    if (serverName) {
      const server = getServerByName(ws.userId, serverName);
      if (!server) {
        sendError(ws, `Server "${serverName}" not found`);
        return;
      }

      session = await sshManager.connect(ws.userId, {
        host: server.host,
        port: server.port,
        username: server.username,
        authType: server.auth_type,
        credentials: getDecryptedCredentials(server),
      });
    } else if (host && username && password) {
      session = await sshManager.connect(ws.userId, {
        host,
        port: port || 22,
        username,
        authType: 'password',
        credentials: password,
      });
    } else {
      // Try to use existing session
      const existing = sshManager.getSession(ws.userId);
      if (existing && existing.isConnected()) {
        session = existing;
      } else {
        sendError(ws, 'No connection info provided and no existing session');
        return;
      }
    }

    // Start PTY shell
    await session.startShell({
      cols: cols || 80,
      rows: rows || 24,
    });

    // Forward SSH output to WebSocket
    session.on('data', (data: Buffer) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'output',
          data: data.toString('base64'),
        }));
      }
    });

    session.on('shell-close', () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'disconnected',
          reason: 'Shell closed',
        }));
      }
    });

    session.on('close', () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'disconnected',
          reason: 'Connection closed',
        }));
      }
    });

    ws.send(JSON.stringify({
      type: 'connected',
      host: session.config.host,
      port: session.config.port,
      username: session.config.username,
    }));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    sendError(ws, `Connection failed: ${errorMessage}`);
  }
}

function handleInput(ws: AuthenticatedSocket, message: WSMessage): void {
  if (!ws.isAuthenticated || !ws.userId) {
    sendError(ws, 'Not authenticated');
    return;
  }

  const session = sshManager.getSession(ws.userId);
  if (!session || !session.hasShell()) {
    sendError(ws, 'No active shell');
    return;
  }

  const { data } = message;
  if (data) {
    // Data is base64 encoded
    const decoded = Buffer.from(data, 'base64').toString();
    session.writeToShell(decoded);
  }
}

function handleResize(ws: AuthenticatedSocket, message: WSMessage): void {
  if (!ws.isAuthenticated || !ws.userId) {
    return;
  }

  const session = sshManager.getSession(ws.userId);
  if (!session || !session.hasShell()) {
    return;
  }

  const { cols, rows } = message;
  if (cols && rows) {
    session.resizeShell(cols, rows);
  }
}

function handleDisconnect(ws: AuthenticatedSocket): void {
  if (!ws.isAuthenticated || !ws.userId) {
    return;
  }

  sshManager.disconnect(ws.userId);
  ws.send(JSON.stringify({ type: 'disconnected', reason: 'User requested' }));
}

function sendError(ws: WebSocket, error: string): void {
  ws.send(JSON.stringify({ type: 'error', error }));
}

function validateInitData(initData: string): number | null {
  try {
    // Parse initData
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    params.delete('hash');

    // Sort params alphabetically
    const sortedParams = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    // Create HMAC
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(config.bot.token)
      .digest();

    const calculatedHash = crypto
      .createHmac('sha256', secretKey)
      .update(sortedParams)
      .digest('hex');

    if (calculatedHash !== hash) {
      console.error('initData hash mismatch');
      return null;
    }

    // Extract user ID
    const userStr = params.get('user');
    if (!userStr) {
      return null;
    }

    const user = JSON.parse(userStr);
    return user.id;
  } catch (error) {
    console.error('initData validation error:', error);
    return null;
  }
}
