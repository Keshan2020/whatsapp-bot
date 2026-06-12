import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, Typography, Grid, LinearProgress,
  MenuItem, Select, FormControl, InputLabel, Chip,
} from '@mui/material'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, Legend,
} from 'recharts'
import { motion } from 'framer-motion'
import { getFullAnalytics, getDashboardStats } from '../api/analytics'
import { formatNumber } from '../utils/format'
import PageHeader from '../components/common/PageHeader'

const COLORS = ['#25D366', '#34B7F1', '#FFC107', '#FF5252', '#7C4DFF', '#00A884']

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <Box sx={{ bgcolor: 'background.paper', p: 1.5, borderRadius: 1, boxShadow: 2 }}>
        <Typography variant="body2" fontWeight={600}>{label}</Typography>
        {payload.map((p, i) => (
          <Typography key={i} variant="caption" color={`${p.color}.main`}>
            {p.name}: {formatNumber(p.value)}
          </Typography>
        ))}
      </Box>
    )
  }
  return null
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null)
  const [stats, setStats] = useState(null)
  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const [analyticsRes, statsRes] = await Promise.all([
          getFullAnalytics(days),
          getDashboardStats(),
        ])
        setAnalytics(analyticsRes.data)
        setStats(statsRes.data)
      } catch (error) {
        console.error(error)
        setAnalytics({ messages_over_time: [], conversation_status: [], top_contacts: [] })
      }
      setLoading(false)
    }
    fetchData()
  }, [days])

  if (loading) return <LinearProgress />

  return (
    <Box>
      <PageHeader
        title="Analytics"
        subtitle="Track your chatbot performance and metrics"
        actions={[
          {
            label: days === 7 ? '7 Days' : days === 30 ? '30 Days' : '90 Days',
            icon: null,
            onClick: () => {},
          },
        ]}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Time Period</InputLabel>
          <Select value={days} label="Time Period" onChange={(e) => setDays(e.target.value)}>
            <MenuItem value={7}>Last 7 days</MenuItem>
            <MenuItem value={30}>Last 30 days</MenuItem>
            <MenuItem value={90}>Last 90 days</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Messages Over Time</Typography>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={analytics?.messages_over_time || []}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#25D366" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#25D366" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#37474f" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#546e7a" />
                    <YAxis stroke="#546e7a" />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#25D366"
                      fillOpacity={1}
                      fill="url(#colorCount)"
                      strokeWidth={2}
                      name="Messages"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>

        <Grid item xs={12} md={4}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>Conversation Status</Typography>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={analytics?.conversation_status || []}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={50}
                      paddingAngle={2}
                      label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}
                    >
                      {(analytics?.conversation_status || []).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>

        <Grid item xs={12} md={6}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Contacts Added</Typography>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={analytics?.contacts_over_time || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#37474f" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#546e7a" />
                    <YAxis stroke="#546e7a" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" fill="#34B7F1" radius={[4, 4, 0, 0]} name="New Contacts" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>

        <Grid item xs={12} md={6}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>New Chats</Typography>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={analytics?.chats_over_time || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#37474f" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#546e7a" />
                    <YAxis stroke="#546e7a" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" fill="#00A884" radius={[4, 4, 0, 0]} name="New Chats" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>

        <Grid item xs={12}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Top Contacts by Messages</Typography>
                <Grid container spacing={2}>
                  {(analytics?.top_contacts || []).length === 0 ? (
                    <Grid item xs={12}>
                      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                        No contact data available
                      </Typography>
                    </Grid>
                  ) : (
                    (analytics?.top_contacts || []).map((contact, index) => (
                      <Grid item xs={12} sm={6} md={4} key={contact.id || index}>
                        <Box
                          sx={{
                            p: 2,
                            bgcolor: 'background.default',
                            borderRadius: 2,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2,
                            transition: 'transform 0.2s',
                            '&:hover': { transform: 'scale(1.02)' },
                          }}
                        >
                          <Chip
                            label={`#${index + 1}`}
                            color={index === 0 ? 'warning' : index === 1 ? 'secondary' : 'default'}
                            sx={{ fontWeight: 700 }}
                          />
                          <Box sx={{ flex: 1 }}>
                            <Typography variant="body2" fontWeight={600}>
                              {contact.name || contact.wa_id || 'Unknown'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatNumber(contact.total_messages)} messages
                            </Typography>
                          </Box>
                        </Box>
                      </Grid>
                    ))
                  )}
                </Grid>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>
      </Grid>
    </Box>
  )
}