# el-term - Telegram SSH Terminal Bot

A Telegram bot with Mini App for SSH terminal access. Connect to servers via bot commands or use the interactive terminal Mini App.

## Features

- **Bot Commands**: Execute SSH commands directly through Telegram messages
- **Mini App Terminal**: Full xterm.js terminal with PTY support for interactive apps (vim, htop, etc.)
- **Saved Servers**: Securely store server credentials with AES-256-GCM encryption
- **WebSocket**: Real-time terminal communication

## Setup

### 1. Create Telegram Bot

1. Talk to [@BotFather](https://t.me/BotFather)
2. Create a new bot with `/newbot`
3. Copy the bot token

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
BOT_TOKEN=your_bot_token_here
ENCRYPTION_KEY=your_64_char_hex_key_here
PUBLIC_URL=https://your-domain.com
WEB_PORT=3000
```

Generate encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Install & Run (Bun)

```bash
bun install
bun run dev    # Development with hot reload
bun run build  # Build for production
bun run start  # Run production build
```

### 4. Setup Mini App (Optional)

For the Mini App to work, you need HTTPS. Options:

- Use [ngrok](https://ngrok.com): `ngrok http 3000`
- Deploy to a server with SSL
- Use Cloudflare Tunnel

Update `PUBLIC_URL` in `.env` with your HTTPS URL.

### 5. Dev-Only Mini App Bypass (Local Browser Testing)

If you want to open `/terminal` in a regular browser (no Telegram context), you can enable the dev-only bypass:

```env
DEV_WEBAPP_BYPASS_AUTH=true
DEV_WEBAPP_BYPASS_USER_ID=1
```

This is ignored when `NODE_ENV=production`. Do not enable it in production.

## Commands

| Command | Description |
|---------|-------------|
| `/start` | Welcome message and help |
| `/connect <user@host:port> <password>` | Connect to SSH server |
| `/connect <saved-name>` | Connect to saved server |
| `/disconnect` | Disconnect from current server |
| `/servers` | List saved servers |
| `/addserver <name> <user@host:port> <password>` | Save a server |
| `/delserver <name>` | Delete saved server |
| `/terminal` | Open Mini App terminal |

## Usage

### Simple Commands (Bot)

```
/connect root@192.168.1.1 mypassword
ls -la
cat /etc/hostname
/disconnect
```

### Interactive Terminal (Mini App)

1. Connect via `/connect` or save a server
2. Use `/terminal` to open the Mini App
3. Full terminal with vim, htop, etc.

## Architecture

```
src/
├── index.ts           # Entry point
├── config.ts          # Configuration
├── bot/               # Telegram bot (grammy)
├── ssh/               # SSH management (ssh2)
├── db/                # Database (sql.js)
├── crypto/            # Encryption (AES-256-GCM)
├── web/               # Express + WebSocket
└── webapp/            # Mini App frontend (xterm.js)
```

## Security

- Credentials encrypted with AES-256-GCM
- Telegram initData validation for Mini App
- Each user has isolated SSH sessions

## License

MIT
