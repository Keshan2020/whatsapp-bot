const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { v4: uuidv4 } = require('uuid');
const logger = require('./logger');

const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || './media');

if (!fs.existsSync(MEDIA_DIR)) {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/3gpp': '.3gp',
  'audio/mp4': '.m4a',
  'audio/mpeg': '.mp3',
  'audio/ogg': '.ogg',
  'audio/ogg; codecs=opus': '.ogg',
  'audio/webm': '.webm',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'text/plain': '.txt',
};

async function downloadMedia(message, filename) {
  let mediaKey;
  let mediaType;

  const msg = message?.message || message;

  if (msg.imageMessage) { mediaKey = 'imageMessage'; mediaType = 'image'; }
  else if (msg.videoMessage) { mediaKey = 'videoMessage'; mediaType = 'video'; }
  else if (msg.audioMessage) { mediaKey = 'audioMessage'; mediaType = 'audio'; }
  else if (msg.documentMessage) { mediaKey = 'documentMessage'; mediaType = 'document'; }
  else if (msg.stickerMessage) { mediaKey = 'stickerMessage'; mediaType = 'sticker'; }
  else return null;

  const stream = await downloadContentFromMessage(msg[mediaKey], mediaType);
  const ext = MIME_EXTENSIONS[msg[mediaKey]?.mimetype] || path.extname(filename || '') || '.bin';
  const safeName = filename || `${uuidv4()}${ext}`;
  const filePath = path.join(MEDIA_DIR, safeName);

  const writeStream = fs.createWriteStream(filePath);
  for await (const chunk of stream) {
    writeStream.write(chunk);
  }
  writeStream.end();

  await new Promise((resolve, reject) => {
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });

  const stats = fs.statSync(filePath);
  logger.info({ file: safeName, size: stats.size }, 'Media downloaded');

  return {
    filePath,
    fileName: safeName,
    mimeType: msg[mediaKey]?.mimetype || 'application/octet-stream',
    fileSize: stats.size,
    ext,
    mediaType,
  };
}

async function getMediaUrl(message) {
  if (!message) return null;
  const msg = message?.message || message;
  if (msg.imageMessage?.url) return msg.imageMessage.url;
  if (msg.videoMessage?.url) return msg.videoMessage.url;
  if (msg.audioMessage?.url) return msg.audioMessage.url;
  if (msg.documentMessage?.url) return msg.documentMessage.url;
  return null;
}

function getMimeType(message) {
  if (!message) return null;
  const msg = message?.message || message;
  if (msg.imageMessage?.mimetype) return msg.imageMessage.mimetype;
  if (msg.videoMessage?.mimetype) return msg.videoMessage.mimetype;
  if (msg.audioMessage?.mimetype) return msg.audioMessage.mimetype;
  if (msg.documentMessage?.mimetype) return msg.documentMessage.mimetype;
  if (msg.stickerMessage?.mimetype) return msg.stickerMessage.mimetype;
  return null;
}

function getMediaDuration(message) {
  if (!message) return null;
  const msg = message?.message || message;
  if (msg.audioMessage?.seconds) return msg.audioMessage.seconds;
  if (msg.videoMessage?.seconds) return msg.videoMessage.seconds;
  return null;
}

function isVoiceMessage(message) {
  if (!message) return false;
  const msg = message?.message || message;
  return !!(msg.audioMessage && (msg.audioMessage.ptt === true || msg.audioMessage.seconds > 0));
}

function cleanupMedia(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      logger.info({ file: filePath }, 'Media file cleaned up');
    }
  } catch (e) {
    logger.error({ err: e }, 'Failed to clean up media');
  }
}

module.exports = {
  downloadMedia,
  getMediaUrl,
  getMimeType,
  getMediaDuration,
  isVoiceMessage,
  cleanupMedia,
  MEDIA_DIR,
};
