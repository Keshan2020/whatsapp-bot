const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
  makeCacheableSignalKeyStore,
  jidNormalizedUser,
  isJidGroup,
  downloadContentFromMessage,
  getAggregateVotesInPollMessage,
} = require('@whiskeysockets/baileys');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');
const logger = require('./logger');
const connectionManager = require('./connection');
const wsManager = require('./ws');
const { buildMessagePayload, isGroupMessage, isFromMe, normalizeJid } = require('./message');
const { downloadMedia, getMediaUrl, getMimeType } = require('./media');

const SESSION_DIR = path.resolve(process.env.SESSION_DIR || './whatsapp_session');
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';
const axios = require('axios');

let sock = null;
let startTime = null;
let _onMessageCallback = null;
let _onQrCallback = null;

function ensureSessionDir() {
  if (!fs.existsSync(SESSION_DIR)) {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  }
}

async function initWhatsApp(onMessageCallback, onQrCallback) {
  _onMessageCallback = onMessageCallback;
  _onQrCallback = onQrCallback;
  ensureSessionDir();
  startTime = new Date();
  const { version } = await fetchLatestBaileysVersion();
  logger.info({ version }, 'Using Baileys version');

  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

  sock = makeWASocket({
    version,
    logger,
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    browser: Browsers.macOS('Chrome'),
    syncFullHistory: false,
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 30000,
    markOnlineOnConnect: true,
    generateHighQualityLinkPreview: true,
    emitOwnEvents: false,
    fireInitQueries: true,
    shouldIgnoreJid: () => false,
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        const qrDataUrl = await qrcode.toDataURL(qr);
        connectionManager.update({ qrCode: qrDataUrl });
        if (onQrCallback) onQrCallback(qrDataUrl);
        wsManager.broadcast({ type: 'qr', data: { qr: qrDataUrl } });
        logger.info('QR code generated');
      } catch (err) {
        logger.error({ err }, 'QR generation failed');
      }
    }

    if (connection === 'open') {
      connectionManager.resetReconnect();
      connectionManager.update({
        connected: true,
        qrCode: null,
        lastConnectedAt: new Date().toISOString(),
        lastDisconnectedAt: null,
        phone: sock.user?.id?.split(':')[0] || sock.user?.id || 'Unknown',
      });
      wsManager.broadcast({ type: 'connection', data: { status: 'connected', phone: connectionManager.get().phone } });
      logger.info({ phone: connectionManager.get().phone }, 'WhatsApp connected');

      await sendRegistration();
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = connectionManager.shouldReconnect(lastDisconnect?.error);

      connectionManager.update({
        connected: false,
        lastDisconnectedAt: new Date().toISOString(),
      });

      wsManager.broadcast({
        type: 'connection',
        data: { status: 'disconnected', code: statusCode, shouldReconnect },
      });

      logger.warn({ statusCode, shouldReconnect, attempt: connectionManager.status.reconnectAttempts + 1 }, 'WhatsApp disconnected');

      if (statusCode === 401) {
        logger.error('Session expired or logged out. Delete session and re-pair.');
        connectionManager.update({ qrCode: null, phone: null });
      }

      if (shouldReconnect) {
        connectionManager.incrementReconnect();
        const delay = connectionManager.getBackoffDelay();
        logger.info({ delay, attempt: connectionManager.status.reconnectAttempts }, 'Reconnecting...');
        setTimeout(() => initWhatsApp(onMessageCallback, onQrCallback), delay);
      } else {
        logger.error('Auto-reconnect disabled. Manual intervention required.');
      }
    }
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    for (const msg of messages) {
      try {
        if (isFromMe(msg)) continue;
        if (!msg.message) continue;

        const participant = msg.key.participant || msg.key.remoteJid;
        const isGroup = isGroupMessage(msg.key.remoteJid);

        let groupMetadata = null;
        if (isGroup) {
          try {
            groupMetadata = await sock.groupMetadata(msg.key.remoteJid);
          } catch (e) {
            logger.warn({ jid: msg.key.remoteJid }, 'Could not fetch group metadata');
          }
        }

        let mediaInfo = null;
        const messageType = getMessageType(msg.message);
        const hasMedia = ['image', 'video', 'audio', 'voice', 'document', 'sticker'].includes(messageType);

        if (hasMedia) {
          try {
            const timestamp = Date.now();
            const safeName = `${timestamp}_${msg.key.id}.bin`;
            mediaInfo = await downloadMedia(msg, safeName);
          } catch (e) {
            logger.error({ err: e, jid: msg.key.remoteJid }, 'Media download failed');
          }
        }

        const payload = buildMessagePayload(msg, groupMetadata);
        if (mediaInfo) {
          payload.media_path = mediaInfo.filePath;
          payload.media_size = mediaInfo.fileSize;
          payload.media_mime = mediaInfo.mimeType;
          payload.media_name = mediaInfo.fileName;
        }

        if (msg.message?.audioMessage) {
          payload.is_voice = msg.message.audioMessage.ptt === true;
          payload.audio_duration = msg.message.audioMessage.seconds || 0;
        }

        connectionManager.cacheMessage(msg.key.id, payload);
        wsManager.broadcast({ type: 'message', data: payload });

        logger.info({ wa_id: payload.wa_id, type: messageType, is_group: isGroup }, 'Message received');

        if (onMessageCallback) {
          onMessageCallback(payload).catch(err => {
            logger.error({ err }, 'Failed to forward message to backend');
          });
        }

        try {
          await sock.readMessages([msg.key]);
        } catch (e) {
          logger.debug({ err: e }, 'Failed to send read receipt');
        }

        if (!isGroup && !isFromMe(msg)) {
          try {
            await sock.sendPresenceUpdate('composing', msg.key.remoteJid);
            setTimeout(async () => {
              try {
                await sock.sendPresenceUpdate('paused', msg.key.remoteJid);
              } catch (e) { /* ignore */ }
            }, 1000);
          } catch (e) {
            logger.debug({ err: e }, 'Failed to send typing indicator');
          }
        }
      } catch (e) {
        logger.error({ err: e, msgId: msg.key?.id }, 'Error processing message');
      }
    }
  });

  sock.ev.on('messages.update', (updates) => {
    for (const update of updates) {
      try {
        const status = update.status;
        const statusMap = {
          1: 'sent',
          2: 'delivered',
          3: 'read',
        };
        wsManager.broadcast({
          type: 'message_status',
          data: {
            message_id: update.key?.id,
            wa_id: update.key?.remoteJid,
            status: statusMap[status] || 'unknown',
            timestamp: new Date().toISOString(),
          },
        });
      } catch (e) {
        logger.error({ err: e }, 'Error processing message update');
      }
    }
  });

  sock.ev.on('presence.update', (update) => {
    wsManager.broadcast({ type: 'presence', data: update });
  });

  sock.ev.on('contacts.upsert', (contacts) => {
    for (const contact of contacts) {
      const waId = contact.id;
      connectionManager.cacheContact(waId, contact);
      wsManager.broadcast({ type: 'contact', data: { wa_id: waId, name: contact.name || contact.notify || waId } });
      logger.debug({ wa_id: waId, name: contact.name }, 'Contact synced');
    }
  });

  sock.ev.on('groups.upsert', (groups) => {
    for (const group of groups) {
      wsManager.broadcast({ type: 'group', data: { jid: group.id, subject: group.subject, action: 'upsert' } });
      logger.info({ jid: group.id, name: group.subject }, 'Group upserted');
    }
  });

  sock.ev.on('group-participants.update', (update) => {
    wsManager.broadcast({ type: 'group_participants', data: update });
  });

  sock.ev.on('messages.delete', (deleteData) => {
    wsManager.broadcast({ type: 'message_delete', data: deleteData });
  });

  logger.info('WhatsApp client initialized');
  return sock;
}

