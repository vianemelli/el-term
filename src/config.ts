import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseBoolean(value: string | undefined): boolean {
  if (!value) return false;
  return value.toLowerCase() === 'true';
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = value ? parseInt(value, 10) : NaN;
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export const config = {
  bot: {
    token: requireEnv('BOT_TOKEN'),
  },
  encryption: {
    key: requireEnv('ENCRYPTION_KEY'),
  },
  web: {
    host: process.env.WEB_HOST || '0.0.0.0',
    port: parseInt(process.env.WEB_PORT || '3000', 10),
    publicUrl: requireEnv('PUBLIC_URL'),
  },
  dev: {
    bypassWebappAuth:
      parseBoolean(process.env.DEV_WEBAPP_BYPASS_AUTH) &&
      process.env.NODE_ENV !== 'production',
    bypassWebappUserId: parsePositiveInt(process.env.DEV_WEBAPP_BYPASS_USER_ID, 1),
  },
  db: {
    path: process.env.DB_PATH || path.join(process.cwd(), 'data', 'el-term.db'),
  },
};
