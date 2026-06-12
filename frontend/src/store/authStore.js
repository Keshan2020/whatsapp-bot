import { create } from 'zustand'
import { login as apiLogin, getMe, register as apiRegister } from '../api/auth'

const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('access_token'),
  isLoading: false,
  error: null,

  login: async (username, password) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiLogin(username, password)
      localStorage.setItem('access_token', response.data.access_token)
      localStorage.setItem('refresh_token', response.data.refresh_token)
      const meResponse = await getMe()
      set({ user: meResponse.data, isAuthenticated: true, isLoading: false })
      return true
    } catch (error) {
      set({
        isLoading: false,
        error: error.response?.data?.detail || 'Login failed',
      })
      return false
    }
  },

  register: async (data) => {
    set({ isLoading: true, error: null })
    try {
      await apiRegister(data)
      set({ isLoading: false })
      return true
    } catch (error) {
      set({
        isLoading: false,
        error: error.response?.data?.detail || 'Registration failed',
      })
      return false
    }
  },

  fetchUser: async () => {
    try {
      const response = await getMe()
      set({ user: response.data, isAuthenticated: true })
    } catch {
      set({ user: null, isAuthenticated: false })
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    }
  },

  logout: () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    set({ user: null, isAuthenticated: false })
  },

  clearError: () => set({ error: null }),
}))

export default useAuthStore