async function sendRegistration() {
  try {
    await axios.post(`${BACKEND_URL}/api/v1/whatsapp/register`, {
      phone: connectionManager.get().phone,
      platform: sock.user?.platform || 'unknown',
      device_info: JSON.stringify({
        browser: Browsers.macOS('Chrome'),
        version: sock.user?.id || 'unknown',
      }),
      session_id: path.basename(SESSION_DIR),
    }, { timeout: 10000 }).catch(() => {});
  } catch (e) {
    logger.debug('Backend registration skipped');
  }
}

async function sendMessage(waId, content, type = 'text', options = {}) {
  if (!sock) throw new Error('WhatsApp not initialized');
  if (!connectionManager.isConnected()) throw new Error('WhatsApp not connected');

  try {
    const jid = normalizeJid(waId);
    let msgContent;

    switch (type) {
      case 'text':
        msgContent = { text: content };
        break;
      case 'image':
        msgContent = {
          image: { url: content },
          caption: options.caption || '',
        };
        break;
      case 'video':
        msgContent = {
          video: { url: content },
          caption: options.caption || '',
        };
        break;
      case 'audio':
        msgContent = {
          audio: { url: content },
          ptt: options.ptt || false,
        };
        break;
      case 'document':
        msgContent = {
          document: { url: content },
          fileName: options.fileName || 'document',
          caption: options.caption || '',
          mimetype: options.mimetype || 'application/octet-stream',
        };
        break;
      case 'sticker':
        msgContent = { sticker: { url: content } };
        break;
      case 'location':
        msgContent = {
          location: {
            degreesLatitude: options.latitude || 0,
            degreesLongitude: options.longitude || 0,
          },
        };
        break;
      case 'contact':
        msgContent = {
          contacts: {
            displayName: options.contactName || 'Contact',
            contacts: [{ vcard: content }],
          },
        };
        break;
      case 'poll':
        msgContent = {
          poll: {
            name: options.pollName || 'Poll',
            values: options.pollOptions || ['Yes', 'No'],
            selectableCount: options.selectableCount || 1,
          },
        };
        break;
      case 'reaction':
        msgContent = {
          react: {
            text: content,
            key: options.quotedMessageKey || null,
          },
        };
        break;
      default:
        msgContent = { text: content };
    }

    if (options.quotedMessageId) {
      msgContent.quoted = { key: { id: options.quotedMessageId, remoteJid: jid } };
    }

    if (options.linkPreview !== false) {
      msgContent.linkPreview = true;
    }

    const result = await sock.sendMessage(jid, msgContent);
    const messageId = result?.key?.id;

    logger.info({ wa_id: waId, type, messageId }, 'Message sent');

    return { success: true, messageId, wa_id: waId, type, status: 'sent' };
  } catch (error) {
    logger.error({ err: error, wa_id: waId, type }, 'Send message failed');
    return { success: false, error: error.message, wa_id: waId, type };
  }
}

