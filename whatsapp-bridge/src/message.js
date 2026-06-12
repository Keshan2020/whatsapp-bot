const logger = require('./logger');
const { getMimeType, getMediaDuration, isVoiceMessage } = require('./media');

function extractMessageContent(message) {
  if (!message) return '';
  const m = message?.message || message;
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage?.caption) return m.imageMessage.caption;
  if (m.videoMessage?.caption) return m.videoMessage.caption;
  if (m.documentMessage?.caption) return m.documentMessage.caption;
  if (m.audioMessage) return isVoiceMessage(m) ? '[Voice Message]' : '[Audio]';
  if (m.stickerMessage) return '[Sticker]';
  if (m.contactMessage) return `[Contact: ${m.contactMessage.displayName || ''}]`;
  if (m.locationMessage) return '[Location]';
  if (m.liveLocationMessage) return '[Live Location]';
  if (m.buttonsResponseMessage) return m.buttonsResponseMessage.selectedButtonId || '[Button Response]';
  if (m.listResponseMessage?.singleSelectReply?.selectedRowId) return m.listResponseMessage.singleSelectReply.selectedRowId;
  if (m.orderMessage) return '[Order]';
  if (m.productMessage) return '[Product]';
  if (m.pollCreationMessage) return `[Poll: ${m.pollCreationMessage.name || ''}]`;
  if (m.pollUpdateMessage) return '[Poll Vote]';
  if (m.reactionMessage) return '[Reaction]';
  if (m.protocolMessage) return '[Protocol]';
  if (m.eventMessage) return '[Event]';
  if (m.ephemeralMessage?.message) return extractMessageContent(m.ephemeralMessage.message);
  if (m.viewOnceMessage?.message) return extractMessageContent(m.viewOnceMessage.message);
  if (m.documentWithCaptionMessage?.message) return extractMessageContent(m.documentWithCaptionMessage.message);
  return '[Unknown]';
}

function getMessageType(message) {
  if (!message) return 'unknown';
  const m = message?.message || message;
  if (m.conversation || m.extendedTextMessage) return 'text';
  if (m.imageMessage) return 'image';
  if (m.videoMessage) return 'video';
  if (m.audioMessage) return isVoiceMessage(m) ? 'voice' : 'audio';
  if (m.documentMessage) return 'document';
  if (m.stickerMessage) return 'sticker';
  if (m.contactMessage) return 'contact';
  if (m.locationMessage || m.liveLocationMessage) return 'location';
  if (m.buttonsResponseMessage) return 'button';
  if (m.listResponseMessage) return 'list';
  if (m.orderMessage) return 'order';
  if (m.productMessage) return 'product';
  if (m.pollCreationMessage || m.pollUpdateMessage) return 'poll';
  if (m.reactionMessage) return 'reaction';
  if (m.protocolMessage) return 'protocol';
  if (m.eventMessage) return 'event';
  if (m.ephemeralMessage?.message) return getMessageType(m.ephemeralMessage.message);
  if (m.viewOnceMessage?.message) return getMessageType(m.viewOnceMessage.message);
  return 'unknown';
}

function isGroupMessage(jid) {
  return jid ? jid.includes('@g.us') : false;
}

function isBroadcastMessage(jid) {
  return jid ? jid.includes('@broadcast') : false;
}

function isStatusMessage(jid) {
  return jid ? jid.includes('@s.whatsapp.net') && jid === 'status@broadcast' : false;
}

function extractGroupMetadata(jid, groupMetadata) {
  if (!jid || !isGroupMessage(jid)) return null;
  return {
    groupJid: jid,
    groupName: groupMetadata?.subject || 'Unknown Group',
    groupOwner: groupMetadata?.owner || null,
    groupSize: groupMetadata?.participants?.length || 0,
  };
}

function normalizeJid(waId) {
  if (!waId) return null;
  if (waId.includes('@')) {
    if (waId.endsWith('@s.whatsapp.net') || waId.endsWith('@g.us') || waId.endsWith('@broadcast')) return waId;
    return `${waId.split('@')[0]}@s.whatsapp.net`;
  }
  return `${waId}@s.whatsapp.net`;
}

function isFromMe(message) {
  return message?.key?.fromMe === true;
}

function buildMessagePayload(msg, groupMetadata = null) {
  const waId = msg.key.remoteJid;
  const fromMe = isFromMe(msg);
  const messageContent = extractMessageContent(msg.message);
  const messageType = getMessageType(msg.message);
  const mimeType = getMimeType(msg.message);
  const mediaDuration = getMediaDuration(msg.message);
  const isVoice = isVoiceMessage(msg.message);
  const isGroup = isGroupMessage(waId);
  const sender = isGroup ? (msg.key.participant || waId) : waId;

  const payload = {
    wa_id: waId,
    sender,
    from_me: fromMe,
    content: messageContent,
    type: messageType,
    mime_type: mimeType,
    media_duration: mediaDuration,
    is_voice: isVoice,
    is_group: isGroup,
    message_id: msg.key.id,
    push_name: msg.pushName || '',
    participant: msg.key.participant || null,
    timestamp: msg.messageTimestamp || Math.floor(Date.now() / 1000),
    status: 'received',
  };

  if (isGroup && groupMetadata) {
    payload.group_metadata = extractGroupMetadata(waId, groupMetadata);
  }

  if (msg.message?.imageMessage) {
    payload.caption = msg.message.imageMessage.caption || '';
    payload.width = msg.message.imageMessage.width || null;
    payload.height = msg.message.imageMessage.height || null;
  }
  if (msg.message?.videoMessage) {
    payload.caption = msg.message.videoMessage.caption || '';
    payload.width = msg.message.videoMessage.width || null;
    payload.height = msg.message.videoMessage.height || null;
  }
  if (msg.message?.documentMessage) {
    payload.caption = msg.message.documentMessage.caption || '';
    payload.file_name = msg.message.documentMessage.fileName || '';
    payload.file_size = msg.message.documentMessage.fileLength || null;
  }
  if (msg.message?.locationMessage) {
    payload.latitude = msg.message.locationMessage.degreesLatitude || null;
    payload.longitude = msg.message.locationMessage.degreesLongitude || null;
  }
  if (msg.message?.contactMessage) {
    payload.contact_name = msg.message.contactMessage.displayName || '';
    payload.contact_vcard = msg.message.contactMessage.vcard || '';
  }

  if (msg.quotedMessageId) {
    payload.quoted_message_id = msg.quotedMessageId;
  }

  return payload;
}

module.exports = {
  extractMessageContent,
  getMessageType,
  isGroupMessage,
  isBroadcastMessage,
  isStatusMessage,
  extractGroupMetadata,
  normalizeJid,
  isFromMe,
  buildMessagePayload,
};
