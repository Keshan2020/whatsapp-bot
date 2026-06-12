import api from './axios'

export const getUsers = (params) => api.get('/users/', { params })
export const getUser = (id) => api.get(`/users/${id}`)
export const createUser = (data) => api.post('/users/', data)
export const updateUser = (id, data) => api.put(`/users/${id}`, data)
export const deleteUser = (id) => api.delete(`/users/${id}`)
export const updateUserRole = (id, role) => api.put(`/users/${id}`, { role })
export const deactivateUser = (id) => api.post(`/users/${id}/deactivate`)
export const activateUser = (id) => api.post(`/users/${id}/activate`)