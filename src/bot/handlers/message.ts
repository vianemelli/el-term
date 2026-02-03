import { Context } from 'grammy';
import { sshManager } from '../../ssh/manager';

const MAX_OUTPUT_LENGTH = 4000;

export async function messageHandler(ctx: Context): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) {
    return;
  }

  const text = ctx.message?.text;
  if (!text) {
    return;
  }

  // Ignore commands
  if (text.startsWith('/')) {
    return;
  }

  // Check if user has an active session
  const session = sshManager.getSession(userId);
  if (!session || !session.isConnected()) {
    await ctx.reply(
      'You are not connected to any server.\n' +
      'Use /connect <user@host> <password> to connect.'
    );
    return;
  }

  try {
    const result = await session.exec(text);

    let output = '';
    if (result.stdout) {
      output += result.stdout;
    }
    if (result.stderr) {
      if (output) output += '\n';
      output += result.stderr;
    }

    if (!output.trim()) {
      output = '(no output)';
    }

    // Truncate if too long
    if (output.length > MAX_OUTPUT_LENGTH) {
      output = output.substring(0, MAX_OUTPUT_LENGTH) + '\n\n... (truncated)';
    }

    // Escape markdown special characters for code block
    const escapedOutput = output.replace(/`/g, '\\`');

    // Send with exit code if non-zero
    let message = `\`\`\`\n${escapedOutput}\n\`\`\``;
    if (result.code !== 0) {
      message += `\n_Exit code: ${result.code}_`;
    }

    await ctx.reply(message, { parse_mode: 'Markdown' });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Check if connection was lost
    if (!session.isConnected()) {
      await sshManager.disconnect(userId);
      await ctx.reply(
        `Connection lost: ${errorMessage}\n\n` +
        'Use /connect to reconnect.'
      );
    } else {
      await ctx.reply(`Error executing command: ${errorMessage}`);
    }
  }
}
