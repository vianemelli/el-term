import express from 'express';
import path from 'path';
import { config } from '../config';

export function createWebServer(): express.Application {
  const app = express();

  // Parse JSON bodies
  app.use(express.json());

  // Serve static files for Mini App
  const webappPath = path.join(__dirname, '..', 'webapp');
  app.use(express.static(webappPath));

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Serve terminal page
  app.get('/terminal', (req, res) => {
    res.sendFile(path.join(webappPath, 'index.html'));
  });

  return app;
}

export function startWebServer(app: express.Application): Promise<void> {
  return new Promise((resolve) => {
    app.listen(config.web.port, config.web.host, () => {
      console.log(`Web server listening on ${config.web.host}:${config.web.port}`);
      resolve();
    });
  });
}
