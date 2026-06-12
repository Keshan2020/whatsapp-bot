import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams } from 'react-router-dom'
import {
  Box, Grid, Card, CardContent, Typography, TextField, IconButton,
  List, ListItem, ListItemButton, ListItemAvatar, ListItemText, Avatar, Badge,
  InputAdornment, Chip, Divider, CircularProgress, Button, Menu, MenuItem, LinearProgress,
} from '@mui/material'
import {
  Send as SendIcon, Search as SearchIcon, SmartToy as BotIcon,
  Person as PersonIcon, Close as CloseIcon, AutoMode as AutoModeIcon,
  AttachFile as AttachIcon, Image as ImageIcon, Mic as MicIcon,
  Description as DocIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import useChatStore from '../store/chatStore'
import { formatDate, truncateText } from '../utils/format'
import TypingIndicator from '../components/common/TypingIndicator'
import PresenceDot from '../components/common/PresenceDot'
import MediaPreview from '../components/common/MediaPreview'
import { uploadChatMedia } from '../api/uploads'
import socketService from '../services/socket'

export default function ChatsPage() {
  const { id } = useParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [messageInput, setMessageInput] = useState('')
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [attachAnchor, setAttachAnchor] = useState(null)
  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  const {
    chats, currentChat, messages, isLoading, isSending,
    onlineUsers, typingUser,
    fetchChats, fetchMessages, setCurrentChat, sendMessage,
    toggleBotMode, generateAIResponse, markAsRead, searchChats,
  } = useChatStore()

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => { fetchChats() }, [])
  useEffect(() => { scrollToBottom() }, [messages])

  useEffect(() => {
    if (id) {
      const chat = chats.find((c) => c.id === parseInt(id))
      if (chat) {
        setCurrentChat(chat)
        fetchMessages(parseInt(id))
        markAsRead(parseInt(id))
        socketService.joinConversation(parseInt(id))
        socketService.send({ type: 'mark_read', conversation_id: parseInt(id) })
      }
    }
  }, [id, chats])

  useEffect(() => {
    if (!currentChat && chats.length > 0) {
      const first = chats[0]
      const match = id ? chats.find((c) => c.id === parseInt(id)) : first
      if (match) {
        setCurrentChat(match)
        fetchMessages(match.id)
        markAsRead(match.id)
      }
    }
  }, [chats])

  const handleSearch = useCallback(
    (e) => {
      const query = e.target.value
      setSearchQuery(query)
      if (query.length > 2) searchChats(query)
      else fetchChats()
    },
    [searchChats, fetchChats]
  )

  const handleTyping = (e) => {
    setMessageInput(e.target.value)
    if (!currentChat) return

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    socketService.sendTyping(currentChat.id)
    typingTimeoutRef.current = setTimeout(() => {
      socketService.stopTyping(currentChat.id)
    }, 3000)
  }

  const handleSend = async () => {
    if (!messageInput.trim() || !currentChat) return
    socketService.stopTyping(currentChat.id)
    const msg = await sendMessage(currentChat.id, messageInput)
    if (msg) setMessageInput('')
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleAttachClick = (e) => setAttachAnchor(e.currentTarget)
  const handleAttachClose = () => setAttachAnchor(null)

  const handleFilePick = (accept) => {
    handleAttachClose()
    if (fileInputRef.current) {
      fileInputRef.current.accept = accept
      fileInputRef.current.click()
    }
  }

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !currentChat) return
    e.target.value = ''

    setUploadingMedia(true)
    setUploadProgress(0)

    const isImage = file.type.startsWith('image/')
    const isAudio = file.type.startsWith('audio/')

    try {
      const result = await uploadChatMedia(file, currentChat.id, {
        runOcr: isImage,
        runVision: isImage,
        runTranscription: isAudio,
        onProgress: setUploadProgress,
      })
      if (result.success && result.data.upload) {
        const msg = {
          id: Date.now(),
          conversation_id: currentChat.id,
          direction: 'outbound',
          message_type: isImage ? 'image' : isAudio ? 'audio' : 'document',
          content: result.data.upload.original_name || file.name,
          media_url: result.data.upload.file_url,
          mime_type: result.data.upload.mime_type,
          is_read: false,
          created_at: new Date().toISOString(),
        }
        const store = useChatStore.getState()
        store.messages = [...store.messages, msg]
      }
    } catch (err) {
      console.error('Upload failed:', err)
    } finally {
      setUploadingMedia(false)
      setUploadProgress(0)
    }
  }

  const handleToggleBot = async () => {
    if (!currentChat) return
    await toggleBotMode(currentChat.id, !currentChat.is_bot_active)
  }

  const handleGenerateAI = async () => {
    if (!currentChat) return
    await generateAIResponse(currentChat.id)
  }

  const currentOnline = currentChat ? onlineUsers[currentChat.assigned_to] : null
  const isOnline = currentOnline?.status === 'online'

  const getStatusColor = (chat) => {
    if (!chat.assigned_to) return 'default'
    const presence = onlineUsers[chat.assigned_to]
    if (!presence) return 'default'
    return presence.status === 'online' ? 'success' : 'default'
  }

  return (
    <Grid container spacing={2} sx={{ height: 'calc(100vh - 120px)' }}>
      <Grid item xs={12} md={4} lg={3}>
        <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ p: 2 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search chats..."
              value={searchQuery}
              onChange={handleSearch}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start"><SearchIcon /></InputAdornment>
                ),
              }}
            />
          </Box>
          <Divider />
          <Box sx={{ flex: 1, overflow: 'auto' }}>
            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <List disablePadding>
                {chats.map((chat, index) => (
                  <motion.div
                    key={chat.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.02 }}
                  >
                    <ListItemButton
                      selected={currentChat?.id === chat.id}
                      onClick={() => {
                        setCurrentChat(chat)
                        fetchMessages(chat.id)
                        markAsRead(chat.id)
                        socketService.joinConversation(chat.id)
                      }}
                    >
                      <ListItemAvatar>
                        <Badge
                          color={getStatusColor(chat)}
                          variant="dot"
                        >
                          <Avatar>{chat.contact_name?.[0] || '?'}</Avatar>
                        </Badge>
                      </ListItemAvatar>
                      <ListItemText
                        primary={chat.contact_name || chat.contact_wa_id}
                        secondary={truncateText(chat.last_message, 30)}
                        primaryTypographyProps={{ fontWeight: chat.unread_count > 0 ? 600 : 400 }}
                      />
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(chat.last_message_at)}
                        </Typography>
                        {chat.unread_count > 0 && (
                          <Chip
                            label={chat.unread_count}
                            size="small"
                            color="primary"
                            sx={{ mt: 0.5, height: 20, minWidth: 20 }}
                          />
                        )}
                      </Box>
                    </ListItemButton>
                    <Divider component="li" />
                  </motion.div>
                ))}
              </List>
            )}
          </Box>
        </Card>
      </Grid>

      <Grid item xs={12} md={8} lg={9}>
        <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          {currentChat ? (
            <>
              <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar>{currentChat.contact_name?.[0] || '?'}</Avatar>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      {currentChat.contact_name || currentChat.contact_wa_id}
                    </Typography>
                    <PresenceDot status={isOnline ? 'online' : 'offline'} size={8} />
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                    <Chip
                      icon={currentChat.is_bot_active ? <AutoModeIcon /> : <PersonIcon />}
                      label={currentChat.is_bot_active ? 'AI Active' : 'Human Mode'}
                      size="small"
                      color={currentChat.is_bot_active ? 'success' : 'info'}
                      onClick={handleToggleBot}
                    />
                    <Chip label={currentChat.status} size="small" variant="outlined" />
                  </Box>
                </Box>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<BotIcon />}
                  onClick={handleGenerateAI}
                  disabled={isSending}
                >
                  AI Reply
                </Button>
              </Box>

              <Box sx={{ flex: 1, overflow: 'auto', p: 2, bgcolor: 'background.default' }}>
                {messages.map((msg) => (
                  <Box
                    key={msg.id}
                    sx={{
                      display: 'flex',
                      justifyContent: msg.direction === 'inbound' ? 'flex-start' : 'flex-end',
                      mb: 1.5,
                    }}
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Box
                        sx={{
                          maxWidth: '70%',
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: msg.direction === 'inbound'
                            ? 'background.paper'
                            : 'secondary.light',
                          color: 'text.primary',
                        }}
                      >
                        {msg.media_url && msg.message_type === 'image' && (
                          <MediaPreview
                            fileUrl={msg.media_url}
                            mimeType={msg.mime_type || 'image/jpeg'}
                            fileName={msg.content}
                          />
                        )}
                        {msg.media_url && msg.message_type === 'audio' && (
                          <MediaPreview
                            fileUrl={msg.media_url}
                            mimeType={msg.mime_type || 'audio/mpeg'}
                            fileName={msg.content}
                          />
                        )}
                        {msg.media_url && (msg.message_type === 'document' || msg.message_type === 'file') && (
                          <MediaPreview
                            fileUrl={msg.media_url}
                            mimeType={msg.mime_type || 'application/pdf'}
                            fileName={msg.content}
                            fileSize={msg.file_size}
                          />
                        )}
                        {msg.content && msg.message_type === 'text' && (
                          <Typography variant="body2">{msg.content}</Typography>
                        )}
                        {msg.content && msg.media_url && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                            {msg.content}
                          </Typography>
                        )}
                        <Typography
                          variant="caption"
                          sx={{ opacity: 0.7, display: 'block', mt: 0.5 }}
                        >
                          {formatDate(msg.created_at)}
                          {msg.is_read && msg.direction === 'inbound' && ' ✓✓'}
                        </Typography>
                      </Box>
                    </motion.div>
                  </Box>
                ))}
                {typingUser && <TypingIndicator name={currentChat.contact_name || 'Agent'} />}
                <div ref={messagesEndRef} />
                {isSending && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                    <CircularProgress size={24} />
                  </Box>
                )}
              </Box>

              <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
                {uploadingMedia && (
                  <LinearProgress variant="determinate" value={uploadProgress} sx={{ mb: 1 }} />
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  hidden
                  onChange={handleFileSelected}
                />
                <Menu anchorEl={attachAnchor} open={Boolean(attachAnchor)} onClose={handleAttachClose}>
                  <MenuItem onClick={() => handleFilePick('image/jpeg,image/png,image/gif,image/webp')}>
                    <ImageIcon sx={{ mr: 1 }} /> Image
                  </MenuItem>
                  <MenuItem onClick={() => handleFilePick('audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/aac')}>
                    <MicIcon sx={{ mr: 1 }} /> Audio
                  </MenuItem>
                  <MenuItem onClick={() => handleFilePick('application/pdf,text/plain,.doc,.docx')}>
                    <DocIcon sx={{ mr: 1 }} /> Document
                  </MenuItem>
                </Menu>
                <TextField
                  fullWidth
                  multiline
                  maxRows={3}
                  placeholder="Type a message..."
                  value={messageInput}
                  onChange={handleTyping}
                  onKeyPress={handleKeyPress}
                  disabled={uploadingMedia}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconButton size="small" onClick={handleAttachClick} disabled={uploadingMedia}>
                          <AttachIcon />
                        </IconButton>
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton onClick={handleSend} disabled={!messageInput.trim() || isSending || uploadingMedia}>
                          <SendIcon color="primary" />
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': { borderRadius: 3 },
                  }}
                />
              </Box>
            </>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
              <Typography variant="h6" color="text.secondary">
                Select a chat to start messaging
              </Typography>
            </Box>
          )}
        </Card>
      </Grid>
    </Grid>
  )
}