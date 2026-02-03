// el-term Mini App Terminal Client

(function() {
  'use strict';

  // Initialize Telegram Web App
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  // DOM Elements
  const statusEl = document.getElementById('connection-status');
  const serverInfoEl = document.getElementById('server-info');
  const connectForm = document.getElementById('connect-form');
  const terminalContainer = document.getElementById('terminal-container');
  const terminalEl = document.getElementById('terminal');
  const connectBtn = document.getElementById('connect-btn');
  const ctrlBtn = document.getElementById('ctrl-btn');

  // Form inputs
  const hostInput = document.getElementById('host');
  const portInput = document.getElementById('port');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');

  // State
  let ws = null;
  let terminal = null;
  let fitAddon = null;
  let isConnected = false;
  let ctrlPressed = false;

  // WebSocket URL
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProtocol}//${window.location.host}`;

  // Initialize terminal
  function initTerminal() {
    terminal = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#1a1a2e',
        foreground: '#eee',
        cursor: '#e94560',
        cursorAccent: '#1a1a2e',
        selection: 'rgba(233, 69, 96, 0.3)',
      },
      allowProposedApi: true,
    });

    fitAddon = new FitAddon.FitAddon();
    terminal.loadAddon(fitAddon);

    const webLinksAddon = new WebLinksAddon.WebLinksAddon();
    terminal.loadAddon(webLinksAddon);

    terminal.open(terminalEl);
    fitAddon.fit();

    // Handle terminal input
    terminal.onData((data) => {
      if (ws && ws.readyState === WebSocket.OPEN && isConnected) {
        // Handle Ctrl modifier
        if (ctrlPressed && data.length === 1) {
          const charCode = data.charCodeAt(0);
          if (charCode >= 97 && charCode <= 122) {
            // a-z
            data = String.fromCharCode(charCode - 96);
          } else if (charCode >= 65 && charCode <= 90) {
            // A-Z
            data = String.fromCharCode(charCode - 64);
          }
          ctrlPressed = false;
          ctrlBtn.classList.remove('active');
        }

        ws.send(JSON.stringify({
          type: 'input',
          data: btoa(data),
        }));
      }
    });

    // Handle resize
    window.addEventListener('resize', () => {
      if (fitAddon) {
        fitAddon.fit();
        sendResize();
      }
    });

    terminal.write('Welcome to el-term Terminal\r\n');
    terminal.write('Connecting...\r\n\r\n');
  }

  // Connect WebSocket
  function connectWebSocket() {
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('WebSocket connected');
      // Authenticate with initData from Telegram
      const initData = tg?.initData || '';
      ws.send(JSON.stringify({
        type: 'auth',
        initData: initData,
      }));
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      handleMessage(message);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setDisconnected('WebSocket closed');
      // Reconnect after delay
      setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  // Handle incoming messages
  function handleMessage(message) {
    switch (message.type) {
      case 'auth_success':
        handleAuthSuccess(message);
        break;

      case 'connected':
        handleConnected(message);
        break;

      case 'output':
        handleOutput(message);
        break;

      case 'disconnected':
        setDisconnected(message.reason);
        break;

      case 'error':
        handleError(message);
        break;
    }
  }

  function handleAuthSuccess(message) {
    if (message.hasSession && message.sessionInfo) {
      // Resume existing session
      terminal.write(`Resuming session to ${message.sessionInfo.username}@${message.sessionInfo.host}...\r\n`);
      ws.send(JSON.stringify({
        type: 'connect',
        cols: terminal.cols,
        rows: terminal.rows,
      }));
    } else {
      // Show connect form
      terminal.write('No active session. Please connect to a server.\r\n');
      showConnectForm();
    }
  }

  function handleConnected(message) {
    isConnected = true;
    statusEl.textContent = 'Connected';
    statusEl.classList.add('connected');
    serverInfoEl.textContent = `${message.username}@${message.host}:${message.port}`;

    hideConnectForm();
    terminal.clear();
    terminal.focus();
    sendResize();
  }

  function handleOutput(message) {
    if (message.data) {
      const decoded = atob(message.data);
      terminal.write(decoded);
    }
  }

  function handleError(message) {
    terminal.write(`\r\n\x1b[31mError: ${message.error}\x1b[0m\r\n`);
    if (tg) {
      tg.showAlert(message.error);
    }
  }

  function setDisconnected(reason) {
    isConnected = false;
    statusEl.textContent = 'Disconnected';
    statusEl.classList.remove('connected');
    serverInfoEl.textContent = '';

    if (reason) {
      terminal.write(`\r\n\x1b[33mDisconnected: ${reason}\x1b[0m\r\n`);
    }

    showConnectForm();
  }

  function sendResize() {
    if (ws && ws.readyState === WebSocket.OPEN && terminal) {
      ws.send(JSON.stringify({
        type: 'resize',
        cols: terminal.cols,
        rows: terminal.rows,
      }));
    }
  }

  function showConnectForm() {
    connectForm.classList.remove('hidden');
    terminalContainer.style.display = 'none';
  }

  function hideConnectForm() {
    connectForm.classList.add('hidden');
    terminalContainer.style.display = 'block';
    if (fitAddon) {
      fitAddon.fit();
    }
  }

  // Connect button handler
  connectBtn.addEventListener('click', () => {
    const host = hostInput.value.trim();
    const port = parseInt(portInput.value) || 22;
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!host || !username || !password) {
      if (tg) {
        tg.showAlert('Please fill in all fields');
      } else {
        alert('Please fill in all fields');
      }
      return;
    }

    connectBtn.disabled = true;
    connectBtn.textContent = 'Connecting...';

    hideConnectForm();
    terminal.write(`Connecting to ${username}@${host}:${port}...\r\n`);

    ws.send(JSON.stringify({
      type: 'connect',
      host: host,
      port: port,
      username: username,
      password: password,
      cols: terminal.cols,
      rows: terminal.rows,
    }));

    // Re-enable button after timeout
    setTimeout(() => {
      connectBtn.disabled = false;
      connectBtn.textContent = 'Connect';
    }, 5000);
  });

  // Mobile keyboard handlers
  document.querySelectorAll('.key-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();

      if (btn.id === 'ctrl-btn') {
        ctrlPressed = !ctrlPressed;
        btn.classList.toggle('active', ctrlPressed);
        terminal.focus();
        return;
      }

      const key = btn.dataset.key;
      if (!key) return;

      let data;
      switch (key) {
        case 'Escape':
          data = '\x1b';
          break;
        case 'Tab':
          data = '\t';
          break;
        case 'ArrowUp':
          data = '\x1b[A';
          break;
        case 'ArrowDown':
          data = '\x1b[B';
          break;
        case 'ArrowRight':
          data = '\x1b[C';
          break;
        case 'ArrowLeft':
          data = '\x1b[D';
          break;
        default:
          return;
      }

      if (ws && ws.readyState === WebSocket.OPEN && isConnected) {
        ws.send(JSON.stringify({
          type: 'input',
          data: btoa(data),
        }));
      }

      terminal.focus();
    });
  });

  // Initialize
  initTerminal();
  connectWebSocket();

  // Handle Telegram back button
  if (tg) {
    tg.BackButton.onClick(() => {
      if (isConnected) {
        tg.showConfirm('Disconnect from server?', (confirmed) => {
          if (confirmed) {
            ws.send(JSON.stringify({ type: 'disconnect' }));
            tg.close();
          }
        });
      } else {
        tg.close();
      }
    });
    tg.BackButton.show();
  }
})();
