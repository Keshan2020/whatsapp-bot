const RECONNECT_BASE_MS = 1000
const RECONNECT_MAX_MS = 30000
const PING_INTERVAL_MS = 25000

class SocketService {
  constructor() {
    this.ws = null
    this.listeners = new Map()
    this.reconnectAttempt = 0
    this.reconnectTimer = null
    this.pingTimer = null
    this.intendedClose = false
    this.token = null
    this.connected = false
  }

  connect(token) {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }
    this.token = token
    this.intendedClose = false
    this._createConnection()
  }

  _createConnection() {
    if (!this.token) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const url = `${protocol}//${host}/ws?token=${this.token}`

    try {
      this.ws = new WebSocket(url)
    } catch (e) {
      this._scheduleReconnect()
      return
    }

    this.ws.onopen = () => {
      this.connected = true
      this.reconnectAttempt = 0
      this._startPing()
      this._emit('connected', {})
    }

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        this._handleServerMessage(data)
      } catch (e) {
        console.error('[Socket] Failed to parse message:', e)
      }
    }

    this.ws.onclose = () => {
      this.connected = false
      this._stopPing()
      this._emit('disconnected', {})
      if (!this.intendedClose) {
        this._scheduleReconnect()
      }
    }

    this.ws.onerror = (err) => {
      this._emit('error', err)
    }
  }

  disconnect() {
    this.intendedClose = true
    this._stopPing()
    this._clearReconnect()
    if (this.ws) {
      this.ws.close(1000, 'Intentional close')
      this.ws = null
    }
    this.connected = false
    this.token = null
    this.listeners.clear()
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
      return true
    }
    return false
  }

  joinConversation(conversationId) {
    return this.send({ type: 'join_conversation', conversation_id: conversationId })
  }

  leaveConversation(conversationId) {
    return this.send({ type: 'leave_conversation', conversation_id: conversationId })
  }

  sendTyping(conversationId) {
    return this.send({ type: 'typing', conversation_id: conversationId })
  }

  stopTyping(conversationId) {
    return this.send({ type: 'typing_stop', conversation_id: conversationId })
  }

  markRead(conversationId) {
    return this.send({ type: 'mark_read', conversation_id: conversationId })
  }

  requestOnlineUsers() {
    return this.send({ type: 'get_online_users' })
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event).add(callback)
    return () => this.off(event, callback)
  }

  off(event, callback) {
    const set = this.listeners.get(event)
    if (set) {
      set.delete(callback)
      if (set.size === 0) this.listeners.delete(event)
    }
  }

  _emit(event, data) {
    const set = this.listeners.get(event)
    if (set) {
      for (const cb of set) {
        try { cb(data) } catch (e) { console.error('[Socket] listener error:', e) }
      }
    }
  }

  _handleServerMessage(data) {
    const type = data.type

    if (type === 'ping') {
      this.send({ type: 'pong' })
      return
    }
    if (type === 'pong') return

    this._emit(type, data)
    this._emit('message', data)
  }

  _startPing() {
    this._stopPing()
    this.pingTimer = setInterval(() => {
      this.send({ type: 'pong' })
    }, PING_INTERVAL_MS)
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  _scheduleReconnect() {
    this._clearReconnect()
    const delay = Math.min(
      RECONNECT_BASE_MS * Math.pow(2, this.reconnectAttempt),
      RECONNECT_MAX_MS
    )
    this.reconnectAttempt++
    this.reconnectTimer = setTimeout(() => {
      if (!this.intendedClose) {
        this._createConnection()
      }
    }, delay)
  }

  _clearReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }
}

const socketService = new SocketService()
export default socketService