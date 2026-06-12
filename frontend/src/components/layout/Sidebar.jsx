import { useEffect, useState } from 'react'
import { Box, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography, Divider, Chip, Badge } from '@mui/material'
import {
  Dashboard as DashboardIcon,
  Chat as ChatIcon,
  Forum as ForumIcon,
  People as PeopleIcon,
  ConfirmationNumber as TicketIcon,
  Campaign as CampaignIcon,
  Analytics as AnalyticsIcon,
  Notifications as NotificationsIcon,
  Settings as SettingsIcon,
  WhatsApp as WhatsAppIcon,
  SmartToy as SmartToyIcon,
  Group as GroupIcon,
  Security as SecurityIcon,
  History as HistoryIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import useAuthStore from '../../store/authStore'
import useNotificationStore from '../../store/notificationStore'
import useWhatsAppStore from '../../store/whatsappStore'
import useChatStore from '../../store/chatStore'
import { useNavigate, useLocation } from 'react-router-dom'
import socketService from '../../services/socket'

const menuItems = [
  { path: '/', label: 'Dashboard', icon: <DashboardIcon /> },
  { path: '/chats', label: 'Chats', icon: <ChatIcon /> },
  { path: '/conversations', label: 'AI Chat', icon: <ForumIcon /> },
  { path: '/contacts', label: 'Contacts', icon: <PeopleIcon /> },
  { path: '/tickets', label: 'Tickets', icon: <TicketIcon /> },
  { path: '/broadcast', label: 'Broadcast', icon: <CampaignIcon /> },
  { path: '/analytics', label: 'Analytics', icon: <AnalyticsIcon /> },
  { path: '/notifications', label: 'Notifications', icon: <NotificationsIcon />, badge: true },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
  { path: '/ai-settings', label: 'AI Settings', icon: <SmartToyIcon /> },
]

const adminMenuItems = [
  { path: '/users', label: 'Users', icon: <GroupIcon /> },
  { path: '/roles', label: 'Roles', icon: <SecurityIcon /> },
  { path: '/activity-logs', label: 'Activity Logs', icon: <HistoryIcon /> },
]

export default function Sidebar({ currentPath, onNavigate }) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { unreadCount, fetchUnreadCount } = useNotificationStore()
  const { status, fetchStatus } = useWhatsAppStore()
  const onlineUsers = useChatStore((s) => s.onlineUsers)
  const [socketConnected, setSocketConnected] = useState(false)

  const isAdmin = user?.role === 'admin'
  const onlineCount = Object.values(onlineUsers).filter((u) => u.status === 'online').length

  useEffect(() => {
    fetchUnreadCount()
    fetchStatus()
    const unsub1 = socketService.on('connected', () => setSocketConnected(true))
    const unsub2 = socketService.on('disconnected', () => setSocketConnected(false))
    return () => { unsub1(); unsub2() }
  }, [])

  const handleNavigate = (path) => {
    if (onNavigate) onNavigate(path)
    else navigate(path)
  }

  const statusColors = {
    connected: 'success',
    connecting: 'warning',
    authenticating: 'warning',
    disconnected: 'error',
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <WhatsAppIcon sx={{ color: 'primary.main', fontSize: 32 }} />
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            AI Chatbot
          </Typography>
          <Typography variant="caption" color="text.secondary">
            WhatsApp Manager
          </Typography>
        </Box>
      </Box>
      <Divider />
      <List sx={{ flex: 1, px: 1, py: 1 }}>
        {menuItems.map((item, index) => {
          const isActive = item.path === '/' ? currentPath === '/' : currentPath.startsWith(item.path)
          return (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <ListItem disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  onClick={() => handleNavigate(item.path)}
                  sx={{
                    borderRadius: 2,
                    bgcolor: isActive ? 'primary.main' : 'transparent',
                    color: isActive ? 'primary.contrastText' : 'text.secondary',
                    '&:hover': {
                      bgcolor: isActive ? 'primary.dark' : 'action.hover',
                    },
                    '& .MuiListItemIcon-root': {
                      color: isActive ? 'primary.contrastText' : 'text.secondary',
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    {item.badge && unreadCount > 0 ? (
                      <Badge badgeContent={unreadCount} color="error">
                        {item.icon}
                      </Badge>
                    ) : (
                      item.icon
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{
                      fontSize: 14,
                      fontWeight: isActive ? 600 : 400,
                    }}
                  />
                </ListItemButton>
              </ListItem>
            </motion.div>
          )
        })}

        {isAdmin && (
          <>
            <Divider sx={{ my: 1 }} />
            {adminMenuItems.map((item, index) => {
              const isActive = currentPath.startsWith(item.path)
              return (
                <motion.div
                  key={item.path}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: (menuItems.length + index) * 0.05 }}
                >
                  <ListItem disablePadding sx={{ mb: 0.5 }}>
                    <ListItemButton
                      onClick={() => handleNavigate(item.path)}
                      sx={{
                        borderRadius: 2,
                        bgcolor: isActive ? 'primary.main' : 'transparent',
                        color: isActive ? 'primary.contrastText' : 'text.secondary',
                        '&:hover': { bgcolor: isActive ? 'primary.dark' : 'action.hover' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{ fontSize: 14, fontWeight: isActive ? 600 : 400 }}
                      />
                    </ListItemButton>
                  </ListItem>
                </motion.div>
              )
            })}
          </>
        )}
      </List>
      <Divider />
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              width: 8, height: 8, borderRadius: '50%',
              bgcolor: socketConnected ? '#44b700' : '#bdbdbd',
              flexShrink: 0,
            }}
          />
          <Typography variant="caption" color="text.secondary">
            {socketConnected ? `WS Live` : 'WS Offline'}
            {onlineCount > 0 && ` \u00B7 ${onlineCount} online`}
          </Typography>
        </Box>
        <Chip
          icon={<WhatsAppIcon />}
          label={status === 'connected' ? 'Connected' : status === 'connecting' ? 'Connecting...' : 'Disconnected'}
          color={statusColors[status] || 'error'}
          size="small"
          variant="outlined"
          sx={{ width: '100%' }}
        />
      </Box>
    </Box>
  )
}