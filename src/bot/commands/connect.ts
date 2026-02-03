import { Context } from 'grammy';
import { sshManager } from '../../ssh/manager';
import { parseServerAddress, getServerByName, getDecryptedCredentials } from '../../db/repositories/servers';

export async function connectCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  const text = ctx.message?.text || '';
  const args = text.split(/\s+/).slice(1);

  if (args.length < 1) {
    await ctx.reply(
      'Usage: /connect <user@host:port> [password]\n' +
      'Or: /connect <saved-server-name>\n\n' +
      'Examples:\n' +
      '  /connect root@192.168.1.1 mypassword\n' +
      '  /connect admin@server.com:2222 secretpass\n' +
      '  /connect myserver'
    );
    return;
  }

  // Check if already connected
  if (sshManager.hasSession(userId)) {
    await ctx.reply('You are already connected. Use /disconnect first.');
    return;
  }

  let host: string;
  let port: number;
  let username: string;
  let password: string;

  // Check if first arg is a saved server name
  const savedServer = getServerByName(userId, args[0]);
  if (savedServer) {
    host = savedServer.host;
    port = savedServer.port;
    username = savedServer.username;

    if (savedServer.auth_type !== 'password') {
      await ctx.reply('SSH key authentication is not supported in bot mode. Use /terminal for Mini App.');
      return;
    }

    password = getDecryptedCredentials(savedServer);

    await ctx.reply(`Connecting to saved server "${args[0]}"...`);
  } else {
    // Parse address
    const parsed = parseServerAddress(args[0]);
    if (!parsed) {
      await ctx.reply(
        'Invalid server address format.\n' +
        'Use: user@host or user@host:port'
      );
      return;
    }

    if (args.length < 2) {
      await ctx.reply('Password is required.\nUsage: /connect user@host password');
      return;
    }

    host = parsed.host;
    port = parsed.port;
    username = parsed.username;
    password = args.slice(1).join(' ');

    await ctx.reply(`Connecting to ${username}@${host}:${port}...`);
  }

  try {
    await sshManager.connect(userId, {
      host,
      port,
      username,
      authType: 'password',
      credentials: password,
    });

    await ctx.reply(
      `Connected to ${username}@${host}:${port}\n\n` +
      'Send any message to execute commands.\n' +
      'Use /disconnect to close the connection.'
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await ctx.reply(`Connection failed: ${errorMessage}`);
  }
}
