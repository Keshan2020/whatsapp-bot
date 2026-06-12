import api from './axios'

export const getAISettings = () => api.get('/ai-settings/')
export const getAISettingsAll = () => api.get('/ai-settings/all')
export const createAISettings = (data) => api.post('/ai-settings/', data)
export const updateAISettings = (id, data) => api.put(`/ai-settings/${id}`, data)
export const activateAISetting = (id) => api.post(`/ai-settings/${id}/activate`)
