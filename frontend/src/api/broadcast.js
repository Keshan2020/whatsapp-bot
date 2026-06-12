import api from './axios'

export const getBroadcasts = (params) => api.get('/broadcasts/', { params })
export const getBroadcast = (id) => api.get(`/broadcasts/${id}`)
export const createBroadcast = (data) => api.post('/broadcasts/', data)
export const updateBroadcast = (id, data) => api.put(`/broadcasts/${id}`, data)
export const sendBroadcast = (id) => api.post(`/broadcasts/${id}/send`)
export const deleteBroadcast = (id) => api.delete(`/broadcasts/${id}`)
export const getBroadcastRecipients = (id) => api.get(`/broadcasts/${id}/recipients`)
