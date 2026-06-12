import { create } from 'zustand'
import { getWhatsAppStatus, getQRCode, sendMessage, sendMedia, whatsappLogout } from '../api/whatsapp'

const useWhatsAppStore = create((set, get) => ({
  status: 'disconnected',
  qrCode: null,
  phone: null,
  isLoading: false,
  isSending: false,
  isConnecting: false,
  error: null,

  fetchStatus: async () => {
    set({ isLoading: true })
    try {
      const response = await getWhatsAppStatus()
      set({
        status: response.data.status || 'disconnected',
        qrCode: response.data.qr_code,
        phone: response.data.phone,
        isLoading: false,
      })
    } catch (error) {
      set({ status: 'disconnected', isLoading: false, error: error.message })
    }
  },

  fetchQRCode: async () => {
    set({ isConnecting: true })
    try {
      const response = await getQRCode()
      set({
        qrCode: response.data.qr_code,
        status: response.data.status || 'connecting',
        isConnecting: false,
      })
    } catch (error) {
      set({ isConnecting: false, error: error.message })
    }
  },

  sendTextMessage: async (wa_id, content) => {
    set({ isSending: true, error: null })
    try {
      await sendMessage(wa_id, content, 'text')
      set({ isSending: false })
      return true
    } catch (error) {
      set({ isSending: false, error: error.message })
      return false
    }
  },

  sendMediaMessage: async (wa_id, media_url, media_type, caption) => {
    set({ isSending: true, error: null })
    try {
      await sendMedia(wa_id, media_url, media_type, caption)
      set({ isSending: false })
      return true
    } catch (error) {
      set({ isSending: false, error: error.message })
      return false
    }
  },

  logout: async () => {
    try {
      await whatsappLogout()
      set({ status: 'disconnected', qrCode: null })
    } catch (error) {
      console.error('Failed to logout:', error)
    }
  },

  setStatus: (status, phone) => set({ status, phone }),
  setQrCode: (qrCode) => set({ qrCode }),
  clearError: () => set({ error: null }),
}))

export default useWhatsAppStore