import api from './axios'

export const getHealth = () => api.get('/health/')
export const getSystemHealth = () => api.get('/health/system')
export const getDbHealth = () => api.get('/health/db')
export const getOllamaHealth = () => api.get('/health/ollama')
