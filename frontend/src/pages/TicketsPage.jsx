import { useState, useEffect, useRef } from 'react'
import {
  Box, Card, CardContent, Typography, TextField, InputAdornment,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Chip, Avatar, TablePagination, Button, Dialog,
  DialogTitle, DialogContent, DialogActions, LinearProgress, MenuItem,
  Grid, Select, FormControl, InputLabel, Divider, List, ListItem, ListItemAvatar, ListItemText,
} from '@mui/material'
import {
  Add as AddIcon, Search as SearchIcon, Refresh as RefreshIcon,
  Message as MessageIcon, Flag as FlagIcon, CheckCircle as CheckCircleIcon,
  PlayArrow as InProgressIcon, Close as CloseIcon, Send as SendIcon,
  Person as PersonIcon, Schedule as ScheduleIcon, Category as CategoryIcon,
} from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import { getTickets, createTicket, updateTicket, getTicketMessages, addTicketMessage } from '../api/tickets'
import { getContacts } from '../api/contacts'
import { formatDate, formatDateTime } from '../utils/format'
import { TableSkeleton } from '../components/common/SkeletonLoader'
import PageHeader from '../components/common/PageHeader'
import { useToast } from '../components/common/Toast'

const statusColors = {
  open: 'error',
  in_progress: 'warning',
  resolved: 'success',
  closed: 'default',
}

const priorityColors = {
  low: 'default',
  medium: 'info',
  high: 'warning',
  urgent: 'error',
}

const statusWorkflow = {
  open: ['in_progress', 'closed'],
  in_progress: ['resolved', 'open'],
  resolved: ['closed', 'in_progress'],
  closed: ['open'],
}

