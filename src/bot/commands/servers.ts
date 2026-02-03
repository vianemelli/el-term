import { Context } from 'grammy';
import { getServersByUserId } from '../../db/repositories/servers';

export async function serversCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  const servers = getServersByUserId(userId);

  if (servers.length === 0) {
    await ctx.reply(
      'No saved servers.\n\n' +
      'Use /addserver <name> <user@host:port> <password> to save a server.'
    );
    return;
  }

  let message = '*Saved servers:*\n\n';
  for (const server of servers) {
    message += `*${server.name}*\n`;
    message += `  ${server.username}@${server.host}:${server.port}\n`;
    message += `  Auth: ${server.auth_type}\n\n`;
  }

  message += '_Use /connect <name> to connect_';

  await ctx.reply(message, { parse_mode: 'Markdown' });
}
