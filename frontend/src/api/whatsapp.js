import api from './axios'

export const getWhatsAppStatus = () => api.get('/whatsapp/status')
export const getQRCode = () => api.get('/whatsapp/qr')
export const sendMessage = (wa_id, content, message_type = 'text') =>
  api.post('/whatsapp/send', null, { params: { wa_id, content, message_type } })
export const sendMedia = (wa_id, media_url, media_type, caption) =>
  api.post('/whatsapp/send-media', null, { params: { wa_id, media_url, media_type, caption } })
export const whatsappLogout = () => api.post('/whatsapp/logout')