async function sendPresence(waId, presence) {
  if (!sock || !connectionManager.isConnected()) return;
  try {
    const jid = normalizeJid(waId);
    await sock.sendPresenceUpdate(presence, jid);
  } catch (e) {
    logger.debug({ err: e }, 'Presence update failed');
  }
}

async function sendTyping(waId) {
  const jid = normalizeJid(waId);
  if (!jid || isGroupMessage(jid)) return;
  try {
    await sock.sendPresenceUpdate('composing', jid);
    setTimeout(async () => {
      try { await sock.sendPresenceUpdate('paused', jid); } catch (e) { /* ignore */ }
    }, 3000);
  } catch (e) {
    logger.debug({ err: e }, 'Typing indicator failed');
  }
}

async function markRead(waId, messageId) {
  if (!sock || !connectionManager.isConnected()) return;
  try {
    const jid = normalizeJid(waId);
    const key = { remoteJid: jid, id: messageId, fromMe: false };
    await sock.readMessages([key]);
  } catch (e) {
    logger.debug({ err: e }, 'Read receipt failed');
  }
}

async function fetchContacts() {
  if (!sock) return [];
  try {
    const contacts = Object.values(sock.store?.contacts || {});
    const waContacts = contacts
      .filter(c => c.id && c.id.includes('@s.whatsapp.net') && !c.id.includes('status@broadcast'))
      .map(c => ({
        wa_id: c.id,
        name: c.name || c.notify || c.verifiedName || c.id.split('@')[0],
        push_name: c.notify || '',
        short_name: c.short || '',
      }));
    logger.info({ count: waContacts.length }, 'Contacts fetched');
    return waContacts;
  } catch (e) {
    logger.error({ err: e }, 'Failed to fetch contacts');
    return [];
  }
}

