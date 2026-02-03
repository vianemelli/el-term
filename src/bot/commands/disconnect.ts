import { Context } from 'grammy';
import { sshManager } from '../../ssh/manager';

export async function disconnectCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  const sessionInfo = sshManager.getSessionInfo(userId);
  if (!sessionInfo) {
    await ctx.reply('You are not connected to any server.');
    return;
  }

  const disconnected = await sshManager.disconnect(userId);
  if (disconnected) {
    await ctx.reply(
      `Disconnected from ${sessionInfo.username}@${sessionInfo.host}:${sessionInfo.port}`
    );
  } else {
    await ctx.reply('Failed to disconnect.');
  }
}
