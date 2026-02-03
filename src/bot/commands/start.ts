import { Context } from 'grammy';

export async function startCommand(ctx: Context): Promise<void> {
  const welcomeMessage = `
*Welcome to el-term SSH Terminal Bot!*

This bot allows you to connect to SSH servers directly from Telegram.

*Available commands:*
/connect <user@host:port> <password> - Connect to a server
/disconnect - Disconnect from current server
/servers - List saved servers
/addserver <name> <user@host:port> <password> - Save a server
/delserver <name> - Delete a saved server
/terminal - Open interactive terminal (Mini App)

*Quick start:*
1. Use /connect to connect to a server
2. Send any message to execute commands
3. Use /disconnect when done

*For interactive sessions (vim, htop, etc):*
Use /terminal to open the full terminal Mini App

_Note: Your credentials are encrypted with AES-256-GCM_
`.trim();

  await ctx.reply(welcomeMessage, { parse_mode: 'Markdown' });
}
