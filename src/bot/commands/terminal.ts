import { Context, InlineKeyboard } from 'grammy';
import { config } from '../../config';
import crypto from 'crypto';

export async function terminalCommand(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Error: Unable to identify user.');
    return;
  }

  // Generate a token for the Mini App session
  const token = crypto.randomBytes(32).toString('hex');
  const timestamp = Date.now();

  // Create auth data for the Mini App (will be verified via initData)
  const webAppUrl = `${config.web.publicUrl}/terminal?token=${token}&t=${timestamp}`;

  const keyboard = new InlineKeyboard().webApp('Open Terminal', webAppUrl);

  await ctx.reply(
    '*Interactive Terminal*\n\n' +
    'Click the button below to open the full terminal with:\n' +
    '• Interactive applications (vim, htop, etc.)\n' +
    '• Arrow keys and history\n' +
    '• Tab completion\n' +
    '• Ctrl+C, Ctrl+D support\n\n' +
    '_Note: Connect to a server first using /connect_',
    {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
    }
  );
}
