import api from './axios'

export const getDashboardStats = () => api.get('/analytics/dashboard')
export const getMessagesOverTime = (days) => api.get('/analytics/messages-over-time', { params: { days } })
export const getContactsOverTime = (days) => api.get('/analytics/contacts-over-time', { params: { days } })
export const getChatsOverTime = (days) => api.get('/analytics/chats-over-time', { params: { days } })
export const getFullAnalytics = (days) => api.get('/analytics/full', { params: { days } })
