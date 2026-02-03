import { Bot } from 'grammy';
import { config } from '../config';
import { startCommand } from './commands/start';
import { connectCommand } from './commands/connect';
import { disconnectCommand } from './commands/disconnect';
import { serversCommand } from './commands/servers';
import { addServerCommand } from './commands/addserver';
import { delServerCommand } from './commands/delserver';
import { terminalCommand } from './commands/terminal';
import { messageHandler } from './handlers/message';

export function createBot(): Bot {
  const bot = new Bot(config.bot.token);

  // Register commands
  bot.command('start', startCommand);
  bot.command('connect', connectCommand);
  bot.command('disconnect', disconnectCommand);
  bot.command('servers', serversCommand);
  bot.command('addserver', addServerCommand);
  bot.command('delserver', delServerCommand);
  bot.command('terminal', terminalCommand);

  // Handle text messages (for executing commands)
  bot.on('message:text', messageHandler);

  // Error handling
  bot.catch((err) => {
    console.error('Bot error:', err);
  });

  return bot;
}

export async function setupBotCommands(bot: Bot): Promise<void> {
  await bot.api.setMyCommands([
    { command: 'start', description: 'Show welcome message and help' },
    { command: 'connect', description: 'Connect to SSH server' },
    { command: 'disconnect', description: 'Disconnect from current server' },
    { command: 'servers', description: 'List saved servers' },
    { command: 'addserver', description: 'Save a server' },
    { command: 'delserver', description: 'Delete a saved server' },
    { command: 'terminal', description: 'Open interactive terminal' },
  ]);
}
