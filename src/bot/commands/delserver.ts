import { Context } from 'grammy';
import { deleteServer, getServerByName } from '../../db/repositories/servers';

export async function delServerCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  const text = ctx.message?.text || '';
  const args = text.split(/\s+/).slice(1);

  if (args.length < 1) {
    await ctx.reply(
      'Usage: /delserver <name>\n\n' +
      'Example: /delserver myserver'
    );
    return;
  }

  const name = args[0];

  // Check if server exists
  const existing = getServerByName(userId, name);
  if (!existing) {
    await ctx.reply(`Server "${name}" not found.`);
    return;
  }

  const deleted = deleteServer(userId, name);
  if (deleted) {
    await ctx.reply(`Server "${name}" deleted.`);
  } else {
    await ctx.reply(`Failed to delete server "${name}".`);
  }
}
