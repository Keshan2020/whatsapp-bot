import { create } from 'zustand'
import { getChats, getMessages, sendMessageToChat, toggleBot, closeChat, markAsRead, searchChats, generateAIReply } from '../api/chats'

const useChatStore = create((set, get) => ({
  chats: [],
  currentChat: null,
  messages: [],
  totalChats: 0,
  totalMessages: 0,
  isLoading: false,
  isSending: false,
  error: null,
  onlineUsers: {},
  typingUser: null,

  fetchChats: async (params = {}) => {
    set({ isLoading: true })
    try {
      const response = await getChats(params)
      set({
        chats: response.data.items,
        totalChats: response.data.total,
        isLoading: false,
      })
    } catch (error) {
      set({ isLoading: false, error: error.message })
    }
  },

  fetchMessages: async (chatId, params = {}) => {
    try {
      const response = await getMessages(chatId, params)
      set({ messages: response.data.items, totalMessages: response.data.total })
      return response.data.items
    } catch (error) {
      set({ error: error.message })
      return []
    }
  },

  setCurrentChat: (chat) => set({ currentChat: chat }),

  setTypingUser: (userId) => set({ typingUser: userId }),

  sendMessage: async (chatId, content) => {
    set({ isSending: true })
    try {
      const response = await sendMessageToChat(chatId, { chat_id: chatId, content, message_type: 'text' })
      set((state) => ({
        messages: [...state.messages, response.data],
        isSending: false,
      }))
      return response.data
    } catch (error) {
      set({ isSending: false, error: error.message })
      return null
    }
  },

  toggleBotMode: async (chatId, active) => {
    try {
      await toggleBot(chatId, active)
      set((state) => ({
        chats: state.chats.map((c) =>
          c.id === chatId ? { ...c, is_bot_active: active } : c
        ),
      }))
    } catch (error) {
      set({ error: error.message })
    }
  },

  closeChat: async (chatId) => {
    try {
      await closeChat(chatId)
      set((state) => ({
        chats: state.chats.filter((c) => c.id !== chatId),
        currentChat: state.currentChat?.id === chatId ? null : state.currentChat,
      }))
    } catch (error) {
      set({ error: error.message })
    }
  },

  markAsRead: async (chatId) => {
    try {
      await markAsRead(chatId)
    } catch (error) {
      console.error('Failed to mark as read:', error)
    }
  },

  searchChats: async (query) => {
    try {
      const response = await searchChats(query)
      set({ chats: response.data.items, totalChats: response.data.total })
    } catch (error) {
      set({ error: error.message })
    }
  },

  generateAIResponse: async (chatId) => {
    set({ isSending: true })
    try {
      const response = await generateAIReply(chatId)
      set((state) => ({
        messages: [...state.messages, response.data],
        isSending: false,
      }))
      return response.data
    } catch (error) {
      set({ isSending: false, error: error.message })
      return null
    }
  },

  clearError: () => set({ error: null }),
}))

export default useChatStore