import { useState, useEffect, useRef } from 'react'
import {
  Box, Card, CardContent, Typography, TextField, Button, Dialog,
  DialogTitle, DialogContent, DialogActions, LinearProgress, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Chip, TablePagination, Grid, FormControl, InputLabel,
  Select, MenuItem, InputAdornment, CircularProgress, Stepper as StepperMUI,
  Step, StepLabel, StepContent, Tooltip, Divider,
} from '@mui/material'
import {
  Add as AddIcon, Send as SendIcon, Delete as DeleteIcon,
  Refresh as RefreshIcon, Campaign as CampaignIcon, Image as ImageIcon,
  Schedule as ScheduleIcon, People as PeopleIcon, CheckCircle as CheckCircleIcon,
  Error as ErrorIcon, PlayArrow as SendingIcon,
} from '@mui/icons-material'
import { motion, AnimatePresence } from 'framer-motion'
import { getBroadcasts, createBroadcast, sendBroadcast, deleteBroadcast, getBroadcastRecipients } from '../api/broadcast'
import { getContacts } from '../api/contacts'
import { uploadFile } from '../api/uploads'
import { formatDate, formatDateTime, truncateText } from '../utils/format'
import { TableSkeleton } from '../components/common/SkeletonLoader'
import { useToast } from '../components/common/Toast'
import PageHeader from '../components/common/PageHeader'

const statusColors = {
  draft: 'default',
  scheduled: 'info',
  sending: 'warning',
  completed: 'success',
  failed: 'error',
  paused: 'secondary',
}

const statusIcons = {
  draft: <CampaignIcon />,
  scheduled: <ScheduleIcon />,
  sending: <SendingIcon />,
  completed: <CheckCircleIcon />,
  failed: <ErrorIcon />,
  paused: <ScheduleIcon />,
}

