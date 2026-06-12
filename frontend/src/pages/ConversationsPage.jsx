import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import {
  Box, Grid, Card, CardContent, Typography, TextField, IconButton,
  List, ListItem, ListItemButton, ListItemAvatar, ListItemText, Avatar,
  Badge, InputAdornment, Chip, Divider, CircularProgress, Button,
  Tooltip, Paper,
} from '@mui/material'
import {
  Send as SendIcon, Search as SearchIcon, SmartToy as BotIcon,
  Person as PersonIcon, AutoMode as AutoModeIcon, AttachFile as AttachIcon,
  MoreVert as MoreVertIcon, Circle as CircleIcon, Done as DoneIcon,
  DoneAll as DoneAllIcon,
} from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import useChatStore from '../store/chatStore'
import { formatDate, truncateText } from '../utils/format'
import { ChatListSkeleton, MessageSkeleton } from '../components/common/SkeletonLoader'
import EmptyState from '../components/common/EmptyState'

const conversationStatusColors = {
  active: 'success',
  closed: 'default',
  pending: 'warning',
}

export default function ConversationsPage() {
  const { id } = useParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [messageInput, setMessageInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const messagesEndRef = useRef(null)

  const {
    chats, currentChat, messages, isLoading, isSending,
    fetchChats, fetchMessages, setCurrentChat, sendMessage,
    toggleBotMode, generateAIResponse, markAsRead, searchChats,
  } = useChatStore()

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    fetchChats()
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  useEffect(() => {
    if (id) {
      const chat = chats.find((c) => c.id === parseInt(id))
      if (chat) {
        setCurrentChat(chat)
        fetchMessages(parseInt(id))
        markAsRead(parseInt(id))
      }
    }
  }, [id, chats])

  const handleSearch = useCallback((e) => {
    const query = e.target.value
    setSearchQuery(query)
    if (query.length > 2) searchChats(query)
    else fetchChats()
  }, [searchChats, fetchChats])

  const handleSend = async () => {
    if (!messageInput.trim() || !currentChat) return
    const msg = await sendMessage(currentChat.id, messageInput)
    if (msg) setMessageInput('')
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleToggleBot = async () => {
    if (!currentChat) return
    await toggleBotMode(currentChat.id, !currentChat.is_bot_active)
  }

  const handleGenerateAI = async () => {
    if (!currentChat) return
    setIsTyping(true)
    await generateAIResponse(currentChat.id)
    setIsTyping(false)
  }

  const mapChatToConversation = (chat) => ({
    id: chat.id,
    contact_name: chat.contact_name || chat.contact_wa_id || 'Unknown',
    contact_wa_id: chat.contact_wa_id,
    last_message: chat.last_message,
    last_message_at: chat.last_message_at,
    unread_count: chat.unread_count || 0,
    status: chat.status || 'active',
    is_bot_active: chat.is_bot_active || false,
    is_from_contact: true,
    is_from_bot: false,
  })

  return (
    <Grid container spacing={2} sx={{ height: 'calc(100vh - 120px)' }}>
      <Grid item xs={12} md={4} lg={3}>
        <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ p: 2 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={handleSearch}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
            />
          </Box>
          <Divider />
          <Box sx={{ flex: 1, overflow: 'auto' }}>
            {isLoading ? (
              <ChatListSkeleton />
            ) : chats.length === 0 ? (
              <EmptyState
                icon={ChatIcon}
                title="No conversations"
                description="Start a new conversation to see it here."
              />
            ) : (
              <List disablePadding>
                {chats.map((conv, index) => (
                  <motion.div
                    key={conv.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.02 }}
                  >
                    <ListItemButton
                      selected={currentChat?.id === conv.id}
                      onClick={() => {
                        setCurrentChat(conv)
                        fetchMessages(conv.id)
                        markAsRead(conv.id)
                      }}
                    >
                      <ListItemAvatar>
                        <Badge
                          color="success"
                          variant="dot"
                          invisible={conv.status !== 'active'}
                        >
                          <Avatar>{conv.contact_name?.[0] || '?'}</Avatar>
                        </Badge>
                      </ListItemAvatar>
                      <ListItemText
                        primary={conv.contact_name || conv.contact_wa_id}
                        secondary={truncateText(conv.last_message, 30)}
                        primaryTypographyProps={{ fontWeight: conv.unread_count > 0 ? 600 : 400 }}
                      />
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(conv.last_message_at)}
                        </Typography>
                        {conv.unread_count > 0 && (
                          <Chip
                            label={conv.unread_count}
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
                  <Typography variant="subtitle1" fontWeight={600}>
                    {currentChat.contact_name || currentChat.contact_wa_id}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Chip
                      icon={currentChat.is_bot_active ? <AutoModeIcon /> : <PersonIcon />}
                      label={currentChat.is_bot_active ? 'AI Active' : 'Human Mode'}
                      size="small"
                      color={currentChat.is_bot_active ? 'success' : 'info'}
                      onClick={handleToggleBot}
                    />
                    <Chip
                      label={currentChat.status || 'active'}
                      size="small"
                      color={conversationStatusColors[currentChat.status] || 'default'}
                      variant="outlined"
                    />
                    <Typography variant="caption" color="text.secondary">
                      {currentChat.contact_wa_id}
                    </Typography>
                  </Box>
                </Box>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<BotIcon />}
                  onClick={handleGenerateAI}
                  disabled={isSending || isTyping}
                >
                  AI Reply
                </Button>
              </Box>

              <Box sx={{ flex: 1, overflow: 'auto', p: 2, bgcolor: 'background.default' }}>
                <AnimatePresence>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          justifyContent: !msg.is_from_contact ? 'flex-start' : 'flex-end',
                          mb: 1.5,
                        }}
                      >
                        <Box
                          sx={{
                            maxWidth: '70%',
                            p: 1.5,
                            borderRadius: 2,
                            bgcolor: !msg.is_from_contact
                              ? 'primary.main'
                              : msg.is_from_bot
                                ? 'secondary.light'
                                : 'background.paper',
                            color: !msg.is_from_contact ? 'white' : 'text.primary',
                            boxShadow: 1,
                          }}
                        >
                          <Typography variant="body2">{msg.content}</Typography>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                            <Typography variant="caption" sx={{ opacity: 0.7 }}>
                              {formatDate(msg.created_at)}
                            </Typography>
                            {!msg.is_from_contact && (
                              msg.read_at ? <DoneAllIcon sx={{ fontSize: 14, opacity: 0.7 }} /> : <DoneIcon sx={{ fontSize: 14, opacity: 0.7 }} />
                            )}
                          </Box>
                        </Box>
                      </Box>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2 }}>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <motion.span
                          animate={{ y: [-2, 2, -2] }}
                          transition={{ repeat: Infinity, duration: 0.6 }}
                          style={{ fontSize: 8 }}
                        >
                          •
                        </motion.span>
                        <motion.span
                          animate={{ y: [-2, 2, -2] }}
                          transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }}
                          style={{ fontSize: 8 }}
                        >
                          •
                        </motion.span>
                        <motion.span
                          animate={{ y: [-2, 2, -2] }}
                          transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }}
                          style={{ fontSize: 8 }}
                        >
                          •
                        </motion.span>
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        AI is typing...
                      </Typography>
                    </Box>
                  </motion.div>
                )}
                <div ref={messagesEndRef} />
                {isSending && !isTyping && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                    <CircularProgress size={24} />
                  </Box>
                )}
              </Box>

              <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
                <TextField
                  fullWidth
                  multiline
                  maxRows={3}
                  placeholder="Type a message..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton onClick={handleSend} disabled={!messageInput.trim() || isSending}>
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
            <EmptyState
              icon={ChatIcon}
              title="Select a conversation"
              description="Choose a conversation from the list to start messaging"
            />
          )}
        </Card>
      </Grid>
    </Grid>
  )
}