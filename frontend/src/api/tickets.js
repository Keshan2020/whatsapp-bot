import api from './axios'

export const getTickets = (params) => api.get('/tickets/', { params })
export const getTicket = (id) => api.get(`/tickets/${id}`)
export const createTicket = (data) => api.post('/tickets/', data)
export const updateTicket = (id, data) => api.put(`/tickets/${id}`, data)
export const getTicketMessages = (id) => api.get(`/tickets/${id}/messages`)
export const addTicketMessage = (id, data) => api.post(`/tickets/${id}/messages`, data)