const priorityIcons = {
  low: '🟢',
  medium: '🔵',
  high: '🟠',
  urgent: '🔴',
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [createDialog, setCreateDialog] = useState(false)
  const [detailDialog, setDetailDialog] = useState({ open: false, ticket: null })
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [contacts, setContacts] = useState([])
  const [formData, setFormData] = useState({
    contact_id: '', title: '', description: '', priority: 'medium', category: '',
  })
  const messagesEndRef = useRef(null)
  const { showSuccess, showError } = useToast()

  const fetchTickets = async () => {
    setLoading(true)
    try {
      const response = await getTickets({
        skip: page * rowsPerPage, limit: rowsPerPage,
        search, status: statusFilter || undefined,
      })
      setTickets(response.data.items || [])
      setTotal(response.data.total || 0)
    } catch (error) {
      showError('Failed to fetch tickets')
    }
    setLoading(false)
  }

  useEffect(() => { fetchTickets() }, [page, rowsPerPage, statusFilter])
  useEffect(() => {
    const timer = setTimeout(() => { setPage(0); fetchTickets() }, 500)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    getContacts({ limit: 100 }).then(r => setContacts(r.data.items || [])).catch(() => {})
  }, [])

  const handleCreate = async () => {
    if (!formData.title || !formData.contact_id) {
      showError('Please fill in required fields')
      return
    }
    try {
      await createTicket(formData)
      showSuccess('Ticket created successfully')
      setCreateDialog(false)
      setFormData({ contact_id: '', title: '', description: '', priority: 'medium', category: '' })
      fetchTickets()
    } catch (error) {
      showError('Failed to create ticket')
    }
  }

  const handleStatusChange = async (ticketId, newStatus) => {
    try {
      await updateTicket(ticketId, { status: newStatus })
      showSuccess(`Ticket moved to ${newStatus.replace('_', ' ')}`)
      fetchTickets()
    } catch (error) {
      showError('Failed to update ticket status')
    }
  }

  const openDetail = async (ticket) => {
    setDetailDialog({ open: true, ticket })
    try {
      const response = await getTicketMessages(ticket.id)
      setMessages(response.data.items || [])
    } catch (error) {
      showError('Failed to load messages')
    }
  }

  useEffect(() => {
    if (detailDialog.open && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, detailDialog.open])

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !detailDialog.ticket) return
    try {
      await addTicketMessage(detailDialog.ticket.id, { content: newMessage, is_internal: false })
      const response = await getTicketMessages(detailDialog.ticket.id)
      setMessages(response.data.items || [])
      setNewMessage('')
    } catch (error) {
      showError('Failed to send message')
    }
  }

  return (
    <Box>
      <PageHeader
        title="Tickets"
        subtitle="Manage and track support tickets"
        actions={[
          { label: 'New Ticket', icon: <AddIcon />, onClick: () => setCreateDialog(true) },
        ]}
      />

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ py: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField size="small" placeholder="Search tickets..." value={search}
            onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 250 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
          />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All Status</MenuItem>
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
              <MenuItem value="closed">Closed</MenuItem>
            </Select>
          </FormControl>
          <Button startIcon={<RefreshIcon />} onClick={fetchTickets} size="small">
            Refresh
          </Button>
        </CardContent>
      </Card>

      <Card>
        {loading && <LinearProgress />}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Title</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Assigned</TableCell>
                <TableCell>Created</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableSkeleton rows={5} columns={8} />
              ) : tickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No tickets found</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                tickets.map((ticket, index) => (
                  <motion.tr key={ticket.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }} style={{ display: 'table-row' }}>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">#{ticket.id}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{ticket.title}</Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 24, height: 24, fontSize: 12 }}>
                          {ticket.contact_name?.[0] || '?'}
                        </Avatar>
                        <Typography variant="body2">{ticket.contact_name || 'Unknown'}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={
                          ticket.status === 'open' ? <FlagIcon /> :
                          ticket.status === 'in_progress' ? <InProgressIcon /> :
                          ticket.status === 'resolved' ? <CheckCircleIcon /> : <CloseIcon />
                        }
                        label={ticket.status.replace('_', ' ')}
                        size="small"
                        color={statusColors[ticket.status] || 'default'}
                        sx={{ textTransform: 'capitalize' }}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={<FlagIcon />}
                        label={ticket.priority}
                        size="small"
                        color={priorityColors[ticket.priority] || 'default'}
                        variant="outlined"
                        sx={{ textTransform: 'capitalize' }}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip label={ticket.category || '-'} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {ticket.assigned_agent_name || <Chip label="Unassigned" size="small" variant="outlined" />}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">{formatDate(ticket.created_at)}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => openDetail(ticket)}>
                            <MessageIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Select
                          value={ticket.status}
                          onChange={(e) => handleStatusChange(ticket.id, e.target.value)}
                          size="small"
                          sx={{ minWidth: 100, '& .MuiSelect-select': { py: 0.5 } }}
                        >
                          {statusWorkflow[ticket.status]?.map((s) => (
                            <MenuItem key={s} value={s}>
                              {s.replace('_', ' ')}
                            </MenuItem>
                          ))}
                        </Select>
                      </Box>
                    </TableCell>
                  </motion.tr>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={total} page={page}
          onPageChange={(e, p) => setPage(p)} rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50]}
        />
      </Card>

      <Dialog open={createDialog} onClose={() => setCreateDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Ticket</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth required>
                <InputLabel>Contact</InputLabel>
                <Select value={formData.contact_id} label="Contact" required
                  onChange={(e) => setFormData({ ...formData, contact_id: e.target.value })}>
                  {contacts.map((c) => (
                    <MenuItem key={c.id} value={c.id}>{c.name || c.wa_id}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Title" value={formData.title} required
                onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Description" value={formData.description} multiline rows={3}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth>
                <InputLabel>Priority</InputLabel>
                <Select value={formData.priority} label="Priority"
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value })}>
                  <MenuItem value="low">🟢 Low</MenuItem>
                  <MenuItem value="medium">🔵 Medium</MenuItem>
                  <MenuItem value="high">🟠 High</MenuItem>
                  <MenuItem value="urgent">🔴 Urgent</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth label="Category" value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialog(false)}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained">Create Ticket</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={detailDialog.open} onClose={() => setDetailDialog({ open: false, ticket: null })} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6">#{detailDialog.ticket?.id}</Typography>
            <Typography variant="h6">{detailDialog.ticket?.title}</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
            <Chip
              icon={<FlagIcon />}
              label={detailDialog.ticket?.priority}
              color={priorityColors[detailDialog.ticket?.priority] || 'default'}
              variant="outlined"
            />
            <Chip
              label={detailDialog.ticket?.status?.replace('_', ' ')}
              color={statusColors[detailDialog.ticket?.status] || 'default'}
            />
            <Chip icon={<PersonIcon />} label={detailDialog.ticket?.assigned_agent_name || 'Unassigned'} variant="outlined" />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {detailDialog.ticket?.description || 'No description provided'}
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" gutterBottom>Conversation</Typography>
          <List sx={{ maxHeight: 300, overflow: 'auto', bgcolor: 'background.default', borderRadius: 2, p: 1 }}>
            {messages.length === 0 ? (
              <ListItem>
                <ListItemText primary="No messages yet" secondary="Start the conversation" />
              </ListItem>
            ) : (
              <AnimatePresence>
                {messages.map((msg, index) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <ListItem sx={{ bgcolor: msg.is_internal ? 'warning.light' : 'transparent', borderRadius: 1, mb: 1 }}>
                      <ListItemAvatar>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                          {(msg.author_name || 'S')[0]}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={msg.content}
                        secondary={
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5 }}>
                            <Typography variant="caption">{msg.author_name || 'System'}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatDateTime(msg.created_at)}
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            <div ref={messagesEndRef} />
          </List>
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <TextField fullWidth size="small" placeholder="Type a reply..."
              value={newMessage} onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()} />
            <Button variant="contained" onClick={handleSendMessage} startIcon={<SendIcon />}>
              Send
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailDialog({ open: false, ticket: null })}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}