export default function BroadcastPage() {
  const [broadcasts, setBroadcasts] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [loading, setLoading] = useState(true)
  const [createDialog, setCreateDialog] = useState(false)
  const [viewDialog, setViewDialog] = useState({ open: false, broadcast: null, recipients: [] })
  const [formData, setFormData] = useState({
    title: '', content: '', media_url: '', filter_tags: '', scheduled_at: '',
    contact_segment: 'all', media_type: 'none',
  })
  const [contacts, setContacts] = useState([])
  const [recipientCount, setRecipientCount] = useState(0)
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [createStep, setCreateStep] = useState(0)
  const fileInputRef = useRef(null)
  const { showSuccess, showError } = useToast()

  const fetchBroadcasts = async () => {
    setLoading(true)
    try {
      const response = await getBroadcasts({ skip: page * rowsPerPage, limit: rowsPerPage })
      setBroadcasts(response.data.items || [])
      setTotal(response.data.total || 0)
    } catch (error) {
      showError('Failed to fetch broadcasts')
    }
    setLoading(false)
  }

  useEffect(() => { fetchBroadcasts() }, [page, rowsPerPage])

  useEffect(() => {
    getContacts({ limit: 1000 }).then(r => {
      setContacts(r.data.items || [])
      setRecipientCount(r.data.total || 0)
    }).catch(() => {})
  }, [])

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const result = await uploadFile(file, (progress) => {
        console.log('Upload progress:', progress)
      })
      setFormData({ ...formData, media_url: result.url || result.file_path, media_type: file.type.startsWith('image') ? 'image' : 'document' })
      showSuccess('File uploaded successfully')
    } catch (error) {
      showError('Failed to upload file')
    }
    setUploading(false)
  }

  const handleCreate = async () => {
    if (!formData.title || !formData.content) {
      showError('Please fill in required fields')
      return
    }
    setSending(true)
    try {
      const payload = {
        ...formData,
        scheduled_at: formData.scheduled_at || null,
      }
      await createBroadcast(payload)
      showSuccess('Broadcast created successfully')
      setCreateDialog(false)
      setFormData({ title: '', content: '', media_url: '', filter_tags: '', scheduled_at: '', contact_segment: 'all', media_type: 'none' })
      setCreateStep(0)
      fetchBroadcasts()
    } catch (error) {
      showError('Failed to create broadcast')
    }
    setSending(false)
  }

  const handleSend = async (id) => {
    setSending(true)
    try {
      await sendBroadcast(id)
      showSuccess('Broadcast started')
      fetchBroadcasts()
    } catch (error) {
      showError('Failed to start broadcast')
    }
    setSending(false)
  }

  const handleDelete = async (id) => {
    try {
      await deleteBroadcast(id)
      showSuccess('Broadcast deleted')
      fetchBroadcasts()
    } catch (error) {
      showError('Failed to delete broadcast')
    }
  }

  const openViewDialog = async (broadcast) => {
    setViewDialog({ open: true, broadcast, recipients: [] })
    try {
      const response = await getBroadcastRecipients(broadcast.id)
      setViewDialog((prev) => ({ ...prev, recipients: response.data.items || [] }))
    } catch (error) {
      console.error(error)
    }
  }

  const progress = viewDialog.broadcast ? (viewDialog.broadcast.sent_count / (viewDialog.broadcast.sent_count + viewDialog.broadcast.failed_count + (viewDialog.broadcast.pending_count || 0))) * 100 : 0

  return (
    <Box>
      <PageHeader
        title="Broadcast"
        subtitle="Send messages to multiple contacts"
        actions={[
          { label: 'New Broadcast', icon: <AddIcon />, onClick: () => setCreateDialog(true) },
        ]}
      />

      <Card>
        {loading && <LinearProgress />}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Title</TableCell>
                <TableCell>Content</TableCell>
                <TableCell>Recipients</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Progress</TableCell>
                <TableCell>Scheduled</TableCell>
                <TableCell>Created</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableSkeleton rows={5} columns={8} />
              ) : broadcasts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No broadcasts yet</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                broadcasts.map((bc, index) => (
                  <motion.tr key={bc.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }} style={{ display: 'table-row' }}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{bc.title}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{
                        maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {truncateText(bc.content, 40)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PeopleIcon fontSize="small" color="action" />
                        <Typography variant="body2">{bc.recipient_count || '-'}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={statusIcons[bc.status]}
                        label={bc.status}
                        size="small"
                        color={statusColors[bc.status] || 'default'}
                        sx={{ textTransform: 'capitalize' }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 100 }}>
                        <Box sx={{ flex: 1, bgcolor: 'grey.200', borderRadius: 1, height: 6 }}>
                          <Box sx={{ width: `${(bc.sent_count / (bc.sent_count + bc.failed_count || 1)) * 100}%`, bgcolor: 'success.main', borderRadius: 1, height: '100%' }} />
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {bc.sent_count}/{bc.sent_count + bc.failed_count}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {bc.scheduled_at ? formatDateTime(bc.scheduled_at) : '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">{formatDate(bc.created_at)}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => openViewDialog(bc)}>
                            <PeopleIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {bc.status === 'draft' && (
                          <>
                            <Tooltip title="Send Now">
                              <IconButton size="small" onClick={() => handleSend(bc.id)} disabled={sending}>
                                <SendIcon fontSize="small" color="primary" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton size="small" onClick={() => handleDelete(bc.id)}>
                                <DeleteIcon fontSize="small" color="error" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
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

      <Dialog open={createDialog} onClose={() => { setCreateDialog(false); setCreateStep(0) }} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CampaignIcon color="primary" />
            <Typography variant="h6">Create Broadcast</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <LinearStepper activeStep={createStep} sx={{ my: 2 }}>
            <Step>
              <StepLabel>Basic Info</StepLabel>
              <StepContent>
                <Grid container spacing={2} sx={{ pt: 2 }}>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Campaign Title" value={formData.title} required
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g., Weekend Sale Announcement" />
                  </Grid>
                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>Target Audience</InputLabel>
                      <Select value={formData.contact_segment} label="Target Audience"
                        onChange={(e) => setFormData({ ...formData, contact_segment: e.target.value })}>
                        <MenuItem value="all">All Contacts ({recipientCount})</MenuItem>
                        <MenuItem value="active">Active Chats</MenuItem>
                        <MenuItem value="tags">By Tags</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  {formData.contact_segment === 'tags' && (
                    <Grid item xs={12}>
                      <TextField fullWidth label="Filter Tags" value={formData.filter_tags}
                        onChange={(e) => setFormData({ ...formData, filter_tags: e.target.value })}
                        placeholder="vip, new_customer"
                        helperText="Comma-separated tags" />
                    </Grid>
                  )}
                </Grid>
                <Box sx={{ mt: 2 }}>
                  <Button variant="contained" onClick={() => setCreateStep(1)} disabled={!formData.title}>
                    Next
                  </Button>
                </Box>
              </StepContent>
            </Step>
            <Step>
              <StepLabel>Message Content</StepLabel>
              <StepContent>
                <Grid container spacing={2} sx={{ pt: 2 }}>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Message" value={formData.content} multiline rows={4} required
                      onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                      placeholder="Enter your message..."
                      helperText="Supports text and emojis" />
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" gutterBottom>Media (Optional)</Typography>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      <input type="file" ref={fileInputRef} hidden accept="image/*,video/*,.pdf,.doc"
                        onChange={handleFileSelect} />
                      <Button variant="outlined" startIcon={uploading ? <CircularProgress size={16} /> : <ImageIcon />}
                        onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                        {uploading ? 'Uploading...' : 'Upload Media'}
                      </Button>
                      {formData.media_url && (
                        <Chip label="Media attached" color="success" onDelete={() => setFormData({ ...formData, media_url: '' })} />
                      )}
                    </Box>
                  </Grid>
                </Grid>
                <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                  <Button variant="outlined" onClick={() => setCreateStep(0)}>Back</Button>
                  <Button variant="contained" onClick={() => setCreateStep(2)} disabled={!formData.content}>
                    Next
                  </Button>
                </Box>
              </StepContent>
            </Step>
            <Step>
              <StepLabel>Schedule (Optional)</StepLabel>
              <StepContent>
                <Grid container spacing={2} sx={{ pt: 2 }}>
                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>When to send</InputLabel>
                      <Select value={formData.scheduled_at ? 'scheduled' : 'now'} label="When to send"
                        onChange={(e) => {
                          if (e.target.value === 'now') {
                            setFormData({ ...formData, scheduled_at: '' })
                          }
                        }}>
                        <MenuItem value="now">Send Immediately</MenuItem>
                        <MenuItem value="scheduled">Schedule for Later</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  {formData.scheduled_at !== '' && (
                    <Grid item xs={12}>
                      <TextField fullWidth label="Schedule Date & Time" type="datetime-local" value={formData.scheduled_at}
                        onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
                        InputLabelProps={{ shrink: true }}
                        helperText="Select when to send this broadcast" />
                    </Grid>
                  )}
                </Grid>
                <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                  <Button variant="outlined" onClick={() => setCreateStep(1)}>Back</Button>
                  <Button variant="contained" onClick={handleCreate} disabled={sending}
                    startIcon={sending ? <CircularProgress size={16} /> : <SendIcon />}>
                    {sending ? 'Creating...' : 'Create Broadcast'}
                  </Button>
                </Box>
              </StepContent>
            </Step>
          </LinearStepper>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setCreateDialog(false); setCreateStep(0) }}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={viewDialog.open} onClose={() => setViewDialog({ open: false, broadcast: null, recipients: [] })} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CampaignIcon />
            <Typography>{viewDialog.broadcast?.title}</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={6}>
              <Card variant="outlined">
                <CardContent sx={{ py: 2 }}>
                  <Typography variant="body2" color="text.secondary">Status</Typography>
                  <Chip label={viewDialog.broadcast?.status} color={statusColors[viewDialog.broadcast?.status]} size="small" sx={{ mt: 0.5 }} />
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={6}>
              <Card variant="outlined">
                <CardContent sx={{ py: 2 }}>
                  <Typography variant="body2" color="text.secondary">Progress</Typography>
                  <Box sx={{ mt: 0.5 }}>
                    <Typography variant="h6">{viewDialog.broadcast?.sent_count || 0} / {viewDialog.broadcast?.recipient_count || 0}</Typography>
                    <LinearProgress variant="determinate" value={progress} sx={{ mt: 1 }} />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {viewDialog.broadcast?.status === 'sending' && (
            <Box sx={{ mb: 3 }}>
              <Alert severity="info">
                Broadcast is in progress. Recipients will receive the message shortly.
              </Alert>
            </Box>
          )}

          <Typography variant="subtitle2" gutterBottom>Recipients ({viewDialog.recipients.length})</Typography>
          <TableContainer sx={{ maxHeight: 300 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Phone</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Sent At</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {viewDialog.recipients.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.phone || r.wa_id}</TableCell>
                    <TableCell>{r.name || '-'}</TableCell>
                    <TableCell>
                      <Chip label={r.status || 'pending'} size="small" color={r.status === 'delivered' ? 'success' : r.status === 'failed' ? 'error' : 'default'} />
                    </TableCell>
                    <TableCell>{r.sent_at ? formatDateTime(r.sent_at) : '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialog({ open: false, broadcast: null, recipients: [] })}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}