import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, IconButton, Chip,
  Avatar, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, CircularProgress, Tooltip, Switch, FormControlLabel,
} from '@mui/material'
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon,
  Person as PersonIcon, Email as EmailIcon, Badge as BadgeIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import { getUsers, createUser, updateUser, deactivateUser, activateUser } from '../api/users'
import { getInitials } from '../utils/format'
import { TableSkeleton } from '../components/common/SkeletonLoader'
import { useToast } from '../components/common/Toast'
import PageHeader from '../components/common/PageHeader'

const roles = ['admin', 'manager', 'agent', 'viewer']

export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [openDialog, setOpenDialog] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [formData, setFormData] = useState({ username: '', email: '', full_name: '', role: 'agent' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { showSuccess, showError } = useToast()

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const response = await getUsers()
      setUsers(response.data.items || [])
    } catch (error) {
      showError('Failed to fetch users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleOpenDialog = (user = null) => {
    if (user) {
      setEditingUser(user)
      setFormData({ username: user.username, email: user.email, full_name: user.full_name, role: user.role })
    } else {
      setEditingUser(null)
      setFormData({ username: '', email: '', full_name: '', role: 'agent' })
    }
    setOpenDialog(true)
  }

  const handleCloseDialog = () => {
    setOpenDialog(false)
    setEditingUser(null)
    setFormData({ username: '', email: '', full_name: '', role: 'agent' })
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      if (editingUser) {
        await updateUser(editingUser.id, formData)
        showSuccess('User updated successfully')
      } else {
        await createUser(formData)
        showSuccess('User created successfully')
      }
      handleCloseDialog()
      fetchUsers()
    } catch (error) {
      showError(error.response?.data?.detail || 'Failed to save user')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleActive = async (user) => {
    try {
      if (user.is_active) {
        await deactivateUser(user.id)
        showSuccess('User deactivated')
      } else {
        await activateUser(user.id)
        showSuccess('User activated')
      }
      fetchUsers()
    } catch (error) {
      showError('Failed to update user status')
    }
  }

  const roleColors = {
    admin: 'error',
    manager: 'warning',
    agent: 'success',
    viewer: 'info',
  }

  return (
    <Box>
      <PageHeader
        title="Users"
        subtitle="Manage system users and roles"
        actions={[
          { label: 'Add User', icon: <AddIcon />, onClick: () => handleOpenDialog() },
        ]}
      />

      <Card>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={8} columns={5} />
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Created</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((user, index) => (
                    <motion.tr
                      key={user.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}
                      component={TableRow}
                    >
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Avatar sx={{ bgcolor: 'primary.main' }}>
                            {getInitials(user.full_name || user.username)}
                          </Avatar>
                          <Box>
                            <Typography variant="subtitle2">{user.full_name || user.username}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              @{user.username}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Chip label={user.role} color={roleColors[user.role] || 'default'} size="small" />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={user.is_active ? 'Active' : 'Inactive'}
                          color={user.is_active ? 'success' : 'default'}
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>{user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => handleOpenDialog(user)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={user.is_active ? 'Deactivate' : 'Activate'}>
                          <IconButton size="small" onClick={() => handleToggleActive(user)}>
                            <Switch size="small" checked={user.is_active} />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </motion.tr>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editingUser ? 'Edit User' : 'Add New User'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Username"
              name="username"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Full Name"
              name="full_name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Role"
              name="role"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              fullWidth
              select
            >
              {roles.map((role) => (
                <MenuItem key={role} value={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={isSubmitting}
          >
            {isSubmitting ? <CircularProgress size={24} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}