import api from './axios'

export const getActivityLogs = (params) => api.get('/activity-logs/', { params })
export const getActivityLog = (id) => api.get(`/activity-logs/${id}`)
export const getErrorSummary = (days) => api.get('/activity-logs/errors/summary', { params: { days } })
