import api from './axios'

export const getChats = (params) => api.get('/chats/', { params })
export const getChat = (id) => api.get(`/chats/${id}`)
export const getMessages = (chatId, params) => api.get(`/chats/${chatId}/messages`, { params })
export const sendMessageToChat = (chatId, data) => api.post(`/chats/${chatId}/send`, data)
export const generateAIReply = (chatId) => api.post(`/chats/${chatId}/ai-reply`)
export const toggleBot = (chatId, active) => api.post(`/chats/${chatId}/toggle-bot`, null, { params: { active } })
export const closeChat = (chatId) => api.post(`/chats/${chatId}/close`)
export const markAsRead = (chatId) => api.post(`/chats/${chatId}/read`)
export const searchChats = (q, params) => api.get('/chats/search', { params: { q, ...params } })
