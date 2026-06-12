const { WebSocketServer } = require('ws');
const logger = require('./logger');

class WebSocketManager {
  constructor() {
    this.wss = null;
    this.clients = new Set();
  }

  init(server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws, req) => {
      const clientIp = req.socket.remoteAddress;
      logger.info({ ip: clientIp }, 'WebSocket client connected');
      this.clients.add(ws);

      ws.on('message', (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          logger.debug({ type: parsed.type }, 'WebSocket message from client');
          this.emit('message', { ws, data: parsed });
        } catch (e) {
          logger.warn('Invalid WebSocket message');
        }
      });

      ws.on('close', () => {
        logger.info('WebSocket client disconnected');
        this.clients.delete(ws);
      });

      ws.on('error', (err) => {
        logger.error({ err }, 'WebSocket client error');
        this.clients.delete(ws);
      });

      ws.send(JSON.stringify({ type: 'connected', data: { timestamp: new Date().toISOString() } }));
    });

    this.wss.on('error', (err) => {
      logger.error({ err }, 'WebSocket server error');
    });

    logger.info('WebSocket server initialized');
  }

  broadcast(data) {
    const message = JSON.stringify(data);
    let sent = 0;
    this.clients.forEach((client) => {
      if (client.readyState === 1) {
        try {
          client.send(message);
          sent++;
        } catch (e) {
          logger.error({ err: e }, 'Broadcast error');
          this.clients.delete(client);
        }
      } else {
        this.clients.delete(client);
      }
    });
    return sent;
  }

  sendTo(ws, data) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(data));
    }
  }

  getClientCount() {
    return this.clients.size;
  }
}

const wsManager = new WebSocketManager();

module.exports = wsManager;
