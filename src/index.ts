import { createServer } from 'http';
import { config } from './config';
import { initDb, closeDb } from './db';
import { createBot, setupBotCommands } from './bot';
import { createWebServer } from './web/server';
import { createWebSocketServer } from './web/websocket';
import { sshManager } from './ssh/manager';

async function main(): Promise<void> {
  console.log('Starting el-term...');

  // Initialize database
  console.log('Initializing database...');
  await initDb();

  // Create and start bot
  console.log('Starting Telegram bot...');
  const bot = createBot();
  await setupBotCommands(bot);

  // Create web server
  console.log('Starting web server...');
  const app = createWebServer();
  const httpServer = createServer(app);

  // Create WebSocket server
  createWebSocketServer(httpServer);

  // Start HTTP server
  await new Promise<void>((resolve) => {
    httpServer.listen(config.web.port, config.web.host, () => {
      console.log(`Web server listening on ${config.web.host}:${config.web.port}`);
      console.log(`Public URL: ${config.web.publicUrl}`);
      resolve();
    });
  });

  // Start bot polling
  bot.start({
    onStart: (botInfo) => {
      console.log(`Bot @${botInfo.username} is running!`);
    },
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\nShutting down...');

    // Stop bot
    await bot.stop();

    // Disconnect all SSH sessions
    sshManager.disconnectAll();

    // Close database
    closeDb();

    // Close HTTP server
    httpServer.close();

    console.log('Goodbye!');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
