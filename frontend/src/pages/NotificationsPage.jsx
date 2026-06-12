import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, List, ListItem, ListItemIcon, ListItemText,
  ListItemButton, Typography, Chip, IconButton, Button, Divider,
  FormControl, Select, MenuItem, InputLabel, Skeleton, Tabs, Tab,
} from '@mui/material'
import {
  Notifications as NotificationsIcon, Message as MessageIcon,
  Chat as ChatIcon, ConfirmationNumber as TicketIcon,
  CheckCircle as CheckCircleIcon, Info as InfoIcon,
  Warning as WarningIcon, Error as ErrorIcon,
  DoneAll as DoneAllIcon, DeleteSweep as DeleteSweepIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import useNotificationStore from '../store/notificationStore'
import { formatDateTime } from '../utils/format'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'

const typeIcons = {
  message: <MessageIcon />,
  chat: <ChatIcon />,
  ticket: <TicketIcon />,
  success: <CheckCircleIcon />,
  info: <InfoIcon />,
  warning: <WarningIcon />,
  error: <ErrorIcon />,
}

const typeColors = {
  message: 'info',
  chat: 'primary',
  ticket: 'warning',
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'error',
}

export default function NotificationsPage() {
  const { notifications, unreadCount, isLoading, fetchNotifications, markAsRead, markAllAsRead } = useNotificationStore()
  const [filter, setFilter] = useState('all')
  const [tab, setTab] = useState(0)

  useEffect(() => {
    fetchNotifications()
  }, [])

  const filteredNotifications = notifications.filter((n) => {
    if (tab === 1) return !n.is_read
    if (tab === 2) return n.is_read
    return true
  })

  const handleMarkAsRead = (id) => {
    markAsRead(id)
  }

  return (
    <Box>
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`}
        actions={[
          {
            label: 'Mark All Read',
            icon: <DoneAllIcon />,
            onClick: markAllAsRead,
            disabled: unreadCount === 0,
          },
        ]}
      />

      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tab} onChange={(e, v) => setTab(v)}>
            <Tab label={`All (${notifications.length})`} />
            <Tab label={`Unread (${unreadCount})`} />
            <Tab label="Read" />
          </Tabs>
        </Box>
        <CardContent sx={{ p: 0 }}>
          {isLoading ? (
            <Box sx={{ p: 3 }}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Box key={i} sx={{ display: 'flex', gap: 2, mb: 2 }}>
                  <Skeleton variant="circular" width={40} height={40} />
                  <Box sx={{ flex: 1 }}>
                    <Skeleton variant="text" width="60%" />
                    <Skeleton variant="text" width="80%" />
                  </Box>
                </Box>
              ))}
            </Box>
          ) : filteredNotifications.length === 0 ? (
            <EmptyState
              icon={NotificationsIcon}
              title="No notifications"
              description="You're all caught up! New notifications will appear here."
            />
          ) : (
            <List disablePadding>
              {filteredNotifications.map((notification, index) => (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <ListItemButton
                    onClick={() => handleMarkAsRead(notification.id)}
                    sx={{
                      bgcolor: notification.is_read ? 'transparent' : 'action.hover',
                      borderLeft: notification.is_read ? 'none' : '3px solid',
                      borderColor: 'primary.main',
                    }}
                  >
                    <ListItemIcon>
                      <Box
                        sx={{
                          p: 1,
                          borderRadius: 2,
                          bgcolor: `${typeColors[notification.type] || 'default'}.light`,
                          color: `${typeColors[notification.type] || 'default'}.main`,
                        }}
                      >
                        {typeIcons[notification.type] || <InfoIcon />}
                      </Box>
                    </ListItemIcon>
                    <ListItemText
                      primary={notification.title}
                      secondary={
                        <Box>
                          <Typography variant="body2" color="text.secondary">
                            {notification.message}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatDateTime(notification.created_at)}
                          </Typography>
                        </Box>
                      }
                      primaryTypographyProps={{
                        fontWeight: notification.is_read ? 400 : 600,
                      }}
                    />
                    {!notification.is_read && (
                      <Chip label="New" color="primary" size="small" />
                    )}
                  </ListItemButton>
                  <Divider />
                </motion.div>
              ))}
            </List>
          )}
        </CardContent>
      </Card>
    </Box>
  )
}