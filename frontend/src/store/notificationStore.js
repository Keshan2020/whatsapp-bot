import { create } from 'zustand'
import { getNotifications, markNotificationRead, markAllNotificationsRead } from '../api/notifications'

const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,

  fetchNotifications: async (params = {}) => {
    set({ isLoading: true })
    try {
      const response = await getNotifications(params)
      set({
        notifications: response.data.items,
        unreadCount: response.data.unread_count || 0,
        isLoading: false,
      })
    } catch (error) {
      set({ isLoading: false, error: error.message })
    }
  },

  fetchUnreadCount: async () => {
    try {
      const response = await getNotifications({ unread_only: true, limit: 100 })
      set({ unreadCount: response.data.total || 0 })
    } catch (error) {
      console.error('Failed to fetch unread count:', error)
    }
  },

  markAsRead: async (id) => {
    try {
      await markNotificationRead(id)
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, is_read: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }))
    } catch (error) {
      console.error('Failed to mark notification as read:', error)
    }
  },

  markAllAsRead: async () => {
    try {
      await markAllNotificationsRead()
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
        unreadCount: 0,
      }))
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error)
    }
  },

  addNotification: (notification) => {
    set((state) => ({
      notifications: [notification, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    }))
  },

  clearError: () => set({ error: null }),
}))

export default useNotificationStore