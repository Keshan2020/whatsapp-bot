import { useEffect, useRef, useCallback } from 'react'
import socketService from '../services/socket'
import useNotificationStore from '../store/notificationStore'
import useChatStore from '../store/chatStore'
import useWhatsAppStore from '../store/whatsappStore'

export default function useWebSocket() {
  const cleanupRef = useRef([])
  const typingTimers = useRef(new Map())

  const subscribe = useCallback((event, handler) => {
    const unsub = socketService.on(event, handler)
    cleanupRef.current.push(unsub)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token) return

    const unsubscribes = []

    unsubscribes.push(socketService.on('new_message', (data) => {
      if (!data.message) return
      const store = useChatStore.getState()
      const msg = data.message

      if (store.currentChat && store.currentChat.id === msg.conversation_id) {
        store.messages = [...store.messages, msg]
      }

      store.chats = store.chats.map((c) =>
        c.id === msg.conversation_id
          ? { ...c, last_message: msg.content, last_message_at: msg.created_at, unread_count: (c.unread_count || 0) + 1 }
          : c
      )
    }))

    unsubscribes.push(socketService.on('message_read', (data) => {
      const store = useChatStore.getState()
      if (store.currentChat && store.currentChat.id === data.conversation_id) {
        store.messages = store.messages.map((m) =>
          m.direction === 'inbound' ? { ...m, is_read: true } : m
        )
      }
    }))

    unsubscribes.push(socketService.on('typing', (data) => {
      const store = useChatStore.getState()
      if (store.currentChat && store.currentChat.id === data.conversation_id) {
        store.setTypingUser(data.user_id)
      }
      const key = `typing_${data.conversation_id}`
      useChatStore.setState({ [key]: data.user_id })
    }))

    unsubscribes.push(socketService.on('typing_stop', (data) => {
      const store = useChatStore.getState()
      if (store.currentChat && store.currentChat.id === data.conversation_id) {
        store.setTypingUser(null)
      }
      const key = `typing_${data.conversation_id}`
      useChatStore.setState({ [key]: null })
    }))

    unsubscribes.push(socketService.on('notification', (data) => {
      if (data.notification) {
        useNotificationStore.getState().addNotification(data.notification)
      }
    }))

    unsubscribes.push(socketService.on('notification_read', (data) => {
      useNotificationStore.getState().markAsRead(data.notification_id)
    }))

    unsubscribes.push(socketService.on('notifications_all_read', (data) => {
      useNotificationStore.setState({ unreadCount: 0 })
    }))

    unsubscribes.push(socketService.on('whatsapp_status', (data) => {
      useWhatsAppStore.getState().setStatus(data.status, data.phone)
    }))

    unsubscribes.push(socketService.on('conversation_update', (data) => {
      if (!data.conversation) return
      const store = useChatStore.getState()
      store.chats = store.chats.map((c) =>
        c.id === data.conversation.id ? { ...c, ...data.conversation } : c
      )
      if (store.currentChat && store.currentChat.id === data.conversation.id) {
        store.setCurrentChat({ ...store.currentChat, ...data.conversation })
      }
    }))

    unsubscribes.push(socketService.on('presence', (data) => {
      useChatStore.setState((state) => ({
        onlineUsers: {
          ...(state.onlineUsers || {}),
          [data.user_id]: { status: data.status, last_seen: data.last_seen },
        },
      }))
    }))

    unsubscribes.push(socketService.on('online_users', (data) => {
      if (data.users) {
        const map = {}
        data.users.forEach((u) => { map[u.user_id] = { status: u.status, last_seen: u.last_seen } })
        useChatStore.setState({ onlineUsers: map })
      }
    }))

    socketService.connect(token)

    if (socketService.connected) {
      socketService.requestOnlineUsers()
    }

    return () => {
      unsubscribes.forEach((fn) => fn())
    }
  }, [])

  return socketService
}

export { socketService }