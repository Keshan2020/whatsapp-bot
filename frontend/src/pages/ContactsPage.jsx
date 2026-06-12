import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, Typography, TextField, InputAdornment,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Chip, Avatar, TablePagination, Button, Dialog,
  DialogTitle, DialogContent, DialogActions, LinearProgress,
} from '@mui/material'
import {
  Search as SearchIcon, Block as BlockIcon, CheckCircle as UnblockIcon,
  Edit as EditIcon, Refresh as RefreshIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import { getContacts, updateContact, blockContact, unblockContact } from '../api/contacts'
import { formatDate } from '../utils/format'

export default function ContactsPage() {
  const [contacts, setContacts] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [editDialog, setEditDialog] = useState({ open: false, contact: null })
  const [editForm, setEditForm] = useState({ name: '', email: '', tags: '', notes: '' })

  const fetchContacts = async () => {
    setLoading(true)
    try {
      const response = await getContacts({ skip: page * rowsPerPage, limit: rowsPerPage, search })
      setContacts(response.data.items)
      setTotal(response.data.total)
    } catch (error) {
      console.error('Failed to fetch contacts:', error)
    }
    setLoading(false)
  }

  useEffect(() => { fetchContacts() }, [page, rowsPerPage])

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0)
      fetchContacts()
    }, 500)
    return () => clearTimeout(timer)
  }, [search])

  const handleBlock = async (id, blocked) => {
    try {
      if (blocked) await unblockContact(id)
      else await blockContact(id)
      fetchContacts()
    } catch (error) {
      console.error('Failed to update contact:', error)
    }
  }

  const handleEdit = (contact) => {
    setEditForm({ name: contact.name || '', email: contact.email || '', tags: contact.tags || '', notes: contact.notes || '' })
    setEditDialog({ open: true, contact })
  }

  const handleSaveEdit = async () => {
    try {
      await updateContact(editDialog.contact.id, editForm)
      setEditDialog({ open: false, contact: null })
      fetchContacts()
    } catch (error) {
      console.error('Failed to update contact:', error)
    }
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" fontWeight={700}>Contacts</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            placeholder="Search contacts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
            }}
          />
          <IconButton onClick={fetchContacts}><RefreshIcon /></IconButton>
        </Box>
      </Box>

      <Card>
        {loading && <LinearProgress />}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Contact</TableCell>
                <TableCell>WA ID</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Messages</TableCell>
                <TableCell>Tags</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Last Activity</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {contacts.map((contact, index) => (
                <motion.tr
                  key={contact.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.02 }}
                  style={{ display: 'table-row' }}
                >
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar src={contact.profile_pic_url} alt={contact.name}>
                        {contact.name?.[0] || '?'}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight={500}>
                          {contact.name || 'Unknown'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {contact.push_name || ''}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                      {contact.wa_id}
                    </Typography>
                  </TableCell>
                  <TableCell>{contact.phone || '-'}</TableCell>
                  <TableCell>
                    <Chip label={contact.total_messages} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    {contact.tags ? (
                      <Chip label={contact.tags} size="small" color="primary" variant="outlined" />
                    ) : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={contact.is_blocked ? 'Blocked' : 'Active'}
                      size="small"
                      color={contact.is_blocked ? 'error' : 'success'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {formatDate(contact.last_message_at)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => handleEdit(contact)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleBlock(contact.id, contact.is_blocked)}>
                      {contact.is_blocked ? <UnblockIcon fontSize="small" color="success" /> : <BlockIcon fontSize="small" color="error" />}
                    </IconButton>
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(e, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
        />
      </Card>

      <Dialog open={editDialog.open} onClose={() => setEditDialog({ open: false, contact: null })} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Contact</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} margin="normal" />
          <TextField fullWidth label="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} margin="normal" />
          <TextField fullWidth label="Tags" value={editForm.tags} onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })} margin="normal" helperText="Comma-separated tags" />
          <TextField fullWidth label="Notes" value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} margin="normal" multiline rows={3} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog({ open: false, contact: null })}>Cancel</Button>
          <Button onClick={handleSaveEdit} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
