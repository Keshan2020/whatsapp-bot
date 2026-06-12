import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, IconButton, Chip,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Switch, FormControlLabel, Tooltip, CircularProgress,
  Tab, Tabs,
} from '@mui/material'
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon,
  Security as SecurityIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import {
  getRoles, createRole, updateRole, deleteRole,
  getPermissions, createPermission, updatePermission, deletePermission,
} from '../api/roles'
import { TableSkeleton } from '../components/common/SkeletonLoader'
import { useToast } from '../components/common/Toast'
import PageHeader from '../components/common/PageHeader'

export default function RolesPage() {
  const [tab, setTab] = useState(0)
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [openDialog, setOpenDialog] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [dialogType, setDialogType] = useState('role')
  const [formData, setFormData] = useState({ name: '', slug: '', description: '', module: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { showSuccess, showError } = useToast()

  const fetchData = async () => {
    setLoading(true)
    try {
      if (tab === 0) {
        const resp = await getRoles()
        setRoles(resp.data.items || [])
      } else {
        const resp = await getPermissions()
        setPermissions(resp.data.items || [])
      }
    } catch (error) {
      showError('Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [tab])

  const handleOpenDialog = (type, item = null) => {
    setDialogType(type)
    if (item) {
      setEditingItem(item)
      setFormData({
        name: item.name || '',
        slug: item.slug || '',
        description: item.description || '',
        module: item.module || '',
        is_active: item.is_active !== false,
        is_system: item.is_system || false,
        priority: item.priority || 0,
      })
    } else {
      setEditingItem(null)
      setFormData({ name: '', slug: '', description: '', module: '', is_active: true, is_system: false, priority: 0 })
    }
    setOpenDialog(true)
  }

  const handleCloseDialog = () => {
    setOpenDialog(false)
    setEditingItem(null)
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      const type = dialogType
      if (editingItem) {
        if (type === 'role') {
          await updateRole(editingItem.id, formData)
        } else {
          await updatePermission(editingItem.id, formData)
        }
        showSuccess(`${type} updated successfully`)
      } else {
        if (type === 'role') {
          await createRole(formData)
        } else {
          await createPermission(formData)
        }
        showSuccess(`${type} created successfully`)
      }
      handleCloseDialog()
      fetchData()
    } catch (error) {
      showError(error.response?.data?.detail || `Failed to save ${dialogType}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return
    try {
      if (type === 'role') {
        await deleteRole(id)
      } else {
        await deletePermission(id)
      }
      showSuccess(`${type} deleted`)
      fetchData()
    } catch (error) {
      showError(error.response?.data?.detail || `Failed to delete ${type}`)
    }
  }

  return (
    <Box>
      <PageHeader
        title="Roles & Permissions"
        subtitle="Manage user roles and system permissions"
        actions={[
          { label: `Add ${tab === 0 ? 'Role' : 'Permission'}`, icon: <AddIcon />, onClick: () => handleOpenDialog(tab === 0 ? 'role' : 'perm') },
        ]}
      />

      <Card>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tab label="Roles" />
          <Tab label="Permissions" />
        </Tabs>

        <CardContent>
          {loading ? (
            <TableSkeleton rows={8} columns={5} />
          ) : tab === 0 ? (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Slug</TableCell>
                    <TableCell>Priority</TableCell>
                    <TableCell>System</TableCell>
                    <TableCell>Active</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {roles.map((role, i) => (
                    <motion.tr key={role.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }} component={TableRow}>
                      <TableCell>
                        <Typography variant="subtitle2">{role.name}</Typography>
                        {role.description && <Typography variant="caption" color="text.secondary">{role.description}</Typography>}
                      </TableCell>
                      <TableCell><Chip label={role.slug} size="small" /></TableCell>
                      <TableCell>{role.priority}</TableCell>
                      <TableCell>
                        <Chip label={role.is_system ? 'System' : 'Custom'} color={role.is_system ? 'warning' : 'info'} size="small" />
                      </TableCell>
                      <TableCell>
                        <Chip label={role.is_active ? 'Active' : 'Inactive'} color={role.is_active ? 'success' : 'default'} size="small" />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => handleOpenDialog('role', role)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                        {!role.is_system && (
                          <Tooltip title="Delete"><IconButton size="small" onClick={() => handleDelete('role', role.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                        )}
                      </TableCell>
                    </motion.tr>
                  ))}
                  {roles.length === 0 && (
                    <TableRow><TableCell colSpan={6} align="center"><Typography color="text.secondary">No roles found</Typography></TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Slug</TableCell>
                    <TableCell>Module</TableCell>
                    <TableCell>Active</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {permissions.map((perm, i) => (
                    <motion.tr key={perm.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }} component={TableRow}>
                      <TableCell>
                        <Typography variant="subtitle2">{perm.name}</Typography>
                        {perm.description && <Typography variant="caption" color="text.secondary">{perm.description}</Typography>}
                      </TableCell>
                      <TableCell><Chip label={perm.slug} size="small" /></TableCell>
                      <TableCell><Chip label={perm.module} size="small" color="primary" variant="outlined" /></TableCell>
                      <TableCell>
                        <Chip label={perm.is_active ? 'Active' : 'Inactive'} color={perm.is_active ? 'success' : 'default'} size="small" />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => handleOpenDialog('perm', perm)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" onClick={() => handleDelete('perm', perm.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                      </TableCell>
                    </motion.tr>
                  ))}
                  {permissions.length === 0 && (
                    <TableRow><TableCell colSpan={5} align="center"><Typography color="text.secondary">No permissions found</Typography></TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingItem ? `Edit ${dialogType === 'role' ? 'Role' : 'Permission'}` : `Add ${dialogType === 'role' ? 'Role' : 'Permission'}`}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField label="Name" value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })} fullWidth required />
            <TextField label="Slug" value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })} fullWidth required
              helperText="Unique identifier (e.g. 'manage_users')" />
            {dialogType === 'perm' && (
              <TextField label="Module" value={formData.module}
                onChange={(e) => setFormData({ ...formData, module: e.target.value })} fullWidth required
                helperText="Module name (e.g. 'users', 'roles')" />
            )}
            <TextField label="Description" value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })} fullWidth multiline rows={2} />
            {dialogType === 'role' && (
              <>
                <TextField label="Priority" type="number" value={formData.priority ?? 0}
                  onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })} fullWidth />
                <FormControlLabel control={<Switch checked={!!formData.is_system} disabled={editingItem?.is_system}
                  onChange={(e) => setFormData({ ...formData, is_system: e.target.checked })} />} label="System Role" />
              </>
            )}
            <FormControlLabel control={<Switch checked={!!formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} />} label="Active" />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={isSubmitting}>
            {isSubmitting ? <CircularProgress size={24} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
