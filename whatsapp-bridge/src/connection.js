const NodeCache = require('node-cache');
const logger = require('./logger');

class ConnectionManager {
  constructor() {
    this.status = {
      connected: false,
      qrCode: null,
      phone: null,
      battery: null,
      isCharging: false,
      platform: null,
      deviceInfo: null,
      lastConnectedAt: null,
      lastDisconnectedAt: null,
      reconnectAttempts: 0,
      maxReconnectAttempts: parseInt(process.env.MAX_RECONNECT_ATTEMPTS || '10'),
      reconnectInterval: parseInt(process.env.RECONNECT_INTERVAL || '5000'),
    };
    this.msgCache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
    this.contactCache = new NodeCache({ stdTTL: 600, checkperiod: 120 });
    this.handlers = {};
  }

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
    return () => {
      this.handlers[event] = this.handlers[event].filter(h => h !== handler);
    };
  }

  emit(event, data) {
    const handlers = this.handlers[event] || [];
    handlers.forEach(h => {
      try { h(data); } catch (e) { logger.error({ err: e }, `Handler error for event ${event}`); }
    });
  }

  update(partial) {
    Object.assign(this.status, partial);
    this.emit('status.update', { ...this.status });
  }

  get() {
    return { ...this.status };
  }

  isConnected() {
    return this.status.connected;
  }

  incrementReconnect() {
    this.status.reconnectAttempts++;
    this.emit('reconnect.count', this.status.reconnectAttempts);
  }

  resetReconnect() {
    this.status.reconnectAttempts = 0;
  }

  shouldReconnect(lastDisconnectError) {
    if (this.status.reconnectAttempts >= this.status.maxReconnectAttempts) {
      logger.error('Max reconnect attempts reached');
      return false;
    }
    const statusCode = lastDisconnectError?.output?.statusCode;
    if (statusCode === 401) {
      logger.warn('Logged out (401), not reconnecting');
      return false;
    }
    if (statusCode === 403) {
      logger.warn('Blocked (403), not reconnecting');
      return false;
    }
    return true;
  }

  getBackoffDelay() {
    const base = this.status.reconnectInterval;
    const attempts = Math.min(this.status.reconnectAttempts, 8);
    return Math.min(base * Math.pow(1.5, attempts), 120000);
  }

  cacheMessage(key, value) {
    this.msgCache.set(key, value);
  }

  getCachedMessage(key) {
    return this.msgCache.get(key);
  }

  cacheContact(waId, data) {
    this.contactCache.set(waId, data);
  }

  getCachedContact(waId) {
    return this.contactCache.get(waId);
  }
}

const connectionManager = new ConnectionManager();

module.exports = connectionManager;
