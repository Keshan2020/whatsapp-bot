import api from './axios'

export const sendChatMessage = (data) => api.post('/ai/chat', data)
export const sendChatMessageStream = (data) => api.post('/ai/chat/stream', data, { responseType: 'stream' })
export const getAIReply = (chatId) => api.post('/ai/reply', { chat_id: chatId })
export const checkAIHealth = () => api.get('/ai/health')
export const searchMemory = (query) => api.post('/ai/memory/search', { query })
export const getMemoryCount = () => api.get('/ai/memory/count')
export const storeMemory = (data) => api.post('/ai/memory/store', data)
export const clearMemory = () => api.post('/ai/memory/clear')
export const getAvailableModels = () => api.get('/ai/models')
export const getActiveConfig = () => api.get('/ai/config/active')