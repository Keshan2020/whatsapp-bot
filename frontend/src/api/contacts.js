import api from './axios'

export const getContacts = (params) => api.get('/contacts/', { params })
export const getContact = (id) => api.get(`/contacts/${id}`)
export const updateContact = (id, data) => api.put(`/contacts/${id}`, data)
export const blockContact = (id) => api.post(`/contacts/${id}/block`)
export const unblockContact = (id) => api.post(`/contacts/${id}/unblock`)
