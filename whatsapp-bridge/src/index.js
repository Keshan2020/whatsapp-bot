require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { initWhatsApp, getStatus, sendMessage } = require('./whatsapp');
const apiRoutes = require('./api');
const wsManager = require('./ws');
const logger = require('./logger');
const connectionManager = require('./connection');
const { normalizeJid, isGroupMessage } = require('./message');

const PORT = process.env.PORT || 3001;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';
const axios = require('axios');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.use('/api', apiRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', connected: connectionManager.isConnected() });
});

app.get('/status', (req, res) => {
  res.json(getStatus());
});

app.get('/qr', (req, res) => {
  const status = connectionManager.get();
  if (status.qrCode) {
    res.json({ qrCode: status.qrCode });
  } else if (status.connected) {
    res.json({ qrCode: null, message: 'Already connected', phone: status.phone });
  } else {
    res.json({ qrCode: null, message: 'QR not available' });
  }
});

app.post('/send', async (req, res) => {
  try {
    const { wa_id, content, type, ...options } = req.body;
    if (!wa_id || !content) {
      return res.status(400).json({ error: 'wa_id and content are required' });
    }
    const result = await sendMessage(wa_id, content, type || 'text', options);
    if (!result.success) return res.status(502).json(result);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/logout', async (req, res) => {
  try {
    const { logout } = require('./whatsapp');
    await logout();
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

async function forwardToBackend(data) {
  try {
    await axios.post(`${BACKEND_URL}/api/v1/whatsapp/webhook`, data, {
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    logger.error({ err: error?.message, status: error?.response?.status }, 'Failed to forward to backend');
  }
}

async function checkBackendAI(waId, content, context) {
  try {
    const response = await axios.post(`${BACKEND_URL}/api/v1/ai/reply`, {
      wa_id: waId,
      content: content,
      context: context || {},
    }, { timeout: 15000 });

    if (response.data?.reply) {
      const result = await sendMessage(waId, response.data.reply, 'text');
      if (result.success) {
        logger.info({ wa_id: waId, reply: response.data.reply?.substring(0, 50) }, 'AI reply sent');
      }
    }
    return response.data;
  } catch (error) {
    logger.debug({ err: error?.message }, 'AI reply not available');
    return null;
  }
}

connectionManager.on('status.update', (status) => {
  wsManager.broadcast({ type: 'status', data: status });
});

wsManager.init(server);

server.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT, backend: BACKEND_URL }, 'WhatsApp bridge starting');

  const dataDir = path.resolve(process.env.MEDIA_DIR || './media');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  initWhatsApp(forwardToBackend, (qrDataUrl) => {
    logger.info('QR code generated for pairing');
  });
});