async function fetchGroups() {
  if (!sock) return [];
  try {
    const groups = await sock.groupFetchAllParticipating();
    const groupList = Object.entries(groups).map(([jid, metadata]) => ({
      jid,
      subject: metadata.subject,
      subjectOwner: metadata.subjectOwner,
      subjectTime: metadata.subjectTime,
      size: metadata.participants?.length || 0,
      desc: metadata.desc || '',
      descId: metadata.descId,
      creation: metadata.creation,
      owner: metadata.owner,
    }));
    logger.info({ count: groupList.length }, 'Groups fetched');
    return groupList;
  } catch (e) {
    logger.error({ err: e }, 'Failed to fetch groups');
    return [];
  }
}

async function getGroupMetadata(jid) {
  if (!sock) return null;
  try {
    return await sock.groupMetadata(jid);
  } catch (e) {
    logger.error({ err: e }, 'Failed to get group metadata');
    return null;
  }
}

async function logout() {
  if (!sock) return;
  try {
    sock.ev.removeAllListeners('connection.update');
    sock.ev.removeAllListeners('creds.update');
    sock.ev.removeAllListeners('messages.upsert');
    sock.ev.removeAllListeners('messages.update');
    sock.ev.removeAllListeners('presence.update');
    sock.ev.removeAllListeners('contacts.upsert');
    sock.ev.removeAllListeners('groups.upsert');
    sock.ev.removeAllListeners('group-participants.update');
    sock.ev.removeAllListeners('messages.delete');
    await sock.logout();
    sock = null;

    if (fs.existsSync(SESSION_DIR)) {
      fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    }

    connectionManager.update({
      connected: false,
      qrCode: null,
      phone: null,
      battery: null,
      isCharging: false,
      platform: null,
      deviceInfo: null,
      lastConnectedAt: null,
      lastDisconnectedAt: new Date().toISOString(),
    });

    logger.info('Logged out and session deleted');
  } catch (e) {
    logger.error({ err: e }, 'Logout failed');
  }
}

function pinoLogger() {
  return require('pino')({
    level: process.env.LOG_LEVEL || 'info',
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l',
        ignore: 'pid,hostname',
      },
    },
  });
}

function getMessageType(message) {
  if (!message) return 'unknown';
  const m = message?.message || message;
  if (m.conversation || m.extendedTextMessage) return 'text';
  if (m.imageMessage) return 'image';
  if (m.videoMessage) return 'video';
  if (m.audioMessage) return m.audioMessage.ptt ? 'voice' : 'audio';
  if (m.documentMessage) return 'document';
  if (m.stickerMessage) return 'sticker';
  if (m.contactMessage) return 'contact';
  if (m.locationMessage || m.liveLocationMessage) return 'location';
  if (m.buttonsResponseMessage) return 'button';
  if (m.listResponseMessage) return 'list';
  if (m.reactionMessage) return 'reaction';
  return 'unknown';
}

function getStatus() {
  return {
    ...connectionManager.get(),
    uptime: startTime ? Math.floor((Date.now() - startTime.getTime()) / 1000) : 0,
    wsClients: wsManager.getClientCount(),
  };
}

async function restart() {
  await logout();
  connectionManager.resetReconnect();
  setTimeout(() => initWhatsApp(_onMessageCallback, _onQrCallback), 2000);
}

module.exports = {
  initWhatsApp,
  sendMessage,
  sendPresence,
  sendTyping,
  markRead,
  fetchContacts,
  fetchGroups,
  getGroupMetadata,
  logout,
  getStatus,
  restart,
};
