const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const {
  getStatus,
  sendMessage,
  sendMediaMessage,
  logout,
  fetchContacts,
  fetchGroups,
  getGroupMetadata,
  restart,
} = require('./whatsapp');
const logger = require('./logger');
const connectionManager = require('./connection');

router.get('/status', (req, res) => {
  res.json(getStatus());
});

router.get('/connection', (req, res) => {
  res.json(connectionManager.get());
});

router.get('/qr', (req, res) => {
  const status = connectionManager.get();
  if (status.qrCode) {
    res.json({ qrCode: status.qrCode });
  } else if (status.connected) {
    res.json({ qrCode: null, message: 'Already connected', phone: status.phone });
  } else {
    res.json({ qrCode: null, message: 'QR not available, waiting for connection...' });
  }
});

router.post('/send', async (req, res) => {
  try {
    const { wa_id, content, type, ...options } = req.body;
    if (!wa_id || !content) {
      return res.status(400).json({ error: 'wa_id and content are required' });
    }
    const result = await sendMessage(wa_id, content, type || 'text', options);
    if (!result.success) {
      return res.status(502).json(result);
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/send-media', async (req, res) => {
  try {
    const { wa_id, media_url, media_type, caption, ...options } = req.body;
    if (!wa_id || !media_url || !media_type) {
      return res.status(400).json({ error: 'wa_id, media_url, and media_type are required' });
    }
    const result = await sendMessage(wa_id, media_url, media_type, { caption, ...options });
    if (!result.success) {
      return res.status(502).json(result);
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/typing', async (req, res) => {
  try {
    const { wa_id, presence } = req.body;
    if (!wa_id) return res.status(400).json({ error: 'wa_id required' });
    const { sendPresence } = require('./whatsapp');
    await sendPresence(wa_id, presence || 'composing');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/read', async (req, res) => {
  try {
    const { wa_id, message_id } = req.body;
    if (!wa_id || !message_id) return res.status(400).json({ error: 'wa_id and message_id required' });
    const { markRead } = require('./whatsapp');
    await markRead(wa_id, message_id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/logout', async (req, res) => {
  try {
    await logout();
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/restart', async (req, res) => {
  try {
    const { restart } = require('./whatsapp');
    await restart();
    res.json({ success: true, message: 'Restarting...' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/contacts', async (req, res) => {
  try {
    const contacts = await fetchContacts();
    res.json({ contacts, count: contacts.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/groups', async (req, res) => {
  try {
    const groups = await fetchGroups();
    res.json({ groups, count: groups.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/groups/:jid', async (req, res) => {
  try {
    const metadata = await getGroupMetadata(req.params.jid);
    if (!metadata) return res.status(404).json({ error: 'Group not found' });
    res.json(metadata);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/media/:filename', (req, res) => {
  const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || './media');
  const filename = path.basename(req.params.filename);
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  if (!/^[\w\-.]+$/.test(filename)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const filePath = path.join(MEDIA_DIR, filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

router.get('/reconnect-count', (req, res) => {
  res.json({ attempts: connectionManager.status.reconnectAttempts });
});

router.post('/clear-cache', (req, res) => {
  connectionManager.msgCache.flushAll();
  connectionManager.contactCache.flushAll();
  res.json({ success: true, message: 'Cache cleared' });
});

module.exports = router;
