import { useState, useEffect, useRef } from 'react'
import {
  Box, Grid, Card, CardContent, Typography, Chip, IconButton,
  LinearProgress,
} from '@mui/material'
import {
  Chat as ChatIcon, People as PeopleIcon, Message as MessageIcon,
  ConfirmationNumber as TicketIcon, Refresh as RefreshIcon,
  WhatsApp as WhatsAppIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { getDashboardStats, getFullAnalytics } from '../api/analytics'
import { formatNumber } from '../utils/format'
import socketService from '../services/socket'
import useWhatsAppStore from '../store/whatsappStore'

const COLORS = ['#25D366', '#34B7F1', '#FFC107', '#FF5252', '#7C4DFF', '#00BCD4', '#FF9800', '#4CAF50']

const statCards = [
  { key: 'total_contacts', label: 'Total Contacts', icon: <PeopleIcon />, color: '#25D366' },
  { key: 'active_conversations', label: 'Active Chats', icon: <ChatIcon />, color: '#34B7F1' },
  { key: 'total_messages', label: 'Total Messages', icon: <MessageIcon />, color: '#FFC107' },
  { key: 'open_tickets', label: 'Open Tickets', icon: <TicketIcon />, color: '#FF5252' },
  { key: 'messages_today', label: "Today's Messages", icon: <WhatsAppIcon />, color: '#00A884' },
  { key: 'new_contacts_today', label: 'New Contacts Today', icon: <PeopleIcon />, color: '#7C4DFF' },
]

export default function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const debounceRef = useRef(null)
  const waStatus = useWhatsAppStore((s) => s.status)
  const waPhone = useWhatsAppStore((s) => s.phone)

  const fetchData = async (silent = false) => {
    if (!silent) setRefreshing(true)
    try {
      const [statsResp, analyticsResp] = await Promise.all([
        getDashboardStats(),
        getFullAnalytics(30),
      ])
      setStats(statsResp.data)
      setAnalytics(analyticsResp.data)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
    const debouncedRefresh = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => fetchData(true), 2000)
    }
    const unsub1 = socketService.on('new_message', debouncedRefresh)
    const unsub2 = socketService.on('conversation_update', debouncedRefresh)
    const unsub3 = socketService.on('whatsapp_status', debouncedRefresh)
    return () => { unsub1(); unsub2(); unsub3(); if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [])

  const messagesOverTime = analytics?.messages_over_time || []
  const convStatus = analytics?.conversation_status || []
  const aiAnalytics = analytics?.ai_analytics || {}
  const messagesByHour = analytics?.messages_by_hour || []
  const topContacts = analytics?.top_contacts || []

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" fontWeight={700}>Dashboard</Typography>
        <IconButton onClick={() => fetchData()} disabled={refreshing}>
          <RefreshIcon sx={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
        </IconButton>
      </Box>

      {loading ? (
        <LinearProgress />
      ) : (
        <Grid container spacing={3}>
          {statCards.map((card, index) => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={card.key}>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
                <Card sx={{ position: 'relative', overflow: 'hidden', '&::before': { content: '""', position: 'absolute', top: 0, left: 0, right: 0, height: 4, bgcolor: card.color } }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>{card.label}</Typography>
                        <Typography variant="h4" fontWeight={700}>{formatNumber(stats?.[card.key] || 0)}</Typography>
                      </Box>
                      <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: `${card.color}20`, color: card.color }}>{card.icon}</Box>
                    </Box>
                  </CardContent>
                </Card>
              </motion.div>
            </Grid>
          ))}

          <Grid item xs={12} md={8}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>Messages Over Time</Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={messagesOverTime}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <RechartsTooltip />
                      <Area type="monotone" dataKey="count" stroke="#25D366" fill="#25D366" fillOpacity={0.2} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>

          <Grid item xs={12} md={4}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>Conversation Status</Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={convStatus} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={100} label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}>
                        {convStatus.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <RechartsTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>

          <Grid item xs={12} md={6}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>AI vs Human Messages</Typography>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={[aiAnalytics]}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey={() => 'Messages'} />
                      <YAxis />
                      <RechartsTooltip />
                      <Legend />
                      <Bar dataKey="bot_messages" name="Bot Messages" fill="#25D366" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="human_messages" name="Human Messages" fill="#34B7F1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  {aiAnalytics.bot_ratio !== undefined && (
                    <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" color="text.secondary">Bot Response Rate:</Typography>
                      <Chip label={`${aiAnalytics.bot_ratio}%`} color={aiAnalytics.bot_ratio > 50 ? 'success' : 'warning'} size="small" />
                      <Typography variant="caption" color="text.secondary">
                        ({aiAnalytics.bot_messages} bot / {aiAnalytics.human_messages} human)
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </Grid>

          <Grid item xs={12} md={6}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>Messages by Hour (7 days)</Typography>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={messagesByHour}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="hour" tick={{ fontSize: 12 }} tickFormatter={(h) => `${h}:00`} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <RechartsTooltip formatter={(value, name) => [value, 'Messages']} labelFormatter={(h) => `${h}:00`} />
                      <Bar dataKey="count" fill="#7C4DFF" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>

          {topContacts.length > 0 && (
            <Grid item xs={12}>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>Top Contacts</Typography>
                    <Grid container spacing={1}>
                      {topContacts.slice(0, 5).map((contact, i) => (
                        <Grid item xs={12} sm={6} md={2.4} key={contact.id}>
                          <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', textAlign: 'center' }}>
                            <Typography variant="h5" fontWeight={700} color="primary">{contact.total_messages}</Typography>
                            <Typography variant="body2" noWrap>{contact.name || contact.wa_id}</Typography>
                            <Typography variant="caption" color="text.secondary">{contact.wa_id}</Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  </CardContent>
                </Card>
              </motion.div>
            </Grid>
          )}

          <Grid item xs={12}>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>WhatsApp Connection</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2 }}>
                    <WhatsAppIcon color={waStatus === 'connected' ? 'success' : 'disabled'} />
                    <Chip
                      icon={<WhatsAppIcon />}
                      label={
                        waStatus === 'connected'
                          ? `Connected${waPhone ? ` (${waPhone})` : ''}`
                          : waStatus === 'connecting'
                            ? 'Connecting...'
                            : 'Disconnected'
                      }
                      color={waStatus === 'connected' ? 'success' : waStatus === 'connecting' ? 'warning' : 'default'}
                      variant="filled"
                    />
                    <Typography variant="body2" color="text.secondary">
                      {waStatus === 'connected'
                        ? 'WhatsApp is connected and receiving messages.'
                        : 'Scan QR code from WhatsApp settings to connect.'}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>
        </Grid>
      )}
    </Box>
  )
}
