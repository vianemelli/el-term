import { Context } from 'grammy';
import { createServer, getServerByName, parseServerAddress } from '../../db/repositories/servers';

export async function addServerCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  const text = ctx.message?.text || '';
  const args = text.split(/\s+/).slice(1);

  if (args.length < 3) {
    await ctx.reply(
      'Usage: /addserver <name> <user@host:port> <password>\n\n' +
      'Example:\n' +
      '  /addserver myserver root@192.168.1.1 mypassword\n' +
      '  /addserver work admin@server.com:2222 secretpass'
    );
    return;
  }

  const name = args[0];
  const address = args[1];
  const password = args.slice(2).join(' ');

  // Validate name
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    await ctx.reply('Invalid server name. Use only letters, numbers, hyphens and underscores.');
    return;
  }

  // Check if name already exists
  const existing = getServerByName(userId, name);
  if (existing) {
    await ctx.reply(`Server "${name}" already exists. Use /delserver ${name} to remove it first.`);
    return;
  }

  // Parse address
  const parsed = parseServerAddress(address);
  if (!parsed) {
    await ctx.reply(
      'Invalid server address format.\n' +
      'Use: user@host or user@host:port'
    );
    return;
  }

  try {
    createServer({
      user_id: userId,
      name,
      host: parsed.host,
      port: parsed.port,
      username: parsed.username,
      auth_type: 'password',
      credentials: password,
    });

    await ctx.reply(
      `Server "${name}" saved!\n\n` +
      `Use /connect ${name} to connect.`
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await ctx.reply(`Failed to save server: ${errorMessage}`);
  }
}